import { writeFile } from "node:fs/promises";
import { chromium, expect, test } from "@playwright/test";
import lighthouse from "lighthouse";
import desktop from "lighthouse/core/config/desktop-config.js";
import puppeteer from "puppeteer-core";
import { live } from "../lighthouse.config.mjs";
import { cloud, home, local } from "../pages.mjs";
import { budgets, medians } from "./measurements.mjs";

const runs = live ? 3 : 5;
const articles = live ? [home] : [home, local, cloud];

async function measure(article, url, device, reportPath) {
  // A fresh profile prevents a warm cache from masking the download cost.
  const browser = await puppeteer.launch({
    executablePath: chromium.executablePath(),
    args: ["--disable-dev-shm-usage"],
  });
  try {
    const page = await browser.newPage();
    const flags = { onlyCategories: ["performance", "accessibility"], output: "html" };
    const { lhr, report } = await lighthouse(url, flags, device === "desktop" ? desktop : undefined, page);
    await writeFile(`${reportPath}.json`, JSON.stringify(lhr));
    await writeFile(`${reportPath}.html`, report);
    expect(await page.$eval("h1", heading => heading.innerText.trim())).toBe(article.heading);
    return lhr;
  } finally {
    await browser.close();
  }
}

for (const article of articles) {
  test(`Lighthouse ${article.path}`, async ({ baseURL }, info) => {
    const device = info.project.name;
    const url = new URL(article.path, baseURL).href;
    const reports = [];
    for (let n = 1; n <= runs; n++) {
      reports.push(await measure(article, url, device, info.outputPath(`run-${n}`)));
    }
    const scores = medians(reports, { url, device, runs });
    console.log(device, url, scores);
    const { warnings, failures } = budgets(scores, live);
    for (const warning of warnings) console.warn(`::warning::${device} ${url} ${warning}`);
    expect(failures, "Lighthouse budget violations").toEqual([]);
  });
}
