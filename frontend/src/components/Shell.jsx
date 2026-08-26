import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  ChevronDown,
  ChevronsRight,
  ClipboardList,
  HelpCircle,
  PanelLeft,
  Settings,
  Sparkles,
  Users,
} from "lucide-react";
import { useAssessment } from "@/lib/store";
import { titleFromFilename } from "@/data/assessment";

export const NAV_ITEMS = [
  { icon: ClipboardList, label: "Exams", slug: "exams" },
  { icon: Sparkles, label: "AI Review", slug: "ai-review" },
  { icon: BookOpen, label: "Question Bank", slug: "question-bank" },
  { icon: Users, label: "Students", slug: "students" },
  { icon: BarChart3, label: "Reports", slug: "reports" },
];

// Which sidebar item is active for the current route. The assessment flow
// (/, /processing, /review) lives under "Exams"; other sections are
// placeholder pages at /section/<slug>.
function activeSlugForPath(pathname) {
  const m = pathname.match(/^\/section\/([a-z-]+)/);
  if (m) return m[1];
  return "exams";
}

function navTarget(slug) {
  return slug === "exams" ? "/" : `/section/${slug}`;
}

function VedaLogo({ size = 40 }) {
  return (
    <div
      className="rounded-xl bg-[#1c1c1c] grid place-items-center shadow-sm"
      style={{ width: size, height: size }}
    >
      <span className="font-app font-extrabold text-white" style={{ fontSize: size * 0.5, lineHeight: 1 }}>
        V
      </span>
    </div>
  );
}

export function Sidebar({ collapsed, onToggleCollapsed }) {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const activeSlug = activeSlugForPath(pathname);

  const toolkitClick = () =>
    toast.info("AI Teacher's Toolkit — you're already using it: the Exams assessment review.");

  if (collapsed) {
    return (
      <aside className="w-[72px] flex-none m-3 mr-0 rounded-2xl bg-white shadow-[0_10px_30px_-18px_rgba(0,0,0,0.25)] flex flex-col items-center py-4 gap-2">
        <VedaLogo size={38} />
        <button
          type="button"
          title="AI Teacher's Toolkit"
          onClick={toolkitClick}
          className="mt-4 w-11 h-11 rounded-full bg-[#1c1c1c] ring-2 ring-[#f4581c] grid place-items-center hover:opacity-90"
        >
          <Sparkles className="w-4 h-4 text-white" />
        </button>
        <nav className="mt-5 flex flex-col items-center gap-1.5">
          {NAV_ITEMS.map(({ icon: Icon, label, slug }) => (
            <button
              key={slug}
              type="button"
              title={label}
              data-testid={`nav-${slug}`}
              onClick={() => nav(navTarget(slug))}
              className={`w-10 h-10 rounded-xl grid place-items-center transition-colors ${
                activeSlug === slug ? "bg-[#efece7] text-[#1c1c1c]" : "text-[#9b978f] hover:bg-[#f5f3ef]"
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
            </button>
          ))}
        </nav>
        <div className="mt-auto flex flex-col items-center gap-2">
          <button
            type="button"
            title="Settings"
            onClick={() => nav("/section/settings")}
            className={`w-10 h-10 rounded-xl grid place-items-center transition-colors ${
              activeSlug === "settings" ? "bg-[#efece7] text-[#1c1c1c]" : "text-[#9b978f] hover:bg-[#f5f3ef]"
            }`}
          >
            <Settings className="w-[18px] h-[18px]" />
          </button>
          <div className="w-10 h-10 rounded-full bg-[#eef4ea] grid place-items-center text-[13px] font-bold text-[#2f6b33]">
            D
          </div>
          <button
            type="button"
            title="Expand sidebar"
            onClick={onToggleCollapsed}
            className="w-9 h-9 rounded-lg grid place-items-center text-[#9b978f] hover:bg-[#f5f3ef]"
          >
            <ChevronsRight className="w-4 h-4" />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-[280px] flex-none m-3 mr-0 rounded-2xl bg-white shadow-[0_10px_30px_-18px_rgba(0,0,0,0.25)] flex flex-col p-4">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2.5">
          <VedaLogo />
          <span className="font-app font-extrabold text-[20px] tracking-tight text-[#1c1c1c]">VedaAI</span>
        </div>
        <button
          type="button"
          title="Collapse sidebar"
          onClick={onToggleCollapsed}
          className="w-8 h-8 rounded-lg grid place-items-center text-[#9b978f] hover:bg-[#f5f3ef]"
        >
          <PanelLeft className="w-4 h-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={toolkitClick}
        className="mt-5 h-12 rounded-full bg-[#1c1c1c] ring-2 ring-[#f4581c] ring-offset-2 ring-offset-white text-white flex items-center justify-center gap-2 text-[14px] font-semibold font-app hover:opacity-90 transition-opacity"
      >
        <Sparkles className="w-4 h-4" />
        AI Teacher&apos;s Toolkit
      </button>

      <nav className="mt-7 space-y-1">
        {NAV_ITEMS.map(({ icon: Icon, label, slug }) => (
          <button
            key={slug}
            type="button"
            data-testid={`nav-${slug}`}
            onClick={() => nav(navTarget(slug))}
            className={`w-full h-11 rounded-xl flex items-center gap-3 px-3.5 text-[14.5px] font-app transition-colors ${
              activeSlug === slug
                ? "bg-[#efece7] text-[#1c1c1c] font-semibold"
                : "text-[#8d897f] hover:bg-[#f6f4f0] font-medium"
            }`}
          >
            <Icon className="w-[18px] h-[18px]" />
            {label}
          </button>
        ))}
      </nav>

      <div className="mt-auto space-y-3">
        <button
          type="button"
          data-testid="nav-settings"
          onClick={() => nav("/section/settings")}
          className={`w-full h-10 rounded-xl flex items-center gap-3 px-3.5 text-[14.5px] font-app transition-colors ${
            activeSlug === "settings"
              ? "bg-[#efece7] text-[#1c1c1c] font-semibold"
              : "text-[#8d897f] hover:bg-[#f6f4f0] font-medium"
          }`}
        >
          <Settings className="w-[18px] h-[18px]" />
          Settings
        </button>
        <div className="rounded-xl bg-[#f3f1ec] p-3 flex items-center gap-3">
          <div className="w-10 h-10 flex-none rounded-full bg-white grid place-items-center text-[12px] font-bold text-[#2f6b33] border border-[#dfe8d8]">
            DPS
          </div>
          <div className="min-w-0">
            <div className="text-[13.5px] font-bold text-[#1c1c1c] font-app leading-tight">Delhi Public School</div>
            <div className="text-[12px] text-[#95917f] font-app">Bokaro Steel City</div>
          </div>
        </div>
      </div>
    </aside>
  );
}

export function TopBar() {
  const nav = useNavigate();
  const { assessment } = useAssessment();
  const engine = assessment?.extraction?.engine;
  const examTitle = assessment
    ? titleFromFilename(assessment.questionPaper?.name, "Assessment Review")
    : null;
  return (
    <header className="h-[56px] flex-none m-3 mb-0 rounded-2xl bg-[#f0eeea]/80 flex items-center px-3 gap-3">
      <button
        type="button"
        data-testid="topbar-back"
        onClick={() => nav("/")}
        title="Back to Exams"
        className="h-9 pl-2 pr-3 rounded-full flex items-center gap-1.5 text-[#1c1c1c] hover:bg-white transition-colors"
      >
        <ArrowLeft className="w-[18px] h-[18px]" />
        <span className="hidden md:inline text-[13px] font-semibold font-app">Back to Exams</span>
      </button>
      <div className="flex items-center gap-2 min-w-0">
        <ClipboardList className="w-4 h-4 flex-none text-[#b3afa6]" />
        <span className="text-[14px] font-medium font-app text-[#b3afa6] flex-none">Exams</span>
        {examTitle && (
          <>
            <span className="text-[#d5d2ca] flex-none">/</span>
            <span className="text-[14px] font-bold font-app text-[#1c1c1c] truncate" data-testid="exam-title">
              {examTitle}
            </span>
          </>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2">
        {engine && (
          <span
            data-testid="ai-status"
            title={engine === "simulated" ? "AI pipeline simulated — set GEMINI_API_KEY for live extraction" : `Extraction by ${engine}`}
            className={`hidden sm:inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11.5px] font-bold font-app ${
              engine === "simulated" ? "bg-[#eef1fb] text-[#3d5bd9]" : "bg-[#e4f3e4] text-[#2e7d32]"
            }`}
          >
            <Sparkles className="w-3 h-3" />
            {engine === "simulated" ? "AI · Simulated" : "AI · Gemini"}
          </span>
        )}
        <button
          type="button"
          title="Help"
          onClick={() => toast.info("Help — upload a question paper and answer sheet, then click Start Mapping.")}
          className="w-9 h-9 rounded-full grid place-items-center text-[#55524b] hover:bg-white"
        >
          <HelpCircle className="w-[18px] h-[18px]" />
        </button>
        <button
          type="button"
          title="Notifications"
          onClick={() => toast.info("No new notifications.")}
          className="relative w-9 h-9 rounded-full grid place-items-center text-[#55524b] hover:bg-white"
        >
          <Bell className="w-[18px] h-[18px]" />
          <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[#f4581c] border-2 border-[#f0eeea]" />
        </button>
        <button
          type="button"
          title="AI tools"
          onClick={() => toast.info("AI Teacher's Toolkit — you're already using it: the Exams assessment review.")}
          className="w-9 h-9 rounded-full grid place-items-center text-[#55524b] hover:bg-white"
        >
          <Sparkles className="w-[18px] h-[18px]" />
        </button>
        <button type="button" className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-white">
          <img src="/assets/avatar.jpg" alt="Profile" className="w-8 h-8 rounded-full object-cover" />
          <span className="text-[14px] font-semibold text-[#1c1c1c] font-app">Gowtham Reddy</span>
          <ChevronDown className="w-4 h-4 text-[#55524b]" />
        </button>
      </div>
    </header>
  );
}

export default function AppShell({ collapsed = false, children }) {
  const [isCollapsed, setIsCollapsed] = useState(collapsed);
  return (
    <div className="min-h-screen h-screen flex bg-gradient-to-b from-[#e8e6e1] to-[#dbd8d2] font-app text-[#1c1c1c] overflow-hidden">
      <Sidebar collapsed={isCollapsed} onToggleCollapsed={() => setIsCollapsed((c) => !c)} />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 min-h-0 m-3 mt-2 overflow-hidden">{children}</main>
      </div>
    </div>
  );
}
