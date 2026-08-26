import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Upload as UploadIcon, X, FileText } from "lucide-react";
import { toast } from "sonner";
import AppShell from "@/components/Shell";
import { useAssessment } from "@/lib/store";
import { formatBytes } from "@/data/assessment";

const MAX_BYTES = 10 * 1024 * 1024;

async function pdfPageCount(file) {
  try {
    const buf = await file.arrayBuffer();
    const text = new TextDecoder("latin1").decode(new Uint8Array(buf));
    const matches = text.match(/\/Type\s*\/Page[^s]/g);
    return matches ? matches.length : null;
  } catch {
    return null;
  }
}

function UploadCard({ accentLabel, meta, onPick, onRemove, testId }) {
  const inputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    const isImage = /^image\/(png|jpe?g)$/.test(file.type) || /\.(png|jpe?g)$/i.test(file.name);
    if (!isPdf && !isImage) {
      toast.error(`${accentLabel} must be a PDF, PNG or JPG file`);
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error(`${accentLabel} exceeds the 10MB limit`);
      return;
    }
    const pages = isPdf ? await pdfPageCount(file) : 1;
    onPick({ file, name: file.name, sizeBytes: file.size, pages });
  };

  return (
    <div
      data-testid={testId}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        handleFile(e.dataTransfer.files?.[0]);
      }}
      onClick={() => !meta && inputRef.current?.click()}
      className={`relative h-[180px] rounded-2xl border-2 border-dashed border-[#d4d1c9] bg-white flex items-center justify-center transition-colors ${
        meta ? "" : "cursor-pointer hover:border-[#f4581c]/60 hover:bg-[#fff8f4]"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf,image/png,image/jpeg,.png,.jpg,.jpeg"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {!meta ? (
        <div className="flex flex-col items-center gap-3 text-center px-6">
          <div className="w-12 h-12 rounded-xl bg-[#f3f1ec] grid place-items-center">
            <UploadIcon className="w-5 h-5 text-[#1c1c1c]" />
          </div>
          <div className="text-[17px] font-bold">
            Upload <span className="text-[#f4581c]">{accentLabel}</span>
          </div>
          <div className="text-[13px] text-[#a5a199] -mt-1.5">Max 10MB</div>
        </div>
      ) : (
        <div className="relative flex items-center gap-3 rounded-xl bg-[#f3f1ec] pl-3 pr-9 py-3 max-w-[85%]">
          <div className="w-10 h-10 flex-none rounded-lg bg-[#e8543f] grid place-items-center">
            <FileText className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-[14.5px] font-bold truncate">{meta.name}</div>
            <div className="text-[12.5px] text-[#a5a199] font-medium">
              {formatBytes(meta.sizeBytes)} <span className="mx-1">•</span>
              {meta.pages != null ? `${meta.pages} Page${meta.pages === 1 ? "" : "s"}` : "Document"}
            </div>
          </div>
          <button
            type="button"
            data-testid={`${testId}-remove`}
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            className="absolute -top-2.5 -right-2.5 w-7 h-7 rounded-full bg-[#1c1c1c] text-white grid place-items-center hover:bg-[#f4581c] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function Upload() {
  const nav = useNavigate();
  const { files, setFile } = useAssessment();
  const ready = !!files.question && !!files.answer;

  return (
    <AppShell>
      <div className="h-full overflow-y-auto rounded-2xl">
        <div className="max-w-[1000px] mx-auto pt-10 pb-16 px-6">
          <h1 className="text-center text-[40px] leading-tight font-extrabold tracking-tight">
            Upload{" "}
            <span className="text-[#f4581c] bg-[#f8ddcd] rounded-lg px-3 py-0.5 box-decoration-clone">
              Question Paper &amp; Answer Sheets
            </span>
          </h1>
          <p className="mt-3 text-center text-[16px] text-[#55524b]">Upload both files to get started</p>

          <div className="mt-8 mx-auto w-[128px] h-[128px] rounded-full bg-[#f8d8c6] ring-8 ring-[#f6e3d7] grid place-items-center overflow-hidden">
            <img src="/assets/mascot.png" alt="AI teacher" className="w-[112px] h-[112px] object-contain mt-2" />
          </div>

          <div className="mt-10 rounded-3xl border-2 border-dashed border-[#d9d6cf] bg-[#efede8]/60 p-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <UploadCard
                testId="upload-question"
                accentLabel="Question Paper"
                meta={files.question}
                onPick={(m) => setFile("question", m)}
                onRemove={() => setFile("question", null)}
              />
              <UploadCard
                testId="upload-answer"
                accentLabel="Answer Sheet"
                meta={files.answer}
                onPick={(m) => setFile("answer", m)}
                onRemove={() => setFile("answer", null)}
              />
            </div>
          </div>

          <div className="mt-9 flex flex-col items-center gap-3">
            <button
              type="button"
              data-testid="start-mapping"
              disabled={!ready}
              onClick={() => nav("/processing")}
              className={`h-12 px-6 rounded-full flex items-center gap-2.5 text-[15px] font-semibold transition-all ${
                ready
                  ? "bg-[#1c1c1c] text-white hover:bg-black shadow-[0_12px_25px_-12px_rgba(0,0,0,0.6)]"
                  : "bg-[#d8d5cf] text-[#a5a199] cursor-not-allowed"
              }`}
            >
              Start Mapping <ArrowRight className="w-4 h-4" />
            </button>
            <p className="text-[13px] text-[#a5a199]">
              Once both files are uploaded, you&apos;ll able to map answers with questions
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
