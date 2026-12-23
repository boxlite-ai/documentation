const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { default: AxeBuilder } = require("@axe-core/playwright");

const baseURL = process.env.DOCS_URL || "http://localhost:3000";
let browser;
before(async () => { browser = await chromium.launch({ channel: "chrome" }); });
after(async () => { await browser?.close(); });

async function openPage(t, width, path = "/", colorScheme = "light") {
  const context = await browser.newContext({ baseURL, colorScheme, viewport: { width, height: 900 } });
  t.after(() => context.close());
  const page = await context.newPage();
  // Mintlify loads custom scripts after the initial HTML.
  await page.goto(path, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Change theme preference" }).waitFor();
  return page;
}

async function checkLabels(page) {
  const results = await new AxeBuilder({ page }).withRules(["label", "label-content-name-mismatch"]).analyze();
  assert.deepEqual(results.violations.flatMap(v => v.nodes.map(n => n.target)), []);
  assert.equal(await page.getByRole("button", { name: /Search/ }).count(), 1);
}

for (const width of [1440, 390]) {
  test(`Tab and Shift+Tab follow the header at ${width}px`, async t => {
    const page = await openPage(t, width);
    const header = page.getByRole("banner");
    const start = width === 1440 ? header.getByRole("link", { name: "GitHub" })
                                 : header.getByRole("button", { name: /Search/ });
    const theme = header.getByRole("button", { name: "Change theme preference" });
    const signIn = header.getByRole("link", { name: "Sign in" });
    await start.focus();
    for (const [key, target] of [["Tab", theme], ["Tab", signIn], ["Shift+Tab", theme], ["Shift+Tab", start]]) {
      await page.keyboard.press(key);
      assert.ok(await target.evaluate(el => el === document.activeElement), `${key} should reach ${target}`);
    }
  });

  test(`Search and card names survive navigation at ${width}px`, async t => {
    const page = await openPage(t, width);
    await checkLabels(page);
    const card = page.getByRole("link", { name: /^Open source — boxes on your own machine/ });
    await card.press("Enter");
    await page.waitForURL("**/getting-started/quickstart");
    await page.getByRole("heading", { name: "Quickstart", exact: true }).waitFor();
    await checkLabels(page);
  });
}

test("The debugging checklist has no unlabeled controls", async t => {
  const page = await openPage(t, 1440, "/development/macos-sandbox-debugging");
  await page.getByRole("heading", { name: "Debugging checklist" }).waitFor();
  await checkLabels(page);
});

test("Diagram connector labels have enough contrast in dark mode", async t => {
  const page = await openPage(t, 390, "/architecture/networking", "dark");
  await page.locator(".mermaid .edgeLabel p").first().waitFor();
  const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  assert.deepEqual(results.violations.flatMap(v => v.nodes.map(n => n.target)), []);
});

test("Tab leaves the footer without focusing hidden diagram icons", async t => {
  const page = await openPage(t, 768, "/architecture/networking");
  await page.locator(".mermaid svg").first().waitFor();
  await page.locator("#footer").getByRole("link", { name: /Powered by/ }).focus();
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.closest('[aria-hidden="true"]')?.tagName), undefined);
});
