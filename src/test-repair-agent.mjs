import { runTirionRepair } from "./repair-agent.mjs";

const result = await runTirionRepair({
  filePath: "fixtures/repair-demo/payment-service.mjs",
  hypothesis: "The payment message may be null or undefined.",
  recommendation: "Ensure the function handles a missing payment message safely.",
  timeoutMs: 120000
});

console.log("Tirion repair status:", result.status);
console.log("Exit code:", result.exitCode);
console.log("Tirion output:", result.stdout);
console.error("Tirion errors:", result.stderr);