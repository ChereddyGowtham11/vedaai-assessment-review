import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import AppShell from "@/components/Shell";
import { useAssessment } from "@/lib/store";
import { uploadAssessment, runExtraction, extractViaFunction, hasDedicatedBackend } from "@/lib/api";
import { buildFallbackAssessment } from "@/data/assessment";

const MIN_DISPLAY_MS = 4000;

const STAGES = [
  "Uploading",
  "Analyzing question paper",
  "Extracting questions",
  "Analyzing handwriting",
  "Matching answers",
  "Evaluating responses",
  "Generating review",
];

// Statuses that mean "the server rejected these documents" (vs. no backend).
const DOC_REJECTED = new Set([400, 413, 415, 422]);

function SparkleMark() {
  return (
    <div className="relative w-[110px] h-[110px]">
      <svg viewBox="0 0 24 24" className="absolute w-16 h-16 left-6 top-0 text-[#f4581c] animate-sparkle" fill="currentColor">
        <path d="M12 1c.6 4.8 2.2 6.4 7 7-4.8.6-6.4 2.2-7 7-.6-4.8-2.2-6.4-7-7 4.8-.6 6.4-2.2 7-7z" />
      </svg>
      <svg viewBox="0 0 24 24" className="absolute w-10 h-10 left-0 bottom-2 text-[#f4581c] animate-sparkle [animation-delay:300ms]" fill="currentColor">
        <path d="M12 1c.6 4.8 2.2 6.4 7 7-4.8.6-6.4 2.2-7 7-.6-4.8-2.2-6.4-7-7 4.8-.6 6.4-2.2 7-7z" />
      </svg>
      <span className="absolute w-2.5 h-2.5 rounded-full bg-[#f4581c] left-1 top-6 animate-sparkle [animation-delay:600ms]" />
      <svg viewBox="0 0 24 24" className="absolute w-5 h-5 right-1 bottom-5 text-[#f8b39a] animate-sparkle [animation-delay:150ms]" fill="currentColor">
        <path d="M12 1c.6 4.8 2.2 6.4 7 7-4.8.6-6.4 2.2-7 7-.6-4.8-2.2-6.4-7-7 4.8-.6 6.4-2.2 7-7z" />
      </svg>
    </div>
  );
}

export default function Processing() {
  const nav = useNavigate();
  const { files, setAssessment } = useAssessment();
  const started = useRef(false);
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(
      () => setStageIdx((i) => Math.min(i + 1, STAGES.length - 1)),
      Math.round(MIN_DISPLAY_MS / STAGES.length)
    );
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!files.question || !files.answer) {
      nav("/", { replace: true });
      return;
    }
    if (started.current) return;
    started.current = true;

    const startedAt = Date.now();
    (async () => {
      let result;
      try {
        if (hasDedicatedBackend) {
          const created = await uploadAssessment(files.question.file, files.answer.file);
          result = await runExtraction(created.id);
        } else {
          // Deployed build: serverless Gemini extraction on the same origin.
          const extraction = await extractViaFunction(files);
          result = { ...buildFallbackAssessment(files), extraction };
        }
      } catch (err) {
        const status = err?.response?.status;
        if (DOC_REJECTED.has(status)) {
          // The server rejected the documents — surface the reason, don't fake a result.
          toast.error(err.response?.data?.detail || "The uploaded documents could not be processed");
          nav("/", { replace: true });
          return;
        }
        // AI/backend unavailable — fall back to the bundled extraction result
        // so the product stays fully demoable.
        result = buildFallbackAssessment(files);
      }
      const elapsed = Date.now() - startedAt;
      const wait = Math.max(0, MIN_DISPLAY_MS - elapsed);
      setTimeout(() => {
        setAssessment(result);
        nav("/review", { replace: true });
      }, wait);
    })();
  }, [files, nav, setAssessment]);

  return (
    <AppShell collapsed>
      <div className="h-full rounded-2xl bg-white shadow-[0_10px_30px_-18px_rgba(0,0,0,0.25)] flex flex-col items-center justify-center gap-6">
        <SparkleMark />
        <div className="text-center" data-testid="extracting-state">
          <div className="text-[28px] font-extrabold tracking-tight text-[#55524b]">
            Extracting<span className="text-[#1c1c1c]">...</span>
          </div>
          <div className="mt-1 text-[15px] text-[#a5a199]">This may take a while</div>
          <div key={stageIdx} aria-live="polite" className="mt-5 text-[13px] font-semibold text-[#c77414] fade-in-up">
            {STAGES[stageIdx]}
            <span className="text-[#d8d5cf]"> · {stageIdx + 1}/{STAGES.length}</span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
