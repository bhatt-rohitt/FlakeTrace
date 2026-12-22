import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workflow = path.join(root, "src", "full-investigation-workflow.mjs");
const runsDir = path.join(root, "runs");

fs.mkdirSync(runsDir, { recursive: true });

const startedAt = new Date();
const logPath = path.join(
  runsDir,
  `overnight-${startedAt.toISOString().replaceAll(":", "-")}.log`
);

const log = fs.createWriteStream(logPath, { flags: "a" });
const durationMs = 6 * 60 * 60 * 1000;
const intervalMs = 5 * 60 * 1000;
const endTime = Date.now() + durationMs;

function write(message) {
  log.write(`[${new Date().toISOString()}] ${message}\n`);
  process.stdout.write(`${message}\n`);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function runInvestigation(cycle) {
  return new Promise(resolve => {
    write(`Cycle ${cycle}: starting FlakeTrace investigation`);

    const child = spawn(process.execPath, [workflow], {
      cwd: root,
      shell: false,
      windowsHide: true,
      env: {
        ...process.env,
        RESUME: "false",
        CRASH_AFTER_SUPERSTEP: "none"
      },
      stdio: ["ignore", "pipe", "pipe"]
    });

    child.stdout.on("data", chunk => log.write(chunk));
    child.stderr.on("data", chunk => log.write(chunk));

    child.on("error", error => {
      write(`Cycle ${cycle}: process launch error: ${error.message}`);
      resolve(false);
    });

    child.on("close", (code, signal) => {
  let qualityPassed = false;

  try {
    const reportPath = path.join(runsDir, "morning-report.json");
    const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));

    qualityPassed = report.quality?.status === "passed";

    const reportsDir = path.join(runsDir, "overnight-reports");
    fs.mkdirSync(reportsDir, { recursive: true });

    const archivedReport = path.join(
      reportsDir,
      `cycle-${String(cycle).padStart(3, "0")}.json`
    );

    fs.copyFileSync(reportPath, archivedReport);
  } catch (error) {
    write(`Cycle ${cycle}: report verification failed: ${error.message}`);
  }

  const ok = code === 0 && qualityPassed;

  write(
    `Cycle ${cycle}: exit=${code}, qualityPassed=${qualityPassed}, signal=${signal}`
  );

  resolve(ok);
});
  });
}

write(`Six-hour monitoring session started.`);
write(`Log file: ${logPath}`);
write(`Investigation interval: 5 minutes`);

let cycle = 0;
let successful = 0;
let failed = 0;

while (Date.now() < endTime) {
  cycle++;

  const ok = await runInvestigation(cycle);
  if (ok) successful++;
  else failed++;

  const remaining = endTime - Date.now();
  if (remaining <= 0) break;

  await sleep(Math.min(intervalMs, remaining));
}

write(`Six-hour session finished.`);
write(`Cycles: ${cycle}; successful: ${successful}; failed: ${failed}`);

log.end();
