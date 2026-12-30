(() => {
  const byId = id => document.getElementById(id);
  const form = byId("request-prospectus");
  const endpoint = new URL(form.action).origin;
  const address = form.elements.email;
  const getFile = byId("retrieve-pdf");
  const requestStatus = byId("request-status");
  const downloadStatus = byId("download-status");
  const token = new URLSearchParams(location.hash.slice(1)).get("download");

  function show(panel, heading) {
    for (const name of ["request-panel", "request-sent", "download-panel"]) {
      byId(name).hidden = name !== panel;
    }
    byId(heading).focus();
  }

  function phoneVisibility() {
    const active = form.elements.followUp.checked;
    byId("phone-field").hidden = !active;
    form.elements.phone.disabled = !active;
  }

  function message(node, text, error = false) {
    node.dataset.state = error ? "error" : "notice";
    node.textContent = text;
  }

  async function submit(route, body, button, status, done) {
    if (button.disabled) return;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    message(status, route === "request" ? "Sending your link…" : "Preparing your PDF…");
    try {
      const response = await fetch(endpoint + "/" + route, {
        method: "POST", body, headers: { Accept: "application/json" },
        cache: "no-store", credentials: "omit", redirect: "error",
        referrerPolicy: "strict-origin", signal: AbortSignal.timeout(25000)
      });
      if (!response.ok) {
        const data = await response.json();
        if (!data.message) throw new Error();
        message(status, data.message, true);
        return;
      }
      message(status, "");
      await done(response);
    } catch {
      message(status, "We couldn’t complete your request. Please try again or email Jasmin below.", true);
    } finally {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  }

  phoneVisibility();
  form.elements.followUp.addEventListener("change", phoneVisibility);
  window.addEventListener("pageshow", phoneVisibility);
  form.addEventListener("submit", event => {
    event.preventDefault();
    const fields = new URLSearchParams(new FormData(form));
    submit("request", fields, form.querySelector('button[type="submit"]'), requestStatus, async response => {
      if (response.status !== 202 || !(await response.json()).message) throw new Error();
      document.querySelector("[data-address]").textContent = fields.get("email");
      show("request-sent", "sent-title");
    });
  });
  byId("edit-email").addEventListener("click", () => {
    show("request-panel", "request-title");
    address.focus();
    address.select();
  });

  if (token !== null) {
    history.replaceState(null, "", location.pathname);
    show("download-panel", "download-title");
    getFile.addEventListener("click", () => {
      submit("download", new URLSearchParams({ token }), getFile, downloadStatus, async response => {
        if (response.headers.get("content-type") !== "application/pdf") throw new Error();
        const file = await response.blob();
        if ((await file.slice(0, 5).text()) !== "%PDF-") throw new Error();
        const a = document.createElement("a");
        a.download = "the-proving-ground-2027-partner-prospectus.pdf";
        a.href = URL.createObjectURL(file);
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        message(downloadStatus, "Your download has started. You can use your link again until it expires.");
        byId("after-download").hidden = false;
      });
    });
  }
})();
