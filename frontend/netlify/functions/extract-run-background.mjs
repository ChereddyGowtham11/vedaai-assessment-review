// Background AI extraction worker. Triggered by extract-submit with just a
// jobId; loads the parked payload from Netlify Blobs, runs Gemini, writes the
// result blob picked up by /api/extract-status. Background execution has no
// 10-second limit, so large multi-page documents extract reliably.
import { getStore } from "@netlify/blobs";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.6-flash";

const PROMPT = `You are an assessment-extraction engine. You receive a printed
question paper document followed by the student's handwritten answer-sheet
pages as images, in page order (page 1 first).

Return ONLY a JSON object with this exact shape (no markdown, no commentary):

{
  "subject": "<subject>",
  "pageCount": <number of answer-sheet pages>,
  "questions": [
    {
      "id": "q1",
      "number": "1",
      "subPart": null,
      "marks": <maximum marks>,
      "awarded": <marks you award>,
      "text": "<full question text>",
      "feedback": "<1-2 sentence grading feedback>",
      "answer": {
        "detectedNumber": "<handwritten label near the answer, or 'none'>",
        "confidence": <0..1>,
        "mappingReason": "<why this content maps to this question>",
        "transcription": "<transcribed answer text>",
        "isMultiPage": <true if regions span multiple pages>,
        "regions": [
          { "regionId": "<id>", "page": <1-based>, "x": <0..1>, "y": <0..1>,
            "w": <0..1>, "h": <0..1>,
            "questionLabelDetected": "<label or null>",
            "extractedText": "<text in this region>" }
        ]
      }
    }
  ],
  "unmatched": [
    { "answerId": "<id>", "confidence": <0..1>, "detectedNumber": "<label or null>",
      "conflictWith": "<question id if duplicate of a mapped answer, else null>",
      "reason": "<why unmapped>", "transcription": "<text>",
      "region": { "regionId": "<id>", "page": n, "x":0, "y":0, "w":0, "h":0 } }
  ]
}

Rules — follow all of them:
- Questions in exact printed order; labelled sub-parts are separate entries.
- MAPPING IS SEMANTIC-FIRST: content similarity > OCR text > diagram
  understanding > handwritten label > page position. If a label contradicts
  its content, trust the content and say so in mappingReason.
- Bounding boxes normalized 0-1 per page image, TIGHT around actual answer
  content; multiple regions for separated parts or multi-page answers.
- Unanswered questions: "answer": null and 0 awarded.
- Answers matching no question go to "unmatched"; duplicates of mapped answers
  get "conflictWith" set to the mapped question id.
- Use confidence < 0.7 for uncertain mappings (routed to review).`;

const clamp = (v) => Math.max(0, Math.min(1, Number(v) || 0));

function normalize(data) {
  let seq = 0;
  for (const q of data.questions ?? []) {
    q.subPart ??= null;
    q.feedback ??= "";
    const ans = q.answer;
    if (!ans || !ans.regions?.length) {
      q.answer = null;
      continue;
    }
    for (const r of ans.regions) {
      seq += 1;
      r.regionId ??= `r${seq}`;
      r.questionLabelDetected ??= null;
      r.extractedText ??= "";
      for (const k of ["x", "y", "w", "h"]) r[k] = clamp(r[k]);
      r.page = Math.max(1, Math.trunc(r.page || 1));
      r.semanticQuestionId = q.id;
    }
    ans.isMultiPage = new Set(ans.regions.map((r) => r.page)).size > 1;
    ans.confidence = clamp(ans.confidence ?? 0.5);
  }
  data.unmatched ??= [];
  for (const u of data.unmatched) {
    seq += 1;
    u.conflictWith ??= null;
    u.detectedNumber ??= null;
    const r = u.region ?? {};
    r.regionId ??= `r${seq}`;
    for (const k of ["x", "y", "w", "h"]) r[k] = clamp(r[k]);
    r.page = Math.max(1, Math.trunc(r.page || 1));
    u.region = r;
    u.confidence = clamp(u.confidence ?? 0.4);
  }
  const pages = [
    ...(data.questions ?? []).flatMap((q) => q.answer?.regions?.map((r) => r.page) ?? []),
    ...data.unmatched.map((u) => u.region.page),
  ];
  data.pageCount = Math.max(Math.trunc(data.pageCount || 1), ...(pages.length ? pages : [1]));
  return data;
}

export default async (req) => {
  const store = getStore("extractions");
  const jobs = getStore("extraction-jobs");
  let jobId = null;
  try {
    ({ jobId } = await req.json());
    if (!jobId) throw new Error("jobId required");
    const payload = await jobs.get(jobId, { type: "json" });
    if (!payload) throw new Error("job payload not found");
    const { questionPaper, answerSheetPages } = payload;
    if (!questionPaper?.data || !answerSheetPages?.length) {
      throw new Error("invalid payload");
    }
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      await store.setJSON(jobId, { status: "error", error: "GEMINI_API_KEY not configured" });
      return;
    }

    const parts = [
      { text: PROMPT },
      { inline_data: { mime_type: questionPaper.mime || "application/pdf", data: questionPaper.data } },
      ...answerSheetPages.map((p) => ({
        inline_data: { mime_type: p.mime || "image/jpeg", data: p.data },
      })),
    ];
    const body = {
      contents: [{ parts }],
      generationConfig: {
        temperature: 0,
        response_mime_type: "application/json",
        thinking_config: { thinking_level: "low" },
      },
    };

    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${key}`,
      { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }
    );
    if (!r.ok) throw new Error(`Gemini returned ${r.status}`);
    const j = await r.json();
    const text = j.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Empty model response");
    const extraction = normalize(JSON.parse(text));
    extraction.engine = MODEL;
    await store.setJSON(jobId, { status: "done", extraction });
    await jobs.delete(jobId);
  } catch (err) {
    if (jobId) {
      await store.setJSON(jobId, { status: "error", error: String(err?.message || err) });
      try { await jobs.delete(jobId); } catch {}
    }
  }
};
