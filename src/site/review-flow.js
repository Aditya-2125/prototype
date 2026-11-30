// Stronger review flow (#/reviews/write) for the chinstrap.com replica.
// Goal: keep the ease of today's review (mostly taps, ~2 minutes) but make
// each review accurate and useful:
//   1 Connection  how you know them, which season, for how long (sets weight)
//   2 Rate        the live site's 5 questions, anchored stars, "Not sure",
//                 nothing pre-filled
//   3 Why         reason chips for your highest and lowest score, measurable
//                 facts, one tailored written prompt
//   4 Review      soft quality checks, strength meter, preview, confirm
// Quality checks nudge, never block: straight-lining, contradictions, rushing.
import "./site-onboarding.css";
import { sports } from "../onboarding.js";
import { renderPublic } from "./public.js";
import { getSession, setSession } from "./store.js";
import { QUESTIONS, ANCHORS, REASONS, RELATIONSHIPS, RELATIONSHIP_WEIGHT, DURATIONS, SEASONS, FACTS, TARGETS, promptFor, SPORT_REQUIRED, isIndividual, INDIVIDUAL_QUESTION, INDIVIDUAL_REASONS, INDIVIDUAL_FACTS } from "./review-data.js";
import { getOrg } from "./org-store.js";
import { esc, icons, primaryButton, outlineButton, toast, sleep, asset } from "./ui.js";

const KEY = "chinstrap-site-reviews-v1";
const STEPS = ["Your connection", "Rate", "Tell us why", "Review & submit"];
const STAR = "#F7931E";

export function savedReviews() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }

export async function renderReviewFlow(root, ctx) {
  const s = getSession();
  if (!s.loggedIn) {
    toast.info("Log in or create a free account to write a review.");
    return ctx.navigate("/login?redirect=%2Freviews%2Fwrite", { replace: true });
  }
  const pre = TARGETS.find((t) => t.id === ctx.query.get("target"));
  const profileSport = s.profileValues?.sport || "";
  /** Sport programs this target runs: the verified owner's list wins, then our directory. */
  const programsOf = (t) => (!t ? [] : t.sport ? [t.sport] : (getOrg(t.id)?.profile?.sports?.length ? getOrg(t.id).profile.sports : t.sports || []));
  /** Start with the coach's sport, the only program, or the reviewer's own sport if offered. */
  const defaultSport = (t) => { const p = programsOf(t); return t?.sport || (p.length === 1 ? p[0] : p.includes(profileSport) ? profileSport : ""); };
  const st = {
    step: pre ? 0 : -1, q: "", target: pre || null,
    relationship: "", season: "", duration: "", sport: defaultSport(pre), otherSport: false,
    ratings: {}, notSure: {}, reasons: {}, facts: {}, text: "",
    showName: false, honest: false,
    errors: {}, nudge: null, nudgeOk: {}, rateStarted: 0, loading: false, done: null,
  };
  const cleanup = await renderPublic(root, "reviews", { ...ctx, path: "/reviews" }, {
    main: `<div class="w-full px-4 sm:px-8 py-8 lg:py-12" style="background:#F4F4F4"><div class="mx-auto flex flex-col gap-5" style="max-width:820px" data-review></div></div>`,
  });
  const host = root.querySelector("[data-review]");

  // ---------------------------------------------------------------- derived
  const kind = () => st.target?.kind || "school";
  const indiv = () => isIndividual(st.sport);
  // Same keys and meaning for every sport; only individual-sport wording differs.
  const qs = () => (QUESTIONS[kind()] || QUESTIONS.school).map(([k, l]) => [k, indiv() && INDIVIDUAL_QUESTION[k] ? INDIVIDUAL_QUESTION[k] : l]);
  const reasonsFor = (k) => (indiv() && INDIVIDUAL_REASONS[k]) || REASONS[k] || [[], []];
  const rels = () => RELATIONSHIPS[kind()] || RELATIONSHIPS.default;
  const facts = () => (FACTS[kind()] || FACTS.default).map(([k, l, o]) => (indiv() && INDIVIDUAL_FACTS[k] ? [k, ...INDIVIDUAL_FACTS[k]] : [k, l, o]));
  const programs = () => programsOf(st.target);
  const sportRequired = () => SPORT_REQUIRED.has(kind());
  const answered = () => qs().filter(([k]) => st.ratings[k] > 0);
  const overall = () => { const a = answered().map(([k]) => st.ratings[k]); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; };
  const anchor = (k, v) => (ANCHORS[k] || ANCHORS.default)[v - 1];
  /** The two questions we ask "why" about: highest and lowest answered score. */
  const focus = () => {
    const a = answered().map(([k, l]) => ({ k, l, v: st.ratings[k] }));
    if (!a.length) return [];
    const hi = a.reduce((m, x) => (x.v > m.v ? x : m), a[0]);
    const lo = a.reduce((m, x) => (x.v < m.v ? x : m), a[a.length - 1]);
    return hi.k === lo.k ? [hi] : [hi, lo];
  };
  const reasonCount = () => Object.values(st.reasons).reduce((n, arr) => n + arr.length, 0);
  const factCount = () => Object.keys(st.facts).length;
  const strength = () => {
    const parts = [
      ["Told us your connection and season", !!(st.relationship && st.season && st.duration), 20],
      ["Answered every question", answered().length + Object.keys(st.notSure).filter((k) => st.notSure[k]).length === qs().length && answered().length >= 4, 20],
      ["Picked reasons for your scores", reasonCount() >= 2, 20],
      [indiv() ? "Added facts (event entries, cost, hours…)" : "Added facts (playing time, cost, hours…)", factCount() >= 2, 15],
      ["Wrote a specific example", st.text.trim().length >= 80, 25],
    ];
    const score = parts.reduce((n, [, ok, w]) => n + (ok ? w : 0), 0);
    return { score, parts, label: score >= 80 ? "Insightful" : score >= 50 ? "Helpful" : "Basic" };
  };
  const weight = () => RELATIONSHIP_WEIGHT[st.relationship] ?? 1;

  // ---------------------------------------------------------------- pieces
  const chip = (label, on, attrs) => `<button type="button" ${attrs} aria-pressed="${on}" class="rounded-full border px-3 py-1.5 text-sm transition-colors ${on ? "border-[#10B772] bg-green-50 text-[#0F1217]" : "border-zinc-300 bg-white text-zinc-600 hover:border-zinc-400"}">${on ? "✓ " : ""}${esc(label)}</button>`;
  const stars = (k, v, size = 34) => `<div class="flex items-center gap-1" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${k}:${n}" role="radio" aria-checked="${v === n}" aria-label="${n} star${n > 1 ? "s" : ""}: ${esc(anchor(k, n))}" title="${esc(anchor(k, n))}" class="leading-none transition-transform hover:scale-110" style="font-size:${size}px;color:${n <= v ? STAR : "#D4D4D8"}">★</button>`).join("")}</div>`;
  const staticStars = (v, size = 18) => `<span class="inline-flex" aria-label="${v.toFixed(1)} out of 5">${[1, 2, 3, 4, 5].map((n) => `<span style="font-size:${size}px;color:${n <= Math.round(v) ? STAR : "#D4D4D8"}">★</span>`).join("")}</span>`;
  const targetCard = (canChange) => `<div class="flex items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-4"><span class="h-12 w-12 shrink-0 rounded-full bg-[image:var(--primary-gradient)] flex items-center justify-center"><img src="${asset("/icon/schoolIcon.png")}" alt="" class="h-6 w-6 object-contain"></span><div class="flex min-w-0 flex-1 flex-col"><span class="font-semibold uppercase tracking-wide text-[#0F1217] truncate">${esc(st.target.name)}</span><span class="text-sm text-zinc-500">${esc(st.target.meta)}${st.sport && !st.target.sport ? ` · <strong class="text-[#0F1217]">${esc(st.sport)} program</strong>` : ""}</span></div>${canChange ? `<button type="button" data-action="change-target" aria-label="Change what you're reviewing" class="text-zinc-400 hover:text-zinc-700">${icons.x(20)}</button>` : ""}</div>`;
  const err = (k) => (st.errors[k] ? `<div class="text-sm text-red-500">${esc(st.errors[k])}</div>` : "");
  const stepper = () => `<ol class="flex flex-wrap items-center gap-2" aria-label="Review steps">${STEPS.map((t, i) => { const x = i < st.step ? "done" : i === st.step ? "current" : "todo"; const cls = x === "current" ? "bg-[image:var(--primary-gradient)] text-black" : x === "done" ? "bg-white text-[#10B772] border border-[#10B772]" : "bg-white text-zinc-500 border border-zinc-200"; return `<li class="flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ${cls}" ${x === "current" ? 'aria-current="step"' : ""}><span class="flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold">${x === "done" ? icons.check(14) : i + 1}</span>${t}</li>`; }).join("")}</ol>`;
  const meter = () => {
    const m = strength();
    const tone = m.label === "Insightful" ? "#10B772" : m.label === "Helpful" ? "#F7931E" : "#A1A1AA";
    return `<div class="rounded-2xl border border-zinc-200 bg-white p-4 flex flex-col gap-2" data-meter><div class="flex items-center justify-between"><span class="text-sm font-semibold text-[#0F1217]">Review strength</span><span class="text-sm font-bold" style="color:${tone}">${m.label}</span></div><div class="h-2 rounded-full bg-zinc-100 overflow-hidden"><div class="h-full rounded-full" style="width:${m.score}%;background:${tone}"></div></div><ul class="flex flex-col gap-1">${m.parts.map(([l, ok]) => `<li class="flex items-center gap-2 text-xs ${ok ? "text-[#0E8C53]" : "text-zinc-500"}">${ok ? icons.check(13) : '<span class="inline-block w-3 h-3 rounded-full border border-zinc-300"></span>'}${esc(l)}</li>`).join("")}</ul></div>`;
  };

  // ---------------------------------------------------------------- views
  const viewPick = () => {
    const q = st.q.trim().toLowerCase();
    const hits = TARGETS.filter((t) => !q || `${t.name} ${t.meta}`.toLowerCase().includes(q)).slice(0, 8);
    return `<div class="flex flex-col gap-2"><a href="#/reviews" class="inline-flex w-fit items-center gap-1 text-sm font-semibold text-zinc-600">${icons.chevronLeft(18)} Back to reviews</a><h1 class="text-3xl lg:text-4xl font-bold text-[#0F1217]">Share Your Experience</h1><div class="text-zinc-500">Honest, specific reviews help athletes and families choose. It takes about 2 minutes.</div></div><section class="site-ob flex flex-col gap-4 rounded-2xl bg-white p-5 sm:p-8 shadow-md"><label for="rv-q" class="text-sm font-bold">Who are you reviewing?</label><div class="relative"><span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400">${icons.search(18)}</span><input id="rv-q" type="text" autocomplete="off" placeholder="Search a school, club, coach, agent or tournament" value="${esc(st.q)}" style="padding-left:44px"></div><div class="flex flex-col gap-2" data-hits>${hits.map((t) => `<button type="button" data-target="${t.id}" class="flex items-center gap-3 rounded-xl border border-zinc-200 p-3 text-left hover:border-[#10B772] hover:bg-green-50"><span class="h-9 w-9 shrink-0 rounded-full bg-[#F4F4F4] flex items-center justify-center"><img src="${asset("/icon/schoolIcon.png")}" alt="" class="h-5 w-5"></span><span class="flex flex-col"><span class="text-sm font-semibold text-[#0F1217]">${esc(t.name)}</span><span class="text-xs text-zinc-500">${esc(t.meta)}</span></span></button>`).join("") || `<div class="text-sm text-zinc-500">No matches.</div>`}</div></section>`;
  };

  const viewConnection = () => `<h2 class="text-2xl font-bold">How do you know them?</h2><div class="mt-1 text-sm text-zinc-500">This shows readers where your review comes from. Reviews from people on the roster count the most.</div><div class="mt-5">${targetCard(true)}</div><div class="mt-6 flex flex-col gap-6">${sportBlock()}<div class="flex flex-col gap-2"><span class="text-sm font-bold">Your connection<span class="text-red-500 ml-1">*</span></span><div class="flex flex-wrap gap-2">${rels().map(([k, l]) => chip(l, st.relationship === k, `data-rel="${k}"`)).join("")}</div>${err("relationship")}</div><div class="flex flex-col gap-2"><span class="text-sm font-bold">Most recent season<span class="text-red-500 ml-1">*</span></span><div class="flex flex-wrap gap-2">${SEASONS.map((y) => chip(y, st.season === y, `data-season="${esc(y)}"`)).join("")}</div>${err("season")}</div><div class="flex flex-col gap-2"><span class="text-sm font-bold">How long<span class="text-red-500 ml-1">*</span></span><div class="flex flex-wrap gap-2">${DURATIONS.map((d) => chip(d, st.duration === d, `data-duration="${esc(d)}"`)).join("")}</div>${err("duration")}</div></div>`;

  /** Which program: required for schools, colleges and clubs; fixed for a coach. */
  function sportBlock() {
    const list = programs();
    if (kind() === "agent") return "";
    if (st.target?.sport) return `<div class="flex items-center gap-2 text-sm text-zinc-600"><span class="font-bold text-[#0F1217]">Sport</span><span class="rounded-full border border-zinc-200 bg-[#FAFAFA] px-3 py-1">${esc(st.target.sport)}</span></div>`;
    const req = sportRequired();
    const others = sports.filter((sp) => !list.includes(sp));
    const label = req ? "Which sport program are you reviewing?" : "Sport";
    const hint = req ? `<div class="text-xs text-zinc-500">Each program is rated on its own, so a great basketball program and a weak soccer one don't blur together.</div>` : "";
    return `<div class="flex flex-col gap-2"><span class="text-sm font-bold">${label}${req ? '<span class="text-red-500 ml-1">*</span>' : ' <em class="ob-optional" style="font-style:normal;font-weight:400;color:#a1a1aa">(optional)</em>'}</span>${hint}<div class="flex flex-wrap gap-2">${list.map((sp) => chip(sp, st.sport === sp && !st.otherSport, `data-sport="${esc(sp)}"`)).join("")}${others.length ? `<button type="button" data-other-sport aria-pressed="${st.otherSport}" class="rounded-full border border-dashed px-3 py-1.5 text-sm ${st.otherSport ? "border-[#10B772] text-[#0F1217]" : "border-zinc-300 text-zinc-500 hover:border-zinc-400"}">Another sport…</button>` : ""}</div>${st.otherSport ? `<div class="ob-field" style="max-width:320px"><label for="rv-sport">Sport not listed for ${esc(st.target.name)}</label><select id="rv-sport" name="sport"><option value="">Select a sport</option>${others.map((sp) => `<option ${sp === st.sport ? "selected" : ""}>${esc(sp)}</option>`).join("")}</select></div>` : ""}${err("sport")}</div>`;
  }

  const viewRate = () => `<h2 class="text-2xl font-bold">Rate your experience</h2><div class="mt-1 text-sm text-zinc-500">Tap a star. Each one has a meaning, so a 3 means the same to everyone. Choose “Not sure” if you didn't see it yourself.</div><div class="mt-6 flex flex-col divide-y divide-zinc-100">${qs().map(([k, l]) => { const v = st.ratings[k] || 0; const ns = !!st.notSure[k]; return `<div class="py-4 flex flex-col gap-2" data-q="${k}"><span class="font-semibold text-[#0F1217]">${esc(l)}</span><div class="flex flex-wrap items-center gap-x-4 gap-y-2">${stars(k, ns ? 0 : v)}<span class="text-sm font-semibold ${v && !ns ? "text-[#B7791F]" : "text-zinc-400"}" style="min-width:150px">${ns ? "Not sure" : v ? esc(anchor(k, v)) : "Tap to rate"}</span><button type="button" data-notsure="${k}" aria-pressed="${ns}" class="rounded-full border px-3 py-1 text-xs ${ns ? "border-zinc-500 bg-zinc-100 text-zinc-700" : "border-zinc-300 text-zinc-500 hover:border-zinc-400"}">Not sure</button></div></div>`; }).join("")}</div>${err("ratings")}${st.nudge ? `<div class="mt-4 flex flex-col gap-3 rounded-xl border border-[#F6D58E] bg-[#FFF7E6] p-4" role="status"><div class="text-sm text-[#0F1217]">${esc(st.nudge.text)}</div><div class="flex flex-wrap gap-2">${outlineButton(st.nudge.ok, { action: "nudge-ok" })}<button type="button" data-action="nudge-fix" class="text-sm text-zinc-600 underline">${esc(st.nudge.fix)}</button></div></div>` : ""}`;

  const viewWhy = () => {
    const f = focus();
    const block = ({ k, l, v }) => {
      const [pos, neg] = reasonsFor(k);
      const list = v >= 4 ? pos : v <= 2 ? neg : [...pos.slice(0, 3), ...neg.slice(0, 3)];
      const picked = st.reasons[k] || [];
      return `<div class="flex flex-col gap-2"><span class="text-sm font-bold">You gave “${esc(l)}” ${v} star${v > 1 ? "s" : ""}. What made it ${v >= 4 ? "great" : v <= 2 ? "poor" : "a " + v}?</span><div class="flex flex-wrap gap-2">${list.map((r) => chip(r, picked.includes(r), `data-reason="${k}|${esc(r)}"`)).join("")}</div></div>`;
    };
    return `<h2 class="text-2xl font-bold">Tell us why</h2><div class="mt-1 text-sm text-zinc-500">A few taps turn your stars into something families can act on.</div><div class="mt-6 flex flex-col gap-6">${f.map(block).join("")}${err("reasons")}<div class="flex flex-col gap-4 rounded-2xl bg-[#FAFAFA] p-4"><span class="text-sm font-bold">Quick facts <em class="ob-optional" style="font-style:normal;font-weight:400;color:#a1a1aa">(optional, shown as numbers on the profile)</em></span>${facts().map(([k, l, opts]) => `<div class="flex flex-col gap-2"><span class="text-sm text-[#0F1217]">${esc(l)}</span><div class="flex flex-wrap gap-2">${opts.map((o) => chip(o, st.facts[k] === o, `data-fact="${k}|${esc(o)}"`)).join("")}</div></div>`).join("")}</div><div class="ob-field"><label for="rv-text">${esc(promptFor(kind(), st.ratings))} <em class="ob-optional">(optional)</em></label><textarea id="rv-text" name="text" rows="4" maxlength="1500" placeholder="Share a specific moment, decision or result you saw." class="w-full rounded-lg border border-zinc-300 px-4 py-2 text-base">${esc(st.text)}</textarea><small class="ob-hint" data-count>${st.text.trim().length < 80 ? `${80 - Math.min(80, st.text.trim().length)} more characters makes this an Insightful review` : "Great detail. Thank you!"}</small></div>${meter()}</div>`;
  };

  const viewReview = () => {
    const m = strength();
    const relLabel = (rels().find(([k]) => k === st.relationship) || [])[1] || "";
    const tags = Object.values(st.reasons).flat();
    const factRows = facts().filter(([k]) => st.facts[k]).map(([k, l]) => `<span class="rounded-lg bg-[#F4F4F4] px-2.5 py-1 text-xs text-zinc-700">${esc(l.split(" (")[0])}: <strong>${esc(st.facts[k])}</strong></span>`).join("");
    const author = st.showName ? getSession().fullName || "You" : "Anonymous";
    return `<h2 class="text-2xl font-bold">Review and submit</h2><div class="mt-5 grid gap-4 lg:grid-cols-[1fr_auto]"><div class="flex flex-col gap-4"><div class="rounded-2xl border border-zinc-200 bg-[#FAFAFA] p-4"><span class="text-sm font-semibold text-zinc-600">Your overall rating</span><div class="mt-1 flex items-center gap-3">${staticStars(overall(), 28)}<span class="text-2xl font-bold">${overall().toFixed(1)}</span></div><span class="text-sm text-zinc-500">Average of your ${answered().length} answered question${answered().length === 1 ? "" : "s"}</span></div><div class="flex flex-col gap-1"><span class="text-xs font-bold uppercase tracking-wider text-zinc-400">How it will appear</span><article class="rounded-2xl border border-zinc-200 bg-white p-5 flex flex-col gap-3"><div class="flex flex-wrap items-center gap-2"><span class="font-semibold text-[#0F1217]">${esc(author)}</span><span class="rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-[11px] font-bold uppercase text-[#0E8C53]">${esc(relLabel)}</span></div><div class="flex items-center gap-2">${staticStars(overall())}<span class="text-xs text-zinc-500">${esc(st.season)} season · ${esc(st.duration)}${st.sport ? ` · ${esc(st.sport)}` : ""}</span></div>${tags.length ? `<div class="flex flex-wrap gap-1.5">${tags.map((t) => `<span class="rounded-full bg-[#F4F4F4] px-2.5 py-1 text-xs text-zinc-700">${esc(t)}</span>`).join("")}</div>` : ""}${st.text.trim() ? `<div class="text-sm text-zinc-700">${esc(st.text.trim())}</div>` : ""}${factRows ? `<div class="flex flex-wrap gap-1.5">${factRows}</div>` : ""}</article></div></div><div style="min-width:260px">${meter()}${weight() < 1 ? `<div class="mt-3 rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-500">Reviews from ${esc(relLabel.toLowerCase())} are shown in full but count ${Math.round(weight() * 100)}% toward the program's score.</div>` : ""}</div></div><div class="mt-6 flex flex-col gap-3"><label class="flex items-start gap-3 text-sm text-zinc-700"><input type="checkbox" name="showName" ${st.showName ? "checked" : ""} style="accent-color:#10B772;margin-top:3px"> Display my name on this review</label><label class="flex items-start gap-3 text-sm text-zinc-700"><input type="checkbox" name="honest" ${st.honest ? "checked" : ""} style="accent-color:#10B772;margin-top:3px"> <span>I confirm this review is honest and based on my own experience. <a href="#/terms" class="text-[#10B772] underline">Read our Review Guidelines.</a></span></label>${err("honest")}</div>`;
  };

  const viewDone = () => {
    const r = st.done;
    return `<div class="flex flex-col items-center gap-4 rounded-2xl bg-white p-8 sm:p-12 text-center shadow-md"><span class="flex h-16 w-16 items-center justify-center rounded-full bg-green-50 text-[#10B772]">${icons.checkCircle(34, "")}</span><h1 class="text-2xl sm:text-3xl font-bold text-[#0F1217]">Thanks for your ${r.strength.toLowerCase()} review</h1><div class="max-w-[560px] text-zinc-500">${r.strength === "Insightful" ? "Specific reviews like yours are what families look for first. It's now near the top of " : "Your review is now live on "}${esc(r.targetName)}'s profile.${r.weight < 1 ? ` It counts ${Math.round(r.weight * 100)}% toward the score because of your connection.` : ""}</div><div class="mt-2 flex flex-wrap items-center justify-center gap-3">${primaryButton("Back to Home", { type: "button", action: "home", className: "" })}${outlineButton("Write another review", { action: "again" })}</div></div>`;
  };

  // ---------------------------------------------------------------- draw / wire
  const draw = () => {
    if (st.done) { host.innerHTML = viewDone(); return wire(); }
    if (st.step < 0) { host.innerHTML = viewPick(); return wire(); }
    const body = [viewConnection, viewRate, viewWhy, viewReview][st.step]();
    const last = st.step === STEPS.length - 1;
    host.innerHTML = `<div class="flex flex-col gap-2"><button type="button" data-action="${st.step === 0 && !pre ? "pick" : "back"}" class="inline-flex w-fit items-center gap-1 text-sm font-semibold text-zinc-600">${icons.chevronLeft(18)} ${st.step === 0 ? "Back" : `Back to ${STEPS[st.step - 1].toLowerCase()}`}</button><h1 class="text-3xl lg:text-4xl font-bold text-[#0F1217]">Leave a Review</h1></div>${stepper()}<form class="site-ob w-full rounded-2xl bg-white p-5 sm:p-8 shadow-md" novalidate>${body}<div class="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-6"><span class="text-xs text-zinc-400">Step ${st.step + 1} of ${STEPS.length} · about ${[2, 1, 1, 0][st.step] || "under 1"} min left</span>${primaryButton(last ? "Submit review" : "Next", { loading: st.loading, className: "" })}</div></form>`;
    if (st.step === 1 && !st.rateStarted) st.rateStarted = Date.now();
    wire();
  };

  const rerender = (keepScroll = true) => { const y = window.scrollY; draw(); if (keepScroll) window.scrollTo(0, y); };

  const wire = () => {
    const on = (attr, fn) => host.querySelectorAll(`[${attr}]`).forEach((b) => b.addEventListener("click", () => fn(b.getAttribute(attr), b)));
    on("data-action", (a) => {
      if (a === "home") return ctx.navigate("/");
      if (a === "again") { Object.assign(st, { done: null, step: -1, target: null, relationship: "", season: "", duration: "", ratings: {}, notSure: {}, reasons: {}, facts: {}, text: "", honest: false, showName: false, nudge: null, nudgeOk: {}, rateStarted: 0 }); return draw(); }
      if (a === "pick" || a === "change-target") { st.step = -1; st.errors = {}; return draw(); }
      if (a === "back") { st.step -= 1; st.errors = {}; st.nudge = null; return draw(); }
      if (a === "nudge-ok") { st.nudgeOk[st.nudge.id] = true; st.nudge = null; return next(); }
      if (a === "nudge-fix") { st.nudge = null; return rerender(); }
    });
    if (st.done) return;
    if (st.step < 0) {
      const q = host.querySelector("#rv-q");
      q.addEventListener("input", () => { st.q = q.value; const tmp = document.createElement("div"); tmp.innerHTML = viewPick(); host.querySelector("[data-hits]").replaceWith(tmp.querySelector("[data-hits]")); host.querySelectorAll("[data-target]").forEach((b) => (b.onclick = () => pick(b.dataset.target))); });
      host.querySelectorAll("[data-target]").forEach((b) => (b.onclick = () => pick(b.dataset.target)));
      q.focus({ preventScroll: true });
      return;
    }
    on("data-rel", (v) => { st.relationship = v; delete st.errors.relationship; rerender(); });
    on("data-season", (v) => { st.season = v; delete st.errors.season; rerender(); });
    on("data-duration", (v) => { st.duration = v; delete st.errors.duration; rerender(); });
    const setSport = (v) => { if (v !== st.sport) { st.reasons = {}; st.facts = {}; } st.sport = v; delete st.errors.sport; rerender(); };
    on("data-sport", (v) => { st.otherSport = false; setSport(st.sport === v && !sportRequired() ? "" : v); });
    on("data-other-sport", () => { st.otherSport = true; st.sport = ""; rerender(); });
    host.querySelector("[name=sport]")?.addEventListener("change", (e) => setSport(e.target.value));
    on("data-star", (v) => { const [k, n] = v.split(":"); st.ratings[k] = +n; st.notSure[k] = false; st.nudge = null; delete st.errors.ratings; rerender(); });
    on("data-notsure", (k) => { st.notSure[k] = !st.notSure[k]; if (st.notSure[k]) delete st.ratings[k]; st.nudge = null; rerender(); });
    on("data-reason", (v) => { const [k, r] = v.split("|"); const cur = st.reasons[k] || []; st.reasons[k] = cur.includes(r) ? cur.filter((x) => x !== r) : [...cur, r]; delete st.errors.reasons; rerender(); });
    on("data-fact", (v) => { const [k, o] = v.split("|"); if (st.facts[k] === o) delete st.facts[k]; else st.facts[k] = o; rerender(); });
    const ta = host.querySelector("[name=text]");
    ta?.addEventListener("input", () => {
      st.text = ta.value;
      const n = st.text.trim().length;
      host.querySelector("[data-count]").textContent = n < 80 ? `${80 - n} more characters makes this an Insightful review` : "Great detail. Thank you!";
      const tmp = document.createElement("div"); tmp.innerHTML = meter(); host.querySelector("[data-meter]").replaceWith(tmp.firstElementChild);
    });
    host.querySelector("[name=showName]")?.addEventListener("change", (e) => { st.showName = e.target.checked; rerender(); });
    host.querySelector("[name=honest]")?.addEventListener("change", (e) => { st.honest = e.target.checked; delete st.errors.honest; });
    host.querySelector("form").onsubmit = (e) => { e.preventDefault(); next(); };
  };

  const pick = (id) => { st.target = TARGETS.find((t) => t.id === id); st.sport = defaultSport(st.target); st.otherSport = false; st.ratings = {}; st.notSure = {}; st.reasons = {}; st.facts = {}; st.relationship = ""; st.step = 0; draw(); window.scrollTo(0, 0); };

  /** Soft quality checks on the ratings step. Returns a nudge or null. */
  const qualityNudge = () => {
    const vals = answered().map(([k]) => st.ratings[k]);
    const rec = st.ratings.recommend;
    const others = answered().filter(([k]) => k !== "recommend").map(([k]) => st.ratings[k]);
    const avgOthers = others.length ? others.reduce((a, b) => a + b, 0) / others.length : 0;
    if (!st.nudgeOk.rush && Date.now() - st.rateStarted < 8000) return { id: "rush", text: "That was quick! Take a second to check each rating matches what you actually experienced.", ok: "Looks right", fix: "Let me check" };
    if (!st.nudgeOk.same && vals.length >= 5 && new Set(vals).size === 1) return { id: "same", text: `You gave every question ${vals[0]} star${vals[0] > 1 ? "s" : ""}. If that's accurate, great. Reviews with some variation tend to help families more.`, ok: "Yes, that's accurate", fix: "Let me adjust" };
    if (!st.nudgeOk.mixed && rec && others.length >= 3 && ((rec >= 4 && avgOthers <= 2) || (rec <= 2 && avgOthers >= 4))) return { id: "mixed", text: rec >= 4 ? "You'd recommend them, but rated the rest low. Is that right?" : "You rated them well, but wouldn't recommend them. Is that right? You can explain why on the next step.", ok: "Yes, that's right", fix: "Let me adjust" };
    return null;
  };

  async function next() {
    const e = {};
    if (st.step === 0) {
      if (sportRequired() && !st.sport) e.sport = "Choose which sport program you're reviewing.";
      if (!st.relationship) e.relationship = "Choose how you know them.";
      if (!st.season) e.season = "Choose a season.";
      if (!st.duration) e.duration = "Choose how long.";
    }
    if (st.step === 1) {
      const unanswered = qs().filter(([k]) => !st.ratings[k] && !st.notSure[k]).length;
      if (unanswered) e.ratings = `Rate or mark “Not sure” for ${unanswered} more question${unanswered > 1 ? "s" : ""}.`;
      else if (answered().length < 3) e.ratings = "Rate at least 3 questions so your review can be scored.";
      if (!Object.keys(e).length) { const n = qualityNudge(); if (n) { st.nudge = n; return rerender(); } }
    }
    if (st.step === 2 && reasonCount() < 1) e.reasons = "Pick at least one reason for your scores.";
    if (st.step === 3 && !st.honest) e.honest = "Please confirm that your review is honest.";
    st.errors = e;
    if (Object.keys(e).length) { rerender(); host.querySelector(".text-red-500")?.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    if (st.step < STEPS.length - 1) { st.step += 1; draw(); window.scrollTo(0, 0); return; }
    st.loading = true; draw(); await sleep(700);
    const m = strength();
    const review = { id: `rv_${Date.now().toString(36)}`, at: new Date().toISOString(), targetId: st.target.id, targetName: st.target.name, kind: kind(), relationship: st.relationship, season: st.season, duration: st.duration, sport: st.sport, sportType: st.sport ? (indiv() ? "individual" : "team") : "", program: st.sport ? `${st.target.id}:${st.sport}` : st.target.id, ratings: st.ratings, notSure: Object.keys(st.notSure).filter((k) => st.notSure[k]), overall: +overall().toFixed(2), reasons: st.reasons, facts: st.facts, text: st.text.trim(), showName: st.showName, strength: m.label, strengthScore: m.score, weight: weight(), secondsOnRatings: Math.round((Date.now() - st.rateStarted) / 1000), nudgesConfirmed: Object.keys(st.nudgeOk) };
    try { localStorage.setItem(KEY, JSON.stringify([review, ...savedReviews()])); } catch {}
    setSession({ reviewDone: true });
    st.loading = false; st.done = review; draw(); window.scrollTo(0, 0);
    toast.success("Thanks! Your review was posted.");
  }

  draw();
  return cleanup;
}
