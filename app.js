(() => {
  const dialog = document.querySelector("#enquiry-dialog");
  if (!dialog || !dialog.showModal) return;

  const panels = document.querySelector("#enquiries");
  const content = dialog.querySelector("#panel-content");
  const form = dialog.querySelector("form");
  const fields = dialog.querySelector("#request-fields");
  const review = dialog.querySelector("#review");
  const draft = dialog.querySelector("#draft");
  const compose = dialog.querySelector("#compose");
  const status = dialog.querySelector("#copy-status");
  const closeButton = dialog.querySelector(".dismiss");

  // Without dialog support the same links display an inline section with a direct email link.
  panels.hidden = true;

  function panelFor(hash) {
    const target = document.getElementById(hash.slice(1));
    return target?.matches("#enquiries > .panel") ? target : null;
  }

  function clearRequest() {
    form.reset();
    form.hidden = true;
    fields.replaceChildren();
    draft.value = "";
    compose.removeAttribute("href");
    status.textContent = "";
    review.hidden = true;
    if (content.firstElementChild) panels.append(content.firstElementChild);
  }

  function showPanel(panel) {
    clearRequest();
    content.append(panel);
    dialog.setAttribute("aria-labelledby", panel.querySelector("h2").id);

    const template = panel.querySelector("template");
    if (template) {
      fields.append(template.content.cloneNode(true));
      form.hidden = false;
    }

    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    closeButton.focus({ preventScroll: true });
  }

  // Keep page section links native, including opening them in a new tab.
  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const panel = panelFor(link.hash);
    if (!panel) return;

    event.preventDefault();
    showPanel(panel);
  });

  function followFragment() {
    const panel = panelFor(location.hash);
    if (panel) {
      showPanel(panel);
    } else if (dialog.open && !content.contains(document.getElementById(location.hash.slice(1)))) {
      dialog.close();
    }
  }
  window.addEventListener("hashchange", followFragment);
  followFragment();

  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    clearRequest();
    if (panelFor(location.hash)) {
      history.replaceState(null, "", location.href.split("#")[0]);
    }
  });

  form.addEventListener("input", (event) => event.target.setCustomValidity(""));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    for (const field of form.elements) {
      if (field.required && !field.value.trim()) {
        field.setCustomValidity("Please enter a value.");
        field.reportValidity();
        return;
      }
    }

    const recipient = new URL(content.querySelector(".direct a").href);
    const subject = recipient.searchParams.get("subject");
    const message = content.querySelector("template").dataset.message;
    const lines = [message, ""];
    for (const [label, value] of new FormData(form)) {
      if (value.trim()) lines.push(label + ": " + value.trim());
    }
    const body = lines.join("\r\n");

    draft.value = ["To: " + recipient.pathname, "Subject: " + subject, "", body].join("\n");
    compose.href = recipient.href + "&body=" + encodeURIComponent(body);
    form.hidden = true;
    review.hidden = false;
    draft.setSelectionRange(0, 0);
    draft.scrollTop = 0;
    draft.focus();
  });

  dialog.querySelector("#edit").addEventListener("click", () => {
    review.hidden = true;
    status.textContent = "";
    form.hidden = false;
    form.querySelector("input, textarea, select").focus();
  });

  dialog.querySelector("#copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(draft.value);
      status.textContent = "Copied. Paste the details into your email app.";
    } catch {
      draft.focus();
      draft.select();
      status.textContent = "The draft is selected. Use your device’s copy command.";
    }
  });
})();
