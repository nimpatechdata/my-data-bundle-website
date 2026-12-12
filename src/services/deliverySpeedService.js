const orders = require("../store/orders");
const networks = require("../config/networks");
const { deliverySeconds, formatDeliveryDuration } = require("../utils/duration");

const SAMPLE_SIZE = 50;
const MIN_SAMPLES = 3;
const MAX_PLAUSIBLE_SECONDS = 6 * 60 * 60;
const CACHE_MS = 60_000;
const DATAMART_MINUTES = Math.max(1, Math.round(Number(process.env.DATAMART_DELIVERY_ESTIMATE_MINUTES) || 5));
const DEFAULT_LABEL = `${DATAMART_MINUTES} mins`;

function rangeLabel(averageSeconds) {
  const minutes = averageSeconds / 60;
  if (minutes < 1) return "Under 1 min";
  const low = Math.floor(minutes);
  return `${low}–${low + 1} ${low + 1 === 1 ? "min" : "mins"}`;
}

// Pure: summarises recent delivered orders into a per-network speed estimate.
function computeDeliverySpeeds(allOrders, { sampleSize = SAMPLE_SIZE } = {}) {
  const result = {};
  for (const networkId of Object.keys(networks)) {
    result[networkId] = {
      label: DEFAULT_LABEL,
      averageText: `${DATAMART_MINUTES} mins`,
      averageSeconds: DATAMART_MINUTES * 60,
      sampleSize: Math.max(0, allOrders.filter((order) => order.network === networkId && order.status === "delivered").length),
      source: "datamart"
    };
  }
  return result;
}

let cache = null;

async function getDeliverySpeeds() {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  const value = computeDeliverySpeeds(await orders.listOrders());
  cache = { at: Date.now(), value };
  return value;
}

module.exports = { computeDeliverySpeeds, getDeliverySpeeds, rangeLabel };
