import assert from "node:assert/strict";
import test from "node:test";

// The module imports types only, so Node loads it without a resolution hook.
const { displayedValues, provenanceGaps } = await import(
  "../src/features/projects/value-provenance.ts"
);

const source = (url = "https://example.test/page") => ({
  url,
  name: "Example",
  retrieved_at: "2026-11-02T08:00:00Z",
  published_at: null,
  language: "en",
});
const empty = {
  summary: "",
  summary_source: null,
  handover: null,
  programme_total: null,
  typologies: [],
  amenities: [],
  media: [],
  map_locations: [],
  declared_progress: null,
  verification: null,
  construction_activity: null,
  observed_sales: null,
  cancellation_retention: null,
};
const complete = {
  ...empty,
  summary: "A tower",
  summary_source: source(),
  handover: { year: 2028, source: source() },
  programme_total: { value: 300, basis: "registered", source: source() },
  typologies: [{ property_type: "apartment", source: source() }],
  amenities: [{ code: "pool", source: source() }],
  media: [{ role: "floor_plan", source: source() }],
  map_locations: [
    { method: "cadastral_parcel", source: source() },
    { method: "publisher_point", source: source() },
  ],
  declared_progress: {
    progress_percent: 40,
    progress_inspected_on: "2026-10-30",
    source: source(),
  },
  verification: {
    latest_reading: { observed_at: "2026-11-01T00:00:00Z", source: source() },
    announcements: [{ first_observed_at: "2026-09-01", source: source() }],
    register_readings: [{ last_observed_at: "2026-11-01", source: source() }],
    completion: null,
    official_links: [
      { url: "https://example.test/adrec", reviewed_on: "2026-11-01" },
    ],
    contradictions: [],
  },
  construction_activity: {
    source: { name: "Sentinel-2", url: "https://example.test/s2" },
    parcels: [
      {
        latest: { measured_at: "2026-11-03", after_acquired_at: "2026-10-28" },
      },
      { latest: null },
    ],
  },
  observed_sales: {
    source: { name: "Register", url: "https://example.test/sales" },
    window: { collected_at: "2026-11-04", period_end: "2026-10-31" },
    groups: [{ sales_count: 2 }],
  },
  cancellation_retention: {
    source: {
      references: [
        {
          url: "https://example.test/law",
          consulted_on: "2026-11-05",
          published_on: "2019-01-01",
        },
      ],
    },
  },
};

test("an empty sheet shows no value and therefore no gap", () => {
  assert.deepEqual(displayedValues(empty), []);
  assert.deepEqual(provenanceGaps(empty), []);
});

test("a fully cited sheet has every value with source, date and nature", () => {
  const values = displayedValues(complete);
  assert.equal(values.length, 16);
  assert.deepEqual(provenanceGaps(complete), []);
  // A parcel without a measurement shows no satellite value.
  assert.ok(
    !values.some((value) => value.field === "construction_activity.parcels[1]"),
  );
});

test("each kind of value takes its nature from a fixed rule", () => {
  const nature = Object.fromEntries(
    displayedValues(complete).map((value) => [value.field, value.nature]),
  );
  assert.equal(nature.summary, "declared");
  assert.equal(nature.programme_total, "observed");
  assert.equal(nature["typologies[0]"], "declared");
  assert.equal(nature["map_locations[0]"], "observed");
  assert.equal(nature["map_locations[1]"], "declared");
  assert.equal(nature.declared_progress, "observed");
  assert.equal(nature["verification.announcements[0]"], "declared");
  assert.equal(nature["construction_activity.parcels[0]"], "estimated");
  assert.equal(nature["observed_sales.groups[0]"], "observed");
  assert.equal(nature.cancellation_retention, "estimated");
  const announced = displayedValues({
    ...empty,
    programme_total: { value: 1, basis: "announced", source: source() },
  });
  assert.equal(announced[0].nature, "declared");
});

test("the source's own date is kept apart and never required", () => {
  const [summary] = displayedValues(complete);
  assert.equal(summary.sourceDate, null);
  assert.equal(summary.collectedOn, "2026-11-02T08:00:00Z");
  const sales = displayedValues(complete).find(
    (value) => value.field === "observed_sales.groups[0]",
  );
  assert.equal(sales.sourceDate, "2026-10-31");
});

test("missing source, date or nature are each reported by field", () => {
  const gaps = provenanceGaps({
    ...empty,
    summary: "A tower",
    typologies: [
      { source: { ...source(""), retrieved_at: "  " } },
      { source: source() },
    ],
    map_locations: [{ method: "unknown_method", source: source() }],
    verification: {
      latest_reading: null,
      announcements: [],
      register_readings: [],
      completion: null,
      official_links: [
        { url: "https://example.test/adrec", reviewed_on: null },
      ],
      contradictions: [],
    },
  });
  assert.deepEqual(gaps, [
    { field: "summary", missing: ["source", "date"] },
    { field: "typologies[0]", missing: ["source", "date"] },
    { field: "map_locations[0]", missing: ["nature"] },
    { field: "verification.official_links[0]", missing: ["date"] },
  ]);
});
