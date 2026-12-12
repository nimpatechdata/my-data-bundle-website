let supportNumber = "0533323096";
let whatsappNumber = "233533323096";
const channelUrl = "https://whatsapp.com/channel/0029VbDe7YwIHphPAs75Yk0y";
const supportMessage = "Hello NImpatech, I need help with a data bundle order.";

const supportRoot = document.createElement("div");
supportRoot.className = "support-widget";
supportRoot.id = "support-widget";
supportRoot.innerHTML = `
  <div class="support-widget__controls">
    <button class="support-launcher" type="button" aria-label="Follow us on WhatsApp Channel">
      <svg class="support-launcher__icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="M16.02 3C8.83 3 3 8.68 3 15.68c0 2.55.81 4.91 2.19 6.84L3.5 28l5.64-1.48a13.2 13.2 0 0 0 6.88 1.9c7.19 0 13.02-5.68 13.02-12.74S23.21 3 16.02 3zm7.61 18.24c-.32.9-1.86 1.72-2.58 1.83-.66.1-1.52.15-2.45-.15-.57-.18-1.31-.42-2.26-.83-3.98-1.68-6.57-5.61-6.77-5.87-.19-.26-1.61-2.08-1.61-3.97 0-1.89.99-2.82 1.34-3.2.35-.39.77-.49 1.03-.49h.74c.24.01.56-.09.88.66.32.74 1.1 2.58 1.19 2.77.1.19.16.42.03.68-.13.26-.19.42-.39.65-.19.23-.41.51-.58.68-.19.19-.39.39-.17.77.23.39 1 1.61 2.15 2.61 1.48 1.29 2.72 1.69 3.11 1.88.39.19.61.16.84-.1.23-.26.96-1.1 1.21-1.48.26-.39.52-.32.87-.19.35.13 2.22 1.03 2.61 1.22.39.19.64.29.74.45.1.16.1.94-.22 1.84z" fill="currentColor"/></svg>
    </button>
    <span class="support-launcher__label" aria-hidden="true">Follow channel</span>
    <button class="support-hide" type="button" aria-label="Hide WhatsApp Channel launcher">×</button>
  </div>
  <section class="support-panel" id="support-panel" aria-labelledby="support-title" hidden>
    <header class="support-panel__head">
      <div><h2 id="support-title">Contact &amp; Support</h2><p>Talk to our team or get quick help.</p></div>
      <button class="support-close" type="button" aria-label="Close support">×</button>
    </header>
    <div class="support-panel__body">
      <div class="support-buttons">
        <button class="support-link support-link--whatsapp" type="button" data-support-bot="whatsapp">Continue to WhatsApp</button>
        <a class="support-link" target="_blank" rel="noopener noreferrer" href="${channelUrl}">Join WhatsApp channel</a>
      </div>
      <p class="support-direct">Direct support <a href="tel:+${whatsappNumber}">+${whatsappNumber}</a></p>
      <p class="support-divider">Quick bot assistance</p>
      <div class="support-chat-log" aria-live="polite"><div class="support-bubble">Hi, I can help with payment, delivery, or joining as a sub-agent.</div></div>
      <div class="support-prompts">
        <button class="support-prompt" type="button" data-topic="payment">Payment help</button>
        <button class="support-prompt" type="button" data-topic="delivery">Order delivery</button>
        <button class="support-prompt" type="button" data-topic="agent">Join as an agent</button>
      </div>
      <form class="support-form">
        <label for="support-reference">Order reference (optional)</label>
        <input id="support-reference" name="reference" autocomplete="off" placeholder="e.g. order reference" />
        <label for="support-message">How can we help?</label>
        <textarea id="support-message" name="message" required maxlength="500" placeholder="Write a short message"></textarea>
        <button type="submit">Continue in WhatsApp</button>
      </form>
      <p class="support-note">Quick answers are automated prompts. The contact form opens WhatsApp with a draft; nothing is sent until you choose to send it.</p>
    </div>
  </section>`;
document.body.appendChild(supportRoot);

fetch("/api/site-settings").then((response) => response.ok ? response.json() : null).then((settings) => {
  if (!settings) return;
  supportNumber = settings.supportPhone || supportNumber;
  whatsappNumber = settings.whatsappNumber || whatsappNumber;
  const message = settings.siteName ? `Hello ${settings.siteName}, I need help with a data bundle order.` : supportMessage;
  supportRoot.querySelector(".support-link--whatsapp").dataset.whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
  supportRoot.querySelector(".support-direct a").href = `tel:+${whatsappNumber}`;
  supportRoot.querySelector(".support-direct a").textContent = `+${whatsappNumber}`;
}).catch(() => {});

const supportLauncher = supportRoot.querySelector(".support-launcher");
const supportHide = supportRoot.querySelector(".support-hide");
const supportPanel = supportRoot.querySelector(".support-panel");
const supportClose = supportRoot.querySelector(".support-close");
const chatLog = supportRoot.querySelector(".support-chat-log");

function setSupportOpen(open) {
  if (open) placePanel();
  supportPanel.hidden = !open;
  supportLauncher.setAttribute("aria-expanded", String(open));
  if (open) supportClose.focus();
  else supportLauncher.focus();
}

document.addEventListener("click", (event) => {
  const link = event.target.closest("[data-open-support]");
  if (!link) return;
  event.preventDefault();
  setSupportOpen(true);
});
supportClose.addEventListener("click", () => setSupportOpen(false));
supportRoot.querySelector("[data-support-bot='whatsapp']")?.addEventListener("click", (event) => {
  const url = event.currentTarget.dataset.whatsappUrl;
  if (url) window.open(url, "_blank", "noopener,noreferrer");
});
window.addEventListener("nimpatech:open-support", () => setSupportOpen(true));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !supportPanel.hidden) setSupportOpen(false);
});

const botReplies = {
  payment: "After checkout, Paystack redirects to the order page. Keep your order reference and contact support if the status does not update.",
  delivery: "A delivery can remain pending while the data provider processes it. Share your order reference with WhatsApp support so the team can check it.",
  agent: "Sub-agent registration and the GHS 50 joining fee are available from the agent portal."
};

supportRoot.querySelectorAll(".support-prompt").forEach((button) => {
  button.addEventListener("click", () => {
    const question = document.createElement("div");
    question.className = "support-bubble support-bubble--user";
    question.textContent = button.textContent;
    const answer = document.createElement("div");
    answer.className = "support-bubble";
    answer.textContent = botReplies[button.dataset.topic];
    chatLog.append(question, answer);
    chatLog.scrollTop = chatLog.scrollHeight;
  });
});

supportRoot.querySelector(".support-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const reference = supportRoot.querySelector("#support-reference").value.trim();
  const message = supportRoot.querySelector("#support-message").value.trim();
  const text = ["Hello NImpatech, I need support.", reference && `Order reference: ${reference}`, message]
    .filter(Boolean)
    .join("\n");
  window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
});

// ---------- Draggable launcher ----------
// The launcher can be dragged anywhere on screen. Its position is remembered,
// clamped to the viewport on resize, and the panel opens on whichever side has room.
const POSITION_KEY = "nimpatech-channel-position";
const EDGE_GAP = 10;
const DRAG_THRESHOLD = 6;
let suppressNextClick = false;
let dragState = null;
let currentPos = null;

function widgetSize() {
  return { width: supportRoot.offsetWidth, height: supportRoot.offsetHeight };
}

function clampPosition(x, y) {
  const { width, height } = widgetSize();
  const maxX = Math.max(EDGE_GAP, window.innerWidth - width - EDGE_GAP);
  const maxY = Math.max(EDGE_GAP, window.innerHeight - height - EDGE_GAP);
  return {
    x: Math.min(Math.max(EDGE_GAP, x), maxX),
    y: Math.min(Math.max(EDGE_GAP, y), maxY)
  };
}

// Chooses where the panel opens so it never leaves the screen.
function placePanel() {
  if (!currentPos) return;
  const { width } = widgetSize();
  const panelWidth = Math.min(360, window.innerWidth - 28);
  const panelHeight = Math.min(680, window.innerHeight - 112);

  const openAbove = currentPos.y - panelHeight - 12 >= EDGE_GAP;
  const alignRight = currentPos.x + width - panelWidth >= EDGE_GAP;

  supportRoot.classList.toggle("support-widget--below", !openAbove);
  supportRoot.classList.toggle("support-widget--align-left", !alignRight);
}

function applyPosition(x, y, { save = false } = {}) {
  currentPos = clampPosition(x, y);
  supportRoot.style.left = `${currentPos.x}px`;
  supportRoot.style.top = `${currentPos.y}px`;
  placePanel();
  if (save) {
    try {
      localStorage.setItem(
        POSITION_KEY,
        JSON.stringify({ ...currentPos, vw: window.innerWidth, vh: window.innerHeight })
      );
    } catch {
      // Storage can be unavailable (private mode); the position still applies for this visit.
    }
  }
}

function defaultPosition() {
  const { width, height } = widgetSize();
  const nav = document.querySelector(".mobile-bottom-nav");
  const navHeight = nav && getComputedStyle(nav).display !== "none" ? nav.offsetHeight : 0;
  return {
    x: window.innerWidth - width - 22,
    y: window.innerHeight - height - Math.max(20, navHeight + 10)
  };
}

function restorePosition() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(POSITION_KEY) || "null");
  } catch {
    saved = null;
  }
  const hasSaved = saved && Number.isFinite(saved.x) && Number.isFinite(saved.y);
  const start = hasSaved
    ? { x: saved.x * (window.innerWidth / (saved.vw || window.innerWidth)), y: saved.y * (window.innerHeight / (saved.vh || window.innerHeight)) }
    : defaultPosition();
  applyPosition(start.x, start.y);
}

supportLauncher.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  const rect = supportRoot.getBoundingClientRect();
  dragState = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    originX: rect.left,
    originY: rect.top,
    dragging: false
  };
});

supportLauncher.addEventListener("pointermove", (event) => {
  if (!dragState || event.pointerId !== dragState.pointerId) return;
  const dx = event.clientX - dragState.startX;
  const dy = event.clientY - dragState.startY;
  if (!dragState.dragging) {
    if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    dragState.dragging = true;
    supportLauncher.setPointerCapture(event.pointerId);
    supportLauncher.classList.add("is-dragging");
    supportPanel.hidden = true;
    supportLauncher.setAttribute("aria-expanded", "false");
  }
  applyPosition(dragState.originX + dx, dragState.originY + dy);
});

function endDrag(event) {
  if (!dragState || event.pointerId !== dragState.pointerId) return;
  const wasDragging = dragState.dragging;
  dragState = null;
  supportLauncher.classList.remove("is-dragging");
  if (wasDragging) {
    suppressNextClick = true;
    applyPosition(currentPos.x, currentPos.y, { save: true });
  }
}
supportLauncher.addEventListener("pointerup", endDrag);
supportLauncher.addEventListener("pointercancel", endDrag);

supportLauncher.addEventListener("click", () => {
  if (suppressNextClick) {
    suppressNextClick = false;
    return;
  }
  window.open("https://whatsapp.com/channel/0029VbDe7YwIHphPAs75Yk0y", "_blank", "noopener,noreferrer");
});

const edgeSignal = document.createElement("button");
edgeSignal.type = "button";
edgeSignal.className = "support-widget__edge";
edgeSignal.setAttribute("aria-label", "Show WhatsApp Channel launcher");
edgeSignal.addEventListener("click", () => {
  supportRoot.classList.remove("is-hidden");
  try { localStorage.removeItem("nimpatech-channel-hidden"); } catch (_) {}
});
document.body.appendChild(edgeSignal);

function updateEdgeSignal() {
  if (!supportRoot.classList.contains("is-hidden")) {
    edgeSignal.style.display = "none";
    return;
  }
  const rect = supportRoot.getBoundingClientRect();
  const positionLeft = currentPos?.x ?? rect.left;
  const positionTop = currentPos?.y ?? rect.top;
  const leftEdge = positionLeft < window.innerWidth / 2;
  edgeSignal.style.display = "block";
  edgeSignal.style.left = leftEdge ? "0" : "auto";
  edgeSignal.style.right = leftEdge ? "auto" : "0";
  edgeSignal.style.top = `${Math.min(Math.max(10, positionTop), window.innerHeight - 96)}px`;
  edgeSignal.style.borderRadius = leftEdge ? "0 8px 8px 0" : "8px 0 0 8px";
}

supportHide.addEventListener("click", () => {
  supportRoot.classList.add("is-hidden");
  try { localStorage.setItem("nimpatech-channel-hidden", "1"); } catch (_) {}
  updateEdgeSignal();
});

// Keyboard users can move the launcher with the arrow keys.
supportLauncher.addEventListener("keydown", (event) => {
  const step = event.shiftKey ? 64 : 16;
  const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  const move = moves[event.key];
  if (!move) return;
  event.preventDefault();
  applyPosition(currentPos.x + move[0], currentPos.y + move[1], { save: true });
});

window.addEventListener("resize", () => {
  if (currentPos) applyPosition(currentPos.x, currentPos.y);
});

restorePosition();
try {
  if (localStorage.getItem("nimpatech-channel-hidden") === "1") {
    supportRoot.classList.add("is-hidden");
  }
} catch (_) {}
updateEdgeSignal();
window.addEventListener("resize", updateEdgeSignal);
