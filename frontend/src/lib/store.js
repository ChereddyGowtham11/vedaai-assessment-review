import { createContext, useContext, useMemo, useState, useCallback } from "react";

const Ctx = createContext(null);

export function AssessmentProvider({ children }) {
  // files.question / files.answer: { file, name, sizeBytes, pages }
  const [files, setFiles] = useState({ question: null, answer: null });
  const [assessment, setAssessment] = useState(null); // backend doc incl. extraction
  const [selectedQuestionId, setSelectedQuestionId] = useState(null);

  const setFile = useCallback((slot, value) => {
    setFiles((f) => ({ ...f, [slot]: value }));
  }, []);

  const reset = useCallback(() => {
    setFiles({ question: null, answer: null });
    setAssessment(null);
    setSelectedQuestionId(null);
  }, []);

  const patchQuestion = useCallback((qid, patcher) => {
    setAssessment((a) => {
      if (!a?.extraction) return a;
      const questions = a.extraction.questions.map((q) => (q.id === qid ? patcher(q) : q));
      return { ...a, extraction: { ...a.extraction, questions } };
    });
  }, []);

  // Teacher accepts a low-confidence mapping as correct.
  const approveMapping = useCallback(
    (qid) => patchQuestion(qid, (q) => (q.answer ? { ...q, answer: { ...q.answer, approved: true } } : q)),
    [patchQuestion]
  );

  // Teacher rejects the detected answer: question becomes unanswered.
  const markUnanswered = useCallback(
    (qid) => patchQuestion(qid, (q) => ({ ...q, answer: null, awarded: 0 })),
    [patchQuestion]
  );

  // Teacher assigns an unmatched answer to a question.
  const assignUnmatched = useCallback((answerId, qid) => {
    setAssessment((a) => {
      if (!a?.extraction) return a;
      const item = (a.extraction.unmatched || []).find((u) => u.answerId === answerId);
      if (!item) return a;
      const questions = a.extraction.questions.map((q) =>
        q.id === qid
          ? {
              ...q,
              answer: {
                detectedNumber: "manual",
                confidence: 0.99,
                approved: true,
                mappingReason: "Manually assigned by the teacher.",
                transcription: item.transcription,
                isMultiPage: false,
                regions: [item.region],
              },
            }
          : q
      );
      const unmatched = a.extraction.unmatched.filter((u) => u.answerId !== answerId);
      return { ...a, extraction: { ...a.extraction, questions, unmatched } };
    });
  }, []);

  const value = useMemo(
    () => ({
      files,
      setFile,
      assessment,
      setAssessment,
      selectedQuestionId,
      setSelectedQuestionId,
      approveMapping,
      markUnanswered,
      assignUnmatched,
      reset,
    }),
    [files, setFile, assessment, selectedQuestionId, approveMapping, markUnanswered, assignUnmatched, reset]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAssessment() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAssessment must be used inside <AssessmentProvider>");
  return v;
}
