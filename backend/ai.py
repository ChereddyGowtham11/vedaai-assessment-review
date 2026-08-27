"""Real AI extraction pipeline (Google Gemini).

When GEMINI_API_KEY is set, the question paper and answer sheet are sent to
Gemini which returns the extraction contract directly (questions, marks,
grading, feedback, semantic-first answer mapping with normalized bounding
boxes). When the key is missing or the call fails, the caller falls back to
the bundled simulated result — the app never breaks because of a missing key.
"""

import json
import os
import base64

import requests

GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.6-flash")
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

PROMPT = """You are an assessment-extraction engine. You receive two documents:
(1) a printed question paper, (2) a student's handwritten answer sheet.

Return ONLY a JSON object with this exact shape (no markdown, no commentary):

{
  "subject": "<subject>",
  "pageCount": <number of answer-sheet pages>,
  "questions": [
    {
      "id": "q1",                     // q + number + optional subpart letter, e.g. q11a
      "number": "1",                  // printed number as a string
      "subPart": null,                // "a" / "b" for labelled sub-parts, else null
      "marks": <maximum marks>,
      "awarded": <marks you award>,
      "text": "<full question text>",
      "feedback": "<1-2 sentence grading feedback>",
      "answer": {                     // null if genuinely unanswered
        "detectedNumber": "<handwritten label near the answer, or 'none'>",
        "confidence": <0..1 mapping confidence>,
        "mappingReason": "<why this content maps to this question>",
        "transcription": "<transcribed answer text>",
        "isMultiPage": <true if regions span multiple pages>,
        "regions": [
          {
            "regionId": "<unique id>",
            "page": <1-based answer-sheet page>,
            "x": <0..1>, "y": <0..1>, "w": <0..1>, "h": <0..1>,
            "questionLabelDetected": "<handwritten label, or null>",
            "extractedText": "<text/diagram description in this region>"
          }
        ]
      }
    }
  ],
  "unmatched": [
    {
      "answerId": "<unique id>",
      "confidence": <0..1>,
      "detectedNumber": "<label or null>",
      "conflictWith": "<question id if this duplicates an already-mapped answer, else null>",
      "reason": "<why it could not be confidently mapped>",
      "transcription": "<transcribed text>",
      "region": { "regionId": "...", "page": n, "x":0..1, "y":0..1, "w":0..1, "h":0..1 }
    }
  ]
}

Rules — follow all of them:
- List questions in the exact printed order of the question paper; never reorder
  based on the answer sheet. Labelled sub-parts (11 (a), 11 (b)) are separate
  entries sharing "number" with distinct "subPart".
- MAPPING IS SEMANTIC-FIRST: the handwritten question number is only a weak
  signal. Priority: (1) semantic similarity of content to the question,
  (2) OCR text evidence, (3) diagram understanding, (4) handwritten label,
  (5) page position as weak fallback. If a region's label contradicts its
  content, trust the content and say so in mappingReason.
- Bounding boxes are normalized (0-1) to each page and must TIGHTLY surround
  only the actual answer content — never a whole page unless the answer truly
  fills it. Use multiple regions when an answer has separated parts
  (e.g. explanation + diagram) or continues across pages.
- A question with no matching content anywhere gets "answer": null and 0 marks.
- An answer that matches no question goes to "unmatched". If its content
  duplicates an answer already mapped to some question, set "conflictWith" to
  that question's id and explain the conflict in "reason".
- Use confidence < 0.7 when the mapping is uncertain so it is routed to review.
- Grade fairly against each question's marks; do not award marks for
  unanswered questions."""


def _b64(data: bytes) -> str:
    return base64.b64encode(data).decode("ascii")


def normalize_extraction(data: dict) -> dict:
    """Clamp/complete a model-produced extraction so the UI contract holds."""
    clamp = lambda v: max(0.0, min(1.0, float(v)))
    seq = 0
    for q in data.get("questions", []):
        q.setdefault("subPart", None)
        q.setdefault("feedback", "")
        ans = q.get("answer")
        if not ans or not ans.get("regions"):
            q["answer"] = None
            continue
        for r in ans["regions"]:
            seq += 1
            r.setdefault("regionId", f"r{seq}")
            r.setdefault("questionLabelDetected", None)
            r.setdefault("extractedText", "")
            for k in ("x", "y", "w", "h"):
                r[k] = clamp(r.get(k, 0))
            r["page"] = max(1, int(r.get("page", 1)))
            r["semanticQuestionId"] = q["id"]
        ans["isMultiPage"] = len({r["page"] for r in ans["regions"]}) > 1
        ans["confidence"] = clamp(ans.get("confidence", 0.5))
    for u in data.get("unmatched", []):
        seq += 1
        u.setdefault("conflictWith", None)
        u.setdefault("detectedNumber", None)
        r = u.get("region") or {}
        r.setdefault("regionId", f"r{seq}")
        for k in ("x", "y", "w", "h"):
            r[k] = clamp(r.get(k, 0))
        r["page"] = max(1, int(r.get("page", 1)))
        u["region"] = r
        u["confidence"] = clamp(u.get("confidence", 0.4))
    data.setdefault("unmatched", [])
    pages = [r["page"] for q in data["questions"] if q.get("answer") for r in q["answer"]["regions"]]
    pages += [u["region"]["page"] for u in data["unmatched"]]
    data["pageCount"] = max(int(data.get("pageCount", 1)), *(pages or [1]))
    return data


def run_real_extraction(qp_bytes: bytes, qp_mime: str, as_bytes: bytes, as_mime: str):
    """Returns a normalized extraction dict, or None when no API key is set.
    Raises on API/parse errors (caller decides how to fall back)."""
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        return None
    body = {
        "contents": [{
            "parts": [
                {"text": PROMPT},
                {"inline_data": {"mime_type": qp_mime, "data": _b64(qp_bytes)}},
                {"inline_data": {"mime_type": as_mime, "data": _b64(as_bytes)}},
            ],
        }],
        "generationConfig": {
            "temperature": 0,
            "response_mime_type": "application/json",
            # Minimal thinking: faster responses, same structured output.
            "thinking_config": {"thinking_level": "low"},
        },
    }
    resp = requests.post(
        GEMINI_URL.format(model=GEMINI_MODEL),
        params={"key": key},
        json=body,
        timeout=120,
    )
    resp.raise_for_status()
    text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
    extraction = normalize_extraction(json.loads(text))
    extraction["engine"] = GEMINI_MODEL
    return extraction
