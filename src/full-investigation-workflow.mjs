import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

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
import { reproduceTest } from "./test-runner.mjs";
import { analyzeRootCause } from "./root-cause-agent.mjs";
import { runTirionRepair } from "./repair-agent.mjs";

const root = process.cwd();
const runsDir = path.join(root, "runs");

fs.mkdirSync(runsDir, { recursive: true });
fs.mkdirSync(path.join(runsDir, "tool-journal"), { recursive: true });

process.env.OMEGA_TOOL_JOURNAL_DIR =
  path.join(runsDir, "tool-journal");

const checkpointPath = path.join(
  runsDir,
  "full-investigation-checkpoint.json"
);

const historyPath = path.join(
  runsDir,
  "full-investigation-history.jsonl"
);

const logPath = path.join(
  runsDir,
  "full-investigation.log"
);

function writeJson(filePath, data) {
  const temporaryPath = `${filePath}.tmp`;

  fs.writeFileSync(
    temporaryPath,
    JSON.stringify(data, null, 2)
  );

  fs.renameSync(temporaryPath, filePath);
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function log(message, data = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    message,
    ...data
  };

  fs.appendFileSync(
    logPath,
    JSON.stringify(entry) + "\n"
  );

  console.log(message, data);
}

// 1. Scout: inspect the test report.

const scoutTool = tool({
  name: "flaketrace_scout",
  description: "Identify suspicious tests from a test report.",
  inputSchema: {
    reportPath: "string"
  },
  execute: ({ reportPath }) => {
    const result = analyzeTestReport(reportPath);

    writeJson(
      path.join(runsDir, "scout-results.json"),
      result
    );

    log("Scout completed", {
      investigations: result.investigations?.length ?? 0
    });

    return result;
  }
});

// 2. Reproduction: execute the sample test repeatedly.

const reproductionTool = tool({
  name: "flaketrace_reproduction",
  description: "Run a test repeatedly and record actual outcomes.",
  inputSchema: {
    reproductionPath: "string"
  },
  execute: async ({ reproductionPath }) => {
    const result = await reproduceTest({
      command: process.execPath,
      args: ["./flaky-test.mjs"],
      cwd: path.resolve("./fixtures/sample-project"),
      attempts: 5
    });

    writeJson(reproductionPath, result);

    log("Reproduction completed", {
      attempts: result.totalAttempts,
      failures: result.failures,
      classification: result.classification
    });

    return result;
  }
});

// 3. Root Cause: analyze the actual reproduction evidence.

const rootCauseTool = tool({
  name: "flaketrace_root_cause",
  description: "Generate evidence-based root-cause hypotheses.",
  inputSchema: {
    reproductionPath: "string",
    findingsPath: "string"
  },
  execute: ({ reproductionPath, findingsPath }) => {
    const reproduction = readJson(reproductionPath);
    const result = analyzeRootCause(reproduction);

    writeJson(findingsPath, result);

    log("Root-cause analysis completed", {
      findings: result.findings.length
    });

    return result;
  }
});

// 4. Repair: only invoke Tirion for an actionable code hypothesis.

const repairTool = tool({
  name: "flaketrace_repair",
  description: "Use Tirion for actionable application-code issues.",
  inputSchema: {
    findingsPath: "string",
    repairTarget: "string"
  },
  execute: async ({ findingsPath, repairTarget }) => {
    const analysis = readJson(findingsPath);

    const actionable = analysis.findings.find(
      finding =>
        /null reference|nullpointerexception/i.test(
          finding.hypothesis
        )
    );

    if (!actionable) {
      const result = {
        status: "skipped",
        reason: "No actionable application-code hypothesis was found."
      };

      writeJson(
        path.join(runsDir, "repair-result.json"),
        result
      );

      log("Tirion repair skipped", result);

      return result;
    }

    const result = await runTirionRepair({
      filePath: repairTarget,
      hypothesis: actionable.hypothesis,
      recommendation: actionable.recommendation,
      cwd: root,
      timeoutMs: 120000
    });

    writeJson(
      path.join(runsDir, "repair-result.json"),
      result
    );

    log("Tirion repair finished", {
      status: result.status,
      exitCode: result.exitCode
    });

    return result;
  }
});

// 5. Quality: run the project's actual regression tests.

const qualityTool = tool({
  name: "flaketrace_quality_check",
  description: "Run regression tests and create the investigation report.",
  inputSchema: {
    findingsPath: "string"
  },
  execute: ({ findingsPath }) => {
    const testResult = spawnSync(
  "cmd.exe",
  ["/d", "/c", "npm.cmd test"],
     {
  cwd: root,
  encoding: "utf8",
  windowsHide: true,
  timeout: 120000,
  shell: false,
  env: {
    SystemRoot: "C:\\Windows",
    PATH: "C:\\Windows\\System32;C:\\Windows;C:\\Program Files\\nodejs"
  }
}
    );

    const repairPath = path.join(
      runsDir,
      "repair-result.json"
    );

    const report = {
      generatedAt: new Date().toISOString(),
      scout: readJson(
        path.join(runsDir, "scout-results.json")
      ),
      reproduction: readJson(
        path.join(runsDir, "reproduction-results.json")
      ),
      rootCause: readJson(findingsPath),
      repair: fs.existsSync(repairPath)
        ? readJson(repairPath)
        : { status: "not_run" },
      quality: {
        status: testResult.error
          ? "error"
          : testResult.status !== 0
            ? "failed"
            : "passed",
        exitCode: testResult.status,
        stdout: testResult.stdout ?? "",
        stderr: testResult.stderr ?? "",
        error: testResult.error?.message ?? null
      }
    };

    writeJson(
      path.join(runsDir, "morning-report.json"),
      report
    );

    log("Quality verification completed", {
      status: report.quality.status,
      exitCode: report.quality.exitCode
    });

    return report;
  }
});

// Register tools.

const registry = new ToolRegistry();

registry.register(scoutTool);
registry.register(reproductionTool);
registry.register(rootCauseTool);
registry.register(repairTool);
registry.register(qualityTool);

// Define the Omega workflow.

const workflow = defineWorkflow({
  id: "flaketrace-full-investigation",
  name: "FlakeTrace Full Investigation",
  steps: [
    inputStep(),

    toolStep("scout", "flaketrace_scout", {
      arguments: {
        reportPath: "{{input.reportPath}}"
      }
    }),

    toolStep("reproduction", "flaketrace_reproduction", {
      arguments: {
        reproductionPath: "{{input.reproductionPath}}"
      }
    }),

    toolStep("root_cause", "flaketrace_root_cause", {
      arguments: {
        reproductionPath: "{{input.reproductionPath}}",
        findingsPath: "{{input.findingsPath}}"
      }
    }),

    toolStep("repair", "flaketrace_repair", {
      arguments: {
        findingsPath: "{{input.findingsPath}}",
        repairTarget: "{{input.repairTarget}}"
      }
    }),

    toolStep("quality", "flaketrace_quality_check", {
      arguments: {
        findingsPath: "{{input.findingsPath}}"
      }
    }),

    outputStep("final", {
      inputFrom: "nodes.quality.content"
    })
  ]
}).workflow;

// Persist checkpoints and timestamped event logs.

async function saveCheckpoint(event) {
  log(`Omega event: ${event.kind}`, {
    workflowRunId: event.workflowRunId,
    superstep: event.superstep,
    nodeId: event.nodeId
  });

  if (
    event.kind !== "workflow.checkpointed" ||
    !event.checkpoint
  ) {
    return;
  }

  const saved = {
    workflowRunId: event.workflowRunId,
    checkpoint: event.checkpoint
  };

  writeJson(checkpointPath, saved);

  fs.appendFileSync(
    historyPath,
    JSON.stringify({
      timestamp: event.timestamp,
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

  const crashAfter = Number(
    process.env.CRASH_AFTER_SUPERSTEP
  );

  if (
    process.env.CRASH_AFTER_SUPERSTEP &&
    process.env.CRASH_AFTER_SUPERSTEP !== "none" &&
    event.checkpoint.superstep === crashAfter
  ) {
    console.error("SIMULATING PROCESS CRASH NOW!");
    process.exit(99);
  }
}

async function main() {
  const runtime = new OmegaRuntime({
    tools: registry,
    providers: new ProviderRegistry()
  });

  const runner = new AgentWorkflowRunner({
    runtime,
    onEvent: saveCheckpoint
  });

  const input = {
    reportPath: "./fixtures/sample-test-report.json",
    reproductionPath: "./runs/reproduction-results.json",
    findingsPath: "./runs/root-cause-results.json",
    repairTarget: "fixtures/repair-demo/payment-service.mjs"
  };

  let result;

  if (process.env.RESUME === "true") {
    if (!fs.existsSync(checkpointPath)) {
      throw new Error("No saved checkpoint exists to resume.");
    }

    const saved = readJson(checkpointPath);

    console.log("Resuming from saved checkpoint...");

    result = await runner.resume(
      workflow,
      { input: saved.checkpoint.state.input },
      { checkpoint: saved.checkpoint }
    );
  } else {
    console.log("Starting a new FlakeTrace investigation...");

    result = await runner.run(workflow, { input });
  }

  console.log("\nWorkflow status:", result.status);

  console.log(
    "Morning report:",
    JSON.stringify(result.output, null, 2)
  );

  log("Full investigation finished", {
    status: result.status
  });
}

main().catch(error => {
  console.error("Full investigation failed:", error);

  log("Full investigation failed", {
    error: error.message
  });

  process.exitCode = 1;
});