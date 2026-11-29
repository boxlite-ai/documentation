# Cloud report-app quickstart acceptance — 2026-11-27

## Final journey

The quickstart now publishes and updates a report app rather than returning a one-off JSON value. Source: cloud/quickstart.mdx. The Cloud homepage card and generated llms.txt entry match the new journey.

1. Create a named Python box with a saved HTTP entrypoint, inbound enabled, and idle-stop disabled.
2. Upload report.py outside the public directory, execute it, and write HTML into /workspace/site.
3. Declare a public tunnel for port 8080 and fetch the report from outside Cloud.
4. Change the input, rerun against the same box, and fetch the original URL again.
5. Keep the app available until the user explicitly chooses cleanup.

Core onboarding requires only a Cloud API key. No model API call was necessary, and no MiniMax key was accessed or transmitted. Model summaries link to the Secrets extension.

## Production results

Endpoint: https://api.boxlite.ai (app). Credentials came from the existing authorized CLI credential store and stayed in local clients. Examples were extracted from the documentation, including upload, execution, update, and cleanup commands.

| Client | Version under test | Box ID | Initial HTTP result | Same-box/same-URL update | Cleanup |
| --- | --- | --- | --- | --- | --- |
| Python | SDK 0.15.0; Python 3.11 | m5YRzUibdbnT | 3 orders, $72 | 4 orders, $104 | Passed |
| TypeScript | Main/native SDK 0.14.1; Node 24 | 6r9BUuLFHDrX | 3 orders, $72 | 4 orders, $104 | Passed |
| CLI | 0.15.0, official installer | SBP0VJEhLL2o | 3 orders, $72 | 4 orders, $104 | Passed |

Python additionally passed stop → observe stopped state → start → public HTTP, preserving the updated report and restarting the service from its saved entrypoint. Automatic wake-on-access was not part of this acceptance.

The TypeScript box was also opened in a browser. Its rendered report screenshot is images/cloud/quickstart-sales-report.png.

## Installation limitation

The npm main package is 0.15.0, but npm reports no matching @boxlite-ai/boxlite-darwin-arm64@0.15.0. The available native package is 0.14.1. Both main and native packages were set to 0.14.1 for TypeScript acceptance. This verifies example behavior, not the unpinned latest-install path on macOS ARM64. That installation path requires another acceptance after the platform package is published.

## Corrections found by execution

- Current Python tunnel API takes an IP/port tuple; use ("127.0.0.1", 8080). The wildcard bind address is not a valid tunnel target.
- TypeScript uses node:net SocketAddress for the tunnel target.
- File copy cannot reach the guest's /tmp mount; upload report.py to /report.py, outside the served directory.
- CLI create needs `--` before the HTTP server's `-m` argument.
- Stop is asynchronous; the restart acceptance waits for the stopped state before starting again.
- Prose currency signs were escaped to avoid accidental MDX math rendering.

## Documentation checks

Lint, structure, generated index, whitespace, Mintlify build, and broken-link checks passed. Browser checks covered the initial outcome, language tabs, and the example screenshot. Existing unrelated CI/nav changes were preserved.

Working artifacts and redacted execution receipts: /private/tmp/cloud-report-20261127/.
No deployment or push was performed.

## Homepage card fix — 2026-11-28

The first link audit missed two workload cards because they had no href at all. Added Temporary workloads → /cloud/quickstart and Long-running workloads → /cloud/agent-in-box/index. Verification uses browser clicks and checks the destination pathname and page heading, rather than counting HTTP 200 responses alone. Existing homepage destination links also passed browser navigation checks. Mintlify validation and broken links passed.
