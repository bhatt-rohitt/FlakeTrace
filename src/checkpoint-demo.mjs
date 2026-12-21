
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

import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync
} from "node:fs";

import path from "node:path";

const RUNS_DIR = path.resolve("runs");

mkdirSync(RUNS_DIR, { recursive: true });

const checkpointPath = path.join(
  RUNS_DIR,
  "checkpoint-demo.json"
);

const historyPath = path.join(
  RUNS_DIR,
  "checkpoint-history.jsonl"
);

// A real Omega tool for recording an investigation task.
const recordTask = tool({
  name: "record_task",
  description: "Record an investigation task.",
  inputSchema: {
    taskId: "string"
  },
  execute: ({ taskId }) => {
    console.log("Investigating task:", taskId);

    return {
      taskId,
      status: "investigation_started"
    };
  }
});

// Define the workflow using Omega's workflow API.
const workflow = defineWorkflow({
  id: "flaketrace-checkpoint-demo",
  name: "FlakeTrace Checkpoint Demo",
  steps: [
    inputStep(),

    toolStep("record_task", "record_task", {
      arguments: {
        taskId: "{{input.taskId}}"
      }
    }),

    outputStep("final", {
      inputFrom: "nodes.record_task.content"
    })
  ]
}).workflow;

// Persist every checkpoint before the next workflow step.
function checkpointSaver(event) {
  if (event.kind !== "workflow.checkpointed") {
    return;
  }

  const checkpointData = {
    workflowRunId: event.workflowRunId,
    checkpoint: event.checkpoint
  };

  const temporaryPath = `${checkpointPath}.tmp`;

  writeFileSync(
    temporaryPath,
    JSON.stringify(checkpointData, null, 2)
  );

  renameSync(temporaryPath, checkpointPath);

  appendFileSync(
    historyPath,
    JSON.stringify({
      timestamp: new Date().toISOString(),
      phase: event.checkpoint.phase,
      superstep: event.checkpoint.superstep,
      completed: event.checkpoint.completedNodeIds,
      next: event.checkpoint.nextNodeIds
    }) + "\n"
  );

  console.log(
    "Checkpoint saved:",
    event.checkpoint.phase,
    "Superstep:",
    event.checkpoint.superstep
  );
  if (
    process.env.CRASH_AFTER_SUPERSTEP ===
    String(event.checkpoint.superstep)
  ) {
    console.log("SIMULATING PROCESS CRASH NOW!");
    process.exit(99);
  }
}

async function main() {
  const tools = new ToolRegistry();

  tools.register(recordTask);

  const runtime = new OmegaRuntime({
    tools,
    providers: new ProviderRegistry()
  });

  const runner = new AgentWorkflowRunner({
    runtime,
    onEvent: checkpointSaver
  });

    let result;

  if (process.env.RESUME === "true") {
    const saved = JSON.parse(
      readFileSync(checkpointPath, "utf8")
    );

    console.log("Resuming from saved checkpoint...");

    result = await runner.resume(
      workflow,
      { input: saved.checkpoint.state.input },
      { checkpoint: saved.checkpoint }
    );
  } else {
    result = await runner.run(workflow, {
      input: {
        taskId: "FLAKE-001"
      }
    });
  }
  console.log("\nWorkflow status:", result.status);
  console.log("Workflow output:", result.output);

  console.log(
    "\nCheckpoint exists:",
    readFileSync(checkpointPath, "utf8").length > 0
  );
}

main().catch((error) => {
  console.error("Workflow failed:", error);
  process.exitCode = 1;
});
