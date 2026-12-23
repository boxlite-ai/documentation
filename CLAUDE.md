# BoxLite Documentation Site

## Project Overview

This is the official documentation site for **BoxLite** — a local-first micro-VM sandbox for AI agents. Stateful, lightweight, hardware-level isolation, no daemon required. The site is built with [Mintlify](https://mintlify.com) and deployed automatically on push to `main`.

- **BoxLite repo**: https://github.com/boxlite-ai/boxlite
- **Current versions**: BoxLite Python, Node.js, Rust crate, Go, and CLI are all **v0.10.4**. The Node native packages (`@boxlite-ai/boxlite-darwin-arm64` and the Linux pair) are published at the same version as the wrapper, so `npm install @boxlite-ai/boxlite@latest` resolves a matching binding on every supported platform. Check this line against PyPI and the npm registry before writing a version-dependent claim — it has gone stale before.
- **Platforms**: macOS (Apple Silicon), Linux (KVM), Windows (WSL2)

## Tech Stack

- **Mintlify** — documentation platform (config in `docs.json`)
- **MDX** — Markdown + JSX for page content
- **GitHub App** — auto-deploys to production on push to `main`

## Directory Structure

```
docs.json              # Mintlify config: navigation groups, redirects, theme
llms.txt               # Machine-readable route index — regenerate when navigation changes
index.mdx              # Home page
faq.mdx                # FAQ & troubleshooting
getting-started/       # Install + one quickstart per language
manage-sandbox/        # Box lifecycle, configuration, resources, volumes, network, secrets
agent-tools/           # Capabilities an agent calls: exec, PTY, browser, desktop, MCP, git
agent-in-box/          # An agent living inside the box (Claude Code, tool loops, REST)
human-tools/           # Handing a running box to a person (desktop, browser)
use-cases/             # End-to-end scenario guides (one complete deliverable per page)
guides/                # Production practices, build, deployment, error handling, registry
architecture/          # Overview + internals (components, security, networking, storage)
reference/             # SDK reference — ONE page per language, plus the CLI
development/           # Contributor docs (CLI dev, local E2E, Rust style, investigations)
legal/                 # CLA
assets/diagrams/       # Rendered architecture diagrams (SVG)
scripts/               # Tooling, not docs content (see .mintignore)
.github/workflows/     # GitHub Actions, including docs sync automation
```

### Which directory does a new page belong in?

The distinction that keeps this site free of duplication:

| Layer | Directories | Answers | Owns |
|---|---|---|---|
| **Capability page** | `manage-sandbox/` `agent-tools/` `human-tools/` | "What does this API do, what are its parameters?" | **The parameter tables** |
| **Scenario guide** | `use-cases/` | "How do I ship X end to end?" | The scenario, architecture, trust boundary |

A use-case guide must combine **two or more capabilities** toward a business outcome, and must **link** to capability pages instead of restating their parameter tables. If a proposed guide only re-teaches one capability, it belongs on that capability page instead.

One fact lives on exactly one page. Everything else links to it. When you find the same default value, error string, or parameter table on two pages, delete the copy and link.

### BoxLite Cloud (dual-product docs)

BoxLite Cloud ships in this repo and this `docs.json` as the `BoxLite Cloud` tab, with every page under `cloud/`. Keep it that way:

- **One repo, one `docs.json`.** Never split Cloud into a separate repo or a second Mintlify project. Parallel doc surfaces drift — this project has direct evidence of it (`docs.json` + `mkdocs.yml` + README + homepage nav table previously drifted on 7 of 14 shared labels).
- **All Cloud content lives under `cloud/`.** Nested folders flatten to routes automatically, so however many Cloud pages ship, the repo root only ever grows by that one directory — not a dozen new top-level ones.
- **Three layers, not a duplicated tree:**

  | Layer | Owner | Content |
  |---|---|---|
  | Product shell | Per product line, duplication intentional | Auth, getting a runtime handle, limits, billing, ops |
  | Shared body | Single file, linked from both tabs | Box concepts, agent tools, use cases, SDK reference |
  | Seam | Contract, not content | Shared pages must never assume how the runtime handle was obtained |

- **Concepts are shared, code is not.** Local (`SimpleBox(...)`) and remote (`Boxlite.rest(...)`) have different call shapes — different `exec` signature, different teardown, host bind mounts ignored over REST. A shared page gets runtime-switchable code blocks (local / remote); it never claims one code sample works for both.
- **Every Cloud difference lives on `cloud/vs-opensource`.** Other pages link there instead of restating differences.
- Capability gaps are facts, not promises: "Disabled — the hosted service reports `snapshots_enabled` as false," never "not yet supported."

#### Verifying Cloud facts

Cloud has no public source tree of its own, so a claim about it must rest on one of these, in this order of preference:

1. **The `boxlite` source at `origin/main`** for anything the SDK, CLI, or REST client does — including the Cloud-facing API surface (`apps/api/`) and the preview proxy (`apps/proxy/`). `apps/API.md` catalogues the platform routes.
2. **The live console**, operated in a browser, for anything only the product shows — plans, limits, dialog defaults, console wording.
3. **Unauthenticated route probes** to tell a real route from a missing one: an existing route answers `401`, a missing one `404`. Always probe a deliberately nonexistent route in the same run as a control, or the inference is worthless.

Two public endpoints report Cloud's own configuration and need no credentials: `GET /api/v1/config` returns capability flags, and `GET /api/config` returns client configuration. Prefer them over assumptions about what Cloud enables.

There are **two customer-facing API surfaces**, and pages must not blur them: the SDK REST API under `/v1/...` (bearer `blk_live_...` key, what `Boxlite.rest(...)` drives) and the platform API under `/api/...` (preview URLs, the public flag). Routes guarded by a platform admin role are not customer APIs — do not document them.

## Common Tasks

```bash
# Preview locally
mint dev               # → http://localhost:3000

# Check for broken links
mint broken-links

# Update Mintlify CLI
mint update
```

## Key Conventions

### Page Structure
- Every `.mdx` page must have frontmatter with `title` and `description`
- Use `sidebarTitle` in frontmatter when the nav title should differ from the page title
- Start with introductory context before diving into steps

### Navigation
- All navigation is defined in `docs.json` under `navigation.groups`
- **Never add a page to navigation without creating the file first**
- **Never delete or rename a page without adding a `redirects` entry** in `docs.json` — every route that has ever shipped must keep resolving
- Regenerate `llms.txt` whenever navigation changes

### Writing Style
- Active voice, second person ("you")
- Sentence case for headings
- Bold for UI elements: Click **Settings**
- Code formatting for: file names, commands, paths, code references
- One idea per sentence

### MDX Components
- Use Mintlify built-in components (`Card`, `CardGroup`, `Note`, `Warning`, `Tip`, `Tabs`, `Tab`, `Snippet`, etc.)
- Prefer MDX components over raw HTML
- Code blocks: always include language identifier, add `filename.ext` title when relevant
- Use realistic parameter values, not `foo`/`bar` placeholders

### Theming & design system
The site uses an **ASCII / terminal** design language mirroring the BoxLite console
restyle ([boxlite-ai/boxlite#829](https://github.com/boxlite-ai/boxlite/pull/829)).
Tokens are split across two files:
- `docs.json` → `colors` (`primary` `#00B0F0`), `appearance.default: dark`,
  `fonts` (heading `IBM Plex Mono`, body `Inter`), `background.color`,
  `styling.codeblocks` (github theme).
- `custom.css` → everything Mintlify config can't express: square corners (radius 0),
  bordered card/code surfaces, terminal-dark code panel, cyan step markers, uppercase
  sidebar labels, recolored callouts. Mintlify auto-loads any root `custom.css`.

| Token | Dark | Light |
|-------|------|-------|
| accent (brand) | `#00B0F0` | `#00B0F0` |
| page bg | `#13161B` | `#FFFFFF` |
| card | `#1A1D24` | `#F3F4F6` |
| code panel | `#0D0F13` | `#F7F9FC` |
| border | `#2A2F3A` | `#E2E5EA` |

When adding CSS, target stable Mintlify hooks (`.card`, `.code-block`, `.callout`,
`.steps`, `.sidebar-title`, `table.table`) — utility classes are unstable. Verify both
themes with `mint dev`; mind that Mintlify ships some rules `!important`, so overrides
may need higher specificity (see the code-panel block in `custom.css`).

## Important Files

| File | Purpose |
|------|---------|
| `docs.json` | Mintlify config — navigation structure, theme, colors, logo, links |
| `custom.css` | Terminal/ASCII design system — square corners, surfaces, code panel, accents |
| `index.mdx` | Home page — hero section, feature cards, entry points |
| `.mintignore` | Files excluded from Mintlify build |
| `.github/workflows/sync-from-boxlite.yml` | Auto-syncs docs when BoxLite SDK PRs merge |

## Terminology

Use these terms consistently across all documentation:

| Term | Usage |
|------|-------|
| BoxLite | Local-first micro-VM sandbox (capital B, capital L) |
| LiteBox | The VM instance type (capital L, capital B) |
| box | Generic reference to a sandbox instance (lowercase) |
| SimpleBox / CodeBox / BrowserBox | Python/Node.js SDK box types |
| Guest Agent | The agent running inside the VM |
| Jailer | The security isolation component |
| ShimController | Process lifecycle manager |

### Do not write soft promises

**If something is unsupported, say "not supported".** Never write `coming soon`, `planned`, `not yet supported`, or `not currently supported`.

A `coming soon` makes a promise nobody dated: the reader waits, or chooses BoxLite on the assumption it will land, and gets burned. "Not supported" is a fact they can act on today — they pick an ARM64 Mac or Linux and move on. A capability list is a statement of fact, not a roadmap; roadmaps live in release notes and issues.

The word **`yet`** is the signal. Delete it and the sentence is usually correct.

| Do not write | Write instead |
|---|---|
| `coming soon` / `planned` / `on the roadmap` | `Not supported` |
| `not yet supported` / `not currently supported` | `not supported` |
| `not yet implemented` / `not yet enforced` | `accepted but not enforced` |
| `does not yet guarantee` | `does not guarantee` |

Legitimate exceptions — these describe a point-in-time state, not a future promise, and must not be rewritten: real SDK error strings (`Error: Box not yet created...`), lifecycle descriptions ("VM not yet started"), transient states ("the box is not yet ready"), and prose addressed to the reader ("if you have not yet read...").

`scripts/lint-docs.py` enforces this in CI. Run it before opening a PR:

```bash
python3 scripts/lint-docs.py .
```

### MDX parser hazards

`.mdx` is JSX-flavoured. In prose (outside code fences), these break the build:

- `<SOMETHING>` is parsed as a JSX tag. Wrap placeholders in backticks: `` `<YOUR_API_KEY>` ``, never bare.
- `{...}` is parsed as a JavaScript expression. Wrap paths and objects in backticks: `` `GET /executions/{id}` ``.

Inside fenced code blocks both are safe. Placeholders use the `<YOUR_THING>` form — angle brackets, not square brackets, since `[...]` is link syntax.

<!-- agent-tooling:guidance:begin rev=490553f3e51f sha256=aeb9ca081c28 -->

> Managed by **boxlite-ai/agent-tooling** — do not edit between the markers. Change `plugins/boxlite-agent-tooling/guidance/workflow.md` there, then rerun `./.agent-tooling/install.sh` here.

## Workflow

Every change goes: understand → research → design → implement → test → verify.

Apply the `boxlite-clean-code` skill for design, implementation, refactoring, and maintainability review.
Apply the `boxlite-frontend-engineering` skill to web UI design or code.

MANDATORY: File all agent-tooling issues from any consumer in [upstream GitHub Issues](https://github.com/boxlite-ai/agent-tooling/issues).

### Progression

A passed stage starts the next one; never ask whether to continue.

| When | Next, without asking |
| --- | --- |
| The edit gate requires a design | Research, write, register and audit it |
| The design audit records PASS and advice is recorded | Start implementing |
| Implementation is finished and its checks pass | Commit and push |
| The commit and push audits record PASS and the push succeeds | Open a draft PR |

Pause only when:

- A gate asks for a human choice: PR size above 400, a stopped audit loop, an API compatibility decision, or a disclosure approval.
- A recorded advice item would change the design's approach or scope.
- The next action is destructive or cannot be undone.
- The request cannot answer a requirement that changes the result.

Report design advisories and advice in the final reply and the PR; adopt an item only after the human accepts it.

### Understand

- Read this file, the nearest README/CONTRIBUTING, relevant docs, and the actual source before editing.
- Reproduce-before-fix: when fixing a bug, write the failing test first, observe it fail, then fix.
- If docs and code disagree, record the conflict and ask before assuming the architecture.

### Research and design

Apply the `boxlite-design-doc` skill before implementation.

### Documentation (every PR)

- Every PR, including drafts, must add or update meaningful project docs; prefer existing docs.
- Explain changed behavior, usage, contracts, or maintenance, including refactor rationale.
- Link the changed section and check it against the final diff.
- Design links, PR summaries, file lists, formatting, and token edits alone do not count.

### Implement

- Calculate paths from known roots; never assume them.
- Complete setup before irreversible operations.
- Never commit secrets; validate before SQL/shell/URL/path/HTML/prompt construction; avoid shell execution with untrusted input.
- Don't paste long excerpts from books, tickets, or logs into source comments.
- Add dependencies only when they materially reduce risk or complexity.

#### PR size and decomposition

| Case | Rule |
| --- | --- |
| Target | Prefer 100–200 added code lines; 400 is a bypassable guideline, including drafts |
| Measure | Estimate before coding; measure against the intended base before every PR creation/update |
| Count | Source, scripts, configuration, generated code, and unfamiliar files |
| Exclude | `*.spec.ts`, `*_test.go`, `tests` directories, recognized documentation, data/assets, and lockfiles |
| Above 400 | Ask the user to choose **Bypass limit** or **Split PR**; never infer a choice |
| Bypass | Needs no written justification and applies only to the current diff; diff changes require a new decision |
| Split | Tested PRs under one tracking issue, native GitHub stacks for dependencies; follow the installed plugin's `.agents/prompts/pr/split-pr-tracking-issue.md` |
| Choice window | Allow **5 minutes**; silence defaults to splitting; follow the installed plugin's `.agents/prompts/pr/pr-size-exception.md` and `.agents/prompts/pr/pr-size-expired.md` |
| Reconsider | A split choice or expired request, only after explicit human instruction |

### Test

Classify each behavioral claim against its base contract:

| Claim | Proof |
| --- | --- |
| Fixes to existing behavior, including through new APIs/wrappers | Keep defect proof, below |
| New entry points over unchanged, correct dependencies | New-contract proof; dependency reuse alone is not a fix |
| Wholly new contracts | Verify base/source evidence of no equivalent prior contract; run positive, negative, and boundary tests against the implementation; mark full-revert defect proof not applicable with a reason; new security APIs also need allowed/denied checks at real security boundaries |
| Mixed changes | Apply both standards, defect proof and new-contract proof, per claim |

#### Defect proof

For each test added with a fix, run these steps manually, in order:

1. Revert **every** production change: restore every non-test file to its pre-fix state; only the test remains.
2. If API, signature, or schema changes prevent compilation or reaching the defect check, keep production reverted.
3. In that case only, add the smallest temporary test-only compatibility adapter for the old contract.
4. The test-only compatibility adapter may adjust setup or invocation only; it must not implement the fix, alter the defect check, or become the failure signal.
5. Run the test: it must reach the defect check and fail for the original bug; log the failure signal (assertion, hang, panic).
6. If no adapter preserves the signal, stop and report the blocker.
7. Remove the adapter, restore all production changes, and rerun: the test must pass.

- **Partial reverts, mental simulation, and assumed failure are cheating.**
- Without the failing run, a pass cannot prove the test catches the bug or the fix is necessary.

#### API contracts

- OpenAPI files matching `*openapi*.yaml` require the installed plugin's `guidance/api-compatibility.md`; new optional SDK parameters need local before/after request tests.
- For those files, explain breaking/default changes, recommend GitHub issue discussion, and require explicit user confirmation to skip the gate.

#### Test rules

- Missing APIs, compilation errors, and setup errors never reproduce a defect.
- Test data must come from production code under test, across a boundary where behavior can fail.
- Asserting on a value built entirely by the test proves nothing, for example a substring the test itself inserted.
- Add or update tests when behavior changes around branching, parsing, retries, security checks, or boundaries.
- Focus tests on the reason for the change, and test project code, not just stdlib or frameworks.
- Put temporary tests without project-symbol references in a temporary directory, outside production tests.
- Fix the code; never weaken a test to force a pass.

### Cross-cutting (apply at every phase)

- Verify external findings against the working tree with `git grep` and `git diff` before acting; reviews, lint, and PR comments may reference stale code.
- Fix every evidenced site of the same defect in one pass; do not speculate.
- Different nearby defects are adjacent work; one site does not resolve a systemic bug.
- When behavior changes, remove superseded code, comments, prose, old-contract tests, and broken references in the same change. Comments describe the current contract for a reader at HEAD: no legacy comments or removal narration ("no longer", "was removed", "now requires"). "Deprecated", "legacy" or a compatibility reason may explain a current API, state or behavior.
- Search all replaced terms, not just edited files; contradictory prose misleads readers.

Scope:

- Stay inside the ask: do and discuss only what the request needs; "drop X" means drop X.
- File adjacent bugs, cleanup, or topics in a GitHub/Linear issue or docs note; mention them in one closing line, never a change or section.
- If SessionStart supplies a follow-up queue, record verified unresolved findings there. Acknowledge the exact pending revisions before Stop, including an empty list.

### Disclosure

- Run required design, commit and push reviews without a disclosure prompt. Configured auditors, advisors and referees may receive their assigned inputs, including retries.
- Public artifacts and other delegates need public evidence or disclosure approval for the exact content and destination.
- This covers private messages, memory citations, local paths, internal context, and paraphrases.
- Omit uncertain material.
- Edits invalidate approval; task authorization and hook passes grant none.
- Exception: ledger issues the post-push hook files in the audited repository need no per-post approval; the hook posts only privacy-scanned text linking pushed code.

### Communication

- Apply the `boxlite-research` skill before asking decision questions.
- Apply the `boxlite-writing` skill.
- Apply `boxlite-pr-preparation` for every PR, including drafts and description edits.

<!-- agent-tooling:guidance:end -->
