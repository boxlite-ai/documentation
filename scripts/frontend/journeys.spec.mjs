import { expect, test } from "@playwright/test";
import { cloud, expectArticle, home, local, openArticle } from "./pages.mjs";

async function expectPageFits(page) {
  // Code and tables can scroll inside their containers. The page itself must fit.
  await expect.poll(() => page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  }), { message: `Horizontal overflow in pixels on ${page.url()}` }).toBeLessThanOrEqual(0);
}

test.beforeEach(async ({ page, colorScheme }) => {
  await openArticle(page, home, colorScheme);
  await expectPageFits(page);
});

test("Open source leads to the Node.js install command", async ({ page }) => {
  await page.getByRole("link", { name: /^Open source — boxes/ }).press("Enter");
  await expectArticle(page, local);

  await page.getByRole("tab", { name: "Node.js", exact: true }).first().click();
  const install = page.getByRole("tabpanel", { name: "Node.js" }).first();
  await expect(install).toBeVisible();
  await expect(install).toContainText("npm install @boxlite-ai/boxlite");
  await expectPageFits(page);
});

test("Cloud leads to the deployment diagram", async ({ page }) => {
  await page.getByRole("link", { name: /^BoxLite Cloud — boxes/ }).click();
  await expectArticle(page, cloud);

  const diagram = page.getByRole("img", { name: /^Create a Cloud box, deploy an application/ });
  await expect(diagram).toBeVisible();
  await diagram.scrollIntoViewIfNeeded();
  await diagram.evaluate(image => image.decode());
  await expectPageFits(page);
});
