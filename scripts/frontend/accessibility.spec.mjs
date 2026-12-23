import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { cloud, home, local, openArticle } from "./pages.mjs";

for (const article of [home, local, cloud]) {
  test(`WCAG A and AA on ${article.path}`, async ({ page, colorScheme }, testInfo) => {
    await openArticle(page, article, colorScheme);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    await testInfo.attach("axe.json", {
      body: JSON.stringify(results, null, 2),
      contentType: "application/json",
    });
    const findings = results.violations.map(({ id, nodes, helpUrl }) => ({
      rule: id, affectedElements: nodes.length, helpUrl,
    }));
    expect(findings, "See axe.json for affected elements and remediation").toEqual([]);
  });
}
