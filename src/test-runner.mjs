import { spawn } from "node:child_process";

export function runTest({
  command,
  args = [],
  cwd = process.cwd(),
  attempt,
  timeoutMs = 30000
}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      shell: false,
      env: {
        ...process.env,
        FLAKETRACE_ATTEMPT: String(attempt)
      }
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      child.kill();
      finish({
        status: "timeout",
        exitCode: null
      });
    }, timeoutMs);

    function finish(result) {
      if (settled) return;

      settled = true;
      clearTimeout(timer);

      resolve({
        attempt,
        ...result,
        stdout,
        stderr
      });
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
        status: exitCode === 0 ? "passed" : "failed",
        exitCode
      });
    });
  });
}

export async function reproduceTest({
  command,
  args = [],
  cwd = process.cwd(),
  attempts = 5,
  timeoutMs = 30000
}) {
  const results = [];

  for (let i = 1; i <= attempts; i++) {
    const result = await runTest({
      command,
      args,
      cwd,
      attempt: i,
      timeoutMs
    });

    results.push(result);

    console.log(
      `Attempt ${i}: ${result.status} (exit: ${result.exitCode})`
    );
  }

  const failures = results.filter(
    result => result.status !== "passed"
  ).length;

  return {
    totalAttempts: attempts,
    passes: attempts - failures,
    failures,
    failureRate: Number((failures / attempts).toFixed(2)),
    classification:
      failures === 0
        ? "stable_pass"
        : failures === attempts
          ? "consistent_failure"
          : "potentially_flaky",
    attempts: results
  };
}