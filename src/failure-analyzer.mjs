import fs from "node:fs";

export function analyzeTestReport(reportPath) {
  const report = JSON.parse(
    fs.readFileSync(reportPath, "utf8")
  );

  const groupedTests = new Map();

  for (const test of report.tests) {
    if (!groupedTests.has(test.name)) {
      groupedTests.set(test.name, []);
    }

    groupedTests.get(test.name).push(test);
  }

  const investigations = [];

  for (const [testName, attempts] of groupedTests) {
    const failures = attempts.filter(
      test => test.status === "failed"
    );

    const passes = attempts.filter(
      test => test.status === "passed"
    );

    if (failures.length === 0) continue;

    const isPotentiallyFlaky =
      failures.length > 0 && passes.length > 0;

    investigations.push({
      testName,
      totalAttempts: attempts.length,
      failures: failures.length,
      passes: passes.length,
      classification: isPotentiallyFlaky
        ? "potentially_flaky"
        : "consistently_failing",
      errors: [
        ...new Set(
          failures.map(test => test.error || "Unknown error")
        )
      ]
    });
  }

  return {
    project: report.project,
    totalTests: report.tests.length,
    investigations
  };
}

// Run directly from terminal.
if (process.argv[1]?.endsWith("failure-analyzer.mjs")) {
  const result = analyzeTestReport(
    "./fixtures/sample-test-report.json"
  );

  console.log(
    JSON.stringify(result, null, 2)
  );
}