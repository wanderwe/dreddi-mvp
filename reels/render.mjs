// Renders every reel in src/verdicts.json to out/<id>.mp4, or only the ids given: npm run render -- hot-dog
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(JSON.parse(readFileSync("src/verdicts.json", "utf8")));
for (const id of ids) {
  execFileSync("npx", ["remotion", "render", "src/index.ts", id, `out/${id}.mp4`, "--codec=h264", "--crf=18"], { stdio: "inherit" });
}
