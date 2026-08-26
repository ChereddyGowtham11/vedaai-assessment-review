import axios from "axios";

const BASE = process.env.REACT_APP_BACKEND_URL || "";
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

// Deployed (no dedicated backend): send both documents to the serverless AI
// function, which returns the extraction contract produced by Gemini.
const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

export async function extractViaFunction(files) {
  const payload = {
    questionPaper: {
      name: files.question.name,
      mime: files.question.file.type || "application/pdf",
      data: await fileToBase64(files.question.file),
    },
    answerSheet: {
      name: files.answer.name,
      mime: files.answer.file.type || "application/pdf",
      data: await fileToBase64(files.answer.file),
    },
  };
  const { data } = await axios.post("/api/extract", payload, { timeout: 120000 });
  return data.extraction;
}
