/*
 * Shared review-writer UI for the Web (index.html) and Mobile (mobile.html)
 * prototypes. Logic comes from review-engine.js (shared with Chinstrap.com);
 * styling from review-ui.css, which maps to each app's own tokens.
 *
 * mountReviewFlow(container, {
 *   targets, targetId, profileSport, allSports,
 *   onSubmit(review), onCancel(), variant: "web" | "mobile"
 * }) → { destroy() }
 */
import * as E from "./review-engine.js";

const esc = (v = "") => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ICON = {
  check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  back: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
};

export function mountReviewFlow(container, opts) {
  const targets = opts.targets || E.APP_TARGETS;
  const pre = targets.find((t) => t.id === opts.targetId) || null;
  const st = Object.assign(E.newReviewState(pre, opts.profileSport), { step: pre ? 0 : -1, q: "", errors: {}, nudge: null });
  const allSports = opts.allSports || [];
  container.classList.add("rvf", `rvf--${opts.variant || "web"}`);

  const chip = (label, on, attrs) => `<button type="button" class="rvf-chip ${on ? "is-on" : ""}" aria-pressed="${on}" ${attrs}>${on ? ICON.check : ""}${esc(label)}</button>`;
  const err = (k) => (st.errors[k] ? `<small class="rvf-error" role="alert">${esc(st.errors[k])}</small>` : "");
  const stars = (k, v) => `<div class="rvf-stars" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${k}:${n}" role="radio" aria-checked="${v === n}" aria-label="${n} star${n > 1 ? "s" : ""}: ${esc(E.anchor(k, n))}" class="${n <= v ? "is-on" : ""}">★</button>`).join("")}</div>`;
  const staticStars = (v) => `<span class="rvf-static-stars" aria-label="${v.toFixed(1)} out of 5">${[1, 2, 3, 4, 5].map((n) => `<span class="${n <= Math.round(v) ? "is-on" : ""}">★</span>`).join("")}</span>`;
  const programs = () => E.programsOf(st.target);
  const meter = () => {
    const m = E.strength(st);
    return `<div class="rvf-meter rvf-meter--${m.label.toLowerCase()}" data-meter><div class="rvf-meter__head"><strong>Review strength</strong><b>${m.label}</b></div><div class="rvf-meter__bar"><i style="width:${m.score}%"></i></div><ul>${m.parts.map(([l, ok]) => `<li class="${ok ? "is-ok" : ""}">${ok ? ICON.check : "<span></span>"}${esc(l)}</li>`).join("")}</ul></div>`;
  };
  const targetCard = () => `<div class="rvf-target"><span class="rvf-target__icon" aria-hidden="true">${esc(st.target.name.slice(0, 1))}</span><div><strong>${esc(st.target.name)}</strong><small>${esc(st.target.meta)}${st.sport && !st.target.sport ? ` · <b>${esc(st.sport)} program</b>` : ""}</small></div><button type="button" data-act="change" aria-label="Change what you're reviewing">${ICON.x}</button></div>`;

  // ---------------------------------------------------------------- steps
  const viewPick = () => {
    const q = st.q.trim().toLowerCase();
    const hits = targets.filter((t) => !q || `${t.name} ${t.meta}`.toLowerCase().includes(q));
    return `<div class="rvf-head"><h2>Share your experience</h2><p>Honest, specific reviews help athletes and families choose. About 2 minutes.</p></div><label class="rvf-label" for="rvf-q">Who are you reviewing?</label><div class="rvf-search">${ICON.search}<input id="rvf-q" type="text" autocomplete="off" placeholder="Search a school, club, coach, agent or event" value="${esc(st.q)}"></div><div class="rvf-picklist" data-hits>${hits.map((t) => `<button type="button" data-pick="${t.id}"><strong>${esc(t.name)}</strong><small>${esc(t.meta)}</small></button>`).join("") || "<p>No matches.</p>"}</div>`;
  };

  const sportBlock = () => {
    if (E.kindOf(st) === "agent") return "";
    if (st.target.sport) return `<div class="rvf-fixed"><span class="rvf-label">Sport</span><span class="rvf-pill">${esc(st.target.sport)}</span></div>`;
    const list = programs();
    const req = E.sportRequired(st);
    const others = allSports.filter((sp) => !list.includes(sp));
    return `<div class="rvf-group"><span class="rvf-label">${req ? "Which sport program are you reviewing?" : "Sport"}${req ? '<em class="rvf-req">*</em>' : ' <em class="rvf-opt">(optional)</em>'}</span>${req ? `<small class="rvf-hint">Each program is rated on its own, so a great basketball program and a weak soccer one don't blur together.</small>` : ""}<div class="rvf-chips">${list.map((sp) => chip(sp, st.sport === sp && !st.otherSport, `data-sport="${esc(sp)}"`)).join("")}${others.length ? `<button type="button" class="rvf-chip rvf-chip--dashed ${st.otherSport ? "is-on" : ""}" data-act="other-sport">Another sport…</button>` : ""}</div>${st.otherSport ? `<select class="rvf-select" data-other aria-label="Sport not listed"><option value="">Select a sport</option>${others.map((sp) => `<option ${sp === st.sport ? "selected" : ""}>${esc(sp)}</option>`).join("")}</select>` : ""}${err("sport")}</div>`;
  };

  const viewConnection = () => `<div class="rvf-head"><h2>How do you know them?</h2><p>This shows readers where your review comes from. Reviews from people on the roster count the most.</p></div>${targetCard()}${sportBlock()}<div class="rvf-group"><span class="rvf-label">Your connection<em class="rvf-req">*</em></span><div class="rvf-chips">${E.relationships(st).map(([k, l]) => chip(l, st.relationship === k, `data-rel="${k}"`)).join("")}</div>${err("relationship")}</div><div class="rvf-group"><span class="rvf-label">Most recent season<em class="rvf-req">*</em></span><div class="rvf-chips">${E.SEASONS.map((y) => chip(y, st.season === y, `data-season="${esc(y)}"`)).join("")}</div>${err("season")}</div><div class="rvf-group"><span class="rvf-label">How long<em class="rvf-req">*</em></span><div class="rvf-chips">${E.DURATIONS.map((d) => chip(d, st.duration === d, `data-duration="${esc(d)}"`)).join("")}</div>${err("duration")}</div>`;

  const viewRate = () => `<div class="rvf-head"><h2>Rate your experience</h2><p>Each star has a meaning, so a 3 means the same to everyone. Choose “Not sure” if you didn't see it yourself.</p></div><div class="rvf-questions">${E.questions(st).map(([k, l]) => { const v = st.ratings[k] || 0; const ns = !!st.notSure[k]; return `<div class="rvf-q" data-q="${k}"><span class="rvf-q__label">${esc(l)}</span><div class="rvf-q__row">${stars(k, ns ? 0 : v)}<span class="rvf-anchor ${v && !ns ? "is-on" : ""}">${ns ? "Not sure" : v ? esc(E.anchor(k, v)) : "Tap to rate"}</span><button type="button" class="rvf-notsure ${ns ? "is-on" : ""}" data-notsure="${k}" aria-pressed="${ns}">Not sure</button></div></div>`; }).join("")}</div>${err("ratings")}${st.nudge ? `<div class="rvf-nudge" role="status"><p>${esc(st.nudge.text)}</p><div><button type="button" class="rvf-btn rvf-btn--secondary" data-act="nudge-ok">${esc(st.nudge.ok)}</button><button type="button" class="rvf-link" data-act="nudge-fix">${esc(st.nudge.fix)}</button></div></div>` : ""}`;

  const viewWhy = () => {
    const block = (f) => { const picked = st.reasons[f.k] || []; return `<div class="rvf-group"><span class="rvf-label">You gave “${esc(f.l)}” ${f.v} star${f.v > 1 ? "s" : ""}. What made it ${f.v >= 4 ? "great" : f.v <= 2 ? "poor" : "a " + f.v}?</span><div class="rvf-chips">${E.reasonChips(st, f).map((r) => chip(r, picked.includes(r), `data-reason="${f.k}|${esc(r)}"`)).join("")}</div></div>`; };
    const n = st.text.trim().length;
    return `<div class="rvf-head"><h2>Tell us why</h2><p>A few taps turn your stars into something families can act on.</p></div>${E.focus(st).map(block).join("")}${err("reasons")}<div class="rvf-facts"><span class="rvf-label">Quick facts <em class="rvf-opt">(optional)</em></span>${E.facts(st).map(([k, l, o]) => `<div class="rvf-fact"><span>${esc(l)}</span><div class="rvf-chips">${o.map((x) => chip(x, st.facts[k] === x, `data-fact="${k}|${esc(x)}"`)).join("")}</div></div>`).join("")}</div><label class="rvf-label" for="rvf-text">${esc(E.prompt(st))} <em class="rvf-opt">(optional)</em></label><textarea id="rvf-text" class="rvf-textarea" rows="4" maxlength="1500" placeholder="Share a specific moment, decision or result you saw.">${esc(st.text)}</textarea><small class="rvf-hint" data-count>${n < 80 ? `${80 - n} more characters makes this an Insightful review` : "Great detail. Thank you!"}</small>${meter()}`;
  };

  const viewReview = () => {
    const tags = Object.values(st.reasons).flat();
    const factRows = E.facts(st).filter(([k]) => st.facts[k]).map(([k, l]) => `<span>${esc(l)}: <b>${esc(st.facts[k])}</b></span>`).join("");
    const w = E.weight(st);
    return `<div class="rvf-head"><h2>Review and submit</h2></div><div class="rvf-overall"><span>Your overall rating</span><div>${staticStars(E.overall(st))}<b>${E.overall(st).toFixed(1)}</b></div><small>Average of your ${E.answered(st).length} answered questions</small></div><span class="rvf-eyebrow">How it will appear</span><article class="rvf-preview"><header><strong>${esc(st.showName ? opts.authorName || "You" : "Anonymous")}</strong><span class="rvf-badge">${esc(E.relationshipLabel(st))}</span></header><div class="rvf-preview__meta">${staticStars(E.overall(st))}<small>${esc(st.season)} season · ${esc(st.duration)}${st.sport ? ` · ${esc(st.sport)}` : ""}</small></div>${tags.length ? `<div class="rvf-tags">${tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : ""}${st.text.trim() ? `<p>${esc(st.text.trim())}</p>` : ""}${factRows ? `<div class="rvf-tags rvf-tags--facts">${factRows}</div>` : ""}</article>${meter()}${w < 1 ? `<small class="rvf-hint">Reviews from ${esc(E.relationshipLabel(st).toLowerCase())} are shown in full but count ${Math.round(w * 100)}% toward the program's score.</small>` : ""}<label class="rvf-check"><input type="checkbox" data-check="showName" ${st.showName ? "checked" : ""}> Display my name on this review</label><label class="rvf-check"><input type="checkbox" data-check="honest" ${st.honest ? "checked" : ""}> I confirm this review is honest and based on my own experience.</label>${err("honest")}`;
  };

  // ---------------------------------------------------------------- draw
  function draw(keepScroll) {
    const scroller = opts.scroller || container;
    const y = scroller.scrollTop;
    let body;
    if (st.step < 0) body = viewPick();
    else body = [viewConnection, viewRate, viewWhy, viewReview][st.step]();
    const steps = st.step < 0 ? "" : `<ol class="rvf-steps">${E.STEPS.map((t, i) => `<li class="${i < st.step ? "is-done" : i === st.step ? "is-current" : ""}"><span>${i < st.step ? ICON.check : i + 1}</span><b>${t}</b></li>`).join("")}</ol>`;
    const last = st.step === E.STEPS.length - 1;
    const footer = st.step < 0 ? "" : `<footer class="rvf-footer"><button type="button" class="rvf-btn rvf-btn--secondary" data-act="${st.step === 0 ? "cancel" : "back"}">${st.step === 0 ? "Cancel" : "Back"}</button><span class="rvf-progress">Step ${st.step + 1} of ${E.STEPS.length}</span><button type="button" class="rvf-btn rvf-btn--primary" data-act="next">${last ? "Submit review" : "Next"}</button></footer>`;
    container.innerHTML = `${steps}<div class="rvf-body">${body}</div>${footer}`;
    if (st.step === 1 && !st.rateStarted) st.rateStarted = Date.now();
    if (keepScroll) scroller.scrollTop = y;
    else { scroller.scrollTop = 0; container.querySelector("h2")?.focus?.(); }
    if (st.step < 0) container.querySelector("#rvf-q")?.focus({ preventScroll: true });
  }

  function next() {
    const e = E.stepErrors(st, st.step);
    if (st.step === 1 && !Object.keys(e).length) { const n = E.qualityNudge(st); if (n) { st.nudge = n; return draw(true); } }
    st.errors = e;
    if (Object.keys(e).length) { draw(true); container.querySelector(".rvf-error")?.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    if (st.step < E.STEPS.length - 1) { st.step += 1; st.nudge = null; return draw(); }
    opts.onSubmit?.(E.buildReview(st));
  }

  function onClick(ev) {
    const b = ev.target.closest("button, [data-pick]");
    if (!b || !container.contains(b)) return;
    const d = b.dataset;
    if (d.pick) { st.target = targets.find((t) => t.id === d.pick); Object.assign(st, E.newReviewState(st.target, opts.profileSport), { step: 0, errors: {}, nudge: null }); return draw(); }
    if (d.act === "change") { st.step = -1; return draw(); }
    if (d.act === "cancel") return opts.onCancel?.();
    if (d.act === "back") { st.step -= 1; st.errors = {}; st.nudge = null; return draw(); }
    if (d.act === "next") return next();
    if (d.act === "nudge-ok") { st.nudgeOk[st.nudge.id] = true; st.nudge = null; return next(); }
    if (d.act === "nudge-fix") { st.nudge = null; return draw(true); }
    if (d.act === "other-sport") { st.otherSport = true; E.setSport(st, ""); return draw(true); }
    if (d.sport) { st.otherSport = false; E.setSport(st, st.sport === d.sport && !E.sportRequired(st) ? "" : d.sport); delete st.errors.sport; return draw(true); }
    if (d.rel) { st.relationship = d.rel; delete st.errors.relationship; return draw(true); }
    if (d.season) { st.season = d.season; delete st.errors.season; return draw(true); }
    if (d.duration) { st.duration = d.duration; delete st.errors.duration; return draw(true); }
    if (d.star) { const [k, n] = d.star.split(":"); st.ratings[k] = +n; st.notSure[k] = false; st.nudge = null; delete st.errors.ratings; return draw(true); }
    if (d.notsure) { const k = d.notsure; st.notSure[k] = !st.notSure[k]; if (st.notSure[k]) delete st.ratings[k]; st.nudge = null; return draw(true); }
    if (d.reason) { const [k, r] = d.reason.split("|"); const cur = st.reasons[k] || []; st.reasons[k] = cur.includes(r) ? cur.filter((x) => x !== r) : [...cur, r]; delete st.errors.reasons; return draw(true); }
    if (d.fact) { const [k, o] = d.fact.split("|"); if (st.facts[k] === o) delete st.facts[k]; else st.facts[k] = o; return draw(true); }
  }
  function onInput(ev) {
    if (ev.target.id === "rvf-q") {
      st.q = ev.target.value;
      const tmp = document.createElement("div"); tmp.innerHTML = viewPick();
      container.querySelector("[data-hits]").replaceWith(tmp.querySelector("[data-hits]"));
    }
    if (ev.target.id === "rvf-text") {
      st.text = ev.target.value;
      const n = st.text.trim().length;
      container.querySelector("[data-count]").textContent = n < 80 ? `${80 - n} more characters makes this an Insightful review` : "Great detail. Thank you!";
      const tmp = document.createElement("div"); tmp.innerHTML = meter(); container.querySelector("[data-meter]").replaceWith(tmp.firstElementChild);
    }
  }
  function onChange(ev) {
    if (ev.target.matches("[data-other]")) { E.setSport(st, ev.target.value); delete st.errors.sport; return draw(true); }
    if (ev.target.dataset.check) { st[ev.target.dataset.check] = ev.target.checked; delete st.errors.honest; if (ev.target.dataset.check === "showName") draw(true); }
  }
  container.addEventListener("click", onClick);
  container.addEventListener("input", onInput);
  container.addEventListener("change", onChange);
  draw();
  return {
    destroy() { container.removeEventListener("click", onClick); container.removeEventListener("input", onInput); container.removeEventListener("change", onChange); container.innerHTML = ""; container.classList.remove("rvf", `rvf--${opts.variant || "web"}`); },
  };
}
