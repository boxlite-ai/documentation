# Cloud code interpreter quickstart acceptance — 2026-11-29

## Journey and scope

Source: cloud/code-interpreter.mdx. Homepage Temporary workloads → Code interpreter and the Cloud sidebar now point to this independent quickstart. Web application hosting remains a separate long-running workload.

The application asks a real model to calculate the sum of squares from 1 through 100. The model returns a native run_python tool call containing code. The application creates a network-disabled Cloud box, executes that code, collects its output, removes the box, and returns a native tool_result with the original tool-call ID to the model. The second model request produces the final answer.

Each language's executable script was extracted verbatim from its documentation code block. Credentials were loaded locally from the previously authorized Cloud credential store and MiniMax environment configuration. No credential values are included in this record or passed into a guest.

## Production acceptance

Cloud endpoint: https://api.boxlite.ai (app). Model: MiniMax-M3 through https://api.minimaxi.com/anthropic. Requests use Anthropic Messages and native tool calls; no protocol adapter or mocked model was used.

| Client | Tested client | Final box ID | Execution / model answer | Deleted |
|---|---|---|---|---|
| Python | SDK 0.15.0, Python 3.11 | 00v9wg9vJ16B | 338350 / 338350 | Yes |
| TypeScript | Main and native SDK 0.14.1 | LZDqqPw7o9Qz | 338350 / 338350 | Yes |
| CLI | Official CLI 0.15.0 | 8I9g8lPLWCN3 | 338350 / 338350 | Yes |

The acceptance client queried Cloud after each script to confirm that the box ID no longer existed. Model requests and Cloud requests originate in the local caller. Guest options contain no host environment, Secrets, or mounts.

## Isolation and failure cases

| Case | Box ID | Observed result |
|---|---|---|
| Credential and network isolation | kuGaChEQIIr9 | Guest checks found no Cloud/model key variables; direct socket access to 1.1.1.1:443 failed; box deleted |
| Python handler exception | 9nqbohoaunrt | Intentional RuntimeError, exit 1; box deleted |
| TypeScript handler exception | 1pCeTWeCuO9H | Intentional RuntimeError, exit 1; box deleted |
| CLI generated-code exception | JRa1fgzlBLAD | Real model generated the requested failing code; nonzero local exit; box deleted |
| Python execution timeout | fBU00yj4oh7u | sleep(60) interrupted with exit -15; box deleted; total handler time 8.63 s |
| TypeScript execution timeout | HIXthmSKLiie | sleep(60) interrupted with exit -15; box deleted; total handler time 8.81 s |

The final SDK examples set a 3-second execution timeout for this small calculation and a 15-second result-collection deadline. The CLI has no equivalent exec timeout flag in the tested version; its example and prose explicitly distinguish that limitation.

Earlier tests found two problems: removal can fail with “Box state change in progress,” and longer execution deadlines produced inconsistent result-stream behavior (hanging or an early -1 result). The final examples retry only the state-transition deletion error, at most five attempts, and bound SDK result collection. The final short deadline was verified by the -15 results above. This does not certify longer Cloud execution deadlines. A previous failed cleanup was removed explicitly; all final negative cases deleted their own boxes.

At completion, the account contained only the five pre-existing boxes: 0bkYwFP8MZOa, bPp5VZ6owRqg, OLjJTXFYwce0, TCKB4uu29I3B, and UtltVh44ER3t. No acceptance boxes remained.

## Installation limitation

A fresh registry check reports @boxlite-ai/boxlite at 0.15.0 and @boxlite-ai/boxlite-darwin-arm64 at 0.14.1. TypeScript acceptance uses matching 0.14.1 packages. It verifies the published example's behavior, not an unpinned latest installation on macOS ARM64. The documentation offers Python or CLI when the native package is unavailable; latest-install acceptance must be repeated after that package is published.

## Documentation verification

- Generated llms.txt is current; lint and structural checks passed for 197 pages.
- Git whitespace checks and Mintlify build validation passed; no broken links were reported.
- Browser verification clicked the homepage Code interpreter card into the new page, checked sidebar placement, and opened the TypeScript and CLI tabs.
- Final script extraction matched all three documentation blocks exactly.

Redacted receipts and local test artifacts: /private/tmp/cloud-interpreter-20261129/. Existing unrelated CI navigation work was preserved. No push or production documentation deployment was performed.
