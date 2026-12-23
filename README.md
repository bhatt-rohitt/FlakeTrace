### **# FlakeTrace**



An AI-assisted autonomous system for investigating flaky tests, identifying likely root causes, and validating potential repairs.\*\*



FlakeTrace uses the \*\*Future AGI Omega\*\* workflow framework to coordinate investigation stages and \*\*Tirion\*\* for conditional, AI-assisted repair tasks.



\## Features



\- Automated test investigation: Scans test reports and identifies suspicious failures.

\- Failure reproduction: Re-runs tests to distinguish potentially flaky tests from consistent failures.

\- Root cause analysis: Examines repeated failures and generates evidence-based hypotheses.

\- Tirion-assisted repair: Invokes Tirion when an actionable application-code issue is identified.

\- Quality verification: Runs regression tests before reporting results.

\- Crash recovery: Saves workflow checkpoints and resumes from the last completed stage.

\- Morning report: Produces a structured JSON report of investigation results.



\## Architecture



1\. Scout: Identifies suspicious tests from reports.

2\. Reproduction: Re-runs tests and records outcomes.

3\. Root Cause: Analyzes failure patterns and produces hypotheses.

4\. Repair: Uses Tirion for eligible repair tasks; skips repairs when evidence is insufficient.

5\. Quality Auditor: Runs regression tests and records verification results.



Omega orchestrates the workflow and manages checkpoint-based recovery.



\## Tech Stack



\- Node.js

\- JavaScript (ES Modules)

\- Future AGI Omega

\- Tirion

\- Node.js Test Runner

\- Git and GitHub

\- SonarQube Cloud



\## Getting Started



Install dependencies:



```bash

npm install

```



Run the test suite:



```bash

npm test

```



Run one investigation:



```bash

node src/full-investigation-workflow.mjs

```



Start the six-hour monitoring session:



```bash

node src/overnight-run.mjs

```



\## Crash Recovery



FlakeTrace persists workflow checkpoints and can resume after an interrupted process.



Completed checkpointed stages are skipped during recovery, preventing the workflow from unnecessarily repeating completed work. An interrupted in-flight operation may still need to run again.



\## Validation



\- Completed a six-hour unattended monitoring session.

\- Successfully completed 21 investigation cycles.

\- Demonstrated recovery after deliberate process termination.

\- Passed all 6 regression tests.

\- Achieved a passing SonarQube Cloud Quality Gate.



\## Project



GitHub: https://github.com/bhatt-rohitt/FlakeTrace



SonarQube Cloud: https://sonarcloud.io/project/overview?id=bhatt-rohitt\_FlakeTrace

