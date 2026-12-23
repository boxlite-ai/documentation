function nameWebsiteLink(root) {
  const label = root.querySelector('a[href="https://boxlite.ai"]:has(.nav-logo) > .sr-only');
  if (!label) return;
  label.textContent = "BoxLite home";
  for (const logo of label.parentElement.querySelectorAll("img.nav-logo")) logo.alt = "";
}

function syncDocsAccessibility() {
  nameWebsiteLink(document);

  // Keep Mintlify's theme menu and its handlers in the visible Tab order.
  const signIn = document.querySelector("#navbar #topbar-cta-button");
  const theme = document.querySelector("#navbar nav + div:has(> #theme-preference-menu-trigger)");
  if (signIn && theme) {
    const item = document.createElement("li");
    item.className = "navbar-link";
    signIn.before(item);
    item.append(theme);
  }

  // Let the button text include the platform shortcut when it's visible.
  document.querySelector('#navbar #search-bar-entry:has([data-search-item="trigger-label"])')
    ?.removeAttribute("aria-label");

  for (const card of document.querySelectorAll('#content .card[role="link"]')) {
    const title = card.querySelector('[data-component-part="card-title"]');
    const body = card.querySelector('[data-component-part="card-content"]');
    if (!title?.id || !body?.id || !body.textContent.trim()) continue;
    if (card.getAttribute("aria-labelledby") !== title.id) continue;
    // Preserve a word boundary when the two blocks are read as one link.
    title.after(" ");
    card.setAttribute("aria-labelledby", title.id + " " + body.id);
  }
}

syncDocsAccessibility();
window.addEventListener("mintlify:navigate", () => {
  syncDocsAccessibility();
  // Persistent navigation links retain focus while Mintlify replaces the article.
  if (location.hash || window.scrollY) return;
  if (!document.activeElement?.matches(".nav-tabs-item, #navigation-items a")) return;
  const title = document.querySelector("#page-title");
  if (!title) return;
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
});

// Mintlify mounts each popup on demand. Name it as focus enters.
document.addEventListener("focusin", ({ target }) => {
  const popup = target.closest('[role="dialog"], #theme-preference-menu-content');
  if (!popup) return;
  if (popup.id === "mobile-nav") {
    if (target !== popup) return;
    nameWebsiteLink(popup);
    const viewport = popup.querySelector('[data-component-part="scroll-area-viewport"]');
    if (viewport) {
      viewport.role = "group";
      viewport.ariaLabel = "Documentation menu";
    }
    return;
  }
  if (popup.querySelector('nav[aria-label="Mobile menu"]')) popup.ariaLabel = "More actions";
  if (popup.id !== "theme-preference-menu-content") return;
  for (const item of popup.querySelectorAll("[data-theme-preference]")) {
    item.role = "menuitemradio";
    item.ariaLabel = item.querySelector("span")?.textContent || item.dataset.themePreference;
    item.ariaChecked = String(item.dataset.active === "true");
  }
});
