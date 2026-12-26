import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const origin = "https://docs.boxlite.ai";
const trace = origin + "/cdn-cgi/trace";
const canada = "https://boxlite-blog.vercel.app/blog/api/analytics-consent?scope=CA";
const key = "boxlite.docs.analytics.v1";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const allow = page => button(page, "Allow analytics").click();
const settings = page => button(page, "Your privacy choices");
const read = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);

// Run Mintlify's real pages under the production origin, but never contact production.
async function intercept(context, baseURL, policy = {}) {
  const requests = [];
  await context.route(origin + "/**", async route => {
    const url = new URL(route.request().url());
    // Mintlify's development server keeps a live reload request open.
    if (url.pathname === "/socket.io/") return route.abort();
    const response = await route.fetch({ url: baseURL + url.pathname + url.search, maxRedirects: 0 });
    await route.fulfill({ response });
  });
  await context.route(trace, route => {
    policy.lookups?.push(route.request());
    if (policy.trace) return policy.trace(route);
    return route.fulfill({ contentType: "text/plain", body: "ip=192.0.2.42\nloc=" + (policy.country ?? "DE") + "\n" });
  });
  await context.route("https://boxlite-blog.vercel.app/**", route => {
    policy.lookups?.push(route.request());
    if (route.request().url() !== canada || !policy.canada) return route.abort();
    return policy.canada(route);
  });
  await context.route("https://us.i.posthog.com/**", route => {
    requests.push(route.request());
    return route.fulfill({ status: 200, headers: { "access-control-allow-origin": origin } });
  });
  return requests;
}

async function navigate(page, paths) {
  await page.evaluate(paths => {
    for (const path of paths) {
      history.pushState(null, "", path);
      dispatchEvent(new Event("mintlify:navigate"));
    }
  }, paths);
}

async function settle(page) {
  await page.evaluate(key => navigator.locks.request(key, () => {}), key);
}

test("consent covers a direct visit, a real guide transition, reload and withdrawal", async ({
  context, baseURL, page,
}) => {
  const lookups = [];
  const requests = await intercept(context, baseURL, { lookups });
  await page.goto(origin + "/?q=private#secret");
  const panel = page.getByRole("region", { name: "Documentation analytics" });
  await expect(panel).toBeVisible();
  expect(await read(page)).toBeNull();
  expect(requests).toHaveLength(0);
  const bounds = await panel.boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(page.viewportSize().width);
  const results = await new AxeBuilder({ page }).include("#docs-analytics").analyze();
  expect(results.violations).toEqual([]);

  await allow(page);
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0].url()).toBe("https://us.i.posthog.com/i/v0/e/");
  const headers = await requests[0].allHeaders();
  expect(headers.referer).toBeUndefined();
  expect(headers.cookie).toBeUndefined();
  const first = requests[0].postDataJSON();
  expect(first.event).toBe("$pageview");
  expect(first.distinct_id).toMatch(/^[a-f0-9-]{36}$/);
  expect(first.properties).toEqual({
    $current_url: origin + "/",
    $host: "docs.boxlite.ai",
    $pathname: "/",
    $session_id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/),
    $process_person_profile: false,
    $geoip_disable: true,
  });
  expect(requests[0].postData()).not.toMatch(/private|secret/);

  await page.getByRole("link", { name: /^BoxLite Cloud — boxes/ }).click();
  await expect(page).toHaveURL(origin + "/cloud/quickstart");
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1].postDataJSON().properties.$pathname).toBe("/cloud/quickstart");
  await page.reload();
  await expect.poll(() => requests.length).toBe(3);
  expect(requests[2].postDataJSON().distinct_id).toBe(first.distinct_id);
  expect(requests[2].postDataJSON().properties.$session_id).toBe(first.properties.$session_id);

  await settings(page).press("Enter");
  await expect(button(page, "Allow analytics")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Reject analytics")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(panel).toBeHidden();
  await expect(settings(page)).toBeFocused();
  expect(await read(page)).toEqual({ allowed: false, expires: expect.any(Number) });
  await page.reload();
  await expect(settings(page)).toBeAttached();
  expect(requests).toHaveLength(3);
  await settings(page).click();
  await allow(page);
  await expect.poll(() => requests.length).toBe(4);
  expect(requests[3].postDataJSON().distinct_id).not.toBe(first.distinct_id);
  expect(lookups.map(r => r.url())).toEqual([trace]);
});

test("fast navigation retains distinct paths and ignores fragment or query changes", async ({
  context, baseURL, page,
}) => {
  const requests = await intercept(context, baseURL);
  await page.goto(origin);
  await allow(page);
  await expect.poll(() => requests.length).toBe(1);
  await navigate(page, ["/#heading", "/?q=private", "/cloud/quickstart", "/cloud/quickstart", "/"]);
  await settle(page);
  await expect.poll(() => requests.map(r => r.postDataJSON().properties.$pathname))
    .toEqual(["/", "/cloud/quickstart", "/"]);
});

test("another tab approves the visible guide once", async ({ context, baseURL, page }) => {
  const requests = await intercept(context, baseURL);
  await page.goto(origin);
  await expect(button(page, "Allow analytics")).toBeVisible();
  const other = await context.newPage();
  await other.goto(origin + "/cloud/quickstart");
  await allow(other);
  await expect(button(page, "Allow analytics")).toBeHidden();
  await settle(page);
  await expect.poll(() => requests.map(r => r.postDataJSON().properties.$pathname).sort())
    .toEqual(["/", "/cloud/quickstart"]);
  await settings(other).click();
  await button(other, "Reject analytics").click();
  await settle(other);
  await settings(other).click();
  await allow(other);
  await settle(other);
  await navigate(page, ["/", "/getting-started/quickstart"]);
  await expect.poll(() => requests.map(r => r.postDataJSON().properties.$pathname).sort())
    .toEqual(["/", "/cloud/quickstart", "/getting-started/quickstart"]);
});

test("blocked storage cannot leave an old approval active in a sibling", async ({
  context, baseURL, page,
}) => {
  const requests = await intercept(context, baseURL);
  await page.goto(origin);
  await allow(page);
  const other = await context.newPage();
  await other.goto(origin + "/cloud/quickstart");
  await expect.poll(() => requests.length).toBe(2);
  await settings(page).click();
  await page.evaluate(() => {
    Object.defineProperty(window, "localStorage", {
      get: () => { throw new DOMException("Blocked", "SecurityError"); },
    });
    const post = BroadcastChannel.prototype.postMessage;
    BroadcastChannel.prototype.postMessage = function (value) {
      window.deliverWithdrawal = () => post.call(this, value);
    };
  });
  await button(page, "Reject analytics").click();
  await settle(page);
  expect((await read(other)).allowed).toBe(true);
  const before = await read(other);
  await navigate(other, ["/getting-started/quickstart"]);
  await settle(other);
  expect(await read(other)).toEqual(before);
  expect(requests).toHaveLength(2);
  await page.evaluate(() => window.deliverWithdrawal());
  await navigate(other, ["/"]);
  await settle(other);
  expect(requests).toHaveLength(2);
});

test("returning from a non-article counts a new guide visit", async ({ context, baseURL, page }) => {
  const requests = await intercept(context, baseURL);
  await page.goto(origin);
  await allow(page);
  await expect.poll(() => requests.length).toBe(1);
  await page.evaluate(() => {
    history.pushState(history.state, "", "/missing-doc");
    dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
  });
  await expect(page).toHaveTitle(/Page Not Found/i);
  await expect(page.locator("#docs-privacy")).toHaveCount(0);
  await page.goBack();
  await expect(settings(page)).toBeAttached();
  await settle(page);
  await expect.poll(() => requests.map(r => r.postDataJSON().properties.$pathname)).toEqual(["/", "/"]);
});

test("a queued rejection survives losing the footer on a missing page", async ({ context, baseURL, page }) => {
  const requests = await intercept(context, baseURL);
  await page.goto(origin);
  await allow(page);
  await expect.poll(() => requests.length).toBe(1);
  const other = await context.newPage();
  await other.goto(origin + "/cloud/quickstart");
  await expect.poll(() => requests.length).toBe(2);
  await settings(page).click();
  await other.evaluate(key => new Promise(acquired => {
    navigator.locks.request(key, () => new Promise(release => {
      window.releaseLock = release;
      acquired();
    }));
  }), key);
  await button(page, "Reject analytics").click();
  await page.evaluate(() => {
    history.pushState(history.state, "", "/missing-doc");
    dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
  });
  await expect(page.locator("#docs-privacy")).toHaveCount(0);
  await other.evaluate(() => window.releaseLock());
  await settle(page);
  expect((await read(other)).allowed).toBe(false);
  await page.goBack();
  await expect(settings(page)).toBeAttached();
  await navigate(other, ["/getting-started/quickstart"]);
  await settle(other);
  expect(requests).toHaveLength(2);
});

test("a storage update never publishes an unconfirmed route", async ({ context, baseURL, page }) => {
  const requests = await intercept(context, baseURL);
  await page.goto(origin);
  await allow(page);
  await expect.poll(() => requests.length).toBe(1);
  const other = await context.newPage();
  await other.goto(origin + "/cloud/quickstart");
  await expect.poll(() => requests.length).toBe(2);
  const pending = Promise.withResolvers();
  await page.route(origin + "/missing-doc*", r => pending.resolve(r));
  await page.evaluate(key => {
    window.changed = new Promise(resolve => window.addEventListener("storage", event => {
      if (event.key === key) resolve(true);
    }));
    history.pushState(history.state, "", "/missing-doc");
    dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
  }, key);
  const route = await pending.promise;
  await navigate(other, ["/getting-started/quickstart"]);
  await page.evaluate(() => window.changed);
  await settle(page);
  await route.fallback();
  await expect(page).toHaveTitle(/Page Not Found/i);
  await settle(page);
  expect(requests.map(r => r.postDataJSON().properties.$pathname)).toEqual([
    "/", "/cloud/quickstart", "/getting-started/quickstart",
  ]);
});

test("a failed approval preserves a saved rejection", async ({ context, baseURL, page }) => {
  const policy = { country: "DE" };
  const requests = await intercept(context, baseURL, policy);
  await page.goto(origin);
  await button(page, "Reject analytics").click();
  await settle(page);
  const rejected = await read(page);
  await settings(page).click();
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); };
  });
  await allow(page);
  await settle(page);
  policy.country = "US";
  await page.reload();
  await settle(page);
  expect(await read(page)).toEqual(rejected);
  expect(requests).toHaveLength(0);
});

test("unknown consent, a blocked store, Global Privacy Control and previews stay quiet", async ({
  context, baseURL, page,
}) => {
  const requests = await intercept(context, baseURL);
  await page.goto(baseURL);
  await expect(page.locator("#docs-analytics")).toHaveCount(0);
  await page.goto(origin);
  await button(page, "Reject analytics").click();
  await expect(settings(page)).toBeAttached();
  await navigate(page, ["/getting-started/quickstart"]);
  await settle(page);
  expect(requests).toHaveLength(0);

  await settings(page).click();
  await allow(page);
  await expect.poll(() => requests.length).toBe(1);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "globalPrivacyControl", { value: true });
  });
  await page.reload();
  await expect.poll(() => read(page)).toBeNull();
  await expect(button(page, "Allow analytics")).toHaveCount(0);

  const blocked = await context.newPage();
  await blocked.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get: () => { throw new DOMException("Blocked", "SecurityError"); },
    });
  });
  await blocked.goto(origin);
  await expect(blocked.locator("#docs-analytics")).toBeAttached();
  await settle(blocked);
  await expect(button(blocked, "Allow analytics")).toHaveCount(0);
  expect(requests).toHaveLength(1);
});

test("a missing page and a corrupt browser ID cannot authorize pageviews", async ({
  context, baseURL, page,
}) => {
  const requests = await intercept(context, baseURL);
  await page.goto(origin);
  await allow(page);
  await expect.poll(() => requests.length).toBe(1);
  expect((await page.goto(origin + "/missing-doc")).status()).toBe(404);
  await settle(page);
  expect(requests).toHaveLength(1);
  await page.evaluate(key => {
    const saved = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify({ ...saved, visitor: [saved.visitor] }));
  }, key);
  await page.goto(origin);
  await expect(button(page, "Allow analytics")).toBeVisible();
  expect(await read(page)).toBeNull();
  expect(requests).toHaveLength(1);
});

test("withdrawal stays accessible across tabs even when the store fills up", async ({
  context, baseURL, page,
}) => {
  const requests = await intercept(context, baseURL);
  await page.goto(origin);
  await allow(page);
  await expect.poll(() => requests.length).toBe(1);
  await settings(page).click();
  const other = await context.newPage();
  await other.goto(origin + "/cloud/quickstart");
  await expect.poll(() => requests.length).toBe(2);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); };
  });
  await button(page, "Reject analytics").click();
  await expect.poll(() => read(other)).toBeNull();
  await navigate(other, ["/"]);
  await settle(other);
  expect(requests).toHaveLength(2);
});

test("session rotation and consent expiry respect their separate deadlines", async ({
  context, baseURL, page,
}) => {
  const requests = await intercept(context, baseURL);
  const first = Date.now();
  const minute = 60_000;
  const day = 24 * 60 * minute;
  await page.clock.setFixedTime(first);
  await page.goto(origin);
  await allow(page);
  await expect.poll(() => requests.length).toBe(1);
  const initial = await read(page);
  await page.clock.setFixedTime(first + 30 * minute);
  await navigate(page, ["/cloud/quickstart"]);
  await expect.poll(() => requests.length).toBe(2);
  const next = await read(page);
  expect(next.session).not.toBe(initial.session);
  expect(next.visitor).toBe(initial.visitor);

  // Retain the real ID and bring the last activity inside the idle window.
  await page.evaluate(({ key, last }) => {
    const state = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify({ ...state, last }));
  }, { key, last: next.started + day - 1 });
  await page.clock.setFixedTime(next.started + day);
  await navigate(page, ["/"]);
  await expect.poll(() => requests.length).toBe(3);
  expect((await read(page)).session).not.toBe(next.session);
  await page.clock.setFixedTime(first + 180 * day);
  await navigate(page, ["/cloud/quickstart"]);
  await expect(button(page, "Allow analytics")).toBeVisible();
  expect(await read(page)).toBeNull();
  expect(requests).toHaveLength(3);
});

for (const first of ["reject", "visit"]) {
  test("concurrent withdrawal with " + first + " queued first", async ({ context, baseURL, page }) => {
    const requests = await intercept(context, baseURL);
    await page.goto(origin);
    await allow(page);
    await expect.poll(() => requests.length).toBe(1);
    const other = await context.newPage();
    await other.goto(origin + "/cloud/quickstart");
    await expect.poll(() => requests.length).toBe(2);
    await settings(other).click();

    await page.evaluate(key => new Promise(acquired => {
      navigator.locks.request(key, () => new Promise(release => {
        window.releaseLock = release;
        acquired();
      }));
    }), key);
    const reject = () => button(other, "Reject analytics").click();
    const visit = () => navigate(page, ["/getting-started/quickstart"]);
    const queued = () => page.evaluate(async key =>
      (await navigator.locks.query()).pending.filter(lock => lock.name === key).length, key);
    await (first === "reject" ? reject() : visit());
    await expect.poll(queued).toBe(1);
    await (first === "reject" ? visit() : reject());
    await expect.poll(queued).toBe(2);
    await page.evaluate(() => window.releaseLock());
    await settle(page);
    expect(await read(page)).toEqual({ allowed: false, expires: expect.any(Number) });
    await navigate(page, ["/"]);
    await settle(page);
    await expect.poll(() => requests.length).toBe(first === "visit" ? 3 : 2);
    expect(requests.map(request => request.postDataJSON().properties.$pathname))
      .toEqual(first === "visit" ? ["/", "/cloud/quickstart", "/getting-started/quickstart"] : ["/", "/cloud/quickstart"]);
  });
}

// Wait for the browser to consume the fixture and run the associated lock callback.
async function afterLookup(page, url) {
  await page.waitForFunction(url => performance.getEntriesByName(url).length > 0, url);
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  await settle(page);
}

const scoped = value => route => route.fulfill({
  json: value, headers: { "access-control-allow-origin": origin },
});

test("a US view is silent, automatic IDs cannot enable a German visit, and rejection is sticky", async ({
  context, baseURL, page,
}) => {
  const policy = { country: "US", lookups: [] };
  const requests = await intercept(context, baseURL, policy);
  await context.addCookies([{ url: origin, name: "test", value: "private" }]);
  const logs = [];
  page.on("console", message => logs.push(message.text()));
  await page.goto(origin + "/?q=private#secret");
  await expect.poll(() => requests.length).toBe(1);
  await expect(button(page, "Allow analytics")).toBeHidden();
  await expect(settings(page)).toBeVisible();
  const id = requests[0].postDataJSON().distinct_id;
  const record = await read(page);
  expect(record.automatic).toBe(true);
  expect(record.allowed).toBeUndefined();
  expect(JSON.stringify([record, logs, requests[0].postData()])).not.toMatch(/192\.0\.2\.42|loc=US/);
  expect(requests[0].postData()).not.toMatch(/private|secret/);
  const headers = await policy.lookups[0].allHeaders();
  expect(headers.cookie).toBeUndefined();
  expect(headers.referer).toBeUndefined();

  await page.reload();
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1].postDataJSON().distinct_id).toBe(id);
  policy.country = "DE";
  await page.reload();
  await expect(button(page, "Allow analytics")).toBeVisible();
  expect(requests).toHaveLength(2);

  policy.country = "XX";
  await page.reload();
  await afterLookup(page, trace);
  await expect(button(page, "Allow analytics")).toBeHidden();
  expect(requests).toHaveLength(2);
  await settings(page).press("Enter");
  await button(page, "Reject analytics").click();
  await expect.poll(() => read(page)).toEqual({ allowed: false, expires: expect.any(Number) });
  policy.country = "US";
  await page.reload();
  await expect(settings(page)).toBeVisible();
  await settle(page);
  expect(requests).toHaveLength(2);
  expect(policy.lookups.map(r => r.url())).toEqual([trace, trace, trace, trace]);
});

test("Canada requires an independent province decision, including after a previous automatic view", async ({
  context, baseURL, page,
}) => {
  const policy = { country: "CA", lookups: [], canada: scoped({ canadaRequiresOptIn: false }) };
  const requests = await intercept(context, baseURL, policy);
  await context.addCookies([{ url: canada, name: "test", value: "private" }]);
  await page.goto(origin);
  await expect.poll(() => requests.length).toBe(1);
  await expect(button(page, "Allow analytics")).toBeHidden();
  expect(policy.lookups.map(r => r.url())).toEqual([trace, canada]);
  const headers = await policy.lookups[1].allHeaders();
  expect(headers.cookie).toBeUndefined();
  expect(headers.referer).toBeUndefined();
  policy.canada = scoped({ canadaRequiresOptIn: true });
  await page.reload();
  await expect(button(page, "Allow analytics")).toBeVisible();
  expect(requests).toHaveLength(1);
  policy.canada = scoped({ requireOptIn: false });
  await page.reload();
  await afterLookup(page, canada);
  await expect(button(page, "Allow analytics")).toBeHidden();
  expect(requests).toHaveLength(1);
  await settings(page).click();
  await allow(page);
  await expect.poll(() => requests.length).toBe(2);
});

test("invalid or failed defaults leave a working footer and no tracking", async ({
  context, baseURL, page,
}, info) => {
  test.skip(info.project.name !== "desktop-chromium-light", "Response parsing is independent of theme");
  const policy = { country: "CA", lookups: [] };
  const requests = await intercept(context, baseURL, policy);
  const quiet = async url => {
    await page.goto(origin);
    await afterLookup(page, url);
    await expect(settings(page)).toBeVisible();
    await expect(button(page, "Allow analytics")).toBeHidden();
    expect(await read(page)).toBeNull();
    expect(requests).toHaveLength(0);
  };
  for (const reply of [
    { canadaRequiresOptIn: null }, { canadaRequiresOptIn: "false" },
    { canadaRequiresOptIn: false, extra: true }, { requireOptIn: true },
  ]) {
    policy.canada = scoped(reply);
    await quiet(canada);
  }
  // Playwright inserts a matching CORS header if the route omits one.
  policy.canada = route => route.fulfill({
    json: { canadaRequiresOptIn: false }, headers: { "access-control-allow-origin": "https://boxlite.ai" },
  });
  await quiet(canada);
  policy.canada = route => route.fulfill({
    contentType: "application/json", headers: { "access-control-allow-origin": origin },
    body: '{"canadaRequiresOptIn":true,"canadaRequiresOptIn":false}',
  });
  await quiet(canada);
  const before = policy.lookups.length;
  for (const fixture of [
    { body: "loc=DE\nloc=US" }, { body: "loc=XX" }, { body: "loc=T1" },
    { body: "loc=ZZ" }, { body: "loc=us" }, { body: "colo=US" },
    { body: "loc=US", status: 503 }, { body: "loc=US", contentType: "text/html" },
    { status: 302, headers: { location: origin + "/followed" } },
  ]) {
    policy.trace = route => route.fulfill({ contentType: "text/plain", ...fixture });
    await quiet(trace);
  }
  expect(policy.lookups.slice(before).every(r => r.url() === trace)).toBe(true);
  await settings(page).click();
  await allow(page);
  await expect.poll(() => requests.length).toBe(1);
});

test("a pending lookup uses only the visible guide and cannot override a later rejection", async ({
  context, baseURL, page,
}) => {
  const pending = Promise.withResolvers();
  const policy = { country: "CA", canada: route => pending.resolve(route) };
  const requests = await intercept(context, baseURL, policy);
  await page.goto(origin);
  const first = await pending.promise;
  await navigate(page, ["/cloud/quickstart", "/getting-started/quickstart"]);
  await settle(page);
  expect(requests).toHaveLength(0);
  await scoped({ canadaRequiresOptIn: false })(first);
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0].postDataJSON().properties.$pathname).toBe("/getting-started/quickstart");

  const next = Promise.withResolvers();
  policy.trace = route => next.resolve(route);
  await page.reload();
  const late = await next.promise;
  await settings(page).click();
  await button(page, "Reject analytics").click();
  await settle(page);
  await late.fulfill({ contentType: "text/plain", body: "loc=US" });
  await afterLookup(page, trace);
  expect((await read(page)).allowed).toBe(false);
  expect(requests).toHaveLength(1);
});

test("a failed automatic-region withdrawal stops both tabs even before another storage write", async ({
  context, baseURL, page,
}) => {
  const requests = await intercept(context, baseURL, { country: "US" });
  await page.goto(origin);
  await expect.poll(() => requests.length).toBe(1);
  const other = await context.newPage();
  await other.goto(origin + "/cloud/quickstart");
  await expect.poll(() => requests.length).toBe(2);
  await settings(page).click();
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); };
  });
  await button(page, "Reject analytics").click();
  await expect.poll(() => read(other)).toBeNull();
  for (const tab of [other, page]) {
    await navigate(tab, ["/getting-started/quickstart"]);
    await settle(tab);
  }
  expect(requests).toHaveLength(2);
});

test("an invalid approval cannot turn an automatic ID into a grant", async ({ context, baseURL, page }) => {
  const policy = { country: "US", lookups: [] };
  const requests = await intercept(context, baseURL, policy);
  await page.goto(origin);
  await expect.poll(() => requests.length).toBe(1);
  const stored = await read(page);
  policy.country = "DE";
  await page.evaluate(({ key, stored }) => {
    localStorage.setItem(key, JSON.stringify({ ...stored, allowed: "false" }));
  }, { key, stored });
  await page.reload();
  await expect(button(page, "Allow analytics")).toBeVisible({ timeout: 4000 });
  expect(requests).toHaveLength(1);

  await page.evaluate(({ key, stored }) => {
    localStorage.setItem(key, JSON.stringify({ ...stored, allowed: false }));
  }, { key, stored });
  await page.reload();
  await settings(page).click();
  await allow(page);
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1].postDataJSON().distinct_id).not.toBe(stored.visitor);
});

test("a slow province response times out without delaying the footer", async ({ context, baseURL, page }) => {
  const waiting = Promise.withResolvers();
  const requests = await intercept(context, baseURL, { country: "CA", canada: r => waiting.resolve(r) });
  const aborted = page.waitForEvent("requestfailed", r => r.url() === canada);
  await page.goto(origin);
  const route = await waiting.promise;
  await expect(settings(page)).toBeVisible();
  await aborted;
  await route.abort().catch(() => {}); // The browser has already cancelled the request.
  await settle(page);
  await expect(button(page, "Allow analytics")).toBeHidden();
  expect(requests).toHaveLength(0);
  expect(await read(page)).toBeNull();
  await settings(page).click();
  await allow(page);
  await expect.poll(() => requests.length).toBe(1);
});

test("Global Privacy Control preserves an existing rejection across visits", async ({ context, baseURL, page }) => {
  const policy = { country: "US", lookups: [] };
  const requests = await intercept(context, baseURL, policy);
  await page.goto(origin);
  await expect.poll(() => requests.length).toBe(1);
  await settings(page).click();
  await button(page, "Reject analytics").click();
  await settle(page);
  const rejection = await read(page);
  expect(rejection.allowed).toBe(false);
  const protectedPage = await context.newPage();
  await protectedPage.addInitScript(() => Object.defineProperty(navigator, "globalPrivacyControl", { value: true }));
  await protectedPage.goto(origin);
  await expect(protectedPage.locator("#docs-analytics")).toBeAttached();
  await settle(protectedPage);
  expect(await read(page)).toEqual(rejection);
  await page.reload();
  await expect(settings(page)).toBeVisible();
  expect(policy.lookups).toHaveLength(1);
  expect(requests).toHaveLength(1);
});

test("queued guide changes cannot publish superseded paths while the country is pending", async ({
  context, baseURL, page,
}) => {
  const pending = Promise.withResolvers();
  const requests = await intercept(context, baseURL, { trace: r => pending.resolve(r) });
  await page.goto(origin);
  const traceRequest = await pending.promise;
  await page.evaluate(key => new Promise(acquired => {
    navigator.locks.request(key, () => new Promise(release => {
      window.releaseLock = release;
      acquired();
    }));
  }), key);
  await navigate(page, ["/cloud/quickstart", "/getting-started/quickstart"]);
  await traceRequest.fulfill({ contentType: "text/plain", body: "loc=US" });
  await expect.poll(() => page.evaluate(async key =>
    (await navigator.locks.query()).pending.filter(lock => lock.name === key).length, key)).toBeGreaterThanOrEqual(3);
  await page.evaluate(() => window.releaseLock());
  await settle(page);
  await expect.poll(() => requests.map(r => r.postDataJSON().properties.$pathname))
    .toEqual(["/getting-started/quickstart"]);
});

test("the opt-in panel leaves keyboard focus visible on the guide", async ({ context, baseURL, page }) => {
  await intercept(context, baseURL);
  await page.goto(origin);
  const panel = page.getByRole("region", { name: "Documentation analytics" });
  await expect(panel).toBeVisible();
  const link = page.locator('a[href="/cloud/vs-opensource"]:focus-visible');
  for (let i = 0; i < 140 && !(await link.count()); i++) await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  await expect.poll(() => link.evaluate(node => {
    const a = node.getBoundingClientRect();
    const b = document.querySelector("#docs-analytics").getBoundingClientRect();
    return a.top >= 0 && a.bottom <= innerHeight &&
      (a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right);
  })).toBe(true);
  await expect(panel).toBeVisible();
  // Tabbing over links starts Mintlify prefetches. Finish the handlers before teardown.
  await context.unrouteAll({ behavior: "wait" });
});

test("a first rejection with no storage space reaches a tab waiting for a region", async ({
  context, baseURL, page,
}) => {
  const policy = { country: "XX" };
  const requests = await intercept(context, baseURL, policy);
  await page.goto(origin);
  await afterLookup(page, trace);
  await settings(page).click();
  const pending = Promise.withResolvers();
  policy.trace = r => pending.resolve(r);
  const other = await context.newPage();
  await other.goto(origin + "/cloud/quickstart");
  const late = await pending.promise;
  await page.evaluate(() => {
    // Recover storage and finish the other tab's lookup before the notification arrives.
    const post = BroadcastChannel.prototype.postMessage;
    BroadcastChannel.prototype.postMessage = function (value) {
      window.deliverWithdrawal = () => post.call(this, value);
    };
    for (let n = 2 ** 22; n; n >>= 1) {
      try {
        localStorage.setItem("fill-" + n, "x".repeat(n));
      } catch (error) {
        if (error.name !== "QuotaExceededError") throw error;
      }
    }
  });
  await button(page, "Reject analytics").click();
  await settle(page);
  expect(await read(other)).toBeNull();
  await page.evaluate(() => localStorage.removeItem("fill-4194304"));
  await late.fulfill({ contentType: "text/plain", body: "loc=US" });
  await afterLookup(other, trace);
  expect(await read(other)).toBeNull();
  await page.evaluate(() => window.deliverWithdrawal());
  await navigate(other, ["/"]);
  await settle(other);
  expect(await read(other)).toBeNull();
  expect(requests).toHaveLength(0);
});

test("a short screen leaves focused guide controls exposed while the prompt is open", async ({
  context, baseURL, page,
}) => {
  await page.setViewportSize({ width: 320, height: 384 });
  await intercept(context, baseURL);
  await page.goto(origin);
  await expect(button(page, "Allow analytics")).toBeVisible();
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press("Tab");
    await expect.poll(() => page.evaluate(() => {
      const focused = document.activeElement;
      const panel = document.getElementById("docs-analytics");
      if (panel.contains(focused) || !focused.matches(":focus-visible")) return false;
      const a = focused.getBoundingClientRect(), b = panel.getBoundingClientRect();
      return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    }), { timeout: 1500 }).toBe(false);
  }
  await expect(button(page, "Allow analytics")).toBeVisible();
  await context.unrouteAll({ behavior: "wait" });
});
