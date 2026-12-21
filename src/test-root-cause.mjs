import path from "node:path";

import {
  reproduceTest
} from "./test-runner.mjs";

import {
  analyzeRootCause
} from "./root-cause-agent.mjs";

async function main() {
  const reproduction = await reproduceTest({
    command: process.execPath,
    args: ["./flaky-test.mjs"],
    cwd: path.resolve("./fixtures/sample-project"),
    attempts: 5
  });

  const findings = analyzeRootCause(reproduction);

  console.log("\nRoot Cause Analysis:");

  console.log(JSON.stringify(findings, null, 2));
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});