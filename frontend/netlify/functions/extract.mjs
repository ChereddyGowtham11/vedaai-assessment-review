// Serverless AI extraction for the deployed site. Receives the two documents
// as base64, sends them to Gemini, returns the extraction contract. Returns
// 503 when GEMINI_API_KEY is not configured — the frontend then falls back to
// the bundled simulated extraction, so the product always works.

const MODEL = process.env.GEMINI_MODEL || "gemini-3.6-flash";

const PROMPT = `You are an assessment-extraction engine. You receive two documents:
(1) a printed question paper, (2) a student's handwritten answer sheet.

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
- Bounding boxes normalized 0-1 per page, TIGHT around actual answer content;
  multiple regions for separated parts or multi-page answers.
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
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return Response.json({ error: "GEMINI_API_KEY not configured" }, { status: 503 });
  }

  let payload;
  try {
    payload = await req.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }
  const { questionPaper, answerSheet } = payload ?? {};
  if (!questionPaper?.data || !answerSheet?.data) {
    return Response.json({ error: "Both documents are required" }, { status: 400 });
  }

  const body = {
    contents: [{
      parts: [
        { text: PROMPT },
        { inline_data: { mime_type: questionPaper.mime || "application/pdf", data: questionPaper.data } },
        { inline_data: { mime_type: answerSheet.mime || "application/pdf", data: answerSheet.data } },
      ],
    }],
    generationConfig: {
      temperature: 0,
      response_mime_type: "application/json",
      thinking_config: { thinking_level: "low" },
    },
  };

  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${key}`,
      { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }
    );
    if (!r.ok) {
      return Response.json({ error: `Gemini returned ${r.status}` }, { status: 502 });
    }
    const j = await r.json();
    const text = j.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return Response.json({ error: "Empty model response" }, { status: 502 });
    const extraction = normalize(JSON.parse(text));
    extraction.engine = MODEL;
    return Response.json({ extraction });
  } catch (err) {
    return Response.json({ error: "Extraction failed" }, { status: 502 });
  }
};

export const config = { path: "/api/extract" };
