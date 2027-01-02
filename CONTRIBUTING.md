# Contribute to the BoxLite documentation

This repo is the docs site at **https://docs.boxlite.ai**. It is built with
[Mintlify](https://mintlify.com): `docs.json` holds the navigation and theme,
every page is an `.mdx` file, and **a push to `main` deploys production**.

This guide covers how to ship a change. The rules for *what to write* live in
`AGENTS.md` / `CLAUDE.md` at the repo root — read those before your first page.

---

## Step 0 — find out what access you have

This decides your whole workflow, so check it before anything else:

```bash
gh api repos/boxlite-ai/documentation --jq .permissions
```

| What it prints | What you can do |
|---|---|
| `"push": true` | Create branches directly on `boxlite-ai/documentation` |
| `"push": false` | **Fork the repo.** You cannot push a branch here, so `npm run deploy:preview` will fail |

Most new joiners start at `read` (`"push": false`). That is normal — take
**Path B** below. Ask an admin (currently @DorianZheng) if you need write.

---

## Setup (once)

```bash
git clone https://github.com/boxlite-ai/documentation.git
cd documentation
npm ci --ignore-scripts    # Use Node.js 24 and the committed lockfile
npx playwright install chromium webkit
brew install gh  # GitHub CLI
```

If you are on Path B, also fork on GitHub and add your fork as a remote:

```bash
gh repo fork boxlite-ai/documentation --remote=false
git remote add fork https://github.com/<YOUR_GITHUB_USER>/documentation.git
```

### Agent tooling

To use [BoxLite agent tooling](https://github.com/boxlite-ai/agent-tooling#get-started),
check the prerequisites and review any custom Git hooks first. Run the installer
from each worktree to set its Git hooks and refresh the managed sections of
`AGENTS.md` and `CLAUDE.md`.

```bash
./.agent-tooling/install.sh
git config --worktree --get core.hooksPath
```

In Codex, start a new task and review the project and plugin hooks with
`/hooks`. For linked worktrees, Codex reads `.codex/hooks.json` from the main
checkout. In Claude Code, run `/reload-plugins` or start a new session.

---

## The lifecycle

### Path A — you have write access

```
①  git switch -c docs/your-change     branch from an up-to-date main
②  edit pages
③  npm run dev                        local preview, http://localhost:3000
④  git commit -am "docs: ..."
⑤  npm run check                      build and check internal links
   npm run test:frontend              test the rendered site
   npm run lighthouse                 measure the compressed export
⑥  python3 scripts/lint-docs.py .     lint documentation prose
⑦  python3 scripts/gen-llms-txt.py    regenerate if you touched nav OR frontmatter
⑧  npm run deploy:preview             push + open PR; Mintlify builds a preview
⑨  review the *.mintlify.app link     light/dark, desktop/mobile
⑩  gh pr merge <PR#> --squash --delete-branch
                                      main updates → production deploys (~1 min)
```

### Path B — you have read access

Identical, except you push to your fork and open the PR across:

```bash
git switch -c docs/your-change
# ... edit, preview, check, commit ...
git push -u fork docs/your-change
gh pr create --repo boxlite-ai/documentation --base main \
  --head <YOUR_GITHUB_USER>:docs/your-change --fill
```

Mintlify posts the preview link on the PR either way. You will need a
maintainer to merge.

### No clone at all

For a typo: open the page on github.com, click the pencil icon — GitHub forks
for you — and open a PR. Mintlify still builds a preview.

---

## What the robots check

[Docs lint](.github/workflows/docs-lint.yml), [Docs frontend](.github/workflows/frontend.yml)
and [Docs Lighthouse](.github/workflows/lighthouse.yml) run on pull requests and pushes
to `main`. Keep the blocking commands in `.agent-tooling/profile.json` aligned with these workflows.

| CI step | Local command | What it rejects |
|---|---|---|
| No soft promises | `python3 scripts/lint-docs.py .` | `coming soon`, `planned`, `not yet supported` — see the soft-promises section in `AGENTS.md` |
| Docs lint regression tests | `python3 scripts/test-lint-docs.py` | Linting dependency files or audit notes, or allowing unapproved subscription statuses |
| llms.txt in sync | `python3 scripts/gen-llms-txt.py --check` | An `llms.txt` that no longer matches `docs.json` and page frontmatter |
| Structure | `python3 scripts/check-structure.py .` | Missing navigation targets, MDX hazards, and empty parameter defaults |

### Frontend checks

To reproduce CI after [setup](#setup-once), run these commands from the repository root.
On Linux, install system libraries with `npx playwright install --with-deps chromium webkit`.

```bash
npm run check
npm run test:frontend
npm run lighthouse
```

| Check | What fails the job |
| --- | --- |
| Mintlify | A build error, broken internal route, broken snippet link or missing redirect destination |
| Playwright journeys | A wrong quickstart URL or heading, a missing Node.js install example, an unreadable deployment diagram or horizontal page overflow |
| Playwright accessibility | Any axe violation of the tested WCAG A and AA rules through WCAG 2.2 on the home page or either quickstart |
| Lighthouse | Incomplete measurements, a wrong page or device, or a missed [performance or accessibility budget](#lighthouse-budgets) |

The Mintlify job reports heading fragments with `npm run check:anchors` without failing the job.
Some existing links target missing sections, including [plan limits](cloud/box-costs.mdx).
CI skips external link checks.

Keep port `3947` free so Playwright can start its own preview at `http://localhost:3947`.

Chromium checks light and dark themes on desktop and at 320 px. WebKit repeats
both journeys at 320 px in dark mode. The tests verify the active theme, switch
languages with a mouse or touch, go Back from the local quickstart and reload the Cloud page.

Only Chromium runs axe. Check keyboard focus and screen reader announcements manually.

For example, both home page cards can link to Cloud and pass the route check.
The Open source test waits up to ten seconds for a native link or a mounted click handler.
It presses Enter once and expects `/getting-started/quickstart`.

To isolate the failure, run `npm run test:frontend -- journeys.spec.mjs`.

For accessibility failures, open **Docs frontend** → **Playwright** and download
the **playwright-report** artifact from the run summary within seven days.
Extract the archive and run `npx playwright show-report` with the directory containing `index.html`.
Each scan attaches `axe.json` with affected elements and repair guidance.

To review the latest local screenshots and failure traces, run
`npx playwright show-report scripts/frontend/playwright-report`.
Contrast and visible-label violations fail the check even when they predate your change.

When updating Mintlify, review the version-specific `overrides` in `package.json`.
They replace upstream pins for `sharp`, `js-yaml` and `semver` with patched releases.
Remove each override when its parent ships a patched dependency, then rerun `npm audit` and the frontend checks.

### Documentation analytics

[analytics.js](analytics.js) records guide visits on `https://docs.boxlite.ai`.
Use **Your privacy choices** in the footer to allow or reject PostHog analytics.
Global Privacy Control, blocked storage or missing Web Locks or BroadcastChannel support leave analytics off.

Without a saved choice, the script checks the country once per document
using the docs host's [Cloudflare diagnostic](https://developers.cloudflare.com/support/troubleshooting/general-troubleshooting/gathering-information-for-troubleshooting-sites/).

Keep only the decision in memory. Never log the response or forward it to
analytics because it contains the reader's IP.

| Regional default | Automatic banner | Pageview |
| --- | --- | --- |
| EEA, UK, Brazil, Turkey, China, South Korea, India or confirmed Quebec | Show | Wait for approval |
| Other recognized countries outside Canada or a confirmed Canadian subdivision outside Quebec | Hidden | Send unless rejected |
| Unknown location, bad response or timeout | Hidden | Wait for a manual choice |

Only Canada needs a second request. The [scoped URL](https://boxlite-blog.vercel.app/blog/api/analytics-consent?scope=CA)
must return a single boolean `canadaRequiresOptIn` based on a confirmed Canadian province or territory.
Both requests share a three-second timeout.

An unscoped `requireOptIn` answer cannot establish agreement on the country.
Until the scoped response is available, Canada uses manual choices only.

Review the [regional defaults](https://github.com/boxlite-ai/documentation/issues/92)
alongside the blog and website when the policy changes.

An approval or rejection lasts up to 180 days in docs-origin local storage.
Rejection replaces the record without IDs.

Allowed pageviews use a random browser ID. A stored automatic ID grants
no permission on a new document.

Tabs serialize this replacement and each pageview request
through the same [Web Lock](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API).
A request started before withdrawal can finish afterward.

If storage is full, a failed approval leaves the previous rejection intact.

If saving a rejection fails, the script tries to remove the old record
and save the rejection again. If removal or the retry fails, the script
requests a separate Web Lock and broadcasts the withdrawal to open tabs.

That lock blocks pageviews for the lifetime of the rejecting document.
Reloading, leaving the document or closing the tab can release the lock.
If the browser prevented both saving and removal, even a reload in the same
tab can restore the previous approval and resume collection.

```text
Reader               Docs tab with the lock          PostHog
Allow analytics   →  Save approval and IDs        →  Home pageview
Open Cloud guide  →  Read approval, reuse IDs     →  Guide pageview
Reject analytics  →  Save rejection and erase IDs
Open another tab  →  Read rejection and skip capture

Storage blocked      Rejecting tab                 Other tab
Reject analytics  →  Save and removal fail
                     Hold withdrawal lock       →  Skip dispatch even with old approval
                     Broadcast rejection        →  Suspend on receipt
Reload document   →  Release lock               →  Reloaded page reads stored choice
```

Mintlify fires `mintlify:navigate` on article changes. The script uses the
pathname to deduplicate notifications and sends one `$pageview` for each
newly displayed path.

Only a navigation notification confirms a path change. Storage events
and delayed regional answers use the last confirmed guide while the next
route loads. A queued rejection still applies if navigation removes the footer.

Reloading or returning from a missing page counts again. Same-page anchors
do not. Approving analytics in another tab counts the guide on display
if the tab has not sent that pageview.

The payload includes the host, origin plus path,
pathname, timestamp, browser ID and a [session ID](https://posthog.com/docs/data/sessions).
The session rotates after 30 minutes without a pageview or 24 hours total.

Keep Mintlify's built-in PostHog integration disabled. A second tracker could
count the same view twice or bypass consent.

Only use a public project token
for the [capture API](https://posthog.com/docs/api/capture). Keep credentials,
referrer headers, search terms and fragments out of requests. Never add a
personal API key to files served by Mintlify.

Run `npm run test:frontend -- analytics.spec.mjs` to test with local Mintlify
content at an intercepted production origin. These tests intercept regional
lookups and capture requests. Hosted previews and localhost should show no analytics panel
and send no BoxLite PostHog events.

To estimate readership, filter PostHog pageviews by host `docs.boxlite.ai`
and count unique users across the entire period. Shared devices can combine
readers, and separate browsers can count one reader more than once.

### Lighthouse budgets

Install stable Google Chrome, Bash and `unzip` on macOS or Linux. Keep port `3948` free.
Lighthouse uses the system Chrome installation so [Ubuntu can sandbox it](https://pptr.dev/troubleshooting#issues-with-apparmor-on-ubuntu).

Lighthouse measures a fresh `mint export` over a local HTTP server with compression.
This keeps the development server's uncompressed scripts out of the transfer measurement.

To run one device, use `npm run lighthouse -- --project=mobile` or substitute `desktop`.

Each device loads the home page and both quickstarts five times each in fresh browsers.
Every sample must match the URL, heading and device and contain all six metrics.
CI checks [font delivery](#font-delivery) on every load and evaluates each metric's median separately for each page and device.

| Metric | Local result |
| --- | --- |
| Accessibility | Fail below 100 |
| Largest Contentful Paint | Fail above 4 seconds |
| Cumulative Layout Shift | Fail above 0.1 |
| Transferred bytes | Fail above 1,600 KiB |
| Performance | Warn below 90 |
| Total Blocking Time | Record for comparison |

When Mintlify reports a successful deployment from `main` to
[docs.boxlite.ai](https://docs.boxlite.ai), CI measures the live home page three times
per device. This diagnostic warns at 800 KiB transferred, 100 ms of Total Blocking Time
or a failed font check.
Publishing runs independently.

A later deployment can replace the page before the check runs.
Use `LIGHTHOUSE_LIVE=true npm run lighthouse` to repeat it against the current site.

Open the **Docs Lighthouse** run and download **lighthouse-mobile** or
**lighthouse-desktop** within seven days. Each completed measurement produces
an HTML report and raw JSON, including when a budget fails. Local reports appear in
`scripts/frontend/lighthouse-reports/`.

### Font delivery

Keep font sources in [custom.css](custom.css). Mintlify can turn local font paths
in `docs.json` into cross-origin preloads on hosted pages. A blocked font can
count as zero bytes in Lighthouse even when readers see a fallback font.

On the home page and both quickstarts, expect one successful request each for
Manrope, Newsreader and Commit Mono from the page's origin. The combined response
bodies must fit in 80 KiB. The Inter rule points Mintlify's default preload at
Manrope so the browser can reuse the download.

To verify a hosted preview, disable the browser cache and reload with the
**Font** filter in **Network**. Check **Rendered Fonts** in **Elements** for
the heading, prose and a code sample. The [concurrency guide](development/concurrent-exec-deadlock.mdx)
also uses symbols such as `✓` that load `commit-mono-extra.woff2`.

To regenerate the files, install [FontTools](https://fonttools.readthedocs.io/en/latest/)
with its `woff` extra. Use the original variable fonts from the
[theme commit](https://github.com/boxlite-ai/documentation/commit/5486410e5d5e36b593d9cf84ef91d77a6a221ca1).
Keep the licenses in `assets/fonts/`.

```bash
work=$(mktemp -d)
git show 5486410:assets/fonts/newsreader.woff2 > "$work/newsreader.woff2"
git show 5486410:assets/fonts/commit-mono.woff2 > "$work/code.woff2"
fonttools varLib.instancer --no-recalc-timestamp "$work/newsreader.woff2" wght=440 -o assets/fonts/newsreader.woff2
fonttools varLib.instancer --no-recalc-timestamp "$work/code.woff2" ital=0 -o "$work/upright.woff2"
fonttools subset "$work/upright.woff2" --flavor=woff2 --layout-features='*' \
  --unicodes='U+0000-00FF,U+2000-206F,U+2190-21FF,U+2500-257F' --output-file=assets/fonts/commit-mono.woff2
fonttools subset "$work/upright.woff2" --flavor=woff2 --layout-features='*' \
  --unicodes='U+0100-1FFF,U+2070-218F,U+2200-24FF,U+2580-FFFF' --output-file=assets/fonts/commit-mono-extra.woff2
```

Keep both character ranges aligned with the CSS `unicode-range` declarations.
Run `npm run lighthouse` after changing the files or the theme.

### The trap: the deploy does not wait for CI

Mintlify's GitHub App and GitHub Actions are independent. A push to `main` with
a **failing** lint still deploys. This is not theoretical — commits `f48f6d9`
and `4598403` shipped correct pages to production while `Docs lint` was red for
a full day, because `llms.txt` had gone stale and nobody was looking at the
Actions tab.

So: **a correct site is not evidence of a green repo.** After anything lands on
`main`, check it:

```bash
gh run list --repo boxlite-ai/documentation --workflow docs-lint.yml --limit 3
gh run list --repo boxlite-ai/documentation --workflow frontend.yml --limit 3
gh run list --repo boxlite-ai/documentation --workflow lighthouse.yml --limit 3
```

---

## Scheduled workflow access

The daily summary uses the read-only Actions token to list public SDK pull requests.
The sync uses its job token to read PRs and mark changes that need no documentation.
When a docs PR is needed, the BoxLite Docs Sync app opens it so CI starts automatically.

| Setting | Required value |
| --- | --- |
| App installation | Only `boxlite-ai/documentation`, with Contents and Pull requests read/write and Metadata read |
| GitHub Actions [workload federation](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/creating-a-workload-federation-policy-for-a-github-app) | `.github/workflows/sync-from-boxlite.yml` on `main` for `schedule` and `workflow_dispatch` |
| Repository variable | `DOCS_SYNC_APP_CLIENT_ID` holds the app's public client ID |

After a change, run both checks from this repository.

```bash
gh workflow run sync-from-boxlite.yml --ref main -f verify_only=true
gh workflow run daily-pr-summary.yml --ref main -f verify_only=true
```

Check the run logs for a single-repository App token, a dry-run push and PR counts.
Verification skips Claude, branch creation, PR creation and email delivery.
For an authentication failure, check the installation and trust policy above before retrying.
Suspend the sync app to stop publishing while keeping the daily summary independent.

---

## Rules of the road

- **Do not push to `main` directly.** Production is "merge the PR". Note that
  this is *team policy, not a guardrail* — the `main` ruleset only blocks
  deletion and force-pushes, so nothing stops a direct push. Do not rely on
  GitHub to catch you.
- **Preview = PR.** Mintlify builds a preview when a PR is opened against
  `main`, not on a bare branch push, and rebuilds on every push to that PR.
- **Never delete or rename a page without a `redirects` entry** in `docs.json`.
  Every route that has ever shipped must keep resolving.
- **Never add a page to navigation before the file exists.**
- **There is no `mint deploy`.** Mintlify only publishes what lands on `main`.

---

## Writing: the short version

The full rules are in `AGENTS.md` / `CLAUDE.md`. These are the ones that get
violated most often:

- **Verify, then write.** Every factual claim rests on source you read, output
  you ran, or a live probe you made. Never on recall and never on "it should
  be". If you cannot verify it, do not publish it.
- **One fact lives on exactly one page.** Everything else links to it. When the
  same default value or parameter table appears twice, delete the copy.
- **If something is unsupported, write "not supported".** Never `coming soon`.
  The word `yet` is the signal — delete it and the sentence is usually right.
- **Active voice, second person, one idea per sentence.**
- **Code blocks must be runnable as-is** — imports, initialization, and error
  handling included. Placeholders look like `<YOUR_API_KEY>`.
- **MDX is JSX-flavoured.** Outside code fences, a bare `<SOMETHING>` is parsed
  as a tag and a bare `{...}` as an expression. Wrap both in backticks.

### Verifying a claim about Cloud

Cloud has no public source tree, so a claim rests on one of these, in order:

1. The `boxlite` source at `origin/main` for anything the SDK, CLI, or REST
   client does.
2. The live console, for anything only the product shows.
3. **Route probes with a control.** An existing route answers `401`, a missing
   one `404`. Always probe a deliberately nonexistent route in the same run —
   without the control the inference is worthless.

```bash
curl -s -o /dev/null -w '%{http_code}\n' -H 'Authorization: Bearer invalid' \
  https://api.boxlite.ai/v1/boxes                 # 401 → route exists
curl -s -o /dev/null -w '%{http_code}\n' -H 'Authorization: Bearer invalid' \
  https://api.boxlite.ai/v1/definitely-not-real   # 404 → control
```

`GET /api/config` and `GET /api/v1/config` report Cloud's own configuration and
need no credentials. Prefer them over assumptions.

---

## Traps that have actually bitten us

Each of these cost real time. They are here so they cost you none.

| Trap | What happened | What to do |
|---|---|---|
| **`llms.txt` stales on *frontmatter* edits** | A page title changed, nobody regenerated, `main` went red for a day | Run `gen-llms-txt.py` after editing a title or description, not just after nav changes |
| **A find-and-replace breaks the prose explaining it** | Replacing a base URL left two troubleshooting rows blaming "the missing `/api` suffix" for a failure that could no longer happen | After any bulk replace, grep the prose around every hit |
| **Published ≠ correct** | Cloud pages taught one API host and the SDK reference taught another, for months | Treat existing pages as claims to verify, not as sources |
| **Your DNS can lie** | A local VPN resolved every host to a `198.18.0.x` fake IP, making a live host look dead | Cross-check with DNS-over-HTTPS: `curl -H 'accept: application/dns-json' 'https://cloudflare-dns.com/dns-query?name=api.boxlite.ai&type=A'` |
| **Environment limits are not doc bugs** | Some failures are your laptop, not the product | Reproduce a second way before filing it as a defect |

---

## Check the docs header and theme

Run `mint dev` and compare the home page with the [website](https://boxlite.ai/)
and [blog](https://boxlite.ai/blog) at the same width. The Scout logo, theme
switch and **Sign in** button should have the same size and position on all
three sites. Test at 1440 px and 390 px, then resize across the 950 px
breakpoint. The top row should keep search visible throughout.

Check the product tabs on desktop and open **Navigation** on mobile.
Scroll down and confirm that the sticky header clears the sidebar and
the first heading when you follow a link in **On this page**.

Check **Light**, **Dark** and **System** on desktop and mobile. The docs have
their own theme preference. A manual website selection does not transfer to
the docs subdomain.

On the [Cloud quickstart](cloud/quickstart.mdx), tab to the diagram's expand
button at mobile width. Its focus ring should stay visible below the sticky header.

Use Tab and Shift+Tab to check that focus follows the visible controls. On
desktop, Tab moves from **GitHub** to the theme switch and then **Sign in**.
On mobile, the same sequence starts at **Search**.

Check these interactions with the keyboard and a screen reader.

- The logo in the header and the mobile drawer should announce **BoxLite
  home** in both themes. It opens the website.
- Open the theme menu, choose **Light** and reopen it. Only **Light** should
  be checked. Escape should return focus to the switch.
- At mobile width, open **More actions** and listen for the dialog name.
  In **Navigation**, a scrollable list should announce **Documentation menu**
  before you reach the first link.
- Press Enter on the **BoxLite Cloud** tab. Focus should reach the new page
  heading. Follow a heading link and go back to check scroll restoration.

With Chrome installed and `mint dev` running, run the browser tests from a
second terminal. Set `DOCS_URL` if the preview uses a different port.

```bash
deps=$(mktemp -d)
npm install --prefix "$deps" playwright @axe-core/playwright
NODE_PATH="$deps/node_modules" node --test scripts/tests/accessibility.cjs
```

[accessibility.js](accessibility.js) updates the keyboard order and accessible
names on page load and on `mintlify:navigate`. Following a card can replace
the article without reloading the header. If Mintlify changes its markup,
check that the search button's accessible name includes the visible shortcut
and each card's name includes its title and any description.

## Where things live

| Path | What it is |
|---|---|
| `docs.json` | Navigation, redirects, theme |
| `AGENTS.md` / `CLAUDE.md` | The content rules |
| `custom.css` | BoxLite colors, typography, controls and keyboard focus styles |
| `accessibility.js` | Keyboard order and accessible names for Mintlify controls |
| `llms.txt` | Generated route index — never hand-edit |
| `scripts/` | Tooling, excluded from the build by `.mintignore` |
| `cloud/` | Everything BoxLite Cloud. Keep it that way |
| `reference/` | One page per language, plus the CLI |
| `use-cases/` | End-to-end guides — one complete deliverable per page |
