import {
  type CompletenessLabels,
  type DossierEvidence,
  dossierCompleteness,
  EVIDENCE_SECTION,
} from "./completeness";
import styles from "./completeness.module.css";
import project from "./project.module.css";
import type { ProjectDetail } from "./types";

/** Found and missing evidence of the dossier, without a grade (B12). */
export function ProjectCompletenessSection({
  detail,
  labels,
  sections,
}: {
  detail: ProjectDetail;
  labels: CompletenessLabels;
  // Sections rendered on this sheet: a found piece links to its proof there.
  sections: ReadonlySet<string>;
}) {
  const { found, missing } = dossierCompleteness(detail);
  const item = (key: DossierEvidence, linked: boolean) => {
    const section = EVIDENCE_SECTION[key];
    return (
      <li key={key} data-evidence={key}>
        {linked && section && sections.has(section) ? (
          <a href={`#${section}`}>{labels[key]}</a>
        ) : (
          labels[key]
        )}
      </li>
    );
  };
  return (
    <section
      className={project.section}
      aria-labelledby="project-completeness"
      data-project-completeness={`${found.length}/${found.length + missing.length}`}
    >
      <div className={project.sectionHeading}>
        <h2 id="project-completeness">{labels.title}</h2>
      </div>
      <p className={project.muted}>{labels.intro}</p>
      <div className={styles.columns}>
        {found.length > 0 && (
          <div>
            <h3>{labels.found}</h3>
            <ul className={styles.list} data-completeness="found">
              {found.map((key) => item(key, true))}
            </ul>
          </div>
        )}
        {missing.length > 0 && (
          <div>
            <h3>{labels.missing}</h3>
            <ul className={styles.list} data-completeness="missing">
              {missing.map((key) => item(key, false))}
            </ul>
          </div>
        )}
      </div>
      <p className={project.muted}>{labels.limits}</p>
    </section>
  );
}
