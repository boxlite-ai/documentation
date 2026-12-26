// Mintlify loads this file once per visit, including on previews.
(() => {
  if (location.origin !== "https://docs.boxlite.ai" || !navigator.locks || !window.BroadcastChannel) return;

  const key = "boxlite.docs.analytics.v1";
  const withdrawalLock = key + ".withdrawal";
  const day = 86_400_000;
  const lifetime = 180 * day;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[47][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  const validId = id => typeof id === "string" && uuid.test(id);
  let lastPath;
  let displayedPath;
  let editing = false;
  let policy;
  let hadRecord = false;
  let suspended = false;
  const withdrawals = new BroadcastChannel(key);

  // Recognize only ISO 3166-1 codes from tzdb iso3166.tab. Special or new codes stay off.
  const countries = new Set(`
    AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN
    BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ
    DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL
    GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM
    JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME
    MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP
    NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD
    SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO
    TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW
  `.trim().split(/\s+/));
  const optIn = new Set(`
    AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE
    IS LI NO GB BR TR CN KR IN
  `.trim().split(/\s+/));

  async function regionalPolicy() {
    try {
      // Share a deadline across both responses, including reading the bodies.
      const options = {
        credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store",
        redirect: "error", signal: AbortSignal.timeout(3000),
      };
      const trace = await fetch("/cdn-cgi/trace", options);
      if (trace.status !== 200 || !/^text\/plain(?:;|$)/i.test(trace.headers.get("content-type"))) return "off";
      const fields = (await trace.text()).split(/\r?\n/).filter(line => /^\s*loc\b/i.test(line));
      if (fields.length !== 1 || !/^loc=[A-Z]{2}$/.test(fields[0])) return "off";
      const country = fields[0].slice(4);
      if (!countries.has(country)) return "off";
      if (country !== "CA") return optIn.has(country) ? "ask" : "automatic";

      // The global response cannot establish that the second host also sees Canada.
      const response = await fetch("https://boxlite-blog.vercel.app/blog/api/analytics-consent?scope=CA", options);
      if (response.status !== 200 || !/^application\/json(?:;|$)/i.test(response.headers.get("content-type"))) return "off";
      // JSON.parse collapses duplicate keys. Accept only the service's single boolean field.
      const body = await response.text();
      if (body.indexOf(":") !== body.lastIndexOf(":")) return "off";
      const result = JSON.parse(body);
      if (!Object.hasOwn(result, "canadaRequiresOptIn") || typeof result.canadaRequiresOptIn !== "boolean") return "off";
      return result.canadaRequiresOptIn ? "ask" : "automatic";
    } catch {
      // Diagnostic responses include the reader's IP. Never log the input or parse error.
      return "off";
    }
  }

  function checkPolicy() {
    if (policy !== undefined) return;
    policy = "pending";
    regionalPolicy().then(result => update({ result }));
  }

  const choices = document.createElement("section");
  choices.id = "docs-analytics";
  choices.setAttribute("aria-label", "Documentation analytics");
  choices.hidden = true;
  choices.innerHTML = `
    <p>May we store a browser ID and share the docs pages you visit with PostHog?
       <a href="https://boxlite.ai/legal/privacy">Privacy policy</a></p>
    <div>
      <button type="button" value="allow">Allow analytics</button>
      <button type="button" value="reject">Reject analytics</button>
    </div>`;
  document.body.append(choices);

  // The browser can scroll a newly focused link underneath the fixed prompt.
  function revealFocus() {
    const target = document.activeElement;
    if (choices.hidden) return;
    choices.style.bottom = "";
    choices.style.maxHeight = "";
    if (!target?.matches(":focus-visible") || choices.contains(target)) return;
    const link = target.getBoundingClientRect();
    const panel = choices.getBoundingClientRect();
    if (link.bottom <= panel.top || link.top >= panel.bottom ||
        link.right <= panel.left || link.left >= panel.right) return;
    const above = link.top - 24;
    const below = innerHeight - link.bottom - 24;
    if (above > below) choices.style.bottom = innerHeight - link.top + 8 + "px";
    choices.style.maxHeight = Math.max(above, below) + "px";
  }
  document.addEventListener("focusin", revealFocus);
  window.addEventListener("scrollend", revealFocus);
  window.addEventListener("resize", revealFocus);

  const settings = document.createElement("button");
  settings.type = "button";
  settings.id = "docs-privacy";
  settings.textContent = "Your privacy choices";
  settings.hidden = true;
  settings.onclick = () => {
    editing = true;
    choices.hidden = false;
    choices.querySelector("button").focus();
  };

  // PostHog session IDs use UUIDv7. Keep the random bits and RFC variant from UUIDv4.
  function newSessionId(now) {
    const time = now.toString(16).padStart(12, "0");
    return time.slice(0, 8) + "-" + time.slice(8) + "-7" + crypto.randomUUID().slice(15);
  }

  function readChoice(now) {
    const saved = localStorage.getItem(key);
    if (!saved) {
      // A failed withdrawal in another tab can remove a record before its storage event arrives.
      if (hadRecord) suspended = true;
      return null;
    }
    hadRecord = true;

    try {
      const choice = JSON.parse(saved);
      if (Number.isSafeInteger(choice.expires) && choice.expires > now && choice.expires <= now + lifetime) {
        if (choice.allowed === false) return { allowed: false, expires: choice.expires };
        if (choice.allowed === true && choice.automatic === undefined && validId(choice.visitor)) return choice;
        if (choice.allowed === undefined && choice.automatic === true && validId(choice.visitor)) return choice;
      }
    } catch {
      // A corrupt record cannot grant permission.
    }
    localStorage.removeItem(key);
    hadRecord = false;
    return null;
  }

  function saveChoice(choice) {
    try {
      localStorage.setItem(key, JSON.stringify(choice));
    } catch (error) {
      if (choice.allowed !== false) throw error;
      // Free the ID record before retrying a smaller rejection on a full store.
      try {
        localStorage.removeItem(key);
        localStorage.setItem(key, JSON.stringify(choice));
      } catch (retryError) {
        // Mark the failed withdrawal before releasing the main lock. Siblings can
        // see it until this document closes, even before the broadcast arrives.
        navigator.locks.request(withdrawalLock, { mode: "shared" }, () => new Promise(() => {}));
        withdrawals.postMessage("reject");
        throw retryError;
      }
    }
    hadRecord = true;
  }

  function sendPageview(path, choice, now) {
    const active = validId(choice.session) && Number.isSafeInteger(choice.started) &&
      Number.isSafeInteger(choice.last) && choice.started <= choice.last && choice.last <= now &&
      now - choice.last < 30 * 60_000 && now - choice.started < day;
    if (!active) {
      choice.session = newSessionId(now);
      choice.started = now;
    }
    choice.last = now;
    saveChoice(choice);
    lastPath = path;

    // Public project token. Send only page metadata, even when the URL contains a search.
    fetch("https://us.i.posthog.com/i/v0/e/", {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: "phc_wN6Rmd8fSFpFDZnLySNYiSsXvszM9KyVMg2rsgHHrSWK",
        event: "$pageview",
        distinct_id: choice.visitor,
        timestamp: new Date(now).toISOString(),
        properties: {
          $current_url: location.origin + path,
          $host: location.hostname,
          $pathname: path,
          $session_id: choice.session,
          $process_person_profile: false,
          $geoip_disable: true,
        },
      }),
    }).then(response => {
      if (!response.ok) console.warn("Docs analytics returned", response.status);
    }).catch(() => console.warn("Docs analytics request failed"));
  }

  function update({ decision, result } = {}) {
    // A pending route can change the URL while the previous guide is still visible.
    // Only Mintlify navigation can confirm a new path. Snapshot it before queuing.
    const path = displayedPath;
    // Serialize withdrawal and dispatch across tabs. Never hold the lock for the response.
    navigator.locks.request(key, () => {
      // Navigation queued before the response must still see the pending policy.
      if (result !== undefined) policy = result;
      if (path !== lastPath) lastPath = undefined;
      const now = Date.now();
      if (navigator.globalPrivacyControl) {
        suspended = true;
        if (readChoice(now)?.allowed !== false) localStorage.removeItem(key);
        settings.hidden = choices.hidden = true;
        return;
      }
      let choice = decision === false ? null : readChoice(now);
      if (decision !== undefined) {
        if (decision) {
          if (!choice?.allowed) choice = { allowed: true, visitor: choice?.visitor ?? crypto.randomUUID() };
          choice.expires = now + lifetime;
        } else {
          choice = { allowed: false, expires: now + lifetime };
        }
        saveChoice(choice);
        suspended = false;
        if (editing) settings.focus({ preventScroll: true });
        editing = false;
      }

      // Navigation can detach the footer after a click. Honor that choice first.
      if (!settings.isConnected) {
        choices.hidden = true;
        return;
      }
      settings.hidden = false;
      const unanswered = choice?.allowed === undefined && !suspended;
      if (unanswered) checkPolicy();
      choices.hidden = !editing && !(unanswered && policy === "ask");
      if (!choices.hidden) revealFocus();
      // An automatic ID is reusable only after this document resolves its own default.
      if (suspended || (choice?.allowed !== true && !(unanswered && policy === "automatic"))) {
        return;
      }
      if (path && path !== lastPath) {
        // A blocked store can also leave a previous approval readable by another tab.
        return navigator.locks.request(withdrawalLock, { ifAvailable: true }, lock => {
          if (!lock || suspended) {
            suspended = true;
            return;
          }
          choice ??= { automatic: true, visitor: crypto.randomUUID(), expires: now + lifetime };
          sendPageview(path, choice, now);
        });
      }
    }).catch(() => {
      suspended = true;
      choices.hidden = settings.hidden = true;
      console.warn("Docs analytics preferences unavailable");
    });
  }

  function articlePath() {
    if (document.querySelector("#page-title") && /^\/[a-zA-Z0-9_/-]*$/.test(location.pathname)) {
      return location.pathname;
    }
  }

  function visit() {
    if (!settings.isConnected) document.querySelector("#footer > div")?.append(settings);
    displayedPath = articlePath();
    update();
  }

  choices.addEventListener("click", event => {
    if (event.target instanceof HTMLButtonElement) {
      update({ decision: event.target.value === "allow" });
    }
  });
  window.addEventListener("storage", event => {
    if (event.key !== key && event.key !== null) return;
    if (event.newValue === null) suspended = true;
    update();
  });
  withdrawals.onmessage = () => {
    suspended = true;
    editing = false;
    choices.hidden = true;
  };
  window.addEventListener("mintlify:navigate", visit);
  visit();
})();
