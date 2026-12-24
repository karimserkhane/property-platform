import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { registerHooks } from "node:module";
import test from "node:test";

// Production uses bundler resolution for extensionless TypeScript imports.
// Limit Node's equivalent resolution to the project module being tested here.
const projectsUrl = new URL("../src/features/projects/", import.meta.url).href;
const resolution = registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(
      context.parentURL?.startsWith(projectsUrl) && specifier.startsWith("./")
        ? `${specifier}.ts`
        : specifier,
      context,
    );
  },
});
const { DOSSIER_EVIDENCE, dossierCompleteness, EVIDENCE_SECTION } =
  await import("../src/features/projects/completeness.ts");
resolution.deregister();

const empty = {
  verification: null,
  declared_progress: null,
  map_locations: [],
  sources: [],
  typologies: [],
  media: [],
  observed_sales: null,
  construction_activity: null,
};
const reading = {
  registration_number: "ADREC-1",
  progress_percent: 40,
  progress_inspected_on: "2026-11-01",
  escrow_bank_name: "Bank",
  developer_licence: "L-1",
};
const full = {
  ...empty,
  verification: {
    latest_reading: reading,
    register_readings: [{}],
    completion: null,
    official_links: [{ url: "https://example.test/adrec" }],
    contradictions: [],
  },
  map_locations: [{ method: "cadastral_parcel" }],
  typologies: [{ property_type: "apartment" }],
  media: [{ role: "floor_plan" }],
  observed_sales: { window: {}, groups: [{ sales_count: 2 }] },
  construction_activity: {
    parcels: [
      {
        area_basis: "reviewed_parcel",
        position_method: "cadastral_parcel",
        latest: {
          status: "measured",
          level: "high",
          parcel_pixels: 120,
          clear_pixels: 100,
        },
      },
    ],
  },
};

test("an empty sheet lists every expected piece of evidence as missing", () => {
  assert.deepEqual(dossierCompleteness(empty), {
    found: [],
    missing: [...DOSSIER_EVIDENCE],
  });
});

test("found and missing keep the reference order and never overlap", () => {
  const result = dossierCompleteness(full);
  assert.deepEqual(
    [...result.found, ...result.missing].sort(),
    [...DOSSIER_EVIDENCE].sort(),
  );
  assert.deepEqual(
    result.found,
    DOSSIER_EVIDENCE.filter((key) => result.found.includes(key)),
  );
  // No cited developer payment plan is published yet (C05).
  assert.deepEqual(result.missing, ["paymentPlan"]);
});

test("a point that is not a parcel is a position, not a parcel", () => {
  const result = dossierCompleteness({
    ...empty,
    map_locations: [{ method: "broker_point" }],
  });
  assert.ok(result.found.includes("position"));
  assert.ok(result.missing.includes("parcel"));
});

test("undated progress, blank escrow and a declared developer are missing", () => {
  const result = dossierCompleteness({
    ...empty,
    verification: {
      ...full.verification,
      official_links: [],
      latest_reading: {
        ...reading,
        progress_inspected_on: null,
        escrow_bank_name: "  ",
        developer_licence: null,
      },
    },
    sources: [{ developer_role: "declared" }],
  });
  assert.ok(result.found.includes("registration"));
  for (const key of ["progress", "escrow", "developer", "officialLink"])
    assert.ok(result.missing.includes(key), key);
});

test("declared progress alone gives a registration and a dated progress", () => {
  const result = dossierCompleteness({
    ...empty,
    declared_progress: {
      authority: "adrec",
      progress_percent: 12.5,
      progress_inspected_on: "2026-10-01",
    },
  });
  assert.deepEqual(result.found, ["registration", "progress"]);
});

test("sales outside a window and unmeasured parcels are not evidence", () => {
  const result = dossierCompleteness({
    ...empty,
    observed_sales: { window: null, groups: [{ sales_count: 3 }] },
    construction_activity: {
      parcels: [
        {
          ...full.construction_activity.parcels[0],
          latest: { status: "measured", level: "unknown" },
        },
      ],
    },
  });
  assert.ok(result.missing.includes("observedSales"));
  assert.ok(result.missing.includes("satellite"));
});

test("every piece of evidence has a label and a known section", async () => {
  const english = JSON.parse(
    await readFile(new URL("../messages/en.json", import.meta.url), "utf8"),
  );
  for (const key of DOSSIER_EVIDENCE) {
    assert.equal(typeof english.Completeness[key], "string", key);
    assert.ok(Object.hasOwn(EVIDENCE_SECTION, key), key);
  }
});
