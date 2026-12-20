import { readFileSync } from "node:fs";
const css = readFileSync(new URL("./report.css", import.meta.url), "utf8");
const escapeHTML = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const group = (row) =>
  ["verified", "caught"].includes(row.status) ? row.status : "review";
function evidence(row, index) {
  const kind = group(row);
  const example = row.example
    ? `<pre>${escapeHTML(JSON.stringify(row.example, null, 2))}</pre>`
    : "";
  return `<details class="${kind}" ${index === 0 ? "open" : ""}><summary><span>${escapeHTML(row.policy)}</span><code>${escapeHTML(row.mutation)}</code><strong>${escapeHTML(row.status)}</strong></summary>
  <section><div>${escapeHTML(row.reason)}<p>${escapeHTML(row.contract)}</p></div>${example}</section></details>`;
}
export function render(report) {
  const rows = report.results;
  const count = (key) => rows.filter((row) => group(row) === key).length;
  const ranked = rows.toSorted(
    (a, b) => Number(group(b) === "review") - Number(group(a) === "review"),
  );
  const label = count("verified") === 1 ? "new test" : "new tests";
  const note = rows.length
    ? `${count("verified")} ${label} to inspect. ${count("review")} unresolved.`
    : "No results yet";
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Witness Shift · Handoff</title><style>${css}</style>
  <header><b>◒ &nbsp; Witness Shift</b><small>${escapeHTML(report.mode)} / ${escapeHTML(report.id)}</small></header>
  <main><small>Morning handoff &nbsp; / &nbsp; ${escapeHTML(report.updatedAt)}</small><h1>${note}</h1>
  <p>Each new test passed on the original policy and caught a deliberate change. Nothing was merged.</p>
  <div class="strip" aria-hidden="true">${rows.map((row) => `<i class="${group(row)}"></i>`).join("")}</div>
  <nav>${["verified", "caught", "review"].map((key, i) => `<span class="${key}">● ${count(key)} ${[label, "caught by baseline", "need review"][i]}</span>`).join("")}</nav>
  <aside><a href="https://sonarcloud.io/summary/overall?id=Ishank307_witness-shift&amp;branch=main">SonarQube ↗</a> ${escapeHTML(report.gate)} &nbsp; · &nbsp; <code>${escapeHTML(report.revision.slice(0, 10))}</code></aside>
  <h2>Mutation ledger</h2>${ranked.map(evidence).join("")}
  <footer>Omega workflow &nbsp; / &nbsp; ${report.mode === "demo" ? "Offline demonstration" : "Tirion"} &nbsp; / &nbsp; Human review required</footer></main></html>`;
}
