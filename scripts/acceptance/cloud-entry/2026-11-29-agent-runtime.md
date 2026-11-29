# Agent runtime quickstart acceptance — 2026-11-29

## Journey

Source: cloud/agent-runtime.mdx. Sidebar: Agent runtime quickstart. Cloud homepage: Long-running workloads → Host an agent runtime. The manual agent deployment index links to this onboarding journey.

The user deploys Hermes, configures a host-scoped model Secret, opens an authenticated HTTPS Gateway, asks it to create /opt/data/launch-plan.md, and sends another independent request to update that same file. Read-only Python and TypeScript clients then retrieve the unfinished tasks through Hermes. Explicit stop/start checks that both Gateway and the workspace recover.

## Production evidence

Cloud endpoint: https://api.boxlite.ai. The final run used the app credential explicitly supplied by the user during this task. Model: MiniMax-M3 via https://api.minimaxi.com/v1 using native OpenAI Chat Completions and tool calls. No protocol adapter or mocked response was used.

Runtime: Python SDK 0.15.0 and official CLI 0.15.0. Python HTTP client uses urllib; TypeScript uses native fetch through tsx. The final client scripts were extracted from the documentation. Both CLI task blocks were executed verbatim with configured environment values.

Hermes image: docker.io/nousresearch/hermes-agent@sha256:a11574b7fe8e1631d7d88d556677dac693bc058abf558cdeb899155688c1bf05.

| Check | Evidence | Result |
|---|---|---|
| Main deployment | f1wdt11uTSDR, named personal-agent | Created, configured, started |
| Final create script | fsct1eXwxfrq, test-only name substitution | Printed ID and started successfully |
| Readiness | Public /health | HTTP 200 |
| Authentication | Task POST without caller key | HTTP 401 |
| First task through curl | Agent created three unchecked plan items | finish_reason=stop; file independently read through CLI |
| Follow-up task through curl | Agent checked Build prototype and appended Publish demo | finish_reason=stop; original items preserved |
| Python client | Read remaining tasks without modifying the file | Exit 0, three correct unfinished items |
| TypeScript client | Same read-only task | Exit 0, three correct unfinished items |
| Explicit stop/start | Waited for stopped, started same box, reached same URL | File unchanged; a new real agent request succeeded |
| Secret boundary | Read config.yaml, .env, and accessible /proc process environments | No real model or Cloud key; expected model placeholder present |

The credential audit is scoped to those files and readable process environments, not exhaustive disk or memory forensics. The Gateway caller key intentionally exists in the guest; it is distinct from the real model key and Cloud key.

The saved command is sleep infinity. The official image's entrypoint and s6 supervisor run Gateway, enabled by its native HERMES_GATEWAY_BOOTSTRAP_STATE=running setting. This was checked against the image's stage2-hook.sh and container_boot.py and verified across a real stop/start. The existing Hermes deployment guide now uses the same startup configuration and explicit Secret header mapping.

## Findings and limits

- Some initial creates returned “Timed out waiting for box … to reach started” after registering the box. Inspection and configuration recovered the existing box; no duplicate creation was needed. The final create example checks for the registered name on that specific timeout. Lookup by name was verified against the live SDK. The final creation run itself completed normally.
- The original local default credential's environment stopped both Hermes and plain Python boxes prematurely. Python probes with auto_stop=0 and auto_stop=3600 both stopped with exit 137. This was not established as a Hermes failure, idle-stop bug, or billing problem. Earlier speculation about duplicate Gateway processes did not establish the cause of those stops.
- The user supplied another app credential. The complete journey passed there with auto_stop=0. The old environment's unexplained stops remain a separate investigation.
- Automatic idle-stop and HTTP-triggered wake are optional links, not requirements or acceptance claims of this run. This run verified explicit stop/start and authenticated public access.
- Workspace continuity was verified. Automatic conversation memory, messenger integrations, and scheduled background tasks were not claimed or tested.

## Cleanup and documentation

All test boxes in the original environment were removed, preserving its five pre-existing boxes. All three test boxes in the replacement environment were removed and its seven pre-existing boxes were preserved. Local transient Cloud and Gateway credential files were removed after acceptance.

Generated index, lint, structure, whitespace, Mintlify build, and broken-link checks passed for 198 pages. Python and Bash snippet syntax checks passed. Browser verification clicked the homepage card, confirmed all three quickstart sidebar entries, and opened the TypeScript tab with no page-wide horizontal overflow.

Redacted receipts and test helpers: /private/tmp/agent-runtime-20261129/. No push or production documentation deployment was performed.
