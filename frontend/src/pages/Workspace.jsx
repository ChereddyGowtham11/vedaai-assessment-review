import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleSlash,
  Minus,
  MinusCircle,
  Plus,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import AppShell from "@/components/Shell";
import { useAssessment } from "@/lib/store";
import { useUploadedSheetPages } from "@/lib/sheetPages";
import { scoreTone, questionStatus, confidenceLabel, computeSummary } from "@/data/assessment";

const SHEET_IMAGE = "/assets/answer-sheet.png";
const SHEET_RATIO = 1402 / 1122; // height / width of the scanned page
const ZOOM_MIN = 50;
const ZOOM_MAX = 150;
const ZOOM_STEP = 25;

const TONE_STYLES = {
  good: "bg-[#e4f3e4] text-[#2e7d32]",
  partial: "bg-[#fdf1df] text-[#c77414]",
  bad: "bg-[#fde7e7] text-[#d32f2f]",
};

function ScoreChip({ awarded, marks }) {
  const tone = scoreTone(awarded, marks);
  return (
    <span className={`px-2.5 py-1 rounded-lg text-[13px] font-bold tabular-nums ${TONE_STYLES[tone]}`}>
      {awarded}/{marks}
    </span>
  );
}

function StatusBadge({ status }) {
  if (status === "unanswered") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#f3f1ec] text-[#8d897f] text-[11.5px] font-bold">
        <MinusCircle className="w-3 h-3" /> Not answered
      </span>
    );
  }
  if (status === "review") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#fdf1df] text-[#c77414] text-[11.5px] font-bold">
        <TriangleAlert className="w-3 h-3" /> Review
      </span>
    );
  }
  return null;
}

function ConfidencePill({ confidence, approved }) {
  const label = approved ? "Approved" : confidenceLabel(confidence);
  const cls = approved
    ? "bg-[#e4f3e4] text-[#2e7d32]"
    : confidence >= 0.85
    ? "bg-[#e4f3e4] text-[#2e7d32]"
    : confidence >= 0.7
    ? "bg-[#fdf1df] text-[#c77414]"
    : "bg-[#fde7e7] text-[#d32f2f]";
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11.5px] font-bold ${cls}`}>
      {approved && <CheckCircle2 className="w-3 h-3" />}
      {label} {!approved && <span className="tabular-nums">{Math.round(confidence * 100)}%</span>}
    </span>
  );
}

function QuestionRow({ q, selected, expanded, onSelect, onToggle, onApprove, onMarkUnanswered, onGoRegion, rowRef }) {
  const status = questionStatus(q);
  return (
    <div
      ref={rowRef}
      data-testid={`question-row-${q.id}`}
      onClick={() => onSelect(q.id)}
      className={`rounded-2xl bg-white cursor-pointer transition-shadow ${
        selected ? "ring-2 ring-[#f4581c] shadow-[0_10px_25px_-18px_rgba(244,88,28,0.6)]" : "hover:shadow-sm"
      }`}
    >
      <div className="flex items-start gap-3 px-4 py-4">
        <div className="flex-none flex items-center gap-1.5 mt-0.5">
          <span
            className={`w-8 h-8 rounded-full grid place-items-center text-[13.5px] font-bold ${
              selected ? "bg-[#f4581c] text-white" : "bg-[#1c1c1c] text-white"
            }`}
          >
            {q.number}
          </span>
          {q.subPart && (
            <span className="w-7 h-7 rounded-full grid place-items-center text-[12.5px] font-bold bg-[#f3f1ec] text-[#55524b]">
              {q.subPart}.
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0 pt-1">
          <p className="text-[14px] leading-snug font-semibold text-[#1c1c1c]">{q.text}</p>
          {status !== "answered" && (
            <div className="mt-1.5">
              <StatusBadge status={status} />
            </div>
          )}
        </div>
        <div className="flex-none flex items-center gap-2 pt-0.5">
          <ScoreChip awarded={status === "unanswered" ? 0 : q.awarded} marks={q.marks} />
          <button
            type="button"
            aria-label={expanded ? "Collapse question details" : "Expand question details"}
            onClick={(e) => {
              e.stopPropagation();
              onToggle(q.id);
            }}
            className="w-8 h-8 rounded-full grid place-items-center text-[#55524b] hover:bg-[#f3f1ec]"
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-4 pb-4 space-y-2.5">
          {q.answer ? (
            <>
              <div className="rounded-xl border border-[#eceae4] bg-[#faf9f6] px-4 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[13.5px] font-bold text-[#1c1c1c]">Student Answer</div>
                  <div className="flex items-center gap-1.5">
                    <ConfidencePill confidence={q.answer.confidence} approved={q.answer.approved} />
                    {q.answer.isMultiPage && (
                      <span className="px-2 py-0.5 rounded-md bg-[#eef1fb] text-[#3d5bd9] text-[11.5px] font-bold">
                        Multi-page
                      </span>
                    )}
                  </div>
                </div>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#55524b]">{q.answer.transcription}</p>
                <div className="mt-2 flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-[11.5px] text-[#a5a199]">{q.answer.mappingReason}</p>
                  {q.answer.regions.length > 1 && (
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      {q.answer.regions.map((r, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => onGoRegion(q.id, i)}
                          className="h-7 px-2.5 rounded-md bg-white border border-[#eceae4] text-[11.5px] font-bold text-[#55524b] hover:border-[#f4581c] hover:text-[#f4581c]"
                        >
                          Page {r.page}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="rounded-xl border border-[#eceae4] bg-[#faf9f6] px-4 py-3.5">
                <div className="text-[13.5px] font-bold text-[#1c1c1c]">AI Feedback</div>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#55524b]">{q.feedback}</p>
              </div>
              {questionStatus(q) === "review" && (
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    data-testid={`approve-${q.id}`}
                    onClick={() => onApprove(q.id)}
                    className="h-9 px-3.5 rounded-full bg-[#1c1c1c] text-white text-[12.5px] font-bold inline-flex items-center gap-1.5 hover:bg-black"
                  >
                    <Check className="w-3.5 h-3.5" /> Approve mapping
                  </button>
                  <button
                    type="button"
                    onClick={() => onMarkUnanswered(q.id)}
                    className="h-9 px-3.5 rounded-full bg-white border border-[#e3e0d9] text-[12.5px] font-bold text-[#55524b] inline-flex items-center gap-1.5 hover:border-[#d32f2f] hover:text-[#d32f2f]"
                  >
                    <CircleSlash className="w-3.5 h-3.5" /> Mark unanswered
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-xl border border-[#eceae4] bg-[#faf9f6] px-4 py-3.5">
              <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#8d897f]">
                <MinusCircle className="w-4 h-4" /> Not answered
              </div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#55524b]">{q.feedback}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function UnmatchedCard({ item, questions, onAssign, onDismissConflict }) {
  const [target, setTarget] = useState("");
  const conflictQ = item.conflictWith ? questions.find((q) => q.id === item.conflictWith) : null;
  return (
    <div className="rounded-2xl bg-white border-2 border-dashed border-[#e8c9a8] px-4 py-4" data-testid={`unmatched-${item.answerId}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[#c77414]">
          <TriangleAlert className="w-4 h-4" />
          {conflictQ ? "Possible Duplicate" : "Unmatched Answer"}
          <span className="text-[#a5a199] font-semibold">· Page {item.region.page}</span>
        </div>
        <ConfidencePill confidence={item.confidence} />
      </div>
      {conflictQ && (
        <div className="mt-2.5 rounded-xl bg-[#fdf1df] px-3.5 py-2.5 text-[12.5px] text-[#8a5a10]" data-testid={`conflict-${item.answerId}`}>
          <span className="font-bold">
            Detected: Q{conflictQ.number}
            {conflictQ.subPart ? `(${conflictQ.subPart})` : ""}
          </span>{" "}
          — already mapped on page {conflictQ.answer?.regions?.[0]?.page ?? "?"}. Decide whether this is a
          duplicate attempt or a separate answer.
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              data-testid={`map-conflict-${item.answerId}`}
              onClick={() => onAssign(item.answerId, conflictQ.id)}
              className="h-8 px-3 rounded-full bg-[#1c1c1c] text-white text-[12px] font-bold hover:bg-black"
            >
              Map to Q{conflictQ.number}
              {conflictQ.subPart ? `(${conflictQ.subPart})` : ""}
            </button>
            <button
              type="button"
              data-testid={`keep-unmatched-${item.answerId}`}
              onClick={() => onDismissConflict(item.answerId)}
              className="h-8 px-3 rounded-full bg-white border border-[#e3cba4] text-[12px] font-bold text-[#8a5a10] hover:border-[#c77414]"
            >
              Keep as unmatched
            </button>
          </div>
        </div>
      )}
      <p className="mt-2 text-[13px] leading-relaxed text-[#55524b]">{item.transcription}</p>
      <p className="mt-1 text-[11.5px] text-[#a5a199]">{item.reason}</p>
      <div className="mt-3 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
        <select
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          aria-label="Assign unmatched answer to a question"
          className="h-9 flex-1 rounded-lg border border-[#e3e0d9] bg-white px-2.5 text-[12.5px] font-semibold text-[#55524b] focus:outline-none focus:border-[#f4581c]"
        >
          <option value="">Assign to question…</option>
          {questions.map((q) => (
            <option key={q.id} value={q.id}>
              Q{q.number}
              {q.subPart ? `(${q.subPart})` : ""} — {q.text.slice(0, 46)}…
            </option>
          ))}
        </select>
        <button
          type="button"
          data-testid={`assign-${item.answerId}`}
          disabled={!target}
          onClick={() => onAssign(item.answerId, target)}
          className={`h-9 px-3.5 rounded-full text-[12.5px] font-bold ${
            target ? "bg-[#1c1c1c] text-white hover:bg-black" : "bg-[#eceae4] text-[#a5a199] cursor-not-allowed"
          }`}
        >
          Assign
        </button>
      </div>
    </div>
  );
}

export default function Workspace() {
  const nav = useNavigate();
  const {
    assessment,
    files,
    selectedQuestionId,
    setSelectedQuestionId,
    approveMapping,
    markUnanswered,
    assignUnmatched,
    dismissConflict,
  } = useAssessment();
  const [expanded, setExpanded] = useState(() => new Set());
  const [zoom, setZoom] = useState(100);
  const [currentPage, setCurrentPage] = useState(1);
  const [filter, setFilter] = useState("all"); // all|answered|unanswered|review|unmatched
  const [mobileTab, setMobileTab] = useState("questions"); // questions|sheet (below lg)

  const viewerRef = useRef(null);
  const pageRefs = useRef({});
  const rowRefs = useRef({});
  const regionRefs = useRef({});

  const extraction = assessment?.extraction;
  const questions = useMemo(() => extraction?.questions ?? [], [extraction]);
  const unmatched = useMemo(() => extraction?.unmatched ?? [], [extraction]);

  // With a real AI extraction, render the teacher's actual uploaded answer
  // sheet; the bundled scan is only for the simulated demo (whose coordinates
  // reference that scan).
  const realEngine = !!extraction?.engine && extraction.engine !== "simulated";
  const uploadedPages = useUploadedSheetPages(files.answer?.file, realEngine);
  const pageCount = uploadedPages?.length ?? extraction?.pageCount ?? 0;
  const pages = useMemo(() => Array.from({ length: pageCount }, (_, i) => i + 1), [pageCount]);
  const summary = useMemo(() => computeSummary(extraction), [extraction]);

  const visibleQuestions = useMemo(() => {
    if (filter === "all") return questions;
    if (filter === "unmatched") return [];
    return questions.filter((q) => questionStatus(q) === filter);
  }, [questions, filter]);

  const regionsByPage = useMemo(() => {
    const map = {};
    questions.forEach((q) => {
      (q.answer?.regions ?? []).forEach((r, idx) => {
        (map[r.page] ||= []).push({ q, region: r, idx });
      });
    });
    unmatched.forEach((u) => {
      (map[u.region.page] ||= []).push({ unmatchedItem: u, region: u.region, idx: 0 });
    });
    return map;
  }, [questions, unmatched]);

  useEffect(() => {
    if (!assessment) nav("/", { replace: true });
  }, [assessment, nav]);

  const allExpanded = expanded.size === questions.length && questions.length > 0;

  const toggleExpand = useCallback((id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const goToRegion = useCallback((qid, idx = 0) => {
    regionRefs.current[`${qid}-${idx}`]?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  const selectQuestion = useCallback(
    (id, { scrollList = false } = {}) => {
      setSelectedQuestionId(id);
      setExpanded((prev) => new Set(prev).add(id));
      const q = questions.find((x) => x.id === id);
      if (q?.answer?.regions?.length) goToRegion(id, 0);
      if (scrollList) rowRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "center" });

      // Debug validation mode: log the full mapping evidence for the selected
      // question. Enable with localStorage.setItem('veda_debug', '1').
      if (process.env.NODE_ENV === "development" || localStorage.getItem("veda_debug") === "1") {
        // eslint-disable-next-line no-console
        console.table(
          (q?.answer?.regions ?? []).map((r) => ({
            questionId: q.id,
            questionText: q.text.slice(0, 60),
            detectedLabel: r.questionLabelDetected ?? q.answer.detectedNumber,
            semanticMapping: r.semanticQuestionId ?? q.id,
            confidence: q.answer.confidence,
            page: r.page,
            box: `x${r.x} y${r.y} w${r.w} h${r.h}`,
            reason: q.answer.mappingReason.slice(0, 80),
          }))
        );
      }
    },
    [questions, setSelectedQuestionId, goToRegion]
  );

  // Keyboard navigation: arrow keys move the selection through the questions.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      e.preventDefault();
      const list = visibleQuestions;
      const i = list.findIndex((q) => q.id === selectedQuestionId);
      const next = e.key === "ArrowDown" ? Math.min(i + 1, list.length - 1) : Math.max(i - 1, 0);
      const q = list[next === -1 ? 0 : next];
      if (q) selectQuestion(q.id, { scrollList: true });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visibleQuestions, selectedQuestionId, selectQuestion]);

  const goToPage = useCallback((n) => {
    const el = pageRefs.current[n];
    const viewer = viewerRef.current;
    if (el && viewer) viewer.scrollTo({ top: el.offsetTop - 12, behavior: "smooth" });
  }, []);

  const onViewerScroll = useCallback(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const probe = viewer.scrollTop + viewer.clientHeight / 3;
    let page = 1;
    Object.entries(pageRefs.current).forEach(([n, el]) => {
      if (el && el.offsetTop <= probe) page = Math.max(page, Number(n));
    });
    setCurrentPage(page);
  }, []);

  if (!assessment) return null;

  const pageWidth = Math.round(660 * (zoom / 100));

  return (
    <AppShell collapsed>
      <div className="h-full flex flex-col gap-2 min-h-0">
        {/* Below lg: switch between the two panels instead of shrinking them */}
        <div className="lg:hidden flex-none flex rounded-xl bg-white p-1 gap-1 shadow-sm">
          {[
            ["questions", "Questions"],
            ["sheet", "Answer Sheet"],
          ].map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setMobileTab(tab)}
              className={`flex-1 h-9 rounded-lg text-[13px] font-bold transition-colors ${
                mobileTab === tab ? "bg-[#1c1c1c] text-white" : "text-[#8d897f] hover:bg-[#f5f3ef]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0 flex gap-3">
        {/* Left: extracted questions */}
        <section
          className={`${
            mobileTab === "questions" ? "flex" : "hidden"
          } lg:flex w-full lg:w-[46%] lg:min-w-[420px] rounded-2xl bg-[#f0eeea] flex-col min-h-0 shadow-[0_10px_30px_-18px_rgba(0,0,0,0.2)]`}
        >
          <div className="flex-none px-5 pt-4 pb-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[15.5px] font-bold">
                Extracted <u className="decoration-2 underline-offset-2">Q</u>uestions{" "}
                <span className="font-semibold text-[#55524b]">(from question paper)</span>
              </h2>
              <button
                type="button"
                data-testid="expand-all"
                onClick={() => setExpanded(allExpanded ? new Set() : new Set(questions.map((q) => q.id)))}
                className="h-9 px-4 rounded-full bg-white text-[13.5px] font-semibold text-[#1c1c1c] shadow-sm hover:shadow transition-shadow"
              >
                {allExpanded ? "Collapse All" : "Expand All"}
              </button>
            </div>
            {/* Summary chips double as status filters */}
            <div className="mt-2.5 flex items-center gap-2 flex-wrap text-[12px] font-bold" data-testid="summary-bar">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`px-2.5 py-1 rounded-lg bg-[#1c1c1c] text-white tabular-nums transition-shadow ${
                  filter === "all" ? "ring-2 ring-[#1c1c1c]/25" : "hover:ring-2 hover:ring-[#1c1c1c]/15"
                }`}
              >
                Score {summary.obtained}/{summary.total} · {summary.pct}%
              </button>
              <button
                type="button"
                data-testid="filter-answered"
                onClick={() => setFilter(filter === "answered" ? "all" : "answered")}
                aria-pressed={filter === "answered"}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#e4f3e4] text-[#2e7d32] transition-shadow ${
                  filter === "answered" ? "ring-2 ring-[#2e7d32]/40" : "hover:ring-2 hover:ring-[#2e7d32]/20"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> {summary.answered} Answered
              </button>
              <button
                type="button"
                data-testid="filter-unanswered"
                onClick={() => setFilter(filter === "unanswered" ? "all" : "unanswered")}
                aria-pressed={filter === "unanswered"}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f3f1ec] text-[#8d897f] transition-shadow ${
                  filter === "unanswered" ? "ring-2 ring-[#8d897f]/40" : "hover:ring-2 hover:ring-[#8d897f]/20"
                }`}
              >
                <MinusCircle className="w-3.5 h-3.5" /> {summary.unanswered} Unanswered
              </button>
              {summary.review > 0 && (
                <button
                  type="button"
                  data-testid="filter-review"
                  onClick={() => setFilter(filter === "review" ? "all" : "review")}
                  aria-pressed={filter === "review"}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#fdf1df] text-[#c77414] transition-shadow ${
                    filter === "review" ? "ring-2 ring-[#c77414]/40" : "hover:ring-2 hover:ring-[#c77414]/20"
                  }`}
                >
                  <TriangleAlert className="w-3.5 h-3.5" /> {summary.review} Review
                </button>
              )}
              {summary.unmatched > 0 && (
                <button
                  type="button"
                  data-testid="filter-unmatched"
                  onClick={() => setFilter(filter === "unmatched" ? "all" : "unmatched")}
                  aria-pressed={filter === "unmatched"}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#fde7e7] text-[#d32f2f] transition-shadow ${
                    filter === "unmatched" ? "ring-2 ring-[#d32f2f]/40" : "hover:ring-2 hover:ring-[#d32f2f]/20"
                  }`}
                >
                  <CircleSlash className="w-3.5 h-3.5" /> {summary.unmatched} Unmatched
                </button>
              )}
              <span className="px-2 py-1 rounded-lg bg-[#eef1fb] text-[#3d5bd9]">
                {extraction?.engine === "simulated" || !extraction?.engine ? "Simulated AI" : "Gemini AI"}
              </span>
            </div>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 pb-4 space-y-2.5">
            {visibleQuestions.length === 0 && filter !== "unmatched" && (
              <div className="py-10 text-center text-[13px] font-semibold text-[#a5a199]">
                No questions match this filter.
              </div>
            )}
            {visibleQuestions.map((q) => (
              <QuestionRow
                key={q.id}
                q={q}
                selected={selectedQuestionId === q.id}
                expanded={expanded.has(q.id)}
                onSelect={(id) => selectQuestion(id)}
                onToggle={toggleExpand}
                onApprove={(id) => {
                  approveMapping(id);
                  toast.success("Mapping approved");
                }}
                onMarkUnanswered={(id) => {
                  markUnanswered(id);
                  toast.success("Marked as unanswered");
                }}
                onGoRegion={goToRegion}
                rowRef={(el) => (rowRefs.current[q.id] = el)}
              />
            ))}

            {unmatched.length > 0 && (filter === "all" || filter === "unmatched") && (
              <div className="pt-2 space-y-2.5">
                <div className="px-1 text-[13px] font-bold text-[#8d897f] uppercase tracking-wide">
                  Unmatched Answers ({unmatched.length})
                </div>
                {unmatched.map((u) => (
                  <UnmatchedCard
                    key={u.answerId}
                    item={u}
                    questions={questions}
                    onAssign={(aid, qid) => {
                      assignUnmatched(aid, qid);
                      toast.success("Answer assigned");
                      selectQuestion(qid, { scrollList: true });
                    }}
                    onDismissConflict={(aid) => {
                      dismissConflict(aid);
                      toast.success("Kept as unmatched");
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: answer sheet viewer */}
        <section
          className={`${
            mobileTab === "sheet" ? "flex" : "hidden"
          } lg:flex flex-1 rounded-2xl overflow-hidden flex-col min-h-0 bg-[#3d3b38] shadow-[0_10px_30px_-18px_rgba(0,0,0,0.4)]`}
        >
          <div className="flex-none h-[58px] bg-[#242320] flex items-center px-5 gap-3">
            <h2 className="text-[15px] font-bold text-white">Answer Sheet</h2>
            <div className="ml-auto flex items-center gap-2.5">
              <div className="h-9 rounded-lg bg-[#3d3b38] flex items-center text-white">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setZoom((z) => Math.max(ZOOM_MIN, z - ZOOM_STEP))}
                  className="w-9 h-9 grid place-items-center hover:bg-white/10 rounded-l-lg"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-14 text-center text-[13px] font-semibold tabular-nums">{zoom}%</span>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setZoom((z) => Math.min(ZOOM_MAX, z + ZOOM_STEP))}
                  className="w-9 h-9 grid place-items-center hover:bg-white/10 rounded-r-lg"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <div className="h-9 rounded-lg bg-[#3d3b38] flex items-center text-white">
                <button
                  type="button"
                  aria-label="Previous page"
                  onClick={() => goToPage(Math.max(1, currentPage - 1))}
                  className="w-9 h-9 grid place-items-center hover:bg-white/10 rounded-l-lg"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-1 text-[13px] font-semibold whitespace-nowrap tabular-nums" data-testid="page-indicator">
                  Page {currentPage} of {pageCount}
                </span>
                <button
                  type="button"
                  aria-label="Next page"
                  onClick={() => goToPage(Math.min(pageCount, currentPage + 1))}
                  className="w-9 h-9 grid place-items-center hover:bg-white/10 rounded-r-lg"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div ref={viewerRef} onScroll={onViewerScroll} className="flex-1 min-h-0 overflow-auto px-6 py-4">
            <div className="flex flex-col items-center gap-4">
              {pages.map((n) => (
                <div
                  key={n}
                  ref={(el) => (pageRefs.current[n] = el)}
                  className="relative flex-none bg-white shadow-xl"
                  style={{
                    width: pageWidth,
                    height: Math.round(pageWidth * (uploadedPages?.[n - 1]?.ratio ?? SHEET_RATIO)),
                  }}
                >
                  <img
                    src={uploadedPages?.[n - 1]?.url ?? SHEET_IMAGE}
                    alt={`Answer sheet page ${n}`}
                    className="absolute inset-0 w-full h-full object-cover select-none"
                    draggable={false}
                  />
                  {(regionsByPage[n] || []).map(({ q, unmatchedItem, region: r, idx }) => {
                    if (unmatchedItem) {
                      return (
                        <div
                          key={`u-${unmatchedItem.answerId}`}
                          className="absolute rounded-lg"
                          style={{
                            left: `${r.x * 100}%`,
                            top: `${r.y * 100}%`,
                            width: `${r.w * 100}%`,
                            height: `${r.h * 100}%`,
                            border: "3px dashed #c77414",
                            background: "rgba(199,116,20,0.05)",
                          }}
                        >
                          <span className="absolute -top-[26px] left-[-3px] px-2.5 py-0.5 rounded-t-md rounded-br-md text-[12.5px] font-bold text-white bg-[#c77414]">
                            Unmatched
                          </span>
                        </div>
                      );
                    }
                    // Assertion: a highlight is only rendered for the question
                    // its content semantically maps to — never by label alone.
                    if (r.semanticQuestionId && r.semanticQuestionId !== q.id) return null;
                    const active = selectedQuestionId === q.id;
                    const status = questionStatus(q);
                    // Status colours: green = fully correct, orange = partial or
                    // needs-review, selection always highlights in brand orange.
                    const statusColor =
                      status === "review" || q.awarded < q.marks ? "#e8912d" : "#3fa14a";
                    const color = active ? "#f4581c" : statusColor;
                    const label = `Q${q.number}${q.subPart ? `(${q.subPart})` : ""} · ${q.awarded}/${q.marks}${
                      q.answer.regions.length > 1 ? ` · ${idx + 1}/${q.answer.regions.length}` : ""
                    }`;
                    return (
                      <div
                        key={`${q.id}-${idx}`}
                        ref={(el) => (regionRefs.current[`${q.id}-${idx}`] = el)}
                        data-testid={`region-${q.id}-${idx}`}
                        onClick={() => selectQuestion(q.id, { scrollList: true })}
                        title={`Q${q.number}${q.subPart ? `(${q.subPart})` : ""} — ${q.awarded}/${q.marks}`}
                        className="absolute rounded-lg cursor-pointer transition-all hover:brightness-110"
                        style={{
                          left: `${r.x * 100}%`,
                          top: `${r.y * 100}%`,
                          width: `${r.w * 100}%`,
                          height: `${r.h * 100}%`,
                          border: `3px solid ${color}`,
                          boxShadow: active ? "0 0 0 4px rgba(244,88,28,0.25)" : "none",
                          background: active
                            ? "rgba(244,88,28,0.06)"
                            : statusColor === "#e8912d"
                            ? "rgba(232,145,45,0.05)"
                            : "rgba(63,161,74,0.04)",
                        }}
                      >
                        <span
                          className="absolute -top-[26px] left-[-3px] px-2.5 py-0.5 rounded-t-md rounded-br-md text-[12.5px] font-bold text-white whitespace-nowrap"
                          style={{ background: color }}
                        >
                          {label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>
        </div>
      </div>
    </AppShell>
  );
}
