import assert from "node:assert/strict";
import test from "node:test";
import { budgets, fontIssues, medians } from "./measurements.mjs";

const target = { url: "https://docs.boxlite.ai/", device: "mobile", runs: 3 };
function sample(bytes, lcp) {
  return {
    finalUrl: target.url,
    finalDisplayedUrl: target.url,
    configSettings: { formFactor: "mobile" },
    categories: { accessibility: { score: 1 }, performance: { score: 0.9 } },
    audits: {
      "largest-contentful-paint": { numericValue: lcp },
      "cumulative-layout-shift": { numericValue: 0.1 },
      "total-byte-weight": { numericValue: bytes },
      "total-blocking-time": { numericValue: 99 },
    },
  };
}

test("each metric has its own numeric median and inclusive preview limit", () => {
  const reports = [sample(1638400, 999), sample(10, 4000), sample(4000000, 9000)];
  const scores = medians(reports, target);
  assert.equal(scores.lcpMs, 4000);
  assert.equal(scores.bytes, 1638400);
  assert.deepEqual(budgets(scores, false), { failures: [], warnings: [] });
  const over = { accessibility: 0.99, performance: 0.89, lcpMs: 4001, cls: 0.101, bytes: 1638401 };
  const result = budgets(over, false);
  assert.equal(result.failures.length, 4);
  assert.equal(result.warnings.length, 1);
});

test("one invalid sample fails even when the other two agree", () => {
  const valid = sample(700000, 2000);
  const check = report => medians([valid, valid, report], target);
  assert.throws(() => medians([valid, valid], target), /Incomplete/);
  assert.throws(() => check({ ...valid, runtimeError: { message: "timeout" } }), /timeout/);
  assert.throws(() => check({ ...valid, finalUrl: target.url + "login" }));
  assert.throws(() => check({ ...valid, finalDisplayedUrl: target.url + "404" }));
  assert.throws(() => check({ ...valid, configSettings: { formFactor: "desktop" } }));
  assert.throws(() => check(sample(null, 2000)), /total-byte-weight/);
  assert.throws(() => check(sample(700000, NaN)), /largest-contentful-paint/);
});

test("production warns at either threshold without failing a deployment", () => {
  assert.deepEqual(budgets({ bytes: 819199, blockingMs: 99 }, true), { failures: [], warnings: [] });
  const result = budgets({ bytes: 819200, blockingMs: 100 }, true);
  assert.equal(result.warnings.length, 2);
  assert.deepEqual(result.failures, []);
});

test("font budget counts successful responses and rejects missing, duplicate or blocked faces", () => {
  const font = (name, resourceSize) => ({
    url: `${target.url}assets/fonts/${name}.woff2`, resourceType: "Font", statusCode: 200, resourceSize,
  });
  const manrope = font("manrope", 24532);
  const newsreader = font("newsreader", 23676);
  const mono = font("commit-mono", 33712);
  const check = (...items) => fontIssues({
    finalUrl: target.url, audits: { "network-requests": { details: { items } } },
  });
  assert.deepEqual(check(manrope, newsreader, mono, { resourceType: "Script" }), []);
  assert.match(check(manrope, newsreader, { ...mono, resourceSize: 33713 })[0], /81921 bytes/);
  assert.match(check(manrope, mono)[0], /Missing font: .*newsreader/);
  assert.match(check(manrope, newsreader, mono, mono)[0], /Unexpected font request/);
  assert.match(check(manrope, { ...newsreader, statusCode: -1, resourceSize: 0 }, mono)[0], /Font failed/);
  assert.match(check(manrope, { ...newsreader, url: "https://cdn.example.org/newsreader.woff2" }, mono)[0],
    /Unexpected font request/);
});
