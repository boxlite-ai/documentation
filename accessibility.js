function syncDocsAccessibility() {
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
window.addEventListener("mintlify:navigate", syncDocsAccessibility);
