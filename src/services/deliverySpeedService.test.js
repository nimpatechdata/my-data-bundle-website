const test = require("node:test");
const assert = require("node:assert/strict");
const { computeDeliverySpeeds, rangeLabel } = require("./deliverySpeedService");
const { formatDeliveryDuration, deliverySeconds } = require("../utils/duration");

function delivered(network, seconds, index = 0) {
  const start = Date.parse("2026-01-01T00:00:00Z") + index * 1000;
  return {
    network,
    status: "delivered",
    createdAt: new Date(start).toISOString(),
    delivery: { deliveredAt: new Date(start + seconds * 1000).toISOString() }
  };
}

test("formats durations like the storefront copy", () => {
  assert.equal(formatDeliveryDuration(45), "45 secs");
  assert.equal(formatDeliveryDuration(1), "1 sec");
  assert.equal(formatDeliveryDuration(84), "1 min 24 secs");
  assert.equal(formatDeliveryDuration(120), "2 mins");
  assert.equal(formatDeliveryDuration(-5), "—");
});

test("completion statuses map to delivered", () => {
  const { getTerminalStatus } = require("./vtuService");
  assert.equal(getTerminalStatus("COMPLETED").delivered, true);
  assert.equal(getTerminalStatus("DELIVERED").delivered, true);
  assert.equal(getTerminalStatus("FULFILLED").delivered, true);
});

test("computes exact delivery duration from timestamps", () => {
  assert.equal(deliverySeconds(delivered("mtn", 84)), 84);
  assert.equal(deliverySeconds({ status: "processing", createdAt: "2026-01-01T00:00:00Z" }), null);
});

test("uses MTN live timing and instant Telecel/AirtelTigo labels", async () => {
  const speeds = await computeDeliverySpeeds([delivered("mtn", 60), delivered("mtn", 90)]);
  assert.equal(speeds.mtn.source, "datamart");
  assert.equal(speeds.telecel.label, "Instant");
  assert.equal(speeds.airteltigo.label, "Instant");
});

test("AirtelTigo and Telecel remain instant regardless of order history", async () => {
  const orders = [60, 90, 120].map((seconds, index) => delivered("telecel", seconds, index));
  const speeds = await computeDeliverySpeeds(orders);
  assert.equal(speeds.telecel.source, "provider");
  assert.equal(speeds.airteltigo.source, "provider");
  assert.equal(speeds.telecel.averageSeconds, 0);
  assert.equal(speeds.airteltigo.averageSeconds, 0);
});

test("rangeLabel handles sub-minute averages", () => {
  assert.equal(rangeLabel(40), "Under 1 min");
});
