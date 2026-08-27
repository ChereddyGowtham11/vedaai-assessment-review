import axios from "axios";

// A localhost backend URL only makes sense when the app itself is served from
// localhost; on any deployed origin fall through to the serverless AI path.
const BASE = (() => {
  const b = process.env.REACT_APP_BACKEND_URL || "";
  const local = typeof window !== "undefined" && ["localhost", "127.0.0.1"].includes(window.location.hostname);
  if (/localhost|127\.0\.0\.1/.test(b) && !local) return "";
  return b;
})();
const api = axios.create({ baseURL: `${BASE}/api`, timeout: 120000 });

export const hasDedicatedBackend = Boolean(BASE);

export async function uploadAssessment(questionFile, answerFile) {
  const fd = new FormData();
  fd.append("question_paper", questionFile);
  fd.append("answer_sheet", answerFile);
  const { data } = await api.post("/assessments", fd);
  return data;
}

export async function runExtraction(assessmentId) {
  const { data } = await api.post(`/assessments/${assessmentId}/extract`);
  return data;
}

// Deployed (no dedicated backend): submit a background AI job with the
// question paper plus rasterized answer-sheet page images, then poll for the
// Gemini result. Background execution avoids serverless timeout limits.
import { rasterizeForAI } from "@/lib/sheetPages";

const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function extractViaFunction(files) {
  const jobId = crypto.randomUUID();
  const payload = {
    jobId,
    questionPaper: {
      name: files.question.name,
      mime: files.question.file.type || "application/pdf",
      data: await fileToBase64(files.question.file),
    },
    answerSheetPages: await rasterizeForAI(files.answer.file),
  };
  await axios.post("/api/extract-jobs", payload, { timeout: 60000 });

  const deadline = Date.now() + 150000;
  while (Date.now() < deadline) {
    await sleep(3000);
    const { data } = await axios.get(`/api/extract-status`, { params: { id: jobId }, timeout: 15000 });
    if (data.status === "done") return data.extraction;
    if (data.status === "error") throw new Error(data.error || "extraction failed");
  }
  throw new Error("extraction timed out");
}
