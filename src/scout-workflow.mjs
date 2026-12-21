import {
  AgentWorkflowRunner,
  OmegaRuntime,
  ProviderRegistry,
  ToolRegistry,
  defineWorkflow,
  inputStep,
  outputStep,
  tool,
  toolStep
} from "@future-agi/omega-core";

import { analyzeTestReport } from "./failure-analyzer.mjs";

const scoutTool = tool({
  name: "scout_test_report",
  description: "Analyze a test report and identify tests requiring investigation.",
  inputSchema: {
    reportPath: "string"
  },
  execute: ({ reportPath }) => {
    return analyzeTestReport(reportPath);
  }
});

const workflow = defineWorkflow({
  id: "flaketrace-scout",
  name: "FlakeTrace Scout Workflow",
  steps: [
    inputStep(),

    toolStep("scout", "scout_test_report", {
      arguments: {
        reportPath: "{{input.reportPath}}"
      }
    }),

    outputStep("final", {
      inputFrom: "nodes.scout.content"
    })
  ]
}).workflow;

async function main() {
  const tools = new ToolRegistry();
  tools.register(scoutTool);

  const runtime = new OmegaRuntime({
    tools,
    providers: new ProviderRegistry()
  });

  const runner = new AgentWorkflowRunner({
    runtime
  });

  const result = await runner.run(workflow, {
    input: {
      reportPath: "./fixtures/sample-test-report.json"
    }
  });

  console.log("\nScout workflow status:", result.status);
  console.log(
    "Scout findings:",
    JSON.stringify(result.output, null, 2)
  );
}

main().catch(error => {
  console.error("Scout workflow failed:", error);
  process.exitCode = 1;
});