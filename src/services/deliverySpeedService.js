const orders = require("../store/orders");
const networks = require("../config/networks");
const { deliverySeconds, formatDeliveryDuration } = require("../utils/duration");

const SAMPLE_SIZE = 50;
const MIN_SAMPLES = 3;
const MAX_PLAUSIBLE_SECONDS = 6 * 60 * 60;
const CACHE_MS = 3_000;
const DATAMART_MINUTES = Math.max(1, Math.round(Number(process.env.DATAMART_DELIVERY_ESTIMATE_MINUTES) || 5));
const DEFAULT_LABEL = `${DATAMART_MINUTES} mins`;

function rangeLabel(averageSeconds) {
  const minutes = averageSeconds / 60;
  if (minutes < 1) return "Under 1 min";
  const low = Math.floor(minutes);
  return `${low}–${low + 1} ${low + 1 === 1 ? "min" : "mins"}`;
}

// Pure: summarises recent delivered orders into a per-network speed estimate.
function firstValue(item, keys, fallback = null) {
  for (const key of keys) {
    if (item?.[key] !== undefined && item[key] !== null && item[key] !== "") return item[key];
  }
  return fallback;
}

function trackingItems(payload) {
  if (Array.isArray(payload)) return payload;
  const data = payload?.data || payload || {};
  if (Array.isArray(data)) return data;
  const current = data?.yourOrders?.inCurrentBatch || [];
  const delivered = data?.yourOrders?.inLastDeliveredBatch || [];
  for (const key of ["data", "orders", "transactions", "results"] ) {
    if (Array.isArray(data[key])) return data[key];
  }
  return [...current, ...delivered];
}

async function getLiveDatamartMinutes() {
  const url = String(process.env.DATAMART_TRACKING_URL || "").trim();
  const apiKey = String(process.env.DATAMART_API_KEY || "").trim();
  const apiSecret = String(process.env.DATAMART_API_SECRET || "").trim();
  if (!url || !apiKey) return DATAMART_MINUTES;

  try {
    const separator = url.includes("?") ? "&" : "?";
    const response = await fetch(`${url}${separator}limit=100`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${apiKey}`,
        "X-API-Key": apiKey,
        ...(apiSecret ? { "X-API-Secret": apiSecret } : {})
      },
      signal: AbortSignal.timeout(5_000)
    });
    if (!response.ok) return DATAMART_MINUTES;
    const payload = await response.json();
    const durations = trackingItems(payload)
      .filter((item) => /success|successful|completed|complete|delivered/i.test(String(firstValue(item, ["status", "orderStatus", "order_status", "state"], ""))))
      .map((item) => Number(firstValue(item, ["deliveryTimeSeconds", "delivery_time_seconds", "durationSeconds", "duration_seconds"], 0)))
      .filter((seconds) => Number.isFinite(seconds) && seconds > 0);
    if (!durations.length) return DATAMART_MINUTES;
    const averageSeconds = durations.reduce((sum, value) => sum + value, 0) / durations.length;
    return Math.max(1, Math.round(averageSeconds / 60));
  } catch (_) {
    return DATAMART_MINUTES;
  }
}

async function computeDeliverySpeeds(allOrders, { sampleSize = SAMPLE_SIZE } = {}) {
  const mtnMinutes = await getLiveDatamartMinutes();
  const mtnLabel = `${mtnMinutes} ${mtnMinutes === 1 ? "min" : "mins"}`;
  return {
    mtn: { label: mtnLabel, averageText: mtnLabel, averageSeconds: mtnMinutes * 60, sampleSize: Math.max(0, allOrders.filter((order) => order.network === "mtn" && order.status === "delivered").length), source: "datamart" },
    telecel: { label: "Instant", averageText: "Instant", averageSeconds: 0, sampleSize: 0, source: "provider" },
    airteltigo: { label: "Instant", averageText: "Instant", averageSeconds: 0, sampleSize: 0, source: "provider" }
  };
}

let cache = null;

async function getDeliverySpeeds() {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  const value = await computeDeliverySpeeds(await orders.listOrders());
  cache = { at: Date.now(), value };
  return value;
}

module.exports = { computeDeliverySpeeds, getDeliverySpeeds, rangeLabel };
