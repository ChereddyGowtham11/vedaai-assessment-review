# VedaAI — AI Assessment Review

Premium document-intelligence tool that turns a printed question paper + a student's handwritten answer sheet into a **structured, reviewable assessment**.

## What was built (Feb 2026)

- **Upload screen** — dual drag-and-drop dropzones (question paper + student sheet), file validation, page-count preview, "Try demo assessment" CTA.
- **Intelligent Processing screen** — 8-stage pipeline visualization with live terminal log.
- **Three-panel Assessment Workspace**:
  - **Left**: Question Navigator with filters (All / Mapped / Review / Unanswered / Unmatched), search, status icons, marks, confidence badges, multi-page tag.
  - **Center**: Question detail with printed question, transcribed student answer, mapping diagnostics (detected label · confidence · reason · regions), editable AI grading (marks + feedback), Approve / Manual Remap / Mark Unanswered actions.
  - **Right**: Premium synthetic document viewer — page nav, zoom in/out/fit, doc switcher (Answer sheet ⟷ Question paper), animated exact bounding-box overlay that pulses onto the correct page automatically when a question is selected.
- **Multi-page answer support** — Q8(a) spans page 4→5, with Prev / Next region navigation.
- **Unmatched answers** — flagged item on page 3 with "Assign to Question" quick actions.
- **Low-confidence review** — Q10(a) surfaces at 58% confidence with explicit reason.
- **Assessment Summary** — total score, grade band, per-question table, CSV export.
- **Keyboard shortcuts** — `J`/`K` navigate questions, `[`/`]` cycle regions.

## Demo dataset

Realistic **Class 12 Physics Midterm** — 10 primary questions expanded into **12 records** including subparts (Q8a, Q8b, Q10a, Q10b). Answer sheet contains: out-of-order answers (Q3/Q4 swapped, Q8a/Q8b swapped), 1 unanswered question (Q9), 1 unmatched rough-work note, 1 multi-page derivation, 1 low-confidence mapping.

## Architecture

- **Frontend**: React 19 + Tailwind + Framer Motion + Lucide + Sonner. Routing via react-router. State via `AssessmentProvider` context (in-memory).
- **Documents**: Rendered as synthetic HTML pages so bounding boxes use normalized 0-1 coordinates and align perfectly at any zoom.
- **Backend**: FastAPI + MongoDB template kept intact (unused for the demo path).
- **Design**: Editorial dark theme, Fraunces serif display + Inter body + JetBrains Mono numerics + Caveat script for handwriting. Amber / emerald / rose / neutral system — **no purple AI gradients**.

## Assumptions & limitations

- No live OCR/vision AI — the demo dataset ships hand-tuned realistic extraction. Real uploaded files show file metadata but the pipeline analyses the demo dataset (the spec explicitly requires demo/fallback mode to work).
- No database persistence — session state is in-memory only.

## Local setup

```bash
cd /app/frontend && yarn start   # http://localhost:3000
cd /app/backend && uvicorn server:app --host 0.0.0.0 --port 8001
```

## Env vars

- `frontend/.env` → `REACT_APP_BACKEND_URL`
- `backend/.env` → `MONGO_URL`, `DB_NAME`, `CORS_ORIGINS`

## Backlog (P1)

- Real PDF rendering via `pdfjs-dist` for uploaded documents.
- Vision-capable AI hook (GPT-5.2 / Gemini) for real extraction & mapping.
- Persist reviewed assessments to MongoDB.
- Draw-to-remap: teacher draws a box on the sheet to bind to a question.
