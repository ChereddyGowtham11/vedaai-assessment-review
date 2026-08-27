from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import re
import json
import asyncio
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List
import uuid
from datetime import datetime, timezone

import ai


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')
# Local secrets (GEMINI_API_KEY etc.) live in .env.local, which is gitignored.
load_dotenv(ROOT_DIR / '.env.local')

UPLOAD_DIR = ROOT_DIR / 'uploads'
UPLOAD_DIR.mkdir(exist_ok=True)

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10MB, per design spec

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")  # Ignore MongoDB's _id field

    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str

# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "Hello World"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.model_dump()
    status_obj = StatusCheck(**status_dict)

    # Convert to dict and serialize datetime to ISO string for MongoDB
    doc = status_obj.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()

    _ = await db.status_checks.insert_one(doc)
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    # Exclude MongoDB's _id field from the query results
    status_checks = await db.status_checks.find({}, {"_id": 0}).to_list(1000)

    # Convert ISO string timestamps back to datetime objects
    for check in status_checks:
        if isinstance(check['timestamp'], str):
            check['timestamp'] = datetime.fromisoformat(check['timestamp'])

    return status_checks


# ---------------------------------------------------------------------------
# Assessment upload + extraction (question paper ↔ answer sheet mapping)
# ---------------------------------------------------------------------------

def _count_pdf_pages(data: bytes) -> int:
    # Page objects are "/Type /Page"; the tree root is "/Type /Pages".
    pages = len(re.findall(rb"/Type\s*/Page\b(?!s)", data))
    return pages or 1


# The simulated AI pipeline result — semantic-first mapping model where every
# answer region carries questionLabelDetected (the handwritten number, which
# may be wrong) and semanticQuestionId (the question its content matches).
# Single source of truth: generated from frontend/src/data/assessment.js
# (EXTRACTION_FALLBACK) so backend and offline fallback never diverge.
EXTRACTION_RESULT = json.loads((ROOT_DIR / "extraction_data.json").read_text(encoding="utf-8"))
EXTRACTION_RESULT["engine"] = "simulated"


# magic-byte signatures for the accepted document types
_SIGNATURES = {
    "pdf": (b"%PDF",),
    "png": (b"\x89PNG",),
    "jpg": (b"\xff\xd8\xff",),
}


def _detect_kind(filename: str, data: bytes):
    for kind, sigs in _SIGNATURES.items():
        if any(data.startswith(s) for s in sigs):
            return kind
    ext = (filename or "").lower().rsplit(".", 1)[-1]
    if ext in ("pdf", "png", "jpg", "jpeg"):
        return "pdf" if ext == "pdf" else ("jpg" if ext in ("jpg", "jpeg") else ext)
    return None


async def _read_validated_document(upload: UploadFile, field: str):
    data = await upload.read()
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail=f"{field} exceeds the 10MB limit")
    kind = _detect_kind(upload.filename, data)
    if kind is None:
        raise HTTPException(status_code=400, detail=f"{field} must be a PDF, PNG or JPG file")
    return data, kind


@api_router.post("/assessments")
async def create_assessment(
    question_paper: UploadFile = File(...),
    answer_sheet: UploadFile = File(...),
):
    qp_data, qp_kind = await _read_validated_document(question_paper, "question_paper")
    as_data, as_kind = await _read_validated_document(answer_sheet, "answer_sheet")

    assessment_id = str(uuid.uuid4())
    folder = UPLOAD_DIR / assessment_id
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"question_paper.{qp_kind}").write_bytes(qp_data)
    (folder / f"answer_sheet.{as_kind}").write_bytes(as_data)

    doc = {
        "id": assessment_id,
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "status": "uploaded",
        "questionPaper": {
            "name": question_paper.filename,
            "sizeBytes": len(qp_data),
            "pages": _count_pdf_pages(qp_data) if qp_kind == "pdf" else 1,
        },
        "answerSheet": {
            "name": answer_sheet.filename,
            "sizeBytes": len(as_data),
            "pages": _count_pdf_pages(as_data) if as_kind == "pdf" else 1,
        },
        "extraction": None,
    }
    await db.assessments.insert_one({**doc})
    doc.pop("_id", None)
    return doc


def _stored_document(folder: Path, stem: str):
    mimes = {"pdf": "application/pdf", "png": "image/png", "jpg": "image/jpeg"}
    for ext, mime in mimes.items():
        p = folder / f"{stem}.{ext}"
        if p.exists():
            return p.read_bytes(), mime
    return None, None


@api_router.post("/assessments/{assessment_id}/extract")
async def extract_assessment(assessment_id: str):
    doc = await db.assessments.find_one({"id": assessment_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Assessment not found")

    # Real AI pipeline (Gemini) when GEMINI_API_KEY is configured; the bundled
    # simulated result is the fallback so the product always works.
    extraction = None
    folder = UPLOAD_DIR / assessment_id
    try:
        qp_bytes, qp_mime = _stored_document(folder, "question_paper")
        as_bytes, as_mime = _stored_document(folder, "answer_sheet")
        if qp_bytes and as_bytes:
            extraction = await asyncio.to_thread(
                ai.run_real_extraction, qp_bytes, qp_mime, as_bytes, as_mime
            )
    except Exception as exc:  # API/parse failure → fall back, never break
        logger.warning("Gemini extraction failed, using simulated result: %s", exc)

    if extraction is None:
        # Simulated AI pipeline latency (OCR + segmentation + mapping).
        await asyncio.sleep(2.5)
        extraction = EXTRACTION_RESULT

    await db.assessments.update_one(
        {"id": assessment_id},
        {"$set": {"status": "extracted", "extraction": extraction}},
    )
    return {**doc, "status": "extracted", "extraction": extraction}


@api_router.get("/assessments/{assessment_id}")
async def get_assessment(assessment_id: str):
    doc = await db.assessments.find_one({"id": assessment_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Assessment not found")
    return doc


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
