import assert from "node:assert/strict";

// A blocked preload can report zero bytes. Check delivery before counting savings.
export function fontIssues(report) {
  const expected = new Set(["manrope", "newsreader", "commit-mono"].map(name =>
    new URL(`/assets/fonts/${name}.woff2`, report.finalUrl).href
  ));
  const issues = [];
  let bytes = 0;
  for (const request of report.audits["network-requests"]?.details?.items ?? []) {
    if (request.resourceType !== "Font") continue;
    const { url, statusCode, resourceSize } = request;
    if (!expected.delete(url)) issues.push(`Unexpected font request: ${url}`);
    if (statusCode !== 200 || !Number.isFinite(resourceSize) || resourceSize <= 0) {
      issues.push(`Font failed: ${url} (status ${statusCode}, ${resourceSize} bytes)`);
    } else {
      bytes += resourceSize;
    }
  }
  for (const url of expected) issues.push(`Missing font: ${url}`);
  if (bytes > 80 * 1024) issues.push(`Font bodies total ${bytes} bytes (> 80 KiB)`);
  return issues;
}

export function medians(reports, { url, device, runs }) {
  assert.equal(reports.length, runs, "Incomplete Lighthouse collection");
  for (const report of reports) {
    assert.ok(!report.runtimeError, report.runtimeError?.message);
    assert.equal(report.finalUrl, url);
    assert.equal(report.finalDisplayedUrl, url);
    assert.equal(report.configSettings.formFactor, device);
  }

  function median(read, metric) {
    const values = reports.map(read);
    assert.ok(values.every(Number.isFinite), `Missing Lighthouse metric: ${metric}`);
    return values.sort((a, b) => a - b)[Math.floor(runs / 2)];
  }

  const audit = id => median(report => report.audits[id]?.numericValue, id);
  const score = id => median(report => report.categories[id]?.score, id);
  return {
    accessibility: score("accessibility"),
    performance: score("performance"),
    lcpMs: audit("largest-contentful-paint"),
    cls: audit("cumulative-layout-shift"),
    bytes: audit("total-byte-weight"),
    blockingMs: audit("total-blocking-time"),
  };
}

export function budgets(scores, live) {
  const failures = [];
  const warnings = [];
  if (live) {
    if (scores.bytes >= 800 * 1024) warnings.push(`Transferred ${scores.bytes} bytes (>= 800 KiB)`);
    if (scores.blockingMs >= 100) warnings.push(`Blocked for ${scores.blockingMs} ms (>= 100 ms)`);
  } else {
    if (scores.performance < 0.9) warnings.push(`Performance ${scores.performance} < 0.90`);
    if (scores.accessibility !== 1) failures.push(`Accessibility ${scores.accessibility} != 1`);
    if (scores.lcpMs > 4000) failures.push(`LCP ${scores.lcpMs} ms > 4000 ms`);
    if (scores.cls > 0.1) failures.push(`CLS ${scores.cls} > 0.1`);
    if (scores.bytes > 1600 * 1024) failures.push(`Transferred ${scores.bytes} bytes > 1600 KiB`);
  }
  return { failures, warnings };
}
