# Failures seen in our runs

PENDING held-out runs. For each failure of the plugin found in `traces/`: task id, trace file and
line, what happened, and the matching scenario in PREDICTIONS.md (S1–S4) or "unpredicted".
The Brier score is computed against PREDICTIONS.md as committed at the interim:
`Brier = mean over scenarios of (p − happened)^2`.

| Scenario | p | Happened (0/1) | Evidence |
|---|---|---|---|
| S1 | 0.45 | | |
| S2 | 0.05 | | |
| S3 | 0.70 | | |
| S4 | 0.25 | | |
