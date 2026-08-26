// Fallback extraction result — identical shape to what the backend's
// /api/assessments/{id}/extract returns, so the UI works offline too.
// Includes: an unanswered question (q4), an out-of-order subpart pair
// (11b before 11a), a multi-page answer (q12 spans pages 6-7), a
// low-confidence mapping (q10) and one unmatched answer (rough work, p8).

// Tight bounding boxes for the handwritten blocks on the scanned page
// (normalized 0-1 coords, excluding margins and question-number gutter).
const regionA = (page) => ({ page, x: 0.155, y: 0.04, w: 0.805, h: 0.585 }); // upper block incl. diagram
const regionB = (page) => ({ page, x: 0.155, y: 0.65, w: 0.81, h: 0.275 }); // lower text block
const regionText = (page) => ({ page, x: 0.155, y: 0.04, w: 0.805, h: 0.185 }); // upper text only
const regionDiagram = (page) => ({ page, x: 0.17, y: 0.235, w: 0.75, h: 0.385 }); // equation + diagram only

const answer = (detectedNumber, confidence, mappingReason, transcription, ...regions) => ({
  detectedNumber,
  confidence,
  mappingReason,
  transcription,
  isMultiPage: new Set(regions.map((r) => r.page)).size > 1,
  regions,
});

export const EXTRACTION_FALLBACK = {
  subject: "Biology",
  pageCount: 8,
  questions: [
    { id: "q1", number: "1", subPart: null, marks: 2, awarded: 2,
      text: "Which blood vessel carries blood away from the heart?",
      feedback: "Correct — arteries (the aorta) carry blood away from the heart. Clearly stated.",
      answer: answer("1", 0.97, "Explicit handwritten label '1.' with strong semantic match. Two content regions detected: written answer and supporting diagram.",
        "Arteries carry blood away from the heart. The aorta is the largest artery.", regionText(1), regionDiagram(1)) },
    { id: "q2", number: "2", subPart: null, marks: 2, awarded: 2,
      text: "Which of the following organelles is primarily involved in photosynthesis?",
      feedback: "Excellent work! You correctly identified the chloroplast as the organelle responsible for photosynthesis. Keep it up!",
      answer: answer("2", 0.95, "Explicit label '2.' and answer keyword 'chloroplast' matches option text.",
        "The process mainly occurs in the chloroplast of the plant cell. It has two main stages: 1. Light reaction — captures light energy. 2. Dark reaction — uses energy to make glucose.", regionB(1)) },
    { id: "q3", number: "3", subPart: null, marks: 2, awarded: 2,
      text: "Explain the role of chloroplasts in photosynthesis, naming the main pigments involved and briefly outlining the two major stages of the process.",
      feedback: "Both stages (light and dark reactions) are identified and chlorophyll is named as the key pigment.",
      answer: answer("3", 0.9, "Label '3.' plus semantic terms 'chlorophyll', 'light reaction'.",
        "Chloroplasts contain chlorophyll which absorbs light. Light reactions capture energy; dark reactions build glucose.", regionA(2)) },
    { id: "q4", number: "4", subPart: null, marks: 2, awarded: 0,
      text: "Describe the flow of blood through the human heart starting from the right atrium and ending at the aorta; include the names of valves crossed.",
      feedback: "No matching response was found on the answer sheet — this question appears unanswered.",
      answer: null },
    { id: "q5", number: "5", subPart: null, marks: 2, awarded: 2,
      text: "Draw a labelled diagram of an alveolus showing capillaries and air space (label alveolar sac, capillary, and direction of gas exchange).",
      feedback: "Neat, well-labelled diagram with the direction of gas exchange marked correctly.",
      answer: answer("5", 0.93, "Label '5.' with labelled diagram detected (alveolar sac, capillary).",
        "Labelled diagram of an alveolus: alveolar sac, capillary, O₂ in / CO₂ out arrows.", regionB(2)) },
    { id: "q6", number: "6", subPart: null, marks: 5, awarded: 4,
      text: "Draw a neat labelled diagram of the human digestive system (stomach, small intestine, large intestine, liver, pancreas) and label the site where most absorption occurs.",
      feedback: "Good diagram and the absorption site is labelled; the pancreas label is unclear — one mark deducted.",
      answer: answer("6", 0.88, "Label '6.' with digestive-system diagram; organ labels matched.",
        "Diagram of digestive system with stomach, intestines, liver labelled. Absorption site: small intestine.", regionA(3)) },
    { id: "q7", number: "7", subPart: null, marks: 5, awarded: 5,
      text: "Draw and label a nephron (Bowman's capsule, glomerulus, proximal tubule, loop of Henle, distal tubule, collecting duct).",
      feedback: "All six structures are labelled correctly — excellent work.",
      answer: answer("7", 0.96, "Label '7.' with nephron diagram; all six structure labels detected.",
        "Nephron diagram: Bowman's capsule, glomerulus, proximal tubule, loop of Henle, distal tubule, collecting duct.", regionB(3)) },
    { id: "q8", number: "8", subPart: null, marks: 5, awarded: 3,
      text: "Explain the structural differences between palisade mesophyll and spongy mesophyll and state how each structure aids its function in the leaf.",
      feedback: "The structural difference is explained well, but how the spongy mesophyll's air spaces aid gas exchange needs more detail.",
      answer: answer("8", 0.84, "Label '8.' plus semantic match on 'palisade' and 'spongy'.",
        "Palisade cells are tightly packed for light absorption; spongy cells are loose with air spaces.", regionA(4)) },
    { id: "q9", number: "9", subPart: null, marks: 5, awarded: 5,
      text: "Describe the process of transpiration in plants in two to three sentences and name two environmental factors that increase its rate.",
      feedback: "Concise description with two valid factors (temperature and wind speed) named.",
      answer: answer("9", 0.94, "Label '9.' and semantic match on 'transpiration'.",
        "Transpiration is loss of water vapour through stomata. Higher temperature and wind increase its rate.", regionB(4)) },
    { id: "q10", number: "10", subPart: null, marks: 5, awarded: 4,
      text: "Explain how the structure of xylem vessels facilitates water transport in plants (mention one structural feature and its role).",
      feedback: "Lignified walls are mentioned with their role; adding the continuous-column point would earn full marks.",
      answer: answer("10?", 0.55, "Ambiguous handwritten label (could read '10' or '16'); mapped by position between 9 and 11. Flagged for review.",
        "Xylem vessels have lignified walls which keep them rigid so water moves up in a column.", regionA(5)) },
    // Printed order is preserved (11(a) before 11(b)) even though the student
    // wrote 11(b) first on the sheet — the out-of-order fact lives in the
    // mapping, never in the question list.
    { id: "q11a", number: "11", subPart: "a", marks: 2, awarded: 2,
      text: "A diagram shows two potted plants — Plant A in bright light with broad green leaves, Plant B kept in dim light with pale, elongated leaves. Identify the condition shown by Plant B.",
      feedback: "Correctly identified etiolation in Plant B caused by insufficient light.",
      answer: answer("11(a)", 0.81, "Out-of-order on the sheet: student wrote 11(b) first, 11(a) after it. Matched via explicit subpart label '11(a)'.",
        "Plant B shows etiolation — pale, elongated growth caused by lack of light.", regionA(6)) },
    { id: "q11b", number: "11", subPart: "b", marks: 3, awarded: 1,
      text: "Suggest one practical measure to help Plant B recover.",
      feedback: "Moving the plant to light is valid, but the explanation of how recovery happens is incomplete.",
      answer: answer("11(b)", 0.86, "Out-of-order on the sheet: written before 11(a). Matched via explicit subpart label '11(b)'.",
        "Move Plant B to bright sunlight and water it regularly.", regionB(5)) },
    { id: "q12", number: "12", subPart: null, marks: 5, awarded: 4,
      text: "A resting person has tidal volume (air per breath) of 0.5 L and breathes 12 times per minute. Calculate the minute ventilation.",
      feedback: "Minute ventilation computed correctly (0.5 × 12 = 6 L/min); include units at every step.",
      answer: answer("12", 0.78, "Label '12.' — working continues onto the next page (multi-page answer).",
        "Minute ventilation = tidal volume × breaths per minute = 0.5 × 12 = 6 L/min. (working continues on next page)", regionB(6), regionA(7)) },
    { id: "q13", number: "13", subPart: null, marks: 5, awarded: 4,
      text: "If dead space is 0.15 L per breath, calculate the alveolar ventilation per minute. Show working.",
      feedback: "Correct method — (0.5 − 0.15) × 12 = 4.2 L/min; a small rounding slip in the final value.",
      answer: answer("13", 0.92, "Explicit label '13.' with numeric working matching the question values.",
        "Alveolar ventilation = (0.5 − 0.15) × 12 = 4.2 L/min.", regionB(7)) },
  ],
  unmatched: [
    { answerId: "u1", confidence: 0.42,
      detectedNumber: "1",
      conflictWith: "q1",
      reason: "Detected label reads 'Q1', but Q1 is already mapped on page 1 — possible duplicate or re-attempt rather than a new answer.",
      transcription: "Photosynthesis is the process used by green plants … (repeated attempt of an earlier answer)",
      region: regionA(8) },
  ],
};

export function buildFallbackAssessment(files) {
  return {
    id: `local-${Date.now()}`,
    status: "extracted",
    isDemo: true,
    questionPaper: files?.question
      ? { name: files.question.name, sizeBytes: files.question.sizeBytes, pages: files.question.pages }
      : { name: "Class_10_biology_unit_test.pdf", sizeBytes: 2 * 1024 * 1024, pages: 2 },
    answerSheet: files?.answer
      ? { name: files.answer.name, sizeBytes: files.answer.sizeBytes, pages: files.answer.pages }
      : { name: "student_1_answer_sheet.pdf", sizeBytes: 8 * 1024 * 1024, pages: 6 },
    extraction: EXTRACTION_FALLBACK,
  };
}

export function formatBytes(bytes) {
  if (bytes == null) return "—";
  if (bytes >= 1024 * 1024) {
    const mb = bytes / (1024 * 1024);
    return `${mb >= 10 ? Math.round(mb) : Math.round(mb * 10) / 10}MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

export function scoreTone(awarded, marks) {
  if (awarded === 0) return "bad";
  if (awarded >= marks) return "good";
  return "partial";
}

// Question status: answered | unanswered | review
export function questionStatus(q) {
  if (!q.answer) return "unanswered";
  if (q.answer.confidence < 0.7 && !q.answer.approved) return "review";
  return "answered";
}

export function confidenceLabel(c) {
  if (c >= 0.85) return "High";
  if (c >= 0.7) return "Medium";
  return "Low";
}

export function computeSummary(extraction) {
  const qs = extraction?.questions ?? [];
  let total = 0, obtained = 0, answered = 0, unanswered = 0, review = 0;
  qs.forEach((q) => {
    total += q.marks;
    obtained += questionStatus(q) === "unanswered" ? 0 : q.awarded;
    const st = questionStatus(q);
    if (st === "answered") answered += 1;
    else if (st === "unanswered") unanswered += 1;
    else review += 1;
  });
  const unmatched = extraction?.unmatched?.length ?? 0;
  const pct = total ? Math.round((obtained / total) * 100) : 0;
  return { total, obtained, pct, answered, unanswered, review, unmatched };
}
