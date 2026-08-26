# VedaAI — AI Assessment Extraction & Answer Mapping

A web application where a teacher uploads a **printed question paper** and a student's
**handwritten answer sheet**, and gets a review-ready workspace: every question extracted
in order, every answer located on the sheet with an exact bounding-box highlight, mapped
to its question with a confidence score, and graded with AI feedback.

**Live demo:** https://vedaai-assessment-review.netlify.app

Built for the VedaAI hiring assignment, following the
[reference Figma](https://www.figma.com/design/GEjt1rt1s7AXvkcr4t8muE/VedaAI-Hiring-Assignment).

## Flow

1. **Upload** — two dropzones (question paper / answer sheet). PDF, PNG and JPG,
   max 10MB each, with file chips showing size and page count. *Start Mapping* enables
   only when both documents are present.
2. **Extracting** — staged processing screen (upload → read → extract → map → prepare).
3. **Review workspace** —
   - Left: extracted questions with marks (`2/2`, `0/2`, `4/5`), status badges
     (Answered / Not answered / Review), student-answer transcriptions, confidence,
     mapping reasons and AI feedback, plus a grading summary bar.
   - Right: answer-sheet viewer with zoom, page navigation and exact answer-region
     highlights. Clicking a question jumps to its highlighted answer; clicking a
     highlight selects its question. Arrow keys move through questions.
   - Manual review: approve low-confidence mappings, mark questions unanswered,
     and assign unmatched answers to questions.

The demo extraction deliberately includes an unanswered question, an out-of-order
subpart pair (11(b) before 11(a)), a multi-page answer, a low-confidence mapping
and an unmatched answer.

## Stack

- **Frontend** — React 19 (CRA + craco), Tailwind CSS, Radix/shadcn components, lucide icons.
- **Backend** — FastAPI + MongoDB (Motor). Endpoints:
  - `POST /api/assessments` — multipart upload, validation (type + 10MB), page counting.
  - `POST /api/assessments/{id}/extract` — runs the extraction pipeline (currently a
    simulated pipeline returning the same JSON contract a real OCR + LLM pipeline would).
  - `GET /api/assessments/{id}`
- If the backend is unreachable the frontend falls back to the bundled demo extraction,
  so the product is always demoable. Server-rejected uploads surface human-readable errors.

## Run locally

```bash
# backend (needs MongoDB on localhost:27017)
cd backend
python -m venv .venv && .venv/Scripts/pip install -r requirements.txt
.venv/Scripts/python -m uvicorn server:app --port 8000

# frontend
cd frontend
yarn install
yarn start   # http://localhost:3000
```

`frontend/.env` points `REACT_APP_BACKEND_URL` at `http://localhost:8000`.

Sample documents for testing are generated in `~/Downloads/vedaai-test-files/`
(`Class_10_biology_unit_test.pdf`, `student_1_answer_sheet.pdf`).
