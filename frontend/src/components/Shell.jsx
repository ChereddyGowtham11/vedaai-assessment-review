import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  ChevronDown,
  ChevronsRight,
  ClipboardList,
  FileText,
  HelpCircle,
  LayoutGrid,
  PanelLeft,
  PieChart,
  Presentation,
  Settings,
  Sparkles,
} from "lucide-react";

const NAV_ITEMS = [
  { icon: LayoutGrid, label: "Home" },
  { icon: Presentation, label: "My Classroom" },
  { icon: FileText, label: "Assignments" },
  { icon: ClipboardList, label: "Exams", active: true },
  { icon: PieChart, label: "My Library" },
];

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

export function Sidebar({ collapsed = false }) {
  if (collapsed) {
    return (
      <aside className="w-[72px] flex-none m-3 mr-0 rounded-2xl bg-white shadow-[0_10px_30px_-18px_rgba(0,0,0,0.25)] flex flex-col items-center py-4 gap-2">
        <VedaLogo size={38} />
        <div className="mt-4 w-11 h-11 rounded-full bg-[#1c1c1c] ring-2 ring-[#f4581c] grid place-items-center">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <nav className="mt-5 flex flex-col items-center gap-1.5">
          {NAV_ITEMS.map(({ icon: Icon, label, active }) => (
            <button
              key={label}
              type="button"
              title={label}
              className={`w-10 h-10 rounded-xl grid place-items-center transition-colors ${
                active ? "bg-[#efece7] text-[#1c1c1c]" : "text-[#9b978f] hover:bg-[#f5f3ef]"
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
            </button>
          ))}
        </nav>
        <div className="mt-auto flex flex-col items-center gap-2">
          <div className="w-10 h-10 rounded-full bg-[#eef4ea] grid place-items-center text-[13px] font-bold text-[#2f6b33]">
            D
          </div>
          <button type="button" title="Expand sidebar" className="w-9 h-9 rounded-lg grid place-items-center text-[#9b978f] hover:bg-[#f5f3ef]">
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
        <button type="button" title="Collapse sidebar" className="w-8 h-8 rounded-lg grid place-items-center text-[#9b978f] hover:bg-[#f5f3ef]">
          <PanelLeft className="w-4 h-4" />
        </button>
      </div>

      <button
        type="button"
        className="mt-5 h-12 rounded-full bg-[#1c1c1c] ring-2 ring-[#f4581c] ring-offset-2 ring-offset-white text-white flex items-center justify-center gap-2 text-[14px] font-semibold font-app"
      >
        <Sparkles className="w-4 h-4" />
        AI Teacher&apos;s Toolkit
      </button>

      <nav className="mt-7 space-y-1">
        {NAV_ITEMS.map(({ icon: Icon, label, active }) => (
          <button
            key={label}
            type="button"
            className={`w-full h-11 rounded-xl flex items-center gap-3 px-3.5 text-[14.5px] font-app transition-colors ${
              active ? "bg-[#efece7] text-[#1c1c1c] font-semibold" : "text-[#8d897f] hover:bg-[#f6f4f0] font-medium"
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
          className="w-full h-10 rounded-xl flex items-center gap-3 px-3.5 text-[14.5px] font-medium text-[#8d897f] hover:bg-[#f6f4f0] font-app"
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
  return (
    <header className="h-[56px] flex-none m-3 mb-0 rounded-2xl bg-[#f0eeea]/80 flex items-center px-3 gap-3">
      <button
        type="button"
        data-testid="topbar-back"
        onClick={() => nav(-1)}
        className="w-9 h-9 rounded-full grid place-items-center text-[#1c1c1c] hover:bg-white transition-colors"
      >
        <ArrowLeft className="w-[18px] h-[18px]" />
      </button>
      <div className="flex items-center gap-2 text-[#b3afa6]">
        <ClipboardList className="w-4 h-4" />
        <span className="text-[14px] font-medium font-app">Exams</span>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <button type="button" className="w-9 h-9 rounded-full grid place-items-center text-[#55524b] hover:bg-white">
          <HelpCircle className="w-[18px] h-[18px]" />
        </button>
        <button type="button" className="relative w-9 h-9 rounded-full grid place-items-center text-[#55524b] hover:bg-white">
          <Bell className="w-[18px] h-[18px]" />
          <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[#f4581c] border-2 border-[#f0eeea]" />
        </button>
        <button type="button" className="w-9 h-9 rounded-full grid place-items-center text-[#55524b] hover:bg-white">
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
  return (
    <div className="min-h-screen h-screen flex bg-gradient-to-b from-[#e8e6e1] to-[#dbd8d2] font-app text-[#1c1c1c] overflow-hidden">
      <Sidebar collapsed={collapsed} />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 min-h-0 m-3 mt-2 overflow-hidden">{children}</main>
      </div>
    </div>
  );
}
