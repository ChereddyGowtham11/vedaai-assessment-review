import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AssessmentProvider } from "@/lib/store";
import Upload from "@/pages/Upload";
import Processing from "@/pages/Processing";
import Workspace from "@/pages/Workspace";
import Section from "@/pages/Section";

export default function App() {
  return (
    <AssessmentProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Upload />} />
          <Route path="/processing" element={<Processing />} />
          <Route path="/review" element={<Workspace />} />
          <Route path="/section/:slug" element={<Section />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="bottom-right" theme="light" />
    </AssessmentProvider>
  );
}
