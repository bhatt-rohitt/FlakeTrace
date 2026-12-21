const attempt = Number(process.env.FLAKETRACE_ATTEMPT);

console.log(`Executing test attempt ${attempt}`);

if (attempt % 2 === 1) {
  console.error("Simulated connection timeout");
  process.exit(1);
}

console.log("Test passed successfully");
process.exit(0);