// Mobile Insight Athlete report. The UI keeps every platform number but orders it
// so the conclusion comes first.
import {
  report,
  metrics,
  colleges,
  associations,
  SCALE_MAX,
  sources,
  evaluate,
  gapText,
  explain,
  statusMeta,
} from "../insight-data.js";

export function createInsight(api) {
  const { state, esc, icon, img, avatar, button, heading, go, save, toast, refresh } = api;
  let association = "All",
    metricView = "chart",
    processing = false;
  const currentAthlete = () =>
    state.profile.role === "parent" ? state.activeAthlete || "jamie" : "self";
  const athlete = () =>
    state.profile.role === "parent"
      ? state.activeAthlete === "alex"
        ? { name: "Alex Smith", id: "alex" }
        : { name: "Jordan Smith", id: "jamie" }
      : { name: state.profile.name, id: "self" };
  const firstName = () => athlete().name.split(" ")[0];
  // Older routes and saved shortlists used earlier sample college ids.
  const legacy = {
    lakeview: "case-western",
    "northstar-college": "case-western",
    "appalachian-state": "case-western",
    "great-lakes": "grove-city",
    "lakeside-university": "grove-city",
    drake: "grove-city",
    riverbend: "claremont",
    "metro-state": "claremont",
  };
  const getCollege = (id) => colleges.find((c) => c.id === (legacy[id] || id)) || colleges[0];
  const rankOf = (c) => colleges.indexOf(c) + 1;
  const isSaved = (id) => (state.savedColleges || []).includes(id);
  const scored = metrics.map((m) => evaluate(m));
  const count = (rows, s) => rows.filter((m) => m.status === s).length;

  const nav = (active) =>
    `<nav class="insight-segments" aria-label="Insight sections">${[
      ["insight", "Summary"],
      ["insight-matches", "Colleges"],
      ["insight-metrics", "Metrics"],
    ]
      .map(([r, t]) => `<button data-go="${r}" ${active === r ? 'aria-current="page"' : ""}>${t}</button>`)
      .join("")}</nav>`;
  const infoButton = () =>
    `<button class="ia-info-button" data-insight-info aria-label="How to read this report">${icon("circle-info")}</button>`;
  const athleteStrip = () =>
    `<div class="insight-athlete">${avatar("member-avatar.png")}<span><strong>${esc(
      athlete().name
    )}</strong><small>${report.sport} · ${report.level} level</small></span>${infoButton()}</div>`;
  const parentPicker = () =>
    state.profile.role === "parent"
      ? `<label class="field athlete-picker">Viewing athlete<select data-insight-athlete><option value="jamie" ${
          state.activeAthlete !== "alex" ? "selected" : ""
        }>Jordan Smith · Linked athlete</option><option value="alex" ${
          state.activeAthlete === "alex" ? "selected" : ""
        }>Alex Smith · Linked athlete</option></select></label>`
      : "";
  // The caveats the platform repeats inline live here, once.
  const infoSheet = () =>
    `<dialog class="ia-sheet" id="insight-info" aria-labelledby="insight-info-title"><div class="ia-sheet__grip"></div><h3 id="insight-info-title">How to read this report</h3><dl><dt>Estimated level</dt><dd>The competitive level your athletic metrics sit closest to. Self-reported competition is considered. It isn't an association eligibility decision.</dd><dt>Quality fit</dt><dd>Uses your metrics, sport, position and program strength. Location isn't used.</dd><dt>Benchmarks</dt><dd>Estimated recruiting benchmarks for your sport and position, not official cut-offs. A college's own standard is used where we found one.</dd><dt>AI web verified</dt><dd>The college isn't in the Chinstrap database yet. Its program was verified from current public sources.</dd></dl><button class="primary full" data-insight-info-close>Got it</button></dialog>`;

  // Credits and refresh come first, matching the platform.
  function wallet() {
    const packs = state.credits;
    return `<section class="ia-wallet" aria-label="Subscription and credits"><header><span class="ia-wallet__icon">${icon(
      "wand-magic-sparkles"
    )}</span><span><small>Insight credits</small><strong>${packs}<em>available</em></strong></span>${
      packs > 0 ? `<b class="ia-chip">Credit pack active</b>` : `<b class="ia-chip is-empty">No credits</b>`
    }</header><div class="ia-wallet__sources"><div class="${packs ? "is-active" : ""}">${icon(
      "cube"
    )}<small>Credit packs</small><b>${packs}</b><em>Expires Jan 31, 2027</em></div><div>${icon(
      "rotate"
    )}<small>Subscription</small><b>0</b><em>Not subscribed</em></div><div>${icon(
      "user-group"
    )}<small>Family</small><b>0</b><em>Not linked</em></div></div>${button(
      `${icon("rotate")} Refresh Insight · 1 credit`,
      "insight-run",
      "primary full"
    )}<div class="ia-wallet__links">${button(`${icon("bolt")} Buy more credits`, "billing")}${button(
      `${icon("clock-rotate-left")} Analysis history`,
      "insight-history"
    )}</div><p>Your saved analysis is free to view. Refreshing with fresh data uses 1 credit.</p></section>`;
  }

  const meter = (n) => `<span class="ia-meter"><span style="width:${n}%"></span></span>`;
  function levelCard() {
    return `<section class="ia-level-card" aria-label="Estimated athlete level"><header><span><small>Estimated athlete level</small><strong>${esc(
      athlete().name
    )}</strong><em>${report.sport}</em></span><b class="ia-level-badge">${report.level}<small>level</small></b></header><div class="ia-kpis"><div><small>Suitability</small><b>${
      report.suitability
    }%</b>${meter(report.suitability)}</div><div><small>Confidence</small><b>${report.confidence}%</b>${meter(
      report.confidence
    )}</div><div><small>Athletic metrics used</small><b>${report.athleticMetrics}</b><em>${
      report.comparable
    } comparable</em></div><div><small>Competition</small><b>${
      report.competition
    }</b><em>Self-reported</em></div></div><p class="ia-level-card__line">${report.level} is your closest competitive level at ${
      report.suitability
    }% suitability across ${report.athleticMetrics} athletic metrics.</p><div class="ia-assoc"><small>Best college fit by association</small>${associations
      .map(
        (a) =>
          `<button data-go="college/${a.college.id}"><span>${a.name}</span><span class="ia-assoc__bar"><span style="width:${
            a.fit
          }%"></span></span><b>${a.fit}%</b><em>${esc(a.college.name)}</em></button>`
      )
      .join("")}</div><footer>${icon("circle-info")} Athletic fit only, not association eligibility.</footer></section>`;
  }
  function agentSummary() {
    return `<section class="card ia-summary" aria-label="Agent summary"><header>${icon(
      "wand-magic-sparkles"
    )}<h3>Agent summary</h3></header><ul class="ia-points">${report.points
      .map(
        ([tone, text]) =>
          `<li class="is-${tone}">${icon(statusMeta[tone].icon)}<span>${esc(text)}</span></li>`
      )
      .join("")}</ul><details class="ia-summary__full"><summary>Read the full analysis</summary><p>${esc(
      report.summary(firstName())
    )}</p></details></section>`;
  }

  // One status bar: how many metrics meet, miss, or can't be scored.
  const scorecard = (rows = scored) => {
    const order = ["meets", "below", "none"];
    return `<div class="ia-scorecard"><div class="ia-scorecard__bar" role="img" aria-label="${count(
      rows,
      "meets"
    )} meet, ${count(rows, "below")} below">${rows
      .slice()
      .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))
      .map((m) => `<span class="is-${m.status}"></span>`)
      .join("")}</div><ul>${order
      .filter((s) => s !== "none" || count(rows, s))
      .map(
        (s) =>
          `<li class="is-${s}">${icon(statusMeta[s].icon)}<b>${count(rows, s)}</b> ${
            s === "meets" ? "meet" : s === "below" ? "below" : "not scored"
          }</li>`
      )
      .join("")}</ul></div>`;
  };
  const pos = (pct) => Math.max(0, Math.min(100, (pct / SCALE_MAX) * 100));
  const metricRow = (m, college) => {
    const meta = statusMeta[m.status];
    const tag =
      m.source !== "level" ? ` <span class="ia-src is-${m.source}">${sources[m.source].short}</span>` : "";
    const bar =
      m.status === "none"
        ? `<div class="ia-bar ia-bar--empty"><em>No benchmark found</em></div>`
        : `<div class="ia-bar" title="${esc(m.name)}: ${esc(m.format(m.value))} vs ${esc(
            m.format(m.benchmark)
          )}"><span class="is-${m.status}" style="width:${pos(m.pct)}%"></span><i style="left:${pos(100)}%"></i></div>`;
    return `<details class="ia-metric is-${m.status}"><summary><span class="ia-metric__name">${esc(
      m.name
    )}<small>${esc(m.format(m.value))}${tag}</small></span>${bar}<span class="ia-metric__gap">${icon(
      meta.icon
    )}${gapText(m)}</span></summary><div class="ia-metric__detail"><div><small>You</small><b>${esc(
      m.format(m.value)
    )}</b></div><div><small>${sources[m.source].long}</small><b>${
      m.benchmark != null ? esc(m.format(m.benchmark)) : "None"
    }</b></div><div><small>Status</small><b class="is-${m.status}">${meta.label}</b></div><p>${esc(
      explain(m, college)
    )}</p></div></details>`;
  };
  const compareChart = (rows = scored, college = null) =>
    `<div class="ia-chart"><div class="ia-axis" aria-hidden="true"><span></span><span class="ia-axis__track"><i style="left:${pos(
      100
    )}%">${college ? "Benchmark" : report.level}</i></span><span></span></div>${rows
      .map((m) => metricRow(m, college))
      .join("")}</div>`;
  // The platform's full table, kept one tap away so no number is hidden.
  const metricTable = () =>
    `<table class="ia-table"><thead><tr><th scope="col">Metric</th><th scope="col">You</th><th scope="col">School</th><th scope="col">${
      report.level
    }</th></tr></thead><tbody>${scored
      .map(
        (m) =>
          `<tr><th scope="row">${esc(m.name)}</th><td><b>${esc(m.format(m.value))}</b></td><td>${
            m.school == null ? "N/A" : esc(m.format(m.school))
          }</td><td class="is-${m.status}">${icon(statusMeta[m.status].icon)} ${
            m.benchmark == null ? "N/A" : esc(m.format(m.benchmark))
          }</td></tr>`
      )
      .join("")}</tbody></table>`;
  const metricsCard = () =>
    `<div class="card ia-card"><div class="ia-toggle" role="group" aria-label="Metrics view">${[
      ["chart", "Chart"],
      ["table", "Table"],
    ]
      .map(
        ([v, t]) =>
          `<button data-metric-view="${v}" aria-pressed="${metricView === v}">${t}</button>`
      )
      .join("")}</div>${scorecard()}${metricView === "table" ? metricTable() : compareChart()}</div>`;

  const matchRow = (c, full = false) =>
    `<div class="ia-match"><button class="ia-match__open" data-go="college/${c.id}"><span class="ia-match__rank">${rankOf(
      c
    )}</span><span class="ia-match__copy"><strong>${esc(c.name)}</strong><small>${c.association}${
      c.division ? ` ${c.division}` : ""
    } · ${esc(c.place)}${c.web ? ` · <span class="ia-web">${icon("globe")} AI web verified</span>` : ""}</small>${
      full ? `<em>${esc(c.why)}</em>` : ""
    }</span><span class="ia-match__fit"><b>${c.fit}%</b><span class="ia-match__meter"><span style="width:${
      c.fit
    }%"></span></span></span></button><button class="ia-icon" data-college-org="${c.id}" aria-label="Open ${esc(
      c.name
    )} organization site">${icon("arrow-up-right-from-square")}</button><button class="ia-icon" data-college-save="${
      c.id
    }" aria-pressed="${isSaved(c.id)}" aria-label="${isSaved(c.id) ? "Unsave" : "Save"} ${esc(c.name)}">${icon(
      "bookmark",
      isSaved(c.id) ? "solid" : "regular"
    )}</button></div>`;
  // Kept for the Saved shortlist on Home.
  const collegeCard = (c) => `<div class="ia-match-list">${matchRow(c, true)}</div>`;

  function overview() {
    const roleNote = !["athlete", "parent"].includes(state.profile.role)
      ? `<div class="note" style="margin-bottom:16px">You’re exploring an athlete’s report. Personal athlete analysis and family access are available for athlete and parent profiles.</div>`
      : "";
    return `<div class="page insight-page">${parentPicker()}${roleNote}${wallet()}${nav(
      "insight"
    )}<div class="ia-report-head"><span><strong>Latest match report</strong><small>Built from your profile, athletic metrics and academic details.</small></span>${infoButton()}</div>${levelCard()}${agentSummary()}${heading(
      `Metrics vs. ${report.level} benchmarks`,
      "Details",
      "insight-metrics"
    )}${metricsCard()}${heading("Top college matches", "See all 10", "insight-matches")}<p class="ia-hint">${icon(
      "circle-info"
    )} Quality fit uses your metrics, sport, position and program strength. Location isn't used.</p><div class="ia-match-list">${colleges
      .slice(0, 3)
      .map((c) => matchRow(c, true))
      .join("")}</div>${infoSheet()}</div>`;
  }
  function matches() {
    const filters = ["All", ...associations.map((a) => a.name)];
    const found = colleges.filter((c) => association === "All" || c.association === association);
    const webCount = found.filter((c) => c.web).length;
    return `<div class="page insight-page">${parentPicker()}${athleteStrip()}${nav(
      "insight-matches"
    )}<div class="chips" role="group" aria-label="Association">${filters
      .map(
        (f) =>
          `<button class="chip ${association === f ? "active" : ""}" data-association="${f}" aria-pressed="${
            association === f
          }">${f === "All" ? `All ${colleges.length}` : `${f} · ${associations.find((a) => a.name === f).fit}%`}</button>`
      )
      .join("")}</div><p class="ia-hint">${icon("chart-simple")} ${
      found.length > 1
        ? `Quality fit runs from ${found[0].fit}% to ${found[found.length - 1].fit}%.`
        : `Your best ${association} match.`
    }${webCount ? ` ${webCount} ${webCount > 1 ? "are" : "is"} AI web verified, outside the Chinstrap database.` : ""}</p><div class="ia-match-list">${found
      .map((c) => matchRow(c, true))
      .join("")}</div>${infoSheet()}</div>`;
  }
  function metricScreen() {
    return `<div class="page insight-page">${parentPicker()}${athleteStrip()}${nav(
      "insight-metrics"
    )}${metricsCard()}<p class="ia-hint">${icon(
      "hand-pointer"
    )} In Chart view, tap a metric to see your number next to the benchmark. Benchmarks are estimates, not official cut-offs.</p>${button(
      "Update my metrics",
      "edit-profile",
      "secondary full"
    )}${infoSheet()}</div>`;
  }
  function sourceSummary(rows) {
    const label = {
      school: "this college's own standard",
      web: "a standard found online",
      level: `the ${report.level} benchmark`,
      none: "no benchmark",
    };
    const parts = Object.keys(label)
      .map((s) => [s, rows.filter((m) => m.source === s).length])
      .filter(([, n]) => n)
      .map(([s, n]) => `${label[s]} for ${n}`);
    const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
    return `Compared with ${list}. Tap a metric to see the source.`;
  }
  function detail(id) {
    const c = getCollege(id);
    const rows = metrics.map((m) => evaluate(m, c));
    const peers = colleges.filter((x) => x.fit === c.fit).length;
    return `${img(c.image, c.name, "detail-image")}<div class="page detail-page college-detail"><span class="eyebrow">${
      c.association
    }${c.division ? ` ${c.division}` : ""} · ${esc(c.place)}</span><h2>${esc(c.name)}</h2>${
      c.web ? `<p class="ia-web ia-web--block">${icon("globe")} AI web verified · not in the Chinstrap database yet</p>` : ""
    }<div class="ia-college-score"><strong>${c.fit}<small>%</small></strong><span><b>Quality fit</b><small>#${rankOf(
      c
    )} of your top 10${peers > 1 ? ` · tied with ${peers - 1} other${peers > 2 ? "s" : ""}` : ""}</small></span></div><p class="subcopy ia-why">${esc(
      c.why
    )}</p>${heading("How you compare")}<p class="ia-hint">${icon("circle-info")} ${sourceSummary(
      rows
    )}</p><div class="card ia-card">${scorecard(rows)}${compareChart(rows, c)}</div><div class="two-actions"><button class="secondary" data-college-org="${
      c.id
    }">${icon("arrow-up-right-from-square")} Organization site</button><button class="primary" data-college-save="${
      c.id
    }" aria-pressed="${isSaved(c.id)}">${icon("bookmark")} ${isSaved(c.id) ? "Saved" : "Save college"}</button></div>${button(
      "Back to all colleges",
      "insight-matches",
      "text-button full"
    )}</div>`;
  }
  function run() {
    return `<div class="page insight-page"><div class="insight-run-symbol">${icon(
      "wand-magic-sparkles"
    )}</div><h2>A fresh perspective.</h2><p class="subcopy">Tell us what matters now. We’ll create an updated report for ${esc(
      firstName()
    )}.</p><form class="form" data-insight-form="run"><label>Your next goal<select name="goal"><option>College fit & recruiting</option><option>Development priorities</option><option>Roster comparison</option></select></label><label>Put more weight on<select name="priority"><option>A balanced fit</option><option>Academic fit</option><option>Athletic development</option></select></label><div class="analysis-cost"><span><b>1 credit</b><small>${
      state.credits
    } available · ${Math.max(0, state.credits - 1)} after this analysis</small></span>${icon(
      "bolt"
    )}</div><button class="primary full" ${state.credits < 1 || processing ? "disabled" : ""}>${
      processing ? `${icon("spinner")} Preparing your report…` : `${icon("wand-magic-sparkles")} Create my analysis`
    }</button><p class="note">Your existing report stays available, and opening it never consumes a credit.</p></form>${
      state.credits < 1 ? button("Explore plans", "billing", "text-button full") : ""
    }${button("View analysis history", "insight-history", "text-button full")}</div>`;
  }
  function history() {
    const all = (state.insightHistory || []).filter((r) => r.athlete === currentAthlete());
    return `<div class="page insight-page"><h2>See how your path evolves.</h2><p class="subcopy">Previous reports for ${esc(
      athlete().name
    )}. Reopening a report is free.</p>${
      all.length
        ? all
            .map(
              (r) =>
                `<button class="history-card" data-go="insight-report/${r.id}"><span class="history-symbol">${icon(
                  "chart-line"
                )}</span><span><strong>${esc(r.goal)}</strong><small>${esc(r.date)} · ${esc(
                  r.priority
                )}</small><em>${r.matches} matches · 1 credit</em></span>${icon("chevron-right")}</button>`
            )
            .join("")
        : `<div class="empty">${icon(
            "clock-rotate-left"
          )}<h3>Your story starts here.</h3><p>Create a new analysis and it will appear in your history.</p>${button(
            "Create an analysis",
            "insight-run",
            "primary"
          )}</div>`
    }</div>`;
  }
  function savedReport(id) {
    const r = (state.insightHistory || []).find((x) => x.id === id);
    if (!r) return history();
    return `<div class="page insight-page"><span class="eyebrow">SAVED REPORT</span><h2>${esc(
      r.goal
    )}</h2><p class="subcopy">${esc(r.date)} · ${esc(r.priority)}<br />Athlete: ${esc(r.name)}</p>${levelCard()}${heading(
      "Top colleges"
    )}<div class="ia-match-list">${colleges
      .slice(0, 3)
      .map((c) => matchRow(c, true))
      .join("")}</div></div>`;
  }
  function submit(form) {
    if (form.dataset.insightForm !== "run") return false;
    if (processing) return true;
    if (state.credits < 1) {
      toast("No credits remaining. Your saved reports are still free to view.");
      return true;
    }
    const data = Object.fromEntries(new FormData(form)),
      reportAthlete = athlete(),
      reportAthleteKey = currentAthlete();
    processing = true;
    refresh();
    setTimeout(() => {
      state.credits = Math.max(0, state.credits - 1);
      state.insightHistory ||= [];
      state.insightHistory.unshift({
        id: `analysis-${Date.now()}`,
        athlete: reportAthleteKey,
        name: reportAthlete.name,
        date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
        goal: data.goal,
        priority: data.priority,
        matches: 10,
      });
      processing = false;
      save();
      if (location.hash === "#insight-run") go("insight");
      toast("Your report is ready. Saved to analysis history.");
    }, 850);
    return true;
  }
  function click(b) {
    if (b.matches("[data-insight-info]")) {
      document.getElementById("insight-info")?.showModal();
      return true;
    }
    if (b.matches("[data-insight-info-close]")) {
      b.closest("dialog")?.close();
      return true;
    }
    if (b.dataset.metricView) {
      metricView = b.dataset.metricView;
      refresh();
      return true;
    }
    if (b.dataset.association) {
      association = b.dataset.association;
      refresh();
      return true;
    }
    if (b.dataset.collegeOrg) {
      toast(`Opening ${getCollege(b.dataset.collegeOrg).name}'s organization site.`);
      return true;
    }
    if (b.dataset.collegeSave) {
      state.savedColleges ||= [];
      const id = b.dataset.collegeSave;
      state.savedColleges = state.savedColleges.includes(id)
        ? state.savedColleges.filter((x) => x !== id)
        : [...state.savedColleges, id];
      save();
      refresh();
      toast(state.savedColleges.includes(id) ? "Saved to your college shortlist." : "Removed from your college shortlist.");
      return true;
    }
    return false;
  }
  function change(el) {
    if (el.matches("[data-insight-athlete]")) {
      state.activeAthlete = el.value;
      save();
      refresh();
      return true;
    }
    return false;
  }
  return {
    screens: {
      insight: overview,
      "insight-matches": matches,
      "insight-metrics": metricScreen,
      college: detail,
      "insight-run": run,
      "insight-history": history,
      "insight-report": savedReport,
    },
    click,
    submit,
    change,
    collegeCard,
    colleges,
  };
}
