import { expect, test } from "@playwright/test";
import {
  displayedValues,
  provenanceGaps,
} from "../src/features/projects/value-provenance";
import {
  expectNoHorizontalScroll,
  firstProject,
  projectCards,
  skipWithoutData,
} from "./support";

test("directory search narrows the list and opens the matching project", async ({
  page,
}) => {
  const { name } = await firstProject(page);
  await page.getByLabel("Search projects").fill(name);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/[?&]q=/);
  const match = projectCards(page)
    .filter({ has: page.locator("h2", { hasText: name }) })
    .first();
  await expect(match).toBeVisible();
  await match.click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
});

test("an unknown search says so instead of showing unrelated projects", async ({
  page,
}) => {
  await page.goto("/en/projects?q=zz-no-such-project-zz");
  await expect(
    page.getByRole("heading", { name: "No matching projects" }),
  ).toBeVisible();
  await expect(projectCards(page)).toHaveCount(0);
});

test("a project page shows its facts with sources and links back", async ({
  page,
}) => {
  const { card, name } = await firstProject(page);
  await card.click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "Overview" }),
  ).toBeVisible();
  const evidence = page.locator("[data-project-evidence]").first();
  if (await evidence.count()) {
    await evidence.locator("summary").click();
    await expect(evidence).toHaveAttribute("open", "");
    // Every citation states the reviewed licence of its source, or that it is unreviewed.
    await expect(
      evidence.locator("[data-project-evidence-rights]").first(),
    ).toContainText("Licence");
  }
  await page
    .getByRole("navigation", { name: "Project navigation" })
    .first()
    .getByRole("link", { name: "Projects" })
    .click();
  await expect(page).toHaveURL(/\/en\/projects\?territory=/);
});

test("a reviewed component links to its programme and back", async ({
  page,
}) => {
  // Find a directory card that carries a reviewed parent, on any page.
  let child = null;
  for (let offset = 0; offset < 480 && !child; offset += 48) {
    await page.goto(`/en/projects?offset=${offset}`);
    const cards = projectCards(page);
    if (!(await cards.count())) break;
    const withParent = cards.filter({ hasText: /Part of ·/ });
    if (await withParent.count()) child = withParent.first();
  }
  skipWithoutData(
    !child,
    "The local data has no reviewed project hierarchy",
    "every reviewed relation cites a developer or listing page, which the public demonstration package does not hold (A18)",
  );
  if (!child) return;
  const childName = (await child.locator("h2").innerText()).trim();
  await child.click();
  const parentLink = page
    .getByText("Part of", { exact: true })
    .locator("xpath=following-sibling::a[1]");
  await expect(parentLink).toBeVisible();
  const parentName = (await parentLink.innerText()).trim();
  await parentLink.click();
  await expect(
    page.getByRole("heading", { level: 1, name: parentName }),
  ).toBeVisible();
  const components = page.getByRole("region", { name: "Buildings & phases" });
  await expect(components.getByRole("link", { name: childName })).toBeVisible();
  // The reviewed page behind each relation states its source's licence.
  await expect(
    components.locator("[data-project-evidence-rights]").first(),
  ).toContainText("Licence");
});

test("data shown beyond its source's terms says so", async ({ page }) => {
  // Publication is not enforced (A22): a page citing a link-only or no-reuse source flags it.
  let flagged = null;
  for (let offset = 0; offset < 192 && !flagged; offset += 48) {
    await page.goto(`/en/projects?offset=${offset}`);
    const cards = projectCards(page);
    const count = await cards.count();
    if (!count) break;
    for (let index = 0; index < Math.min(count, 6) && !flagged; index += 1) {
      await page.goto(`/en/projects?offset=${offset}`);
      await projectCards(page).nth(index).click();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const line = page.locator("[data-project-evidence-beyond-terms]").first();
      if (await line.count()) flagged = line;
    }
  }
  skipWithoutData(
    !flagged,
    "The local data cites no source limited to a link or to nothing",
    "such sources are developer and listing pages, which the public demonstration package does not hold (A18)",
  );
  if (!flagged) return;
  await expect(flagged).toHaveText(
    /^Shown although the source’s terms (allow only a link|do not allow reuse)\.$/,
  );
});

test("a project links to its developer's delivery history with cited points", async ({
  page,
}) => {
  const { card } = await firstProject(page);
  await card.click();
  const developer = (
    await page
      .getByText("Developer", { exact: true })
      .locator("xpath=following-sibling::bdi[1]")
      .innerText()
  ).trim();
  // The hero and the verification sheet both link to the history.
  await page
    .getByRole("link", { name: "Developer delivery history" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/en\/developers\/[a-z0-9-]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: developer }),
  ).toBeVisible();
  const point = page.locator("[data-delivery-announcement]").first();
  if (await point.count()) {
    const proof = point.locator("[data-project-evidence]").first();
    await proof.locator("summary").click();
    await expect(proof).toHaveAttribute("open", "");
  }
  await expectNoHorizontalScroll(page);
});

test("a registered project shows its verification sheet with cited checks", async ({
  page,
}) => {
  // Find a project the ADREC register describes, on the first directory pages.
  let found = false;
  for (let offset = 0; offset < 240 && !found; offset += 48) {
    await page.goto(`/en/projects?offset=${offset}`);
    const hrefs = await projectCards(page).evaluateAll((links) =>
      links.map((link) => link.getAttribute("href") ?? ""),
    );
    if (!hrefs.length) break;
    for (const href of hrefs) {
      await page.goto(href);
      if (await page.locator("[data-verification-reading]").count()) {
        found = true;
        break;
      }
    }
  }
  skipWithoutData(!found, "The local data has no ADREC register reading");
  const sheet = page.getByRole("region", { name: "Verification" });
  await expect(
    sheet.getByText("Registration number", { exact: true }),
  ).toBeVisible();
  await expect(sheet.getByText("Escrow bank", { exact: true })).toBeVisible();
  const proof = sheet.locator("[data-project-evidence]").first();
  await proof.locator("summary").click();
  await expect(proof).toHaveAttribute("open", "");
  await expect(
    sheet.getByRole("heading", { level: 3, name: "Check it yourself" }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Project navigation" })
    .last()
    .getByRole("link", { name: "Verification" })
    .click();
  await expect(page).toHaveURL(/#project-verification$/);
  await expectNoHorizontalScroll(page);
  // The same sheet reads right to left in Arabic.
  await page.goto(page.url().replace("/en/", "/ar/").split("#")[0]);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("region", { name: "التحقق" })).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test("the satellite signal states its method and limits, also right to left", async ({
  page,
}) => {
  const { href } = await firstProject(page);
  await page.goto(href);
  const signal = page.getByRole("region", {
    name: "Ground change seen by satellite",
  });
  await expect(signal).toBeVisible();
  // A measured parcel shows a level and two image dates, never a percentage.
  for (const parcel of await signal.locator("[data-activity-parcel]").all()) {
    await expect(parcel.getByText("Earlier image").first()).toBeVisible();
    await expect(parcel).not.toContainText("%");
  }
  const method = signal.locator("details").last();
  await method.locator("summary").click();
  await expect(method).toContainText("Copernicus");
  await expectNoHorizontalScroll(page);
  await page.goto(href.replace("/en/", "/ar/"));
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("region", {
      name: "التغير على الأرض كما يُرى من القمر الصناعي",
    }),
  ).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test("the progress timeline dates and cites each point, also right to left on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  // Find a project with dated points, on the first directory pages.
  let found = false;
  for (let offset = 0; offset < 240 && !found; offset += 48) {
    await page.goto(`/en/projects?offset=${offset}`);
    const hrefs = await projectCards(page).evaluateAll((links) =>
      links.map((link) => link.getAttribute("href") ?? ""),
    );
    if (!hrefs.length) break;
    for (const href of hrefs) {
      await page.goto(href);
      const section = page.locator("[data-project-timeline]");
      await expect(section).toBeVisible();
      if (await section.locator("[data-timeline-event]").count()) {
        found = true;
        break;
      }
      // Without a point the section says so instead of drawing an empty timeline.
      await expect(section).toContainText(
        "No dated point for this project yet",
      );
    }
  }
  skipWithoutData(!found, "The local data has no dated project point");
  const timeline = page.getByRole("region", { name: "Progress timeline" });
  const points = timeline.locator("[data-timeline-event]");
  const dates: number[] = [];
  for (const point of await points.all()) {
    const value = await point.locator("time").first().getAttribute("datetime");
    dates.push(Date.parse(value ?? ""));
    await expect(
      point.getByText(/^(Announced|Declared|Observed)$/),
    ).toBeVisible();
  }
  expect(dates.every(Number.isFinite)).toBe(true);
  expect(dates).toEqual([...dates].sort((a, b) => a - b));
  // A satellite signal is a level, never a share.
  for (const signal of await timeline
    .locator('[data-timeline-event="satellite"]')
    .all())
    await expect(signal).not.toContainText("%");
  const proof = points.first().locator("details").first();
  await proof.locator("summary").click();
  await expect(
    proof.locator("[data-project-evidence-rights]").first(),
  ).toContainText("Licence");
  await expectNoHorizontalScroll(page);
  await page.goto(page.url().replace("/en/", "/ar/").split("#")[0]);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("region", { name: "الخط الزمني للتقدم" }),
  ).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test("sources and licences list every reviewed site, also right to left", async ({
  page,
}) => {
  // The registry ships with the API, so this page needs no collected data.
  await page.goto("/en/sources");
  await expect(
    page.getByRole("heading", { level: 1, name: "Sources and licences" }),
  ).toBeVisible();
  const sites = page.locator("[data-source-site]");
  await expect(sites.first()).toBeVisible();
  await expect(sites.first().locator("[data-source-licence]")).not.toBeEmpty();
  await expectNoHorizontalScroll(page);
  await page.goto("/ar/sources");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("heading", { level: 1, name: "المصادر والتراخيص" }),
  ).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test("every value the project sheets show has a source, a date and a nature", async ({
  page,
}) => {
  // B12: read every directory page, then the published sheet of each project.
  const slugs = new Set<string>();
  for (let offset = 0; ; offset += 48) {
    await page.goto(`/en/projects?offset=${offset}`);
    const hrefs = await projectCards(page).evaluateAll((links) =>
      links.map((link) => link.getAttribute("href") ?? ""),
    );
    const before = slugs.size;
    for (const href of hrefs)
      slugs.add(href.split("?")[0].split("#")[0].split("/").pop() ?? "");
    if (hrefs.length < 48 || slugs.size === before) break;
  }
  slugs.delete("");
  skipWithoutData(!slugs.size, "The local directory lists no project");
  let shown = 0;
  const gaps: string[] = [];
  for (const slug of slugs) {
    const response = await page.request.get(`/api/atlas/projects/${slug}`);
    expect(response.status(), slug).toBe(200);
    const detail = await response.json();
    shown += displayedValues(detail).length;
    for (const gap of provenanceGaps(detail))
      gaps.push(`${slug} ${gap.field}: ${gap.missing.join(", ")}`);
  }
  console.log(
    `Provenance: ${slugs.size} sheets, ${shown} displayed values, ${gaps.length} without source, date or nature`,
  );
  expect(shown, "the sheets must show cited values").toBeGreaterThan(0);
  expect(gaps).toEqual([]);
});
