export const HOME = { emergentLink: "emergent-link" };

export const T = {
  // Upload
  uploadQuestionDropzone: "upload-question-paper-dropzone",
  uploadAnswerDropzone: "upload-answer-sheet-dropzone",
  loadDemoBtn: "load-demo-assessment",
  analyzeBtn: "analyze-assessment-button",
  removeQuestionFile: "remove-question-file",
  removeAnswerFile: "remove-answer-file",
  // Processing
  processingStage: (i) => `processing-stage-${i}`,
  // Workspace
  workspace: "workspace-root",
  filterAll: "filter-all-questions",
  filterAnswered: "filter-answered",
  filterUnanswered: "filter-unanswered",
  filterReview: "filter-needs-review",
  filterUnmatched: "filter-unmatched",
  questionItem: (id) => `question-item-${id}`,
  unmatchedItem: (id) => `unmatched-item-${id}`,
  questionSearch: "question-search-input",
  detailPanel: "question-detail-panel",
  marksInput: "marks-input",
  feedbackInput: "feedback-input",
  approveMapping: "approve-mapping-button",
  manualRemap: "manual-remap-button",
  markUnanswered: "mark-unanswered-button",
  prevRegion: "prev-region-button",
  nextRegion: "next-region-button",
  docSwitch: "document-switch",
  zoomIn: "doc-viewer-zoom-in",
  zoomOut: "doc-viewer-zoom-out",
  zoomFit: "doc-viewer-zoom-fit",
  pageNext: "doc-viewer-page-next",
  pagePrev: "doc-viewer-page-prev",
  boundingBox: (id) => `bounding-box-${id}`,
  goSummary: "goto-summary-button",
  // Summary
  summaryRoot: "summary-root",
  restartBtn: "restart-assessment-button",
  exportBtn: "export-report-button",
};
