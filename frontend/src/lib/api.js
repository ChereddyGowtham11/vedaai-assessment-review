import axios from "axios";

const BASE = process.env.REACT_APP_BACKEND_URL || "";
const api = axios.create({ baseURL: `${BASE}/api`, timeout: 30000 });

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
