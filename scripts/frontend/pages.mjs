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
  const response = await page.goto(article.path);
  expect(response.ok(), `GET ${article.path} returned ${response.status()}`).toBe(true);
  await expectArticle(page, article);

  // The site defaults to dark even when the operating system prefers light.
  if (colorScheme === "light") {
    await page.getByRole("button", { name: "Change theme preference" }).click();
    await page.getByRole("menuitem", { name: /^Light/ }).click();
  }
  await page.evaluate(() => document.fonts.ready);
}
