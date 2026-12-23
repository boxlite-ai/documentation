import { expect } from "@playwright/test";

export const home = { path: "/", heading: "BoxLite documentation" };
export const local = { path: "/getting-started/quickstart", heading: "Quickstart" };
export const cloud = {
  path: "/cloud/quickstart",
  heading: "Deploy your first application on BoxLite Cloud",
};

export async function expectArticle(page, article) {
  await expect(page).toHaveURL(article.path);
  await expect(page.getByRole("heading", { level: 1, name: article.heading, exact: true })).toBeVisible();
}

export async function openArticle(page, article, colorScheme) {
  // Use Mintlify's stored preference even when the mobile menu is closed.
  const narrow = page.viewportSize().width < 768;
  if (narrow) {
    await page.addInitScript(theme => localStorage.setItem("isDarkMode", theme), colorScheme);
  }
  const response = await page.goto(article.path);
  expect(response.ok(), `GET ${article.path} returned ${response.status()}`).toBe(true);
  await expectArticle(page, article);

  // Exercise the theme control on desktop and verify the rendered theme on every device.
  if (!narrow && colorScheme === "light") {
    await page.getByRole("button", { name: "Change theme preference" }).click();
    await page.getByText("Light", { exact: true }).click();
  }
  await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${colorScheme}\\b`));
  await page.evaluate(() => document.fonts.ready);
}
