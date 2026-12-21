import path from "node:path";

import {
  reproduceTest
} from "./test-runner.mjs";

async function main() {
  const result = await reproduceTest({
    command: process.execPath,
    args: [
      "./flaky-test.mjs"
    ],
    cwd: path.resolve("./fixtures/sample-project"),
    attempts: 5
  });

  console.log("\nFinal reproduction report:");

  console.log(
    JSON.stringify(result, null, 2)
  );
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});