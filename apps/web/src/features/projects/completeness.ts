/**
 * Dossier completeness (B12): which expected pieces of evidence the published sheet
 * holds and which are missing. Read only from what the sheet already publishes; no
 * score, no weighting and no count presented as a grade.
 */
import { describedParcels } from "./activity";
import { observedSalesCount } from "./observed-sales";
import type { ProjectDetail } from "./types";

export type CompletenessLabels = Record<
  keyof typeof import("../../../messages/en.json").Completeness,
  string
>;

/** Expected evidence of an off-plan dossier, in reading order (B12). */
export const DOSSIER_EVIDENCE = [
  "registration",
  "progress",
  "escrow",
  "officialLink",
  "position",
  "parcel",
  "developer",
  "typologies",
  "floorPlans",
  "observedSales",
  "paymentPlan",
  "satellite",
] as const satisfies readonly (keyof CompletenessLabels)[];

export type DossierEvidence = (typeof DOSSIER_EVIDENCE)[number];

/** Section of the sheet that shows the proof of a piece of evidence, when found. */
export const EVIDENCE_SECTION: Record<DossierEvidence, string | null> = {
  registration: "project-verification",
  progress: "project-timeline",
  escrow: "project-verification",
  officialLink: "project-verification",
  position: "project-location",
  parcel: "project-location",
  developer: "project-verification",
  typologies: "project-homes",
  floorPlans: "project-documents",
  observedSales: "project-sales",
  // No cited developer payment plan is published yet (C05): always missing.
  paymentPlan: null,
  satellite: "project-activity",
};

type CompletenessInput = Pick<
  ProjectDetail,
  | "verification"
  | "declared_progress"
  | "map_locations"
  | "sources"
  | "typologies"
  | "media"
  | "observed_sales"
  | "construction_activity"
>;

function found(project: CompletenessInput): Record<DossierEvidence, boolean> {
  const verification = project.verification ?? null;
  const reading = verification?.latest_reading ?? null;
  const progress = project.declared_progress ?? null;
  return {
    registration: Boolean(
      reading?.registration_number ||
        verification?.register_readings.length ||
        progress,
    ),
    progress: Boolean(
      (progress?.progress_inspected_on &&
        Number.isFinite(progress.progress_percent)) ||
        (reading?.progress_inspected_on &&
          reading.progress_percent !== null &&
          Number.isFinite(reading.progress_percent)),
    ),
    escrow: Boolean(reading?.escrow_bank_name?.trim()),
    officialLink: Boolean(verification?.official_links.length),
    position: project.map_locations.length > 0,
    parcel: project.map_locations.some(
      (location) => location.method === "cadastral_parcel",
    ),
    developer: Boolean(
      reading?.developer_licence?.trim() ||
        project.sources.some(
          (source) => source.developer_role === "registered",
        ),
    ),
    typologies: project.typologies.length > 0,
    floorPlans: project.media.some((item) => item.role === "floor_plan"),
    observedSales: Boolean(
      project.observed_sales && observedSalesCount(project.observed_sales),
    ),
    paymentPlan: false,
    satellite: Boolean(
      project.construction_activity &&
        describedParcels(project.construction_activity).length,
    ),
  };
}

/** Found and missing evidence, each in the reference order; never a single grade. */
export function dossierCompleteness(project: CompletenessInput) {
  const state = found(project);
  return {
    found: DOSSIER_EVIDENCE.filter((key) => state[key]),
    missing: DOSSIER_EVIDENCE.filter((key) => !state[key]),
  };
}
