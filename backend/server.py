from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import re
import asyncio
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List
import uuid
from datetime import datetime, timezone


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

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


def _region(page: int, block: str) -> dict:
    # Tight bounding boxes for the handwritten blocks on the scanned page
    # (normalized 0-1 coords, excluding margins and question-number gutter).
    boxes = {
        "a": {"x": 0.155, "y": 0.04, "w": 0.805, "h": 0.585},   # upper block incl. diagram
        "b": {"x": 0.155, "y": 0.65, "w": 0.81, "h": 0.275},    # lower text block
        "text": {"x": 0.155, "y": 0.04, "w": 0.805, "h": 0.185},  # upper text only
        "diagram": {"x": 0.17, "y": 0.235, "w": 0.75, "h": 0.385},  # equation + diagram only
    }
    return {"page": page, **boxes[block]}


def _answer(detected, confidence, reason, transcription, *regions):
    return {
        "detectedNumber": detected,
        "confidence": confidence,
        "mappingReason": reason,
        "transcription": transcription,
        "isMultiPage": len({r["page"] for r in regions}) > 1,
        "regions": list(regions),
    }


# The mock AI pipeline result. A real OCR + LLM pipeline would produce this
# same shape, so the frontend contract stays stable when one is plugged in.
# Deliberately includes: an unanswered question (q4), an out-of-order subpart
# pair (11b written before 11a), a multi-page answer (q12 spans pages 6-7),
# a low-confidence mapping (q10) and one unmatched answer (rough work, p8).
EXTRACTION_RESULT = {
    "subject": "Biology",
    "pageCount": 8,
    "questions": [
        {"id": "q1", "number": "1", "subPart": None, "marks": 2, "awarded": 2,
         "text": "Which blood vessel carries blood away from the heart?",
         "feedback": "Correct — arteries (the aorta) carry blood away from the heart. Clearly stated.",
         "answer": _answer("1", 0.97, "Explicit handwritten label '1.' with strong semantic match. Two content regions detected: written answer and supporting diagram.",
                           "Arteries carry blood away from the heart. The aorta is the largest artery.",
                           _region(1, "text"), _region(1, "diagram"))},
        {"id": "q2", "number": "2", "subPart": None, "marks": 2, "awarded": 2,
         "text": "Which of the following organelles is primarily involved in photosynthesis?",
         "feedback": "Excellent work! You correctly identified the chloroplast as the organelle responsible for photosynthesis. Keep it up!",
         "answer": _answer("2", 0.95, "Explicit label '2.' and answer keyword 'chloroplast' matches option text.",
                           "The process mainly occurs in the chloroplast of the plant cell. It has two main stages: 1. Light reaction — captures light energy. 2. Dark reaction — uses energy to make glucose.",
                           _region(1, "b"))},
        {"id": "q3", "number": "3", "subPart": None, "marks": 2, "awarded": 2,
         "text": "Explain the role of chloroplasts in photosynthesis, naming the main pigments involved and briefly outlining the two major stages of the process.",
         "feedback": "Both stages (light and dark reactions) are identified and chlorophyll is named as the key pigment.",
         "answer": _answer("3", 0.90, "Label '3.' plus semantic terms 'chlorophyll', 'light reaction'.",
                           "Chloroplasts contain chlorophyll which absorbs light. Light reactions capture energy; dark reactions build glucose.",
                           _region(2, "a"))},
        {"id": "q4", "number": "4", "subPart": None, "marks": 2, "awarded": 0,
         "text": "Describe the flow of blood through the human heart starting from the right atrium and ending at the aorta; include the names of valves crossed.",
         "feedback": "No matching response was found on the answer sheet — this question appears unanswered.",
         "answer": None},
        {"id": "q5", "number": "5", "subPart": None, "marks": 2, "awarded": 2,
         "text": "Draw a labelled diagram of an alveolus showing capillaries and air space (label alveolar sac, capillary, and direction of gas exchange).",
         "feedback": "Neat, well-labelled diagram with the direction of gas exchange marked correctly.",
         "answer": _answer("5", 0.93, "Label '5.' with labelled diagram detected (alveolar sac, capillary).",
                           "Labelled diagram of an alveolus: alveolar sac, capillary, O₂ in / CO₂ out arrows.",
                           _region(2, "b"))},
        {"id": "q6", "number": "6", "subPart": None, "marks": 5, "awarded": 4,
         "text": "Draw a neat labelled diagram of the human digestive system (stomach, small intestine, large intestine, liver, pancreas) and label the site where most absorption occurs.",
         "feedback": "Good diagram and the absorption site is labelled; the pancreas label is unclear — one mark deducted.",
         "answer": _answer("6", 0.88, "Label '6.' with digestive-system diagram; organ labels matched.",
                           "Diagram of digestive system with stomach, intestines, liver labelled. Absorption site: small intestine.",
                           _region(3, "a"))},
        {"id": "q7", "number": "7", "subPart": None, "marks": 5, "awarded": 5,
         "text": "Draw and label a nephron (Bowman's capsule, glomerulus, proximal tubule, loop of Henle, distal tubule, collecting duct).",
         "feedback": "All six structures are labelled correctly — excellent work.",
         "answer": _answer("7", 0.96, "Label '7.' with nephron diagram; all six structure labels detected.",
                           "Nephron diagram: Bowman's capsule, glomerulus, proximal tubule, loop of Henle, distal tubule, collecting duct.",
                           _region(3, "b"))},
        {"id": "q8", "number": "8", "subPart": None, "marks": 5, "awarded": 3,
         "text": "Explain the structural differences between palisade mesophyll and spongy mesophyll and state how each structure aids its function in the leaf.",
         "feedback": "The structural difference is explained well, but how the spongy mesophyll's air spaces aid gas exchange needs more detail.",
         "answer": _answer("8", 0.84, "Label '8.' plus semantic match on 'palisade' and 'spongy'.",
                           "Palisade cells are tightly packed for light absorption; spongy cells are loose with air spaces.",
                           _region(4, "a"))},
        {"id": "q9", "number": "9", "subPart": None, "marks": 5, "awarded": 5,
         "text": "Describe the process of transpiration in plants in two to three sentences and name two environmental factors that increase its rate.",
         "feedback": "Concise description with two valid factors (temperature and wind speed) named.",
         "answer": _answer("9", 0.94, "Label '9.' and semantic match on 'transpiration'.",
                           "Transpiration is loss of water vapour through stomata. Higher temperature and wind increase its rate.",
                           _region(4, "b"))},
        {"id": "q10", "number": "10", "subPart": None, "marks": 5, "awarded": 4,
         "text": "Explain how the structure of xylem vessels facilitates water transport in plants (mention one structural feature and its role).",
         "feedback": "Lignified walls are mentioned with their role; adding the continuous-column point would earn full marks.",
         "answer": _answer("10?", 0.55, "Ambiguous handwritten label (could read '10' or '16'); mapped by position between 9 and 11. Flagged for review.",
                           "Xylem vessels have lignified walls which keep them rigid so water moves up in a column.",
                           _region(5, "a"))},
        # Printed order preserved (11(a) before 11(b)) even though the student
        # wrote 11(b) first — the out-of-order fact lives in the mapping only.
        {"id": "q11a", "number": "11", "subPart": "a", "marks": 2, "awarded": 2,
         "text": "A diagram shows two potted plants — Plant A in bright light with broad green leaves, Plant B kept in dim light with pale, elongated leaves. Identify the condition shown by Plant B.",
         "feedback": "Correctly identified etiolation in Plant B caused by insufficient light.",
         "answer": _answer("11(a)", 0.81, "Out-of-order on the sheet: student wrote 11(b) first, 11(a) after it. Matched via explicit subpart label '11(a)'.",
                           "Plant B shows etiolation — pale, elongated growth caused by lack of light.",
                           _region(6, "a"))},
        {"id": "q11b", "number": "11", "subPart": "b", "marks": 3, "awarded": 1,
         "text": "Suggest one practical measure to help Plant B recover.",
         "feedback": "Moving the plant to light is valid, but the explanation of how recovery happens is incomplete.",
         "answer": _answer("11(b)", 0.86, "Out-of-order on the sheet: written before 11(a). Matched via explicit subpart label '11(b)'.",
                           "Move Plant B to bright sunlight and water it regularly.",
                           _region(5, "b"))},
        {"id": "q12", "number": "12", "subPart": None, "marks": 5, "awarded": 4,
         "text": "A resting person has tidal volume (air per breath) of 0.5 L and breathes 12 times per minute. Calculate the minute ventilation.",
         "feedback": "Minute ventilation computed correctly (0.5 × 12 = 6 L/min); include units at every step.",
         "answer": _answer("12", 0.78, "Label '12.' — working continues onto the next page (multi-page answer).",
                           "Minute ventilation = tidal volume × breaths per minute = 0.5 × 12 = 6 L/min. (working continues on next page)",
                           _region(6, "b"), _region(7, "a"))},
        {"id": "q13", "number": "13", "subPart": None, "marks": 5, "awarded": 4,
         "text": "If dead space is 0.15 L per breath, calculate the alveolar ventilation per minute. Show working.",
         "feedback": "Correct method — (0.5 − 0.15) × 12 = 4.2 L/min; a small rounding slip in the final value.",
         "answer": _answer("13", 0.92, "Explicit label '13.' with numeric working matching the question values.",
                           "Alveolar ventilation = (0.5 − 0.15) × 12 = 4.2 L/min.",
                           _region(7, "b"))},
    ],
    "unmatched": [
        {"answerId": "u1", "confidence": 0.42,
         "detectedNumber": "1",
         "conflictWith": "q1",
         "reason": "Detected label reads 'Q1', but Q1 is already mapped on page 1 — possible duplicate or re-attempt rather than a new answer.",
         "transcription": "Photosynthesis is the process used by green plants … (repeated attempt of an earlier answer)",
         "region": _region(8, "a")},
    ],
}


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


@api_router.post("/assessments/{assessment_id}/extract")
async def extract_assessment(assessment_id: str):
    doc = await db.assessments.find_one({"id": assessment_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Assessment not found")

    # Simulated AI pipeline latency (OCR + question segmentation + mapping).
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
