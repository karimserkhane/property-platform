import type { SatelliteSignal } from "./activity";
import type { DeliveryAnnouncement, DeliveryProject } from "./delivery";
import type { ProjectVerification } from "./verification";

export type TimelineLabels = Record<
  keyof typeof import("../../../messages/en.json").Timeline,
  string
>;

type RegisterReading = DeliveryProject["register_readings"][number];
type Completion = NonNullable<ProjectVerification["completion"]>;

/** A disagreement the API found, carried by the point it concerns. */
export type TimelineFlag = { code: string; lateByAtLeastDays: number | null };

type Point = { key: string; date: string; flags: TimelineFlag[] };
export type TimelineEvent = Point &
  (
    | {
        kind: "announcement";
        nature: "announced";
        announcement: DeliveryAnnouncement;
      }
    | {
        kind: "progress";
        nature: "declared";
        reading: RegisterReading;
        percent: number;
        inspected: boolean;
      }
    | { kind: "completion"; nature: "declared"; completion: Completion }
    | { kind: "satellite"; nature: "observed"; signal: SatelliteSignal }
  );
export type TimelineKind = TimelineEvent["kind"];

export const timelineKinds = [
  "announcement",
  "progress",
  "satellite",
  "completion",
] as const satisfies readonly TimelineKind[];

type Cited = { source: { url: string }; first_observed_at: string };

const citation = (item: Cited) =>
  `${item.source.url}|${item.first_observed_at}`;

/** Flags per cited reading: a lower progress marks the later reading, the rest the announcements. */
function flagsByCitation(verification: ProjectVerification) {
  const flags = new Map<string, Map<string, TimelineFlag>>();
  const add = (item: Cited, code: string, days: number | null) => {
    const key = citation(item);
    const codes = flags.get(key) ?? new Map<string, TimelineFlag>();
    codes.set(code, { code, lateByAtLeastDays: days });
    flags.set(key, codes);
  };
  for (const point of verification.announcements)
    if (point.outcome.status === "late")
      add(
        point,
        "announced_period_passed",
        point.outcome.late_by_at_least_days,
      );
  for (const item of verification.contradictions) {
    const cited =
      item.code === "progress_decreased"
        ? item.register_readings.slice(-1)
        : item.announcements;
    for (const point of cited)
      add(point, item.code, item.late_by_at_least_days);
  }
  return (items: Cited[]) => [
    ...new Map(
      items.flatMap((item) => [...(flags.get(citation(item)) ?? [])]),
    ).values(),
  ];
}

/** Register readings repeating one inspection (same record, date and share) are one point. */
function inspections(readings: RegisterReading[]) {
  const points = new Map<string, RegisterReading[]>();
  for (const reading of readings) {
    if (reading.progress_percent == null) continue;
    const key = [
      reading.source.url,
      reading.progress_inspected_on ?? reading.first_observed_at,
      reading.progress_percent,
    ].join("|");
    points.set(key, [...(points.get(key) ?? []), reading]);
  }
  return points;
}

/**
 * Dated points already read by the project sheet, oldest first. Nothing is computed
 * between them: an announcement is dated by its first reading, a declared progress by
 * its inspection, a satellite signal by its later image.
 */
export function buildTimeline(
  verification: ProjectVerification | null | undefined,
  signals: SatelliteSignal[],
): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  if (verification) {
    const flagsOf = flagsByCitation(verification);
    for (const announcement of verification.announcements)
      events.push({
        kind: "announcement",
        nature: "announced",
        key: `announcement|${citation(announcement)}`,
        date: announcement.first_observed_at,
        flags: flagsOf([announcement]),
        announcement,
      });
    for (const [key, readings] of inspections(verification.register_readings)) {
      const [reading] = readings;
      if (reading?.progress_percent == null) continue;
      events.push({
        kind: "progress",
        nature: "declared",
        key: `progress|${key}`,
        date: reading.progress_inspected_on ?? reading.first_observed_at,
        flags: flagsOf(readings),
        reading,
        percent: reading.progress_percent,
        inspected: reading.progress_inspected_on != null,
      });
    }
    if (verification.completion)
      events.push({
        kind: "completion",
        nature: "declared",
        key: "completion",
        date: verification.completion.observed_at,
        flags: [],
        completion: verification.completion,
      });
  }
  for (const signal of signals)
    events.push({
      kind: "satellite",
      nature: "observed",
      key: [
        "satellite",
        signal.parcel.source_namespace,
        signal.parcel.source_record_id,
        signal.measurement.before_scene_id,
        signal.measurement.after_scene_id,
      ].join("|"),
      date: signal.measurement.after_acquired_at,
      flags: [],
      signal,
    });
  return events.sort(
    (a, b) =>
      Date.parse(a.date) - Date.parse(b.date) ||
      timelineKinds.indexOf(a.kind) - timelineKinds.indexOf(b.kind) ||
      a.key.localeCompare(b.key, "en"),
  );
}

/** Kinds of point the sources do not give: said, never filled in. */
export function missingKinds(events: TimelineEvent[]) {
  return timelineKinds.filter(
    (kind) => !events.some((event) => event.kind === kind),
  );
}
