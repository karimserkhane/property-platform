import type { ReactNode } from "react";
import {
  type ActivityLabels,
  type ProjectActivity,
  satelliteSignals,
} from "./activity";
import { SatelliteWindow } from "./construction-activity";
import { type DeliveryLabels, deliveryChangeKey } from "./delivery";
import delivery from "./delivery.module.css";
import dossier from "./dossier.module.css";
import { Proof, SourceRights } from "./evidence";
import { formatHandover, formatProjectDate } from "./presentation";
import project from "./project.module.css";
import { formatPercent } from "./retention";
import styles from "./timeline.module.css";
import {
  buildTimeline,
  missingKinds,
  type TimelineEvent,
  type TimelineFlag,
  type TimelineKind,
  type TimelineLabels,
} from "./timeline-events";
import type { ProjectDetail, ProjectLabels } from "./types";
import { contradictionKeysFor, type VerificationLabels } from "./verification";

type Shared = {
  locale: string;
  labels: TimelineLabels;
  deliveryLabels: DeliveryLabels;
  verificationLabels: VerificationLabels;
  activityLabels: ActivityLabels;
  projectLabels: ProjectLabels;
};

const natureKeys = {
  announced: "natureAnnounced",
  declared: "natureDeclared",
  observed: "natureObserved",
} as const;

function Day({ value, locale }: { value: string; locale: string }) {
  return (
    <time dateTime={value}>{formatProjectDate(value, locale) ?? value}</time>
  );
}

function kindLabels({
  deliveryLabels,
  verificationLabels,
  activityLabels,
}: Shared): Record<TimelineKind, string> {
  return {
    announcement: deliveryLabels.announcements,
    progress: verificationLabels.progress,
    satellite: activityLabels.title,
    completion: deliveryLabels.completedObserved,
  };
}

/** What the date of a point is the date of. */
function dateLabel(event: TimelineEvent, shared: Shared) {
  if (event.kind === "satellite") return shared.activityLabels.afterImage;
  if (event.kind === "progress" && event.inspected)
    return shared.deliveryLabels.inspected;
  return shared.verificationLabels.readOn;
}

function Flag({ flag, shared }: { flag: TimelineFlag; shared: Shared }) {
  const keys = contradictionKeysFor(flag.code);
  if (!keys) return null;
  return (
    <p className={styles.flag} data-timeline-flag={flag.code}>
      {shared.verificationLabels[keys.title]}
      {flag.lateByAtLeastDays != null && (
        <>
          {" · "}
          {shared.deliveryLabels.lateAtLeast}{" "}
          {new Intl.NumberFormat(shared.locale).format(flag.lateByAtLeastDays)}{" "}
          {shared.deliveryLabels.days}
        </>
      )}
    </p>
  );
}

function Details({
  event,
  activity,
  shared,
}: {
  event: TimelineEvent;
  activity: ProjectActivity | null | undefined;
  shared: Shared;
}) {
  const { locale, deliveryLabels, activityLabels, projectLabels } = shared;
  if (event.kind === "announcement") {
    const change = deliveryChangeKey(event.announcement.change);
    return (
      <>
        {change && change !== "changeFirst" && (
          <p>
            <span className={delivery.badge}>{deliveryLabels[change]}</span>
          </p>
        )}
        <p className={project.muted} dir="auto">
          {deliveryLabels.originalText} ·{" "}
          <bdi>{event.announcement.original_text}</bdi>
        </p>
        <Proof
          source={event.announcement.source}
          labels={projectLabels}
          locale={locale}
        />
      </>
    );
  }
  if (event.kind === "progress")
    return (
      <Proof
        source={event.reading.source}
        labels={projectLabels}
        locale={locale}
      />
    );
  if (event.kind === "completion")
    return (
      <>
        {event.completion.not_completed_until && (
          <p className={project.muted}>
            {deliveryLabels.notCompletedUntil}{" "}
            <Day value={event.completion.not_completed_until} locale={locale} />
          </p>
        )}
        <Proof
          source={event.completion.source}
          labels={projectLabels}
          locale={locale}
        />
      </>
    );
  const { parcel, basis, measurement } = event.signal;
  return (
    <>
      <p className={project.muted}>
        {activityLabels.beforeImage}{" "}
        <Day value={measurement.before_acquired_at} locale={locale} /> ·{" "}
        {activityLabels.parcel}{" "}
        <bdi dir="ltr">
          {parcel.official_plot_id ?? parcel.source_record_id}
        </bdi>{" "}
        · {activityLabels[basis]}
      </p>
      <details className={`${project.proof} ${dossier.proof}`}>
        <summary>{activityLabels.images}</summary>
        <ul>
          <SatelliteWindow
            label={activityLabels.beforeImage}
            sceneId={measurement.before_scene_id}
            window={measurement.before_window}
          />
          <SatelliteWindow
            label={activityLabels.afterImage}
            sceneId={measurement.after_scene_id}
            window={measurement.after_window}
          />
        </ul>
        {activity && (
          <SourceRights source={activity.source} labels={projectLabels} />
        )}
      </details>
    </>
  );
}

function headline(event: TimelineEvent, shared: Shared): ReactNode {
  if (event.kind === "announcement")
    return (
      formatHandover(
        event.announcement,
        shared.locale,
        shared.projectLabels.quarter,
      ) ?? <bdi>{event.announcement.original_text}</bdi>
    );
  if (event.kind === "progress")
    return formatPercent(event.percent, shared.locale);
  if (event.kind === "satellite")
    return shared.activityLabels[event.signal.level];
  return null;
}

/** Dated points of the sheet side by side: announced, declared and observed, each cited. */
export function ProjectTimelineSection({
  project: item,
  ...shared
}: Shared & { project: ProjectDetail }) {
  const { labels, locale } = shared;
  const activity = item.construction_activity;
  const events = buildTimeline(
    item.verification,
    activity ? satelliteSignals(activity) : [],
  );
  const kinds = kindLabels(shared);
  const missing = missingKinds(events);
  return (
    <section
      className={project.section}
      aria-labelledby="project-timeline"
      data-project-timeline={events.length ? "points" : "none"}
    >
      <div className={project.sectionHeading}>
        <h2 id="project-timeline">{labels.title}</h2>
      </div>
      {events.length ? (
        <>
          <p className={project.muted}>{labels.intro}</p>
          <ol className={styles.events}>
            {events.map((event) => {
              const value = headline(event, shared);
              return (
                <li
                  className={styles.event}
                  key={event.key}
                  data-timeline-event={event.kind}
                  data-nature={event.nature}
                >
                  <div className={styles.when}>
                    <span>
                      {dateLabel(event, shared)}{" "}
                      <Day value={event.date} locale={locale} />
                    </span>
                    <span className={delivery.badge}>
                      {labels[natureKeys[event.nature]]}
                    </span>
                  </div>
                  <h3>
                    {kinds[event.kind]}
                    {value && <> · {value}</>}
                  </h3>
                  {event.flags.map((flag) => (
                    <Flag key={flag.code} flag={flag} shared={shared} />
                  ))}
                  <Details event={event} activity={activity} shared={shared} />
                </li>
              );
            })}
          </ol>
          {missing.length > 0 && (
            <p className={project.muted} data-timeline-missing>
              {labels.missing} {missing.map((kind) => kinds[kind]).join(" · ")}
            </p>
          )}
          <p className={project.muted}>{labels.limits}</p>
        </>
      ) : (
        <p>{labels.empty}</p>
      )}
    </section>
  );
}
