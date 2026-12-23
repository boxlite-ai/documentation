import { expect, test } from "@playwright/test";
import { cloud, expectArticle, home, local, openArticle } from "./pages.mjs";

async function expectPageFits(page) {
  // Code and tables can scroll inside their containers. The page itself must fit.
  await expect.poll(() => page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  }), { message: `Horizontal overflow in pixels on ${page.url()}` }).toBeLessThanOrEqual(0);
}

async function readyCard(page, name) {
  const card = page.getByRole("link", { name });
  // A server-rendered div with role=link cannot handle Enter until Mintlify hydrates it.
  await expect.poll(() => card.evaluate(element =>
    element.matches("a[href]") || typeof element.onclick === "function"
  ), { message: `Waiting for ${name} to become interactive` }).toBe(true);
  return card;
}

test.beforeEach(async ({ page, colorScheme }) => {
  await openArticle(page, home, colorScheme);
  await expectPageFits(page);
});

test("Open source leads to the Node.js install command", async ({ page, hasTouch }) => {
  const card = await readyCard(page, /^Open source — boxes/);
  await card.press("Enter");
  await expectArticle(page, local);

  const nodeTab = page.getByRole("tab", { name: "Node.js", exact: true }).first();
  if (hasTouch) await nodeTab.tap();
  else await nodeTab.click();
  const install = page.getByRole("tabpanel", { name: "Node.js" }).first();
  await expect(install).toBeVisible();
  await expect(install).toContainText("npm install @boxlite-ai/boxlite");
  await expectPageFits(page);
  await page.goBack();
  await expectArticle(page, home);
});

test("Cloud leads to the deployment diagram", async ({ page }) => {
  const card = await readyCard(page, /^BoxLite Cloud — boxes/);
  await card.click();
  await expectArticle(page, cloud);
  await page.reload();
  await expectArticle(page, cloud);

  const diagram = page.getByRole("img", { name: /^Create a Cloud box, deploy an application/ });
  await expect(diagram).toBeVisible();
  await diagram.scrollIntoViewIfNeeded();
  await diagram.evaluate(image => image.decode());
  await expectPageFits(page);
});
