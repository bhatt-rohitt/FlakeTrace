export function reproduceInvestigation(investigation) {
  const {
    testName,
    totalAttempts,
    failures,
    passes,
    errors
  } = investigation;

  const failureRate = failures / totalAttempts;

  let result;

  if (failures > 0 && passes > 0) {
    result = "intermittent_failure";
  } else if (failures === totalAttempts) {
    result = "failure_reproduced_in_history";
  } else {
    result = "no_failure_detected";
  }

  return {
    testName,
    attemptsAnalyzed: totalAttempts,
    failures,
    passes,
    failureRate: Number(failureRate.toFixed(2)),
    reproductionResult: result,
    observedErrors: errors
  };
}