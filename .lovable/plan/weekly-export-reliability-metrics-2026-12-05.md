# Weekly export reliability metrics

## Build
- Extend the browser-local weekly HTML/PDF report aggregate to record successful and terminally failed jobs, while preserving existing success counts.
- Derive weekly completion totals, failure counts, and success rates; show an em dash when a week has no completed outcomes.
- Update the overview card with current-week reliability metrics and a recent trend for success rate and failures, retaining completed-export volume.
- Add focused tests for weekly grouping, rate math, empty weeks, migration, and terminal outcome recording.

## Technical details
- Keep metrics independent of the capped export-job history and record each outcome only once at the shared terminal branch after retries resolve.
- Leave unrelated export types and retry attempts out of the report reliability metric.
