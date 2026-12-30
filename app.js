(() => {
  const dialog = document.querySelector("#enquiry-dialog");
  if (!dialog || !dialog.showModal) return;

  const panels = document.querySelector("#enquiries");
  const content = dialog.querySelector("#panel-content");
  const form = dialog.querySelector("#enquiry-form");
  const fields = dialog.querySelector("#request-fields");
  const review = dialog.querySelector("#review");
  const draft = dialog.querySelector("#draft");
  const compose = dialog.querySelector("#compose");
  const status = dialog.querySelector("#copy-status");
  const closeButton = dialog.querySelector(".dismiss");

  // The prospectus form uses the same service. It accepts sign-ups from the published site only.
  const SITE = "https://theprovingground.au";
  const SERVICE = "https://5p3njxg6hppxu6terzt5o2n53i0nniti.lambda-url.ap-southeast-2.on.aws";
  const subscribe = dialog.querySelector("#subscribe-form");
  const subscribeButton = subscribe.querySelector('button[type="submit"]');
  const subscribeStatus = dialog.querySelector("#subscribe-status");
  const postcode = dialog.querySelector("#subscribe-postcode");
  const sent = dialog.querySelector("#subscribe-sent");
  let sending = null;

  // Without dialog support the same links display an inline section with a direct email link.
  panels.hidden = true;

  function panelFor(hash) {
    const target = document.getElementById(hash.slice(1));
    return target?.matches("#enquiries > .panel") ? target : null;
  }

  function subscribeMessage(text, error = false) {
    subscribeStatus.dataset.state = error ? "error" : "notice";
    subscribeStatus.textContent = text;
  }

  function clearRequest() {
    form.reset();
    form.hidden = true;
    fields.replaceChildren();
    draft.value = "";
    compose.removeAttribute("href");
    status.textContent = "";
    review.hidden = true;

    sending?.abort();
    sending = null;
    subscribe.reset();
    subscribe.hidden = true;
    subscribeButton.removeAttribute("aria-busy");
    subscribeMessage("");
    sent.hidden = true;
    content.hidden = false;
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

    if (panel.dataset.topic) {
      const local = panel.dataset.topic === "drives";
      postcode.hidden = !local;
      subscribe.elements.postcode.disabled = !local;
      dialog.querySelector("#subscribe-consent").textContent = panel.dataset.consent;
      subscribe.hidden = false;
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
    // The event arrives late. Leave a panel alone if someone has already opened it.
    if (dialog.open) return;
    clearRequest();
    if (panelFor(location.hash)) {
      history.replaceState(null, "", location.href.split("#")[0]);
    }
  });

  subscribe.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending) return;

    const topic = content.firstElementChild.dataset.topic;
    const email = subscribe.elements.email.value.trim();
    const details = { topic, email, consent: subscribe.elements.consent.checked };
    if (topic === "drives") details.postcode = subscribe.elements.postcode.value;

    if (location.origin !== SITE) {
      subscribeMessage("Sign-up only works at theprovingground.au. We haven’t sent your details.", true);
      return;
    }

    // Closing the panel aborts this request, so a late reply can’t change the next one.
    const request = new AbortController();
    sending = request;
    const timer = setTimeout(() => request.abort(), 25000);
    subscribeButton.setAttribute("aria-busy", "true");
    subscribeMessage("Signing you up…");
    let problem = "We couldn’t confirm your sign-up. Please try again, or email delegates@theprovingground.au.";
    let accepted = false;
    try {
      const response = await fetch(SERVICE + "/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(details),
        cache: "no-store", credentials: "omit", redirect: "error",
        referrerPolicy: "strict-origin", signal: request.signal
      });
      accepted = response.status === 202;
      if (!accepted) problem = (await response.json()).message || problem;
    } catch {
      // Offline, timed out or an unreadable reply. The visitor can try again.
    }
    clearTimeout(timer);
    if (sending !== request) return;

    sending = null;
    subscribeButton.removeAttribute("aria-busy");
    if (!accepted) {
      subscribeMessage(problem, true);
      return;
    }
    subscribeMessage("");
    dialog.querySelector("#subscribe-address").textContent = email;
    dialog.setAttribute("aria-labelledby", "subscribe-sent-title");
    content.hidden = true;
    subscribe.hidden = true;
    sent.hidden = false;
    dialog.scrollTop = 0;
    dialog.querySelector("#subscribe-sent-title").focus({ preventScroll: true });
  });

  dialog.querySelector("#subscribe-again").addEventListener("click", () => {
    dialog.setAttribute("aria-labelledby", content.querySelector("h2").id);
    sent.hidden = true;
    content.hidden = false;
    subscribe.hidden = false;
    subscribe.elements.email.focus();
    subscribe.elements.email.select();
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
