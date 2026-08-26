"""Contract tests for the extraction pipeline (no network, no DB required)."""

import server
import ai


# --- document validation -----------------------------------------------------

def test_pdf_page_count():
    data = b"%PDF-1.4\n/Type /Page\n/Type /Pages\n/Type /Page\n"
    assert server._count_pdf_pages(data) == 2


def test_detect_kind_by_magic_bytes():
    assert server._detect_kind("x.bin", b"%PDF-1.7 rest") == "pdf"
    assert server._detect_kind("x.bin", b"\x89PNG\r\n") == "png"
    assert server._detect_kind("x.bin", b"\xff\xd8\xff\xe0") == "jpg"


def test_detect_kind_by_extension_fallback():
    assert server._detect_kind("scan.jpeg", b"not-magic") == "jpg"
    assert server._detect_kind("notes.txt", b"hello") is None


# --- extraction contract ------------------------------------------------------

def test_questions_in_printed_order_with_subparts():
    ids = [q["id"] for q in server.EXTRACTION_RESULT["questions"]]
    assert ids == ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8",
                   "q9", "q10", "q11a", "q11b", "q12", "q13"]


def test_total_marks_is_50():
    assert sum(q["marks"] for q in server.EXTRACTION_RESULT["questions"]) == 50


def test_semantic_mapping_overrides_handwritten_label():
    q1 = server.EXTRACTION_RESULT["questions"][0]
    q3 = server.EXTRACTION_RESULT["questions"][2]
    # The region handwritten as 'Q1' contains photosynthesis content:
    # it must map to q3, and actual q1 must be unanswered.
    assert q1["answer"] is None and q1["awarded"] == 0
    labels = [r["questionLabelDetected"] for r in q3["answer"]["regions"]]
    assert "Q1" in labels
    assert all(r["semanticQuestionId"] == "q3" for r in q3["answer"]["regions"])


def test_regions_are_normalized_and_stamped():
    for q in server.EXTRACTION_RESULT["questions"]:
        for r in (q["answer"] or {}).get("regions", []):
            assert 0 <= r["x"] <= 1 and 0 <= r["y"] <= 1
            assert 0 < r["w"] <= 1 and 0 < r["h"] <= 1
            assert r["x"] + r["w"] <= 1.001 and r["y"] + r["h"] <= 1.001
            assert r["semanticQuestionId"] == q["id"]


def test_multi_page_answer_flagged():
    q12 = next(q for q in server.EXTRACTION_RESULT["questions"] if q["id"] == "q12")
    pages = {r["page"] for r in q12["answer"]["regions"]}
    assert len(pages) > 1 and q12["answer"]["isMultiPage"]


def test_duplicate_conflict_points_at_mapped_question():
    u = server.EXTRACTION_RESULT["unmatched"][0]
    mapped_ids = {q["id"] for q in server.EXTRACTION_RESULT["questions"] if q["answer"]}
    assert u["conflictWith"] in mapped_ids
    assert u["confidence"] < 0.7


# --- AI normalizer ------------------------------------------------------------

def test_normalize_extraction_clamps_and_completes():
    raw = {
        "subject": "Test",
        "pageCount": 1,
        "questions": [
            {"id": "q1", "number": "1", "marks": 2, "awarded": 2, "text": "t",
             "answer": {"confidence": 1.7, "mappingReason": "r", "transcription": "t",
                        "regions": [{"page": 3, "x": -0.2, "y": 0.5, "w": 2, "h": 0.1}]}},
            {"id": "q2", "number": "2", "marks": 2, "awarded": 0, "text": "t",
             "answer": {"regions": []}},
        ],
    }
    out = ai.normalize_extraction(raw)
    r = out["questions"][0]["answer"]["regions"][0]
    assert r["x"] == 0 and r["w"] == 1 and r["semanticQuestionId"] == "q1"
    assert out["questions"][0]["answer"]["confidence"] == 1
    assert out["questions"][1]["answer"] is None  # empty regions -> unanswered
    assert out["pageCount"] == 3  # grows to cover the highest region page
    assert out["unmatched"] == []
