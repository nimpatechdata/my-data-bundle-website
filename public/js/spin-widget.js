// Spin & Win: signed-in customers with 5+ paid orders today can spin once per day.
// The server decides the prize; this script only animates the wheel to the returned segment.
(function () {
  const SESSION_KEY = "nimpatech-customer-session";

  function token() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null")?.accessToken || ""; } catch { return ""; }
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  let root = null;
  let wheel = null;
  let resultLine = null;
  let statusLine = null;
  let spinButton = null;
  let rotation = 0;
  let busy = false;
  let inlineAccount = false;

  function buildUi(segments, inline = false) {
    root = el("div", inline ? "spin-inline-board" : "spin-modal");
    root.hidden = !inline;
    const card = el("div", "spin-modal__card");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-labelledby", "spin-title");

    const close = inline ? null : el("button", "spin-modal__close", "×");
    if (close) {
      close.type = "button";
      close.setAttribute("aria-label", "Close Spin & Win");
      close.addEventListener("click", () => { root.hidden = true; });
    }

    const title = el("h2", "spin-modal__title", "Spin & Win");
    title.id = "spin-title";
    statusLine = el("p", "spin-modal__status");

    const stage = el("div", "spin-wheel-stage");
    const pointer = el("div", "spin-wheel-pointer");
    pointer.setAttribute("aria-hidden", "true");
    wheel = el("div", "spin-wheel");
    wheel.style.background = "conic-gradient(#f4c400 0 90deg, #182840 90deg 180deg, #ffffff 180deg 270deg, #e60000 270deg 360deg)";
    const labelPositions = [
      { left: 72, top: 25 },
      { left: 72, top: 75 },
      { left: 28, top: 75 },
      { left: 28, top: 25 }
    ];
    segments.forEach((segment, index) => {
      const label = el("span", "spin-wheel__label", segment.label);
      const position = labelPositions[index] || labelPositions[0];
      label.style.left = `${position.left}%`;
      label.style.top = `${position.top}%`;
      label.style.transform = "translate(-50%, -50%)";
      wheel.appendChild(label);
    });
    stage.append(pointer, wheel);

    spinButton = el("button", "spin-modal__button", "Spin now");
    spinButton.type = "button";
    spinButton.addEventListener("click", spin);
    resultLine = el("p", "spin-modal__result");
    resultLine.setAttribute("role", "status");

    card.append(...(close ? [close] : []), title, statusLine, stage, spinButton, resultLine);
    root.appendChild(card);
    if (!inline) {
      root.addEventListener("click", (event) => { if (event.target === root) root.hidden = true; });
      document.body.appendChild(root);
    } else {
      const host = document.getElementById("account-inline-spin");
      if (host) {
        host.replaceChildren(root);
      }
    }
  }

  function renderStatus(status) {
    if (!status.enabled) {
      statusLine.textContent = "Spin & Win is taking a break. Check back soon.";
      spinButton.disabled = true;
      return;
    }
    if (status.spunToday) {
      statusLine.textContent = `You already spun today: ${status.todayPrize?.label || "played"}. Come back tomorrow.`;
      spinButton.disabled = true;
      return;
    }
    if (!status.unlocked) {
      const remaining = Math.max(0, status.minPaidOrders - status.paidOrdersToday);
      statusLine.innerHTML = `<strong>Spin unlock rule:</strong> Complete 5 paid orders.<br>Progress: ${status.paidOrdersToday || 0}/5 paid orders. ${remaining ? `Complete ${remaining} more to unlock.` : "Unlocked today!"}`;
      spinButton.disabled = true;
      return;
    }
    statusLine.textContent = "You unlocked today's spin! Complete 5 paid orders to qualify.";
    spinButton.disabled = false;
  }

  // Uses the shared session helper so an expired access token is refreshed before the spin request.
  function customerFetch(method) {
    if (window.NimpatechCustomerSession) return window.NimpatechCustomerSession.authFetch("/api/customers/spin", { method });
    return fetch("/api/customers/spin", { method, headers: { Authorization: `Bearer ${token()}` } });
  }

  async function loadStatus() {
    const response = await customerFetch("GET");
    if (!response) throw new Error("Sign in to play Spin & Win.");
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not load Spin & Win.");
    if (!wheel) buildUi(data.wheel || [], inlineAccount);
    renderStatus(data);
    return data;
  }

  async function spin() {
    if (busy) return;
    busy = true;
    spinButton.disabled = true;
    resultLine.textContent = "";
    try {
      const response = await customerFetch("POST");
      if (!response) throw new Error("Sign in to play Spin & Win.");
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not spin right now.");
      // Land the chosen segment under the pointer, with a few full turns first.
      const target = data.segment * 90 + 45;
      rotation += 360 * 5 + ((360 - target) - (rotation % 360) + 360) % 360;
      wheel.style.transform = `rotate(${rotation}deg)`;
      await new Promise((resolve) => setTimeout(resolve, 4200));
      resultLine.textContent = data.prize.id === "none"
        ? "No bonus this time. Try again tomorrow!"
        : `You won ${data.prize.label}! Our team will credit your reward.`;
      statusLine.textContent = "Your spin for today is used.";
    } catch (error) {
      resultLine.textContent = error.message;
      spinButton.disabled = false;
    } finally {
      busy = false;
    }
  }

  async function open() {
    try {
      await loadStatus();
      root.hidden = false;
    } catch (error) {
      window.alert(error.message);
    }
  }

  function mount() {
    if (!token()) {
      if (window.location.pathname === "/account.html") {
        inlineAccount = true;
        buildUi([
          { id: "2gb", label: "2GB" },
          { id: "1gb", label: "1GB" },
          { id: "3gb", label: "3GB" },
          { id: "none", label: "Try Again Later" }
        ], true);
        statusLine.textContent = "Sign in to unlock the 5 paid-order spin. Complete 5 paid orders to qualify.";
        spinButton.disabled = true;
        const guestButton = el("button", "spin-modal__button", "Sign in to spin");
        guestButton.type = "button";
        guestButton.addEventListener("click", () => { window.location.assign("/account.html#signin"); });
        spinButton.replaceWith(guestButton);
      } else {
        const launcher = el("div", "spin-launcher");
        const openButton = el("button", "spin-launcher__open");
        openButton.type = "button";
        openButton.setAttribute("aria-label", "Open Spin & Win wheel");
        openButton.innerHTML = '<span class="spin-launcher__board"><span>2GB</span><span>1GB</span><span>3GB</span><span>TRY AGAIN</span></span><strong>Spin &amp; Win</strong>';
        openButton.addEventListener("click", () => { window.location.assign("/account.html#signin"); });
        const clearButton = el("button", "spin-launcher__clear", "×");
        clearButton.type = "button";
        clearButton.setAttribute("aria-label", "Clear Spin & Win for this visit");
        clearButton.addEventListener("click", () => launcher.remove());
        launcher.append(clearButton, openButton);
        document.body.appendChild(launcher);
      }
      return;
    }
    if (window.location.pathname === "/account.html") {
      inlineAccount = true;
      loadStatus().catch(() => {});
      return;
    }
    const launcher = el("div", "spin-launcher");

    const openButton = el("button", "spin-launcher__open");
    openButton.type = "button";
    openButton.setAttribute("aria-label", "Open Spin & Win wheel");
    openButton.setAttribute("aria-haspopup", "dialog");
    openButton.innerHTML = '<span class="spin-launcher__board"><span>2GB</span><span>1GB</span><span>3GB</span><span>TRY AGAIN</span></span><strong>Spin &amp; Win</strong>';

    const clearButton = el("button", "spin-launcher__clear", "×");
    clearButton.type = "button";
    clearButton.setAttribute("aria-label", "Clear Spin & Win for this visit");

    launcher.append(clearButton, openButton);
    document.body.appendChild(launcher);

    const POSITION_KEY = "nimpatech-spin-position";
    let dragging = false;
    let moved = false;
    let suppressClick = false;
    let pointerId = null;
    let offsetX = 0;
    let offsetY = 0;

    function clampPosition(left, top) {
      const rect = launcher.getBoundingRect?.() || launcher.getBoundingClientRect();
      return {
        left: Math.min(Math.max(8, left), Math.max(8, window.innerWidth - rect.width - 8)),
        top: Math.min(Math.max(8, top), Math.max(8, window.innerHeight - rect.height - 8))
      };
    }

    function applyPosition(left, top, save = false) {
      const position = clampPosition(left, top);
      launcher.style.left = `${position.left}px`;
      launcher.style.top = `${position.top}px`;
      launcher.style.bottom = "auto";
      if (save) {
        try { localStorage.setItem(POSITION_KEY, JSON.stringify(position)); } catch (_) {}
      }
    }

    try {
      const saved = JSON.parse(localStorage.getItem(POSITION_KEY) || "null");
      if (saved && Number.isFinite(saved.left) && Number.isFinite(saved.top)) applyPosition(saved.left, saved.top);
    } catch (_) {}

    openButton.addEventListener("click", () => { if (!suppressClick) open(); });
    clearButton.addEventListener("click", () => launcher.remove());

    launcher.addEventListener("pointerdown", (event) => {
      if (event.target === clearButton) return;
      pointerId = event.pointerId;
      dragging = true;
      moved = false;
      suppressClick = false;
      const rect = launcher.getBoundingClientRect();
      offsetX = event.clientX - rect.left;
      offsetY = event.clientY - rect.top;
      launcher.setPointerCapture?.(pointerId);
    });

    launcher.addEventListener("pointermove", (event) => {
      if (!dragging || event.pointerId !== pointerId) return;
      moved = true;
      suppressClick = true;
      applyPosition(event.clientX - offsetX, event.clientY - offsetY);
    });

    function endDrag(event) {
      if (!dragging || event.pointerId !== pointerId) return;
      dragging = false;
      if (launcher.hasPointerCapture?.(pointerId)) launcher.releasePointerCapture(pointerId);
      if (moved) {
        const rect = launcher.getBoundingClientRect();
        applyPosition(rect.left, rect.top, true);
        setTimeout(() => { suppressClick = false; }, 0);
      }
    }
    launcher.addEventListener("pointerup", endDrag);
    launcher.addEventListener("pointercancel", endDrag);
    // The navigation drawer opens the same modal through this event.
    window.addEventListener("nimpatech:open-spin", open);
    // Quietly check whether a spin is unlocked so the launcher can highlight it.
    loadStatus().then((status) => { if (status.unlocked) launcher.classList.add("is-unlocked"); }).catch(() => {});
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
