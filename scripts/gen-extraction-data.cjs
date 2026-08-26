// Regenerates backend/extraction_data.json from the frontend's
// EXTRACTION_FALLBACK so the two never diverge. Run after editing
// frontend/src/data/assessment.js:  node scripts/gen-extraction-data.cjs
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const src = fs
  .readFileSync(path.join(root, "frontend", "src", "data", "assessment.js"), "utf8")
  .replace(/^export /gm, "");

const build = new Function(`${src}; return EXTRACTION_FALLBACK;`);
const out = path.join(root, "backend", "extraction_data.json");
fs.writeFileSync(out, JSON.stringify(build(), null, 2) + "\n", "utf8");
console.log(`written ${out}`);
