import { analyzeTestReport } from "./failure-analyzer.mjs";

import {
  reproduceInvestigation
} from "./reproduction-agent.mjs";

const report = analyzeTestReport(
  "./fixtures/sample-test-report.json"
);

for (const investigation of report.investigations) {
  const result = reproduceInvestigation(investigation);

  console.log(
    JSON.stringify(result, null, 2)
  );
}