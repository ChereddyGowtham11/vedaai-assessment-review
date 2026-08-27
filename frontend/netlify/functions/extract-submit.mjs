// Accepts the extraction payload (question paper + rasterized answer-sheet
// pages, up to the ~6MB sync-function body limit), parks it in Netlify Blobs,
// and triggers the background worker with just the job id (background
// invocations only accept small bodies).
import { getStore } from "@netlify/blobs";

export default async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!process.env.GEMINI_API_KEY) {
    return Response.json({ error: "GEMINI_API_KEY not configured" }, { status: 503 });
  }

  let payload;
  try {
    payload = await req.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }
  const { jobId, questionPaper, answerSheetPages } = payload ?? {};
  if (!jobId || !questionPaper?.data || !answerSheetPages?.length) {
    return Response.json({ error: "jobId and both documents are required" }, { status: 400 });
  }

  const jobs = getStore("extraction-jobs");
  await jobs.setJSON(jobId, { questionPaper, answerSheetPages });

  const origin = new URL(req.url).origin;
  const r = await fetch(`${origin}/.netlify/functions/extract-run-background`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jobId }),
  });
  if (r.status !== 202) {
    return Response.json({ error: `Could not start job (${r.status})` }, { status: 502 });
  }
  return Response.json({ jobId, status: "accepted" }, { status: 202 });
};

export const config = { path: "/api/extract-jobs" };
