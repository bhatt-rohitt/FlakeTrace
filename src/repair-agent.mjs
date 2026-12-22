import { spawn } from "node:child_process";
import path from "node:path";
import fs from "node:fs";

export function runTirionRepair({
  filePath,
  hypothesis,
  recommendation,
  cwd = process.cwd(),
  timeoutMs = 120000
}) {
  const projectRoot = path.resolve(cwd);
  const absoluteTarget = path.resolve(projectRoot, filePath);
  const relativeTarget = path.relative(projectRoot, absoluteTarget);

  if (
    relativeTarget.startsWith("..") ||
    path.isAbsolute(relativeTarget) ||
    !fs.existsSync(absoluteTarget)
  ) {
    throw new Error("Invalid repair target: file must exist inside the project.");
  }

  return new Promise((resolve, reject) => {
    const prompt = [
      "Inspect and repair the following issue.",
      "",
      `Target file: ${filePath}`,
      "",
      `Root-cause hypothesis: ${JSON.stringify(hypothesis)}`,
      `Recommendation: ${JSON.stringify(recommendation)}`,
      "",
      "Requirements:",
      "1. Make the smallest safe change to the target file.",
      "2. Preserve existing behavior.",
      "3. Add regression tests using Node.js built-in node:test when needed.",
      "4. Do not modify unrelated files.",
      "5. Run tests using npm.cmd test on Windows. Never use npm test.",
      "6. Report exact passed and failed test counts.",
      "7. If no source changes are needed, explain why.",
      "8. Do not claim success if any required check fails.",
      "9. Do not commit, push, merge, or modify Git history."
    ].join("\n");

    const child = spawn(
      "C:\\Users\\Lenovo\\AppData\\Local\\Programs\\tirion\\tirion.exe",
      [
        "--access", "workspace",
        "--prompt", prompt,
        "--format", "result-json",
        "--timeout", String(Math.ceil(timeoutMs / 1000))
      ],
      {
        cwd,
        windowsHide: true,
        shell: false
      }
    );

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      child.kill();
      finish({ status: "timeout", exitCode: null });
    }, timeoutMs + 5000);

    function finish(result) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ ...result, stdout, stderr });
    }

    child.stdout.on("data", data => {
      stdout += data.toString();
    });

    child.stderr.on("data", data => {
      stderr += data.toString();
    });

    child.on("error", error => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });

    child.on("close", exitCode => {
      finish({
        status: exitCode === 0 ? "completed" : "failed",
        exitCode
      });
    });
  });
}
