/**
 * Provenance of every value a project sheet shows (B12): its nature (observed,
 * declared or estimated), its source and its dates. The nature follows a fixed rule per
 * kind of value, written in docs/engineering/PROJECTS.md; nothing here is guessed from
 * the text. Used by the web tests, the browser journeys and scripts/smoke-projects.mjs,
 * so this file imports types only (Node strips them without a bundler).
 */
import type { ProjectDetail, ProjectSource } from "./types";

export type ValueNature = "observed" | "declared" | "estimated";

export type DisplayedValue = {
  /** Where the value sits in the published sheet, e.g. "typologies[2]". */
  field: string;
  nature: ValueNature | null;
  /** Link to the cited page, file or register; null when none is published. */
  sourceUrl: string | null;
  /** When we read, collected or measured it ("date de relevé"). */
  collectedOn: string | null;
  /** Date the source itself gives, when it gives one; never required. */
  sourceDate: string | null;
};

export type ProvenanceGap = {
  field: string;
  missing: ("source" | "date" | "nature")[];
};

type ProvenanceInput = Pick<
  ProjectDetail,
  | "summary"
  | "summary_source"
  | "handover"
  | "programme_total"
  | "typologies"
  | "amenities"
  | "media"
  | "map_locations"
  | "declared_progress"
  | "verification"
  | "construction_activity"
  | "observed_sales"
  | "cancellation_retention"
>;

const text = (value: string | null | undefined) =>
  typeof value === "string" && value.trim() ? value.trim() : null;

function cited(
  field: string,
  nature: ValueNature | null,
  source: ProjectSource | null | undefined,
  collectedOn?: string | null,
): DisplayedValue {
  return {
    field,
    nature,
    sourceUrl: text(source?.url),
    collectedOn: text(collectedOn) ?? text(source?.retrieved_at),
    sourceDate: text(source?.published_at),
  };
}

/** A located point is observed only when an authority or a reviewed parcel gives it. */
const LOCATION_NATURE: Record<string, ValueNature> = {
  cadastral_parcel: "observed",
  building_footprint: "observed",
  authority_point: "observed",
  broker_point: "declared",
  publisher_point: "declared",
  declared_point: "declared",
};

/** Every value the sheet displays, with what it cites, in reading order. */
export function displayedValues(project: ProvenanceInput): DisplayedValue[] {
  const values: DisplayedValue[] = [];
  if (text(project.summary))
    values.push(cited("summary", "declared", project.summary_source));
  if (project.handover)
    values.push(cited("handover", "declared", project.handover.source));
  if (project.programme_total)
    values.push(
      cited(
        "programme_total",
        project.programme_total.basis === "registered"
          ? "observed"
          : "declared",
        project.programme_total.source,
      ),
    );
  project.typologies.forEach((item, index) => {
    values.push(cited(`typologies[${index}]`, "declared", item.source));
  });
  project.amenities.forEach((item, index) => {
    values.push(cited(`amenities[${index}]`, "declared", item.source));
  });
  project.media.forEach((item, index) => {
    values.push(cited(`media[${index}]`, "declared", item.source));
  });
  project.map_locations.forEach((item, index) => {
    values.push(
      cited(
        `map_locations[${index}]`,
        LOCATION_NATURE[item.method] ?? null,
        item.source,
      ),
    );
  });
  const progress = project.declared_progress ?? null;
  if (progress)
    values.push(
      cited(
        "declared_progress",
        "observed",
        progress.source,
        progress.progress_inspected_on,
      ),
    );
  const verification = project.verification ?? null;
  if (verification) {
    if (verification.latest_reading)
      values.push(
        cited(
          "verification.latest_reading",
          "observed",
          verification.latest_reading.source,
          verification.latest_reading.observed_at,
        ),
      );
    verification.announcements.forEach((item, index) => {
      values.push(
        cited(
          `verification.announcements[${index}]`,
          "declared",
          item.source,
          item.last_observed_at ?? item.first_observed_at,
        ),
      );
    });
    verification.register_readings.forEach((item, index) => {
      values.push(
        cited(
          `verification.register_readings[${index}]`,
          "observed",
          item.source,
          item.last_observed_at ?? item.first_observed_at,
        ),
      );
    });
    if (verification.completion)
      values.push(
        cited(
          "verification.completion",
          "observed",
          verification.completion.source,
          verification.completion.observed_at,
        ),
      );
    verification.official_links.forEach((item, index) => {
      values.push({
        field: `verification.official_links[${index}]`,
        nature: "observed",
        sourceUrl: text(item.url),
        collectedOn: text(item.reviewed_on),
        sourceDate: null,
      });
    });
  }
  const activity = project.construction_activity ?? null;
  activity?.parcels.forEach((parcel, index) => {
    if (!parcel.latest) return;
    values.push({
      field: `construction_activity.parcels[${index}]`,
      nature: "estimated",
      sourceUrl: text(activity.source.url),
      collectedOn: text(parcel.latest.measured_at),
      sourceDate: text(parcel.latest.after_acquired_at),
    });
  });
  const sales = project.observed_sales ?? null;
  sales?.groups.forEach((_group, index) => {
    values.push({
      field: `observed_sales.groups[${index}]`,
      nature: "observed",
      sourceUrl: text(sales.source.url),
      collectedOn: text(sales.window?.collected_at),
      sourceDate: text(sales.window?.period_end),
    });
  });
  const retention = project.cancellation_retention ?? null;
  if (retention) {
    // The amount kept on cancellation is computed from the published rule: estimated.
    const reference = retention.source.references[0] ?? null;
    values.push({
      field: "cancellation_retention",
      nature: "estimated",
      sourceUrl: text(reference?.url),
      collectedOn: text(reference?.consulted_on),
      sourceDate: text(reference?.published_on),
    });
  }
  return values;
}

/** Displayed values without a source, a date of reading or a nature; [] is the goal. */
export function provenanceGaps(project: ProvenanceInput): ProvenanceGap[] {
  return displayedValues(project).flatMap((value) => {
    const missing: ProvenanceGap["missing"] = [];
    if (!value.sourceUrl) missing.push("source");
    if (!value.collectedOn) missing.push("date");
    if (!value.nature) missing.push("nature");
    return missing.length ? [{ field: value.field, missing }] : [];
  });
}
