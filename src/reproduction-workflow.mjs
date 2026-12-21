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

import {
  reproduceInvestigation
} from "./reproduction-agent.mjs";

const reproductionTool = tool({
  name: "reproduce_investigations",
  description: "Analyze historical test attempts and classify failure patterns.",
  inputSchema: {
    reportPath: "string"
  },
  execute: ({ reportPath }) => {
    const report = analyzeTestReport(reportPath);

    return report.investigations.map(
      reproduceInvestigation
    );
  }
});

const workflow = defineWorkflow({
  id: "flaketrace-reproduction",
  name: "FlakeTrace Reproduction Workflow",
  steps: [
    inputStep(),

    toolStep("reproduction", "reproduce_investigations", {
      arguments: {
        reportPath: "{{input.reportPath}}"
      }
    }),

    outputStep("final", {
      inputFrom: "nodes.reproduction.content"
    })
  ]
}).workflow;

async function main() {
  const tools = new ToolRegistry();
  tools.register(reproductionTool);

  const runtime = new OmegaRuntime({
    tools,
    providers: new ProviderRegistry()
  });

  const runner = new AgentWorkflowRunner({ runtime });

  const result = await runner.run(workflow, {
    input: {
      reportPath: "./fixtures/sample-test-report.json"
    }
  });

  console.log("Workflow status:", result.status);
  console.log(
    "Reproduction findings:",
    JSON.stringify(result.output, null, 2)
  );
}

main().catch(error => {
  console.error("Reproduction workflow failed:", error);
  process.exitCode = 1;
});