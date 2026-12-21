
export function analyzeRootCause(reproduction) {
  const errorGroups = new Map();

  for (const attempt of reproduction.attempts) {
    if (attempt.status === "passed") continue;

    const errorText = (
      attempt.stderr || attempt.stdout || "Unknown error"
    ).trim();

    const signature = errorText
      .split("\n")
      .filter(Boolean)[0];

    if (!errorGroups.has(signature)) {
      errorGroups.set(signature, []);
    }

    errorGroups.get(signature).push(attempt.attempt);
  }

  const findings = [];

  for (const [signature, attempts] of errorGroups) {
    let hypothesis = "Unknown failure cause";
    let recommendation = "Inspect the full test logs and environment.";

    if (/timeout|timed out/i.test(signature)) {
      hypothesis = "Possible network or external service instability";
      recommendation = "Check service availability, network latency and timeout configuration.";
    } else if (/nullpointerexception/i.test(signature)) {
      hypothesis = "Possible null reference in application code";
      recommendation = "Inspect the referenced code location and validate object initialization.";
    } else if (/connection refused/i.test(signature)) {
      hypothesis = "Possible unavailable dependency or service";
      recommendation = "Check service startup, port configuration and dependency health.";
    }

    findings.push({
      errorSignature: signature,
      occurrences: attempts.length,
      failedAttempts: attempts,
      hypothesis,
      recommendation
    });
  }

  return {
    totalAttempts: reproduction.totalAttempts,
    failureRate: reproduction.failureRate,
    findings
  };
}


