// Fallback extraction result — identical shape to what the backend's
// /api/assessments/{id}/extract returns, so the UI works offline too.
//
// MAPPING MODEL — semantic-first:
// Every answer region carries `questionLabelDetected` (the handwritten number,
// which may be wrong) and `semanticQuestionId` (the question its CONTENT
// matches). Mapping priority: semantic similarity > extracted text evidence >
// diagram understanding > handwritten label > page position (weak fallback).
// The handwritten label is never treated as an absolute mapping.
//
// Demonstrated here: the sheet region labelled "Q1" contains photosynthesis
// content, so it maps to Q3 (not Q1); actual Q1 is therefore unanswered.
// Also included: out-of-order subparts (11(b) written above 11(a)), a
// multi-page answer (Q12), a low-confidence mapping (Q10 → Needs Review) and
// a possible-duplicate region on the last page.

// Tight bounding boxes for the handwritten blocks on the scanned page
// (normalized 0-1 coords, excluding margins and question-number gutter).
const UPPER = { x: 0.155, y: 0.04, w: 0.805, h: 0.585 }; // upper block incl. diagram
const LOWER = { x: 0.155, y: 0.65, w: 0.81, h: 0.275 }; // lower text block
const UPPER_TEXT = { x: 0.155, y: 0.04, w: 0.805, h: 0.185 }; // upper text only
const UPPER_DIAG = { x: 0.17, y: 0.235, w: 0.75, h: 0.385 }; // equation + diagram only

let regionSeq = 0;
const region = (page, box, label, extractedText) => ({
  regionId: `r${++regionSeq}`,
  page,
  ...box,
  questionLabelDetected: label,
  extractedText,
});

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
  engine: "simulated",
  pageCount: 8,
  questions: [
    { id: "q1", number: "1", subPart: null, marks: 2, awarded: 0,
      text: "Which blood vessel carries blood away from the heart?",
      feedback: "No response matching this question was found. Note: the sheet region labelled 'Q1' contains photosynthesis content and was semantically mapped to Q3 — the handwritten number was not trusted over the content.",
      answer: null },
    { id: "q2", number: "2", subPart: null, marks: 2, awarded: 2,
      text: "Which of the following organelles is primarily involved in photosynthesis?",
      feedback: "Excellent work! You correctly identified the chloroplast as the organelle responsible for photosynthesis. Keep it up!",
      answer: answer("Q2", 0.95,
        "Semantic match on 'chloroplast' — exactly the organelle asked for; the handwritten label 'Q2' independently agrees with the content evidence.",
        "The process mainly occurs in the chloroplast of the plant cell. It has two main stages: 1. Light reaction — captures light energy. 2. Dark reaction — uses energy to make glucose.",
        region(1, LOWER, "Q2", "The process mainly occurs in the chloroplast of the plant cell. It has two main stages: light reaction, dark reaction.")) },
    { id: "q3", number: "3", subPart: null, marks: 2, awarded: 2,
      text: "Explain the role of chloroplasts in photosynthesis, naming the main pigments involved and briefly outlining the two major stages of the process.",
      feedback: "The explanation, balanced equation and labelled diagram together cover the process well; chlorophyll is named in the equation conditions.",
      answer: answer("Q1 (label mismatch)", 0.86,
        "Handwritten label reads 'Q1', but the content — photosynthesis explanation, the 6CO₂ + 6H₂O equation with chlorophyll, and the labelled plant diagram — semantically matches Q3. Content evidence overrides the handwritten number. Two regions: written explanation and equation/diagram.",
        "Photosynthesis is the process used by green plants and some other organisms to convert light energy into chemical energy. 6CO₂ + 6H₂O → (light, chlorophyll) C₆H₁₂O₆ + 6O₂, with a labelled diagram (sunlight, CO₂ in, O₂ out, water).",
        region(1, UPPER_TEXT, "Q1", "Photosynthesis is the process used by green plants and some other organisms to convert light energy into chemical energy."),
        region(1, UPPER_DIAG, null, "6CO₂ + 6H₂O → (Light, Chlorophyll) C₆H₁₂O₆ + 6O₂; plant diagram labelled sunlight, carbon dioxide, oxygen, water.")) },
    { id: "q4", number: "4", subPart: null, marks: 2, awarded: 0,
      text: "Describe the flow of blood through the human heart starting from the right atrium and ending at the aorta; include the names of valves crossed.",
      feedback: "No matching response was found on the answer sheet — this question appears unanswered.",
      answer: null },
    { id: "q5", number: "5", subPart: null, marks: 2, awarded: 2,
      text: "Draw a labelled diagram of an alveolus showing capillaries and air space (label alveolar sac, capillary, and direction of gas exchange).",
      feedback: "Neat, well-labelled diagram with the direction of gas exchange marked correctly.",
      answer: answer("5", 0.93,
        "Diagram content recognized as an alveolus with capillary and gas-exchange arrows; the handwritten label '5' agrees with the content evidence.",
        "Labelled diagram of an alveolus: alveolar sac, capillary, O₂ in / CO₂ out arrows.",
        region(2, UPPER, "5", "Alveolus diagram: alveolar sac, capillary, O₂/CO₂ exchange arrows.")) },
    { id: "q6", number: "6", subPart: null, marks: 5, awarded: 4,
      text: "Draw a neat labelled diagram of the human digestive system (stomach, small intestine, large intestine, liver, pancreas) and label the site where most absorption occurs.",
      feedback: "Good diagram and the absorption site is labelled; the pancreas label is unclear — one mark deducted.",
      answer: answer("6", 0.88,
        "Diagram content recognized as the digestive system (stomach, intestine and liver labels detected); mapped on content, with the handwritten label '6' as secondary confirmation.",
        "Diagram of digestive system with stomach, intestines, liver labelled. Absorption site: small intestine.",
        region(2, LOWER, "6", "Digestive system diagram: stomach, small/large intestine, liver; absorption site labelled small intestine.")) },
    { id: "q7", number: "7", subPart: null, marks: 5, awarded: 5,
      text: "Draw and label a nephron (Bowman's capsule, glomerulus, proximal tubule, loop of Henle, distal tubule, collecting duct).",
      feedback: "All six structures are labelled correctly — excellent work.",
      answer: answer("7", 0.96,
        "Diagram content recognized as a nephron — all six requested structure labels detected in the drawing; the handwritten label '7' agrees.",
        "Nephron diagram: Bowman's capsule, glomerulus, proximal tubule, loop of Henle, distal tubule, collecting duct.",
        region(3, UPPER, "7", "Nephron diagram with six labelled structures.")) },
    { id: "q8", number: "8", subPart: null, marks: 5, awarded: 3,
      text: "Explain the structural differences between palisade mesophyll and spongy mesophyll and state how each structure aids its function in the leaf.",
      feedback: "The structural difference is explained well, but how the spongy mesophyll's air spaces aid gas exchange needs more detail.",
      answer: answer("8", 0.84,
        "Semantic match on 'palisade' and 'spongy mesophyll' in the written answer; handwritten label '8' agrees.",
        "Palisade cells are tightly packed for light absorption; spongy cells are loose with air spaces.",
        region(3, LOWER, "8", "Palisade cells tightly packed for light absorption; spongy cells loose with air spaces.")) },
    { id: "q9", number: "9", subPart: null, marks: 5, awarded: 5,
      text: "Describe the process of transpiration in plants in two to three sentences and name two environmental factors that increase its rate.",
      feedback: "Concise description with two valid factors (temperature and wind speed) named.",
      answer: answer("9", 0.94,
        "Semantic match on 'transpiration' and 'stomata' in the written answer; handwritten label '9' agrees.",
        "Transpiration is loss of water vapour through stomata. Higher temperature and wind increase its rate.",
        region(4, UPPER, "9", "Transpiration: loss of water vapour through stomata; increased by temperature and wind.")) },
    { id: "q10", number: "10", subPart: null, marks: 5, awarded: 4,
      text: "Explain how the structure of xylem vessels facilitates water transport in plants (mention one structural feature and its role).",
      feedback: "Lignified walls are mentioned with their role; adding the continuous-column point would earn full marks.",
      answer: answer("10?", 0.55,
        "Content mentions 'xylem' and 'lignified walls' (semantic match), but the handwritten label is ambiguous (could read '10' or '16') and the region sits between differently-numbered answers — flagged for review rather than confidently mapped.",
        "Xylem vessels have lignified walls which keep them rigid so water moves up in a column.",
        region(4, LOWER, "10?", "Xylem vessels have lignified walls which keep them rigid so water moves up in a column.")) },
    // Printed order is preserved (11(a) before 11(b)) even though the student
    // wrote 11(b) above 11(a) on page 5 — out-of-order lives in the mapping.
    { id: "q11a", number: "11", subPart: "a", marks: 2, awarded: 2,
      text: "A diagram shows two potted plants — Plant A in bright light with broad green leaves, Plant B kept in dim light with pale, elongated leaves. Identify the condition shown by Plant B.",
      feedback: "Correctly identified etiolation in Plant B caused by insufficient light.",
      answer: answer("11(a)", 0.81,
        "Semantic match on 'etiolation' and the pale/elongated description; written out-of-order (below 11(b)) on the page — the explicit subpart label '11(a)' and content agree.",
        "Plant B shows etiolation — pale, elongated growth caused by lack of light.",
        region(5, LOWER, "11(a)", "Plant B shows etiolation — pale elongated growth from lack of light.")) },
    { id: "q11b", number: "11", subPart: "b", marks: 3, awarded: 1,
      text: "Suggest one practical measure to help Plant B recover.",
      feedback: "Moving the plant to light is valid, but the explanation of how recovery happens is incomplete.",
      answer: answer("11(b)", 0.86,
        "Semantic match on the suggested recovery measure; written out-of-order (above 11(a)) on the page — the explicit subpart label '11(b)' and content agree.",
        "Move Plant B to bright sunlight and water it regularly.",
        region(5, UPPER, "11(b)", "Move Plant B to bright sunlight and water it regularly.")) },
    { id: "q12", number: "12", subPart: null, marks: 5, awarded: 4,
      text: "A resting person has tidal volume (air per breath) of 0.5 L and breathes 12 times per minute. Calculate the minute ventilation.",
      feedback: "Minute ventilation computed correctly (0.5 × 12 = 6 L/min); include units at every step.",
      answer: answer("12", 0.78,
        "Numeric working (0.5 × 12 = 6 L/min) matches this question's given values — mapped on content; the working continues onto the next page (multi-page answer).",
        "Minute ventilation = tidal volume × breaths per minute = 0.5 × 12 = 6 L/min. (working continues on next page)",
        region(6, LOWER, "12", "Minute ventilation = 0.5 × 12 = 6 L/min."),
        region(7, UPPER, null, "Continued working with units: 6 L/min.")) },
    { id: "q13", number: "13", subPart: null, marks: 5, awarded: 4,
      text: "If dead space is 0.15 L per breath, calculate the alveolar ventilation per minute. Show working.",
      feedback: "Correct method — (0.5 − 0.15) × 12 = 4.2 L/min; a small rounding slip in the final value.",
      answer: answer("13", 0.92,
        "Numeric working ((0.5 − 0.15) × 12 = 4.2 L/min) matches this question's given values; handwritten label '13' agrees.",
        "Alveolar ventilation = (0.5 − 0.15) × 12 = 4.2 L/min.",
        region(7, LOWER, "13", "Alveolar ventilation = (0.5 − 0.15) × 12 = 4.2 L/min.")) },
  ],
  unmatched: [
    { answerId: "u1", confidence: 0.42,
      detectedNumber: "1",
      conflictWith: "q3",
      reason: "Region labelled 'Q1' with photosynthesis content — semantically identical to the answer already mapped to Q3 (page 1). Possible duplicate or re-attempt rather than a new answer.",
      transcription: "Photosynthesis is the process used by green plants … (repeated attempt of the answer mapped to Q3)",
      region: region(8, UPPER, "1", "Photosynthesis is the process used by green plants … (repeat)") },
  ],
};

// Stamp each region with the question its content maps to. The viewer asserts
// region.semanticQuestionId === question.id before rendering a highlight.
EXTRACTION_FALLBACK.questions.forEach((q) => {
  (q.answer?.regions ?? []).forEach((r) => {
    r.semanticQuestionId = q.id;
  });
});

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

// "Class_10_biology_unit_test.pdf" -> "Class 10 Biology Unit Test"
export function titleFromFilename(name, fallback = "Assessment") {
  if (!name) return fallback;
  const base = name.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim();
  if (!base) return fallback;
  return base.replace(/\b\w/g, (c) => c.toUpperCase());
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
