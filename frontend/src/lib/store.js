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

  // Teacher assigns an unmatched answer to a question. If the question already
  // has an answer (duplicate/conflict case), the region is merged in as an
  // additional region instead of replacing the existing mapping.
  const assignUnmatched = useCallback((answerId, qid) => {
    setAssessment((a) => {
      if (!a?.extraction) return a;
      const item = (a.extraction.unmatched || []).find((u) => u.answerId === answerId);
      if (!item) return a;
      const questions = a.extraction.questions.map((q) => {
        if (q.id !== qid) return q;
        if (q.answer) {
          const regions = [...q.answer.regions, { ...item.region, semanticQuestionId: q.id }];
          return {
            ...q,
            answer: {
              ...q.answer,
              regions,
              isMultiPage: new Set(regions.map((r) => r.page)).size > 1,
              mappingReason: `${q.answer.mappingReason} Duplicate region on page ${item.region.page} merged in by the teacher.`,
            },
          };
        }
        return {
          ...q,
          answer: {
            detectedNumber: "manual",
            confidence: 0.99,
            approved: true,
            mappingReason: "Manually assigned by the teacher.",
            transcription: item.transcription,
            isMultiPage: false,
            regions: [{ ...item.region, semanticQuestionId: qid }],
          },
        };
      });
      const unmatched = a.extraction.unmatched.filter((u) => u.answerId !== answerId);
      return { ...a, extraction: { ...a.extraction, questions, unmatched } };
    });
  }, []);

  // Teacher decides a flagged possible-duplicate really is just unmatched.
  const dismissConflict = useCallback((answerId) => {
    setAssessment((a) => {
      if (!a?.extraction) return a;
      const unmatched = (a.extraction.unmatched || []).map((u) =>
        u.answerId === answerId
          ? { ...u, conflictWith: null, reason: "Kept as unmatched by the teacher — not counted as a duplicate." }
          : u
      );
      return { ...a, extraction: { ...a.extraction, unmatched } };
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
      dismissConflict,
      reset,
    }),
    [files, setFile, assessment, selectedQuestionId, approveMapping, markUnanswered, assignUnmatched, dismissConflict, reset]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAssessment() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAssessment must be used inside <AssessmentProvider>");
  return v;
}
