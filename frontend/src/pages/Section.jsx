import { useParams, useNavigate, Navigate } from "react-router-dom";
import { ArrowRight, Settings } from "lucide-react";
import AppShell, { NAV_ITEMS } from "@/components/Shell";

const SECTIONS = Object.fromEntries(NAV_ITEMS.map(({ slug, label, icon }) => [slug, { label, icon }]));
SECTIONS.settings = { label: "Settings", icon: Settings };

export default function Section() {
  const { slug } = useParams();
  const nav = useNavigate();
  const section = SECTIONS[slug];

  if (!section || slug === "exams") return <Navigate to="/" replace />;
  const Icon = section.icon;

  return (
    <AppShell>
      <div className="h-full rounded-2xl bg-white shadow-[0_10px_30px_-18px_rgba(0,0,0,0.25)] flex items-center justify-center">
        <div className="text-center px-6 max-w-md">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-[#f3f1ec] grid place-items-center">
            <Icon className="w-7 h-7 text-[#8d897f]" />
          </div>
          <h1 className="mt-5 text-[26px] font-extrabold tracking-tight">{section.label}</h1>
          <p className="mt-2 text-[14.5px] text-[#8d897f] leading-relaxed">
            This section isn&apos;t part of the assessment demo. The hiring assignment covers the
            full <span className="font-semibold text-[#1c1c1c]">Exams</span> flow — upload, extraction,
            answer mapping, highlighting and grading.
          </p>
          <button
            type="button"
            onClick={() => nav("/")}
            className="mt-6 h-11 px-5 rounded-full bg-[#1c1c1c] text-white text-[14px] font-semibold inline-flex items-center gap-2 hover:bg-black"
          >
            Go to Exams <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </AppShell>
  );
}
