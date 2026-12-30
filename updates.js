// Email links carry an opaque fragment. Opening an email or preview alone changes nothing.
(() => {
  const box = document.querySelector("#preferences");
  const title = box.querySelector("h2");
  const message = box.querySelector("#choice-message");
  const button = box.querySelector("button");
  const stop = box.querySelector("#stop-link");
  const topics = { summit: "National Fleet Summit updates", drives: "Local drive day alerts" };

  function loadChoice() {
    const parsed = /^#(confirm|stop)=(summit|drives)\.([a-zA-Z0-9_.-]+)$/.exec(location.hash);
    if (!parsed) return;
    history.replaceState(null, "", location.pathname);
    const [, action, topic, token] = parsed;
    title.textContent = topics[topic];
    box.querySelector(".email-options").hidden = true;
    const joining = action === "confirm";
    message.textContent = joining
      ? "Confirm to receive these emails from The Proving Ground for up to 12 months. You can unsubscribe at any time."
      : "Choose Unsubscribe to stop these emails. Your other preferences will stay the same.";
    button.textContent = joining ? "Confirm" : "Unsubscribe";
    button.hidden = false;
    button.disabled = false;
    stop.hidden = true;
    button.onclick = async () => {
      button.disabled = true;
      try {
        if (location.origin !== "https://theprovingground.au") throw new Error();
        const response = await fetch(box.dataset.api + "/" + action, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ topic, token }), signal: AbortSignal.timeout(15000)
        });
        if (response.status !== 200 && response.status !== 410) throw new Error();
        const result = await response.json();
        message.textContent = result.message;
        button.hidden = true;
        box.querySelector(".email-options").hidden = response.status === 200;
        if (joining && result.stop?.startsWith(location.origin + "/updates.html#stop=" + topic + ".")) {
          stop.href = result.stop;
          stop.hidden = false;
        }
      } catch {
        message.textContent = "We couldn’t check your choice. Please try again or email us below.";
        button.disabled = false;
      }
    };
  }
  window.addEventListener("hashchange", loadChoice);
  loadChoice();
})();
