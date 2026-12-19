import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "Server", "src", "config", "syllabus.json");
const target = path.join(root, "Client", "src", "lib", "syllabus.json");

const srcText = fs.readFileSync(source, "utf-8");

if (process.argv.includes("--check")) {
  const dstText = fs.existsSync(target) ? fs.readFileSync(target, "utf-8") : "";
  if (srcText !== dstText) {
    console.error("Syllabus drift detected between Server/src/config/syllabus.json and Client/src/lib/syllabus.json.");
    console.error("Run: node scripts/sync-syllabus.mjs");
    process.exit(1);
  }
  console.log("Syllabus JSON is in sync.");
  process.exit(0);
}

fs.writeFileSync(target, srcText, "utf-8");
console.log("Synced Server/src/config/syllabus.json -> Client/src/lib/syllabus.json");
