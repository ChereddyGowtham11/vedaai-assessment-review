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
subpart pair (student wrote 11(b) before 11(a)), a multi-page answer, a low-confidence
mapping and a possible-duplicate answer with a teacher conflict-resolution flow.

## Semantic-first answer mapping

The handwritten question number is treated as **one weak signal, never an absolute
mapping**. Every answer region stores both `questionLabelDetected` (what the student
wrote) and `semanticQuestionId` (the question its content actually matches). Priority:

1. Semantic similarity between question text and answer content
2. OCR/text evidence from the answer
3. Diagram/image understanding
4. Handwritten question number
5. Page position (weak fallback only)

Demonstrated in the test data: the sheet region labelled **"Q1"** contains
photosynthesis content, so it maps to **Q3** (two tight regions: explanation +
equation/diagram) and actual Q1 is honestly reported unanswered. The viewer asserts
`region.semanticQuestionId === question.id` before rendering any highlight, and a
debug mode (`localStorage.setItem('veda_debug','1')`) logs the full mapping evidence.

## AI model

- **Engine** — Google **Gemini** (`gemini-2.5-flash`, free tier). Both documents are
  sent to the model with a strict JSON-contract prompt (questions, marks, grading,
  feedback, semantic mapping with normalized bounding boxes); the response is
  normalized/validated before use.
- **Where it runs** — locally in the FastAPI backend, and on the deployed site as a
  Netlify Function (`/api/extract`). Set `GEMINI_API_KEY` (backend env, or Netlify
  environment variable) to enable it.
- **Fallback** — with no key, or on any API failure, the app uses a bundled
  simulated extraction of the included sample documents, so it always works. The
  active engine is shown in the UI (`AI · Gemini` / `AI · Simulated`).

## Stack

- **Frontend** — React 19 (CRA + craco), Tailwind CSS, Radix/shadcn components, lucide icons.
- **Backend** — FastAPI + MongoDB (Motor). Endpoints:
  - `POST /api/assessments` — multipart upload, validation (type + 10MB), page counting.
  - `POST /api/assessments/{id}/extract` — Gemini extraction when configured,
    simulated result otherwise (identical JSON contract either way).
  - `GET /api/assessments/{id}`
- **Serverless** — `frontend/netlify/functions/extract.mjs` provides the same
  extraction on the deployed site with no separate backend hosting.
- **Tests** — `backend/tests/` covers document validation, the extraction contract
  (printed order, subparts, 50-mark total, normalized/stamped regions, multi-page,
  duplicate conflict) and the AI response normalizer. Run: `python -m pytest`.
- If no AI is reachable the frontend falls back to the bundled demo extraction,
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

