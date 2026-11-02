// Web Insight Athlete report. Follows the live web page's section order, with the
// same readability layer as the mobile app: status icons, comparison bars, fit meters.
import {
  report,
  metrics,
  colleges,
  associations,
  SCALE_MAX,
  evaluate,
  gapText,
  statusMeta,
} from "./insight-data.js";

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const icon = (name, kind = "solid") => `<i class="fa-${kind} fa-${name}" aria-hidden="true"></i>`;
const pos = (pct) => Math.max(0, Math.min(100, (pct / SCALE_MAX) * 100));
const scored = metrics.map((m) => evaluate(m));
const plans = [
  ["Trial Pack", "$4.99", "3 Insight credits", "One-time purchase · 90 days"],
  ["Explorer Pack", "$12.99", "10 Insight credits", "Best value for casual use · 90 days"],
  ["Recruiting Pack", "$24.99", "25 Insight credits", "For active recruiting season · 90 days"],
  ["Insight Plus", "$14.99 / month", "30 credits each month", "12 months of analysis history"],
  ["Insight Family", "$24.99 / month", "75 shared credits", "Share with linked athletes"],
];

let view = { association: "All", saved: new Set(), refreshing: false };
let ctx = { name: "Jamie Smith", credits: 12, onCredits: () => {}, toast: () => {} };

function hero() {
  return `<section class="iw-hero"><div><span class="iw-kicker">${icon(
    "wand-magic-sparkles"
  )} AI-powered athlete insights</span><h1>Insight Athlete</h1><p>Compare your profile with college benchmarks, understand your best-fit division, and discover programs matched to your goals.</p></div><span class="iw-hero__mark">${icon(
    "bullseye"
  )}</span></section>`;
}
function credits() {
  const n = ctx.credits;
  return `<section class="iw-section"><h2>Subscription &amp; credits</h2><p class="iw-sub">Your saved analysis is free to view. Recomputing with fresh data uses one Insight credit.</p><div class="iw-balance"><header><span class="iw-balance__icon">${icon(
    "wand-magic-sparkles"
  )}</span><span><small>Insight Athlete</small><strong>Your balance</strong></span>${
    n > 0 ? `<b class="iw-chip">Credit pack active</b>` : `<b class="iw-chip is-empty">No credits</b>`
  }</header><div class="iw-balance__total"><strong>${n}</strong><span>analysis credits available right now</span></div><div class="iw-balance__sources"><div class="${
    n ? "is-active" : ""
  }"><span>${icon("cube")}</span><small>Credit packs</small><b>${n}</b><em>Expires Jan 31, 2027</em></div><div><span>${icon(
    "rotate"
  )}</span><small>Subscription</small><b>0</b><em>Not subscribed</em></div><div><span>${icon(
    "user-group"
  )}</span><small>Family-shared</small><b>0</b><em>No family plan linked</em></div></div></div><div class="iw-actions"><button type="button" data-iw-open="plans"><span>${icon(
    "wand-magic-sparkles"
  )}</span><span><strong>Buy more credits ${icon("arrow-right")}</strong><small>Top up with a credit pack or choose a monthly plan.</small></span></button><button type="button" data-iw-open="history"><span class="is-blue">${icon(
    "clock-rotate-left"
  )}</span><span><strong>Analysis history ${icon("arrow-right")}</strong><small>Review your previous matches and reports.</small></span></button></div></section>`;
}
function levelCard() {
  const tile = (label, value, extra) => `<div><small>${label}</small><b>${value}</b>${extra}</div>`;
  const meter = (n) => `<span class="iw-meter"><span style="width:${n}%"></span></span>`;
  return `<section class="iw-card iw-level"><header><span><small class="iw-label">Estimated athlete level</small><strong>${esc(
    ctx.name
  )}</strong><em>${report.sport}</em></span><b class="iw-level__badge">${report.level}<small>level</small></b></header><div class="iw-kpis">${tile(
    "Suitability",
    `${report.suitability}%`,
    meter(report.suitability)
  )}${tile("Analysis confidence", `${report.confidence}%`, meter(report.confidence))}${tile(
    "Athletic metrics used",
    report.athleticMetrics,
    `<em>${report.comparable} comparable</em>`
  )}${tile("Competition", report.competition, "<em>Self-reported</em>")}</div><p class="iw-level__line">${
    report.level
  } is your closest competitive level at ${report.suitability}% suitability across ${
    report.athleticMetrics
  } athletic metrics. Closest athletic benchmark: ${report.level}. This is not an association eligibility decision.</p><small class="iw-label">Best college fit by association</small><div class="iw-assoc">${associations
    .map(
      (a) =>
        `<button type="button" data-iw-college="${a.college.id}"><span>${a.name}</span><b>${a.fit}%</b><span class="iw-meter"><span style="width:${a.fit}%"></span></span><em>${esc(
          a.college.name
        )}</em></button>`
    )
    .join("")}</div><p class="iw-note">${icon(
    "circle-info"
  )} Strongest current college match in each association. This describes athletic fit, not association eligibility.</p></section>`;
}
function agentSummary() {
  const first = ctx.name.split(" ")[0];
  return `<section class="iw-card iw-summary"><header>${icon("wand-magic-sparkles")}<h3>Agent summary</h3></header><div class="iw-summary__body"><ul>${report.points
    .map(([tone, text]) => `<li class="is-${tone}">${icon(statusMeta[tone].icon)}<span>${esc(text)}</span></li>`)
    .join("")}</ul><p>${esc(report.summary(first))}</p></div></section>`;
}
function metricTable() {
  const counts = ["meets", "below"].map((s) => [s, scored.filter((m) => m.status === s).length]);
  return `<section class="iw-section"><div class="iw-section__head"><span><h2>Metrics vs. benchmarks</h2><p class="iw-sub">Estimated sport and position recruiting benchmarks, not official association eligibility cut-offs.</p></span><button type="button" class="iw-icon-btn" data-panel="profile-setup" aria-label="Edit metrics">${icon(
    "pen"
  )}</button></div><div class="iw-card iw-metrics"><div class="iw-metrics__tally">${counts
    .map(
      ([s, n]) =>
        `<span class="is-${s}">${icon(statusMeta[s].icon)} <b>${n}</b> ${s === "meets" ? "meet" : "below"} ${report.level}</span>`
    )
    .join("")}<span class="iw-legend"><i></i> ${report.level} benchmark</span></div><table><thead><tr><th scope="col">Metric</th><th scope="col">Player</th><th scope="col">School</th><th scope="col" class="iw-col-bar">You vs ${
    report.level
  }</th><th scope="col">${report.level} benchmark</th><th scope="col">Status</th></tr></thead><tbody>${scored
    .map(
      (m) =>
        `<tr class="is-${m.status}"><th scope="row">${esc(m.name)}</th><td><b>${esc(m.format(m.value))}</b></td><td>${
          m.school == null ? "N/A" : esc(m.format(m.school))
        }</td><td class="iw-col-bar"><span class="iw-bar" title="${esc(m.name)}: ${esc(m.format(m.value))} vs ${esc(
          m.format(m.benchmark)
        )}"><span style="width:${pos(m.pct)}%"></span><i style="left:${pos(100)}%"></i></span></td><td>${esc(
          m.format(m.benchmark)
        )}</td><td class="iw-status">${icon(statusMeta[m.status].icon)} ${gapText(m)}</td></tr>`
    )
    .join("")}</tbody></table></div></section>`;
}
function matches() {
  const filters = ["All", ...associations.map((a) => a.name)];
  const list = colleges.filter((c) => view.association === "All" || c.association === view.association);
  return `<section class="iw-section"><div class="iw-section__head"><span><h2>Top 10 college matches</h2><p class="iw-sub">Quality fit uses athlete metrics, sport, position, and program strength. Location is not used.</p></span><div class="iw-filters" role="group" aria-label="Association">${filters
    .map(
      (f) =>
        `<button type="button" data-iw-assoc="${f}" aria-pressed="${view.association === f}">${
          f === "All" ? `All ${colleges.length}` : f
        }</button>`
    )
    .join("")}</div></div><div class="iw-matches">${list
    .map(
      (c) =>
        `<article class="iw-match"><span class="iw-match__rank">${colleges.indexOf(c) + 1}</span><div class="iw-match__body"><h3>${esc(
          c.name
        )}</h3><small>${c.association}${c.division ? ` ${c.division}` : ""} · ${esc(c.place)}${
          c.web ? ` · <span class="iw-web">${icon("globe")} AI web verified</span>` : ""
        }</small><p>${esc(c.why)}</p><footer>${
          c.web
            ? ""
            : `<button type="button" class="iw-pill is-solid" data-panel="program">View school ${icon("chevron-right")}</button>`
        }<button type="button" class="iw-pill" data-toast="Opening ${esc(c.name)}'s organization site.">View organization ${icon(
          "arrow-up-right-from-square"
        )}</button><button type="button" class="iw-save" data-iw-save="${c.id}" aria-pressed="${view.saved.has(
          c.id
        )}" aria-label="${view.saved.has(c.id) ? "Unsave" : "Save"} ${esc(c.name)}">${icon(
          "bookmark",
          view.saved.has(c.id) ? "solid" : "regular"
        )}</button></footer></div><div class="iw-match__fit"><b>${c.fit}%</b><small>quality fit</small><span class="iw-meter"><span style="width:${
          c.fit
        }%"></span></span></div></article>`
    )
    .join("")}</div></section>`;
}
function dialog() {
  return `<dialog class="iw-dialog" id="iw-dialog" aria-labelledby="iw-dialog-title"></dialog>`;
}
function dialogContent(kind) {
  if (kind === "plans")
    return `<header><h3 id="iw-dialog-title">Buy more credits</h3><button type="button" data-iw-close aria-label="Close">${icon(
      "xmark"
    )}</button></header><p class="iw-sub">Credit packs are one-time purchases that expire 90 days after purchase. Subscriptions reset monthly.</p><div class="iw-plans">${plans
      .map(
        ([name, price, a, b]) =>
          `<article><strong>${name}</strong><b>${price}</b><small>${a}</small><small>${b}</small><button type="button" class="iw-pill is-solid" data-toast="${name} checkout opened.">Choose</button></article>`
      )
      .join("")}</div>`;
  return `<header><h3 id="iw-dialog-title">Analysis history</h3><button type="button" data-iw-close aria-label="Close">${icon(
    "xmark"
  )}</button></header><p class="iw-sub">Reopening a saved report is free.</p><ul class="iw-history"><li><span>${icon(
    "chart-line"
  )}</span><span><strong>Latest match report</strong><small>Today · ${report.level} level · 10 matches</small></span><b>Current</b></li><li><span>${icon(
    "chart-line"
  )}</span><span><strong>Match report</strong><small>Oct 23, 2026 · ${report.level} level · 10 matches</small></span><b>1 credit</b></li></ul>`;
}

function html() {
  return `${hero()}${credits()}<section class="iw-section"><h2>Your analysis</h2><p class="iw-sub">Your latest profile snapshot, benchmark comparison, and college matches in one place.</p><div class="iw-section__head iw-report-head"><span><h3>Latest match report</h3><p class="iw-sub">Built from your profile, athletic metrics, and academic details.</p></span><button type="button" class="iw-refresh" data-iw-refresh ${
    ctx.credits < 1 || view.refreshing ? "disabled" : ""
  }>${icon(view.refreshing ? "spinner" : "rotate")} ${view.refreshing ? "Refreshing…" : "Refresh Insight · 1 credit"}</button></div>${levelCard()}${agentSummary()}</section>${metricTable()}${matches()}<p class="iw-stripe">${icon(
    "lock"
  )} Payments are processed securely by Stripe. Credit packs expire after 90 days, and subscriptions renew until cancelled. For billing questions, visit <button type="button" data-panel="account">support</button>.</p>${dialog()}`;
}

function render(root) {
  root.innerHTML = html();
}
export function renderInsightWeb(root, options) {
  ctx = { ...ctx, ...options };
  render(root);
  if (root.dataset.iwBound) return;
  root.dataset.iwBound = "true";
  root.addEventListener("click", (event) => {
    const b = event.target.closest("button");
    if (!b) return;
    if (b.dataset.iwAssoc) {
      view.association = b.dataset.iwAssoc;
      render(root);
    } else if (b.dataset.iwSave) {
      const id = b.dataset.iwSave;
      view.saved.has(id) ? view.saved.delete(id) : view.saved.add(id);
      ctx.toast(view.saved.has(id) ? "Saved to your college shortlist." : "Removed from your college shortlist.");
      render(root);
    } else if (b.dataset.iwCollege) {
      const c = colleges.find((x) => x.id === b.dataset.iwCollege);
      view.association = c.association;
      render(root);
      root.querySelector(".iw-matches")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (b.dataset.iwOpen) {
      const d = root.querySelector("#iw-dialog");
      d.innerHTML = dialogContent(b.dataset.iwOpen);
      d.showModal();
    } else if (b.matches("[data-iw-close]")) {
      b.closest("dialog").close();
    } else if (b.matches("[data-iw-refresh]")) {
      view.refreshing = true;
      render(root);
      setTimeout(() => {
        view.refreshing = false;
        ctx.credits = Math.max(0, ctx.credits - 1);
        ctx.onCredits(ctx.credits);
        render(root);
        ctx.toast("Insight refreshed. 1 credit used, and your report is saved to history.");
      }, 900);
    }
  });
}
