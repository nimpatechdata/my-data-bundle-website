const customerSessionKey = "nimpatech-customer-session";
const Session = window.NimpatechCustomerSession;
const signinPanel = document.getElementById("signin-panel");
const signupPanel = document.getElementById("signup-panel");
const signedInPanel = document.getElementById("signed-in-panel");
const signinTab = document.getElementById("signin-tab");
const signupTab = document.getElementById("signup-tab");

function getCustomerSession() {
  return Session.getSession();
}

function setMessage(id, message, success = false) {
  const element = document.getElementById(id);
  element.textContent = message;
  element.classList.toggle("is-success", success);
}

function showTab(tab) {
  if (!signinPanel || !signupPanel || !signinTab || !signupTab) return;
  const signin = tab === "signin";
  signinPanel.hidden = !signin;
  signupPanel.hidden = signin;
  signinTab.classList.toggle("is-active", signin);
  signupTab.classList.toggle("is-active", !signin);
  signinTab.setAttribute("aria-selected", String(signin));
  signupTab.setAttribute("aria-selected", String(!signin));
}

function showSignedIn(user) {
  if (document.querySelector(".account-tabs")) document.querySelector(".account-tabs").hidden = true;
  if (signinPanel) signinPanel.hidden = true;
  if (signupPanel) signupPanel.hidden = true;
  signedInPanel.hidden = false;
  const signinSection = document.getElementById("signin");
  const signupSection = document.getElementById("signup");
  if (signinSection) signinSection.hidden = true;
  if (signupSection) signupSection.hidden = true;
  document.getElementById("signed-in-name").textContent = `Welcome, ${user.name}`;
  document.getElementById("profile-name").value = user.name || "";
  document.getElementById("profile-email").value = user.email || "";
  document.getElementById("profile-phone").value = user.phone || "";
  document.getElementById("account-spin-board")?.classList.add("is-signed-in");
  loadCustomerOrders();
  startDeliveryEstimateTracker();
  if (window.location.hash === "#profile") requestAnimationFrame(() => document.getElementById("profile")?.scrollIntoView({ behavior: "smooth", block: "start" }));
}

let customerOrders = [];
function customerDeliveryTime(order) {
  const helpers = window.NimpatechDelivery;
  if (!helpers) return "—";
  const seconds = helpers.elapsedSeconds(order);
  if (seconds === null) return "—";
  return order.status === "delivered" ? helpers.deliveredInText(order) : `In progress · ${helpers.formatClock(seconds)}`;
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
}
let deliveryEstimateTimer = null;

function formatEstimateSeconds(seconds) {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const remaining = total % 60;
  return minutes ? `${minutes} min ${remaining}s` : `${remaining}s`;
}

async function updateDeliveryEstimateTracker() {
  const value = document.getElementById("delivery-estimate-value");
  const detail = document.getElementById("delivery-estimate-detail");
  if (!value || !detail) return;

  try {
    const speedsResponse = await fetch("/api/delivery-speed", { headers: { Accept: "application/json", "Cache-Control": "no-store" } });
    const speeds = await speedsResponse.json().catch(() => ({ networks: {} }));
    const pending = customerOrders.find((order) => order.status !== "delivered" && order.status !== "failed");

    if (!pending) {
      value.textContent = "All recent deliveries complete";
      detail.textContent = "Waiting for the next active order";
      return;
    }

    const estimatedMinutes = Number(pending.estimatedMinutes || 5);
    const startedAt = pending.delivery?.startedAt || pending.createdAt;
    const elapsedSeconds = startedAt ? Math.max(0, (Date.now() - new Date(startedAt).getTime()) / 1000) : 0;
    const remainingSeconds = Math.max(0, estimatedMinutes * 60 - elapsedSeconds);
    const network = String(pending.network || pending.networkName || "").toLowerCase().replace(/[^a-z]/g, "");
    const liveSpeed = speeds.networks?.[network];
    const liveMinutes = liveSpeed?.averageSeconds ? liveSpeed.averageSeconds / 60 : estimatedMinutes;
    const liveRemaining = pending.status === "delivered" ? 0 : Math.max(remainingSeconds, liveMinutes ? liveMinutes * 60 - elapsedSeconds : 0);

    value.textContent = liveRemaining <= 0 ? "Delivery should complete now" : `Estimated ${formatEstimateSeconds(liveRemaining)}`;
    detail.textContent = pending.status === "processing" ? `Tracking ${pending.reference} live` : `Tracking order ${pending.reference} live`;
  } catch (_) {
    value.textContent = "Estimated time updating";
    detail.textContent = "Live tracker will retry automatically";
  }
}

function startDeliveryEstimateTracker() {
  if (deliveryEstimateTimer) clearInterval(deliveryEstimateTimer);
  updateDeliveryEstimateTracker();
  deliveryEstimateTimer = setInterval(updateDeliveryEstimateTracker, 3000);
}

let recentFilter = "all";
function renderCustomerOrders() {
  const target = document.getElementById("customer-orders-list");
  const visible = customerOrders.filter((order) => recentFilter === "all" || order.badge?.key === recentFilter);
  target.innerHTML = visible.length ? visible.map((order) => `<article class="customer-order"><div><strong>${escapeHtml(order.package || "Data bundle")} · <span class="network-${escapeHtml(order.network || "")}">${escapeHtml(order.network || "Network")}</span>${order.alwaysInstant ? ' <span class="always-instant">Always Instant</span>' : ""}</strong><small>Recipient ${escapeHtml(order.recipient || "")} · ${new Date(order.createdAt).toLocaleString()}</small></div><span class="order-badge order-badge--${escapeHtml(order.badge?.key || "processing")}">${escapeHtml(order.badge?.label || "Processing")}</span><strong class="customer-order-amount">GHS ${Number(order.amountGhs || 0).toFixed(2)}</strong><strong class="customer-order-time">${escapeHtml(customerDeliveryTime(order))}</strong><code title="Reference ID">${escapeHtml(order.reference)}</code></article>`).join("") : '<p class="account-message">No orders match this view.</p>';
}
let recentSearchTimer = null;
async function loadCustomerOrders() {
  if (!getCustomerSession()?.accessToken) return;
  const query = document.getElementById("recent-orders-search")?.value.trim() || "";
  const response = await Session.authFetch(`/api/customers/orders${query ? `?q=${encodeURIComponent(query)}` : ""}`);
  if (!response) return;
  const result = await response.json().catch(() => ({}));
  if (!response.ok) { document.getElementById("customer-orders-message").textContent = result.error || "Could not load your orders."; return; }
  document.getElementById("customer-orders-message").textContent = "";
  customerOrders = result.orders || [];
  if (!customerOrders.length) document.getElementById("customer-orders-message").textContent = query ? "No orders from this account match that search." : "No orders are linked to this account yet. Orders you place while signed in appear here.";
  renderCustomerOrders();
}
document.getElementById("recent-orders-search").addEventListener("input", () => {
  clearTimeout(recentSearchTimer);
  recentSearchTimer = setTimeout(() => loadCustomerOrders().catch(() => {}), 300);
});
document.querySelectorAll("[data-order-filter]").forEach((button) => button.addEventListener("click", () => {
  recentFilter = button.dataset.orderFilter;
  document.querySelectorAll("[data-order-filter]").forEach((item) => item.classList.toggle("is-active", item === button));
  renderCustomerOrders();
}));

async function submitAccountForm(event, endpoint, messageId) {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector("button[type=submit]");
  submit.disabled = true;
  setMessage(messageId, "Working...");
  try {
    const body = Object.fromEntries(new FormData(form));
    const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json().catch(() => ({}));
    // Email already registered: send them to Sign In with the email filled in.
    if (response.status === 409 && result.code === "email_exists") {
      setMessage(messageId, result.error);
      showTab("signin");
      document.getElementById("signin-email").value = result.email || body.email || "";
      document.getElementById("signin-password").focus();
      setMessage("signin-message", "This email already has an account, so the password you just chose was not saved. Sign in with your existing password, or use Forgot password below.", true);
      return;
    }
    if (!response.ok) throw new Error(result.error || "Could not complete this request.");
    // Account created but not signed in yet: continue to Sign In with the email filled in.
    if (result.created) {
      showTab("signin");
      document.getElementById("signin-email").value = result.email || body.email || "";
      setMessage("signin-message", "Your account is ready. Enter your password to sign in.", true);
      return;
    }
    Session.saveSession(result);
    const destination = nextDestination();
    if (destination) { window.location.href = destination; return; }
    showSignedIn(result.user);
  } catch (error) {
    setMessage(messageId, error.message);
  } finally {
    submit.disabled = false;
  }
}

signinTab?.addEventListener("click", () => showTab("signin"));
signupTab?.addEventListener("click", () => showTab("signup"));
document.getElementById("signin-form")?.addEventListener("submit", (event) => submitAccountForm(event, "/api/customers/login", "signin-message"));
document.getElementById("signup-form")?.addEventListener("submit", (event) => submitAccountForm(event, "/api/customers/signup", "signup-message"));
document.getElementById("profile-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = document.getElementById("profile-message");
  const button = event.currentTarget.querySelector("button[type=submit]");
  button.disabled = true;
  message.textContent = "Saving…";
  try {
    const response = await Session.authFetch("/api/customers/me", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName: document.getElementById("profile-name").value, phone: document.getElementById("profile-phone").value })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Could not update profile.");
    const current = getCustomerSession();
    Session.saveSession({ ...current, user: result.user });
    showSignedIn(result.user);
    message.textContent = "Profile saved.";
    message.classList.add("is-success");
  } catch (error) {
    message.textContent = error.message;
    message.classList.remove("is-success");
  } finally {
    button.disabled = false;
  }
});
function nextDestination() {
  const next = new URLSearchParams(window.location.search).get("next") || "";
  return next.startsWith("/") && !next.startsWith("//") ? next : null;
}

const existingSession = getCustomerSession();
const routeHash = window.location.hash.toLowerCase();
const signinSection = document.getElementById("signin");
const signupSection = document.getElementById("signup");
if (existingSession?.accessToken) {
  showSignedIn(existingSession.user);
  Session.authFetch("/api/customers/me")
    .then((response) => response?.ok ? response.json() : null)
    .then((data) => { if (data?.user) showSignedIn(data.user); })
    .catch(() => {});
} else {
  if (signinSection) signinSection.hidden = routeHash === "#signup";
  if (signupSection) signupSection.hidden = routeHash !== "#signup";
  if (routeHash === "#signin" || routeHash === "#signup") {
    requestAnimationFrame(() => document.querySelector(routeHash)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
}
setInterval(() => { if (!signedInPanel.hidden) { renderCustomerOrders(); loadCustomerOrders().catch(() => {}); } }, 15_000);
setInterval(() => { if (!signedInPanel.hidden && customerOrders.length) renderCustomerOrders(); }, 1_000);
