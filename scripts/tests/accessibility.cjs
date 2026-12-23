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

async function checkHomeLink(container) {
  const link = container.getByRole("link", { name: "BoxLite home", exact: true });
  assert.equal(await link.count(), 1);
  assert.equal(await link.getAttribute("href"), "https://boxlite.ai");
}

// Mintlify renders the popup before moving focus into it. The focusin
// handler supplies its accessible names and selection state.
async function waitForPopupFocus(popup) {
  await popup.and(popup.page().locator(":focus-within")).waitFor({ timeout: 5000 });
}

test("The website link has the same name in the header and mobile drawer", async t => {
  const page = await openPage(t, 390, "/", "dark");
  await page.getByRole("button", { name: /^Navigation/ }).first().press("Enter");
  const drawer = page.getByRole("dialog", { name: "Navigation" });
  await waitForPopupFocus(drawer);
  await checkHomeLink(drawer);
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  await checkHomeLink(page.getByRole("banner"));
});

test("The scrollable mobile menu has a short name before the first link", async t => {
  const page = await openPage(t, 390);
  await page.setViewportSize({ width: 390, height: 615 });
  await page.getByRole("button", { name: /^Navigation/ }).first().press("Enter");
  const drawer = page.getByRole("dialog", { name: "Navigation" });
  await waitForPopupFocus(drawer);
  const close = drawer.getByRole("button", { name: "Close navigation" });
  await close.press("Tab");
  const group = drawer.getByRole("group", { name: "Documentation menu", exact: true });
  assert.equal(await group.count(), 1);
  assert.ok(await group.evaluate(el => el === document.activeElement));
  await page.keyboard.press("Tab");
  assert.ok(await drawer.getByRole("link", { name: "BoxLite home" }).evaluate(el => el === document.activeElement));
});

test("More actions announces its name and returns focus when dismissed", async t => {
  const page = await openPage(t, 390);
  const trigger = page.getByRole("banner").getByRole("button", { name: "More actions" });
  await trigger.press("Enter");
  const dialog = page.getByRole("dialog");
  await waitForPopupFocus(dialog);
  assert.equal(await page.getByRole("dialog", { name: "More actions" }).count(), 1);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await trigger.and(page.locator(":focus")).waitFor({ timeout: 5000 });
  assert.ok(await trigger.evaluate(el => el === document.activeElement));
});

test("Theme choices announce the current selection when the menu reopens", async t => {
  const page = await openPage(t, 1440);
  const trigger = page.getByRole("button", { name: "Change theme preference" });
  const menu = page.getByRole("menu");
  for (const choice of ["System", "Light"]) {
    await trigger.press("Enter");
    await waitForPopupFocus(menu);
    assert.equal(await menu.getByRole("menuitemradio", { checked: false }).count(), 2);
    assert.equal(await menu.getByRole("menuitemradio", { name: choice, exact: true, checked: true }).count(), 1);
    if (choice === "System") {
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await menu.waitFor({ state: "hidden" });
      await trigger.and(page.locator(":focus")).waitFor({ timeout: 5000 });
    }
  }
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  await checkHomeLink(page.getByRole("banner"));
});

test("Following a product tab moves keyboard focus to the new article", async t => {
  const page = await openPage(t, 1440);
  const cloud = page.getByRole("banner").getByRole("link", { name: "BoxLite Cloud" });
  await cloud.press("Enter");
  await page.waitForURL("**/cloud");
  const title = page.getByRole("heading", { level: 1, name: "BoxLite Cloud" });
  await title.waitFor();
  assert.ok(await title.evaluate(el => el === document.activeElement));
  await page.keyboard.press("Tab");
  assert.ok(await page.getByRole("main").evaluate(el => el.contains(document.activeElement)));
});
