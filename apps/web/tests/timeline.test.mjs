import assert from "node:assert/strict";
import test from "node:test";
import { satelliteSignals } from "../src/features/projects/activity.ts";
import {
  buildTimeline,
  missingKinds,
} from "../src/features/projects/timeline-events.ts";

const source = (url) => ({ url, name: url });
const announcement = (url, seen, extra = {}) => ({
  precision: "year",
  year: 2026,
  original_text: "2026",
  first_observed_at: seen,
  last_observed_at: seen,
  readings: 1,
  change: "first",
  outcome: {
    status: "undetermined",
    late_by_at_least_days: null,
    source: null,
  },
  source: source(url),
  ...extra,
});
const reading = (seen, percent, inspected, extra = {}) => ({
  status: "Under Construction",
  completed: false,
  progress_percent: percent,
  progress_inspected_on: inspected,
  first_observed_at: seen,
  last_observed_at: seen,
  readings: 1,
  source: source("https://register.example/1"),
  ...extra,
});
const sheet = (extra) => ({
  latest_reading: null,
  announcements: [],
  register_readings: [],
  completion: null,
  official_links: [],
  contradictions: [],
  ...extra,
});
const measurement = (after, extra = {}) => ({
  status: "measured",
  level: "low",
  before_scene_id: `before-${after}`,
  after_scene_id: after,
  before_acquired_at: "2026-09-01T07:00:00Z",
  after_acquired_at: after,
  ...extra,
});
const activity = (latest, earlier = []) => ({
  source: { name: "Sentinel-2", url: "https://example.com" },
  parcels: [
    {
      source_namespace: "test",
      source_record_id: "1",
      official_plot_id: null,
      area_m2: 11_000,
      area_basis: "reviewed_parcel",
      position_method: "cadastral_parcel",
      latest,
      earlier,
    },
  ],
});

test("points are dated by reading, inspection and later image, oldest first", () => {
  const events = buildTimeline(
    sheet({
      announcements: [
        announcement("https://developer.example/a", "2026-10-20T08:00:00Z"),
      ],
      register_readings: [reading("2026-11-20T08:00:00Z", 40, "2026-06-15")],
      completion: {
        observed_at: "2026-12-10T08:00:00Z",
        not_completed_until: "2026-11-20T08:00:00Z",
        source: source("https://register.example/1"),
      },
    }),
    satelliteSignals(
      activity(measurement("2026-11-05T07:00:00Z"), [
        measurement("2026-10-05T07:00:00Z", { level: "high" }),
      ]),
    ),
  );
  assert.deepEqual(
    events.map((event) => [event.kind, event.nature, event.date.slice(0, 10)]),
    [
      ["progress", "declared", "2026-06-15"],
      ["satellite", "observed", "2026-10-05"],
      ["announcement", "announced", "2026-10-20"],
      ["satellite", "observed", "2026-11-05"],
      ["completion", "declared", "2026-12-10"],
    ],
  );
  assert.deepEqual(missingKinds(events), []);
  assert.equal(new Set(events.map((event) => event.key)).size, events.length);
});

test("an empty sheet stays empty and says what is missing", () => {
  assert.deepEqual(buildTimeline(null, []), []);
  const events = buildTimeline(
    sheet({ register_readings: [reading("2026-11-20T08:00:00Z", null, null)] }),
    [],
  );
  assert.deepEqual(events, []);
  assert.deepEqual(missingKinds(events), [
    "announcement",
    "progress",
    "satellite",
    "completion",
  ]);
});

test("one inspection read twice is one point; no inspection date means the reading date", () => {
  const events = buildTimeline(
    sheet({
      register_readings: [
        reading("2026-10-01T08:00:00Z", 40, "2026-06-15"),
        reading("2026-11-01T08:00:00Z", 40, "2026-06-15", {
          status: "Active",
        }),
        reading("2026-12-01T08:00:00Z", 45, null),
      ],
    }),
    [],
  );
  assert.deepEqual(
    events.map((event) => [event.percent, event.inspected, event.date]),
    [
      [40, true, "2026-06-15"],
      [45, false, "2026-12-01T08:00:00Z"],
    ],
  );
});

test("disagreements found by the API mark the points they cite", () => {
  const late = announcement(
    "https://developer.example/a",
    "2026-10-20T08:00:00Z",
    {
      outcome: { status: "late", late_by_at_least_days: 12, source: null },
    },
  );
  const other = announcement(
    "https://broker.example/a",
    "2026-10-21T08:00:00Z",
  );
  const before = reading("2026-10-01T08:00:00Z", 45, "2026-06-15");
  const after = reading("2026-11-01T08:00:00Z", 30, "2026-09-15");
  const events = buildTimeline(
    sheet({
      announcements: [late, other],
      register_readings: [before, after],
      contradictions: [
        {
          code: "announced_period_passed",
          late_by_at_least_days: 12,
          announcements: [late],
          register_readings: [after],
        },
        {
          code: "sources_disagree",
          late_by_at_least_days: null,
          announcements: [late, other],
          register_readings: [],
        },
        {
          code: "progress_decreased",
          late_by_at_least_days: null,
          announcements: [],
          register_readings: [before, after],
        },
      ],
    }),
    [],
  );
  assert.deepEqual(
    events.map((event) => event.flags.map((flag) => flag.code)),
    [
      [],
      ["progress_decreased"],
      ["announced_period_passed", "sources_disagree"],
      ["sources_disagree"],
    ],
  );
  assert.equal(events[2].flags[0].lateByAtLeastDays, 12);
});

test("an unmeasurable pair or an unknown level is not a signal", () => {
  const signals = satelliteSignals(
    activity(measurement("2026-12-05T07:00:00Z"), [
      measurement("2026-11-05T07:00:00Z", {
        status: "insufficient_clear_pixels",
        level: null,
      }),
      measurement("2026-10-05T07:00:00Z", { level: "constructor" }),
    ]),
  );
  assert.deepEqual(
    signals.map((signal) => signal.measurement.after_scene_id),
    ["2026-12-05T07:00:00Z"],
  );
});
