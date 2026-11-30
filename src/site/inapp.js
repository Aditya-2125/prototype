// In-app additions to the live chinstrap.com Home, drawn in its own style:
// the profile-completion banner and the "leave a review" modal.
import { questCopy, questRoles } from "../onboarding.js";
import { getSession, setSession, firstName } from "./store.js";
import { esc, icons, primaryButton, outlineButton, toast } from "./ui.js";

/** Insert the Home banner at the top of Home's main content. */
export function mountHomeBanner(page, ctx) {
  const s = getSession();
  if (!s.loggedIn) return;
  const main = page.firstElementChild?.children[2];
  if (!main) return;
  const html = bannerHtml(s);
  if (!html) return;
  const wrap = document.createElement("div");
  wrap.className = "w-full max-w-[1920px] mx-auto px-4 sm:px-8 lg:px-32 2xl:px-40 pt-8 pb-2";
  wrap.innerHTML = html;
  // Sits right under the live hero so the first view of Home is unchanged.
  const hero = main.firstElementChild;
  if (hero) hero.after(wrap); else main.prepend(wrap);
  wrap.querySelector("[data-go=profile]")?.addEventListener("click", () => ctx.navigate("/profile-setup"));
  wrap.querySelector("[data-go=claim]")?.addEventListener("click", () => ctx.navigate("/organizations/claim"));
  wrap.querySelector("[data-go=review]")?.addEventListener("click", () => openReviewModal(ctx, () => { wrap.remove(); mountHomeBanner(page, ctx); }));
  wrap.querySelector("[data-go=insight]")?.addEventListener("click", () => toast.info("Your free Insight Athlete® credit is ready in the Chinstrap app."));
  wrap.querySelector("[data-go=dismiss]")?.addEventListener("click", () => { setSession({ questDismissed: true }); wrap.remove(); });
}

const card = (inner, extra = "") =>
  `<section class="relative overflow-hidden rounded-3xl p-px bg-[image:var(--primary-border)] ${extra}"><div class="relative rounded-3xl bg-[#0F1217] text-white px-5 py-6 sm:px-8 sm:py-7">${inner}</div></section>`;
const closeBtn = `<button type="button" data-go="dismiss" aria-label="Hide" class="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20">${icons.x(16)}</button>`;

function bannerHtml(s) {
  if (s.questDismissed) return "";
  const name = firstName(s);
  // Organization accounts: claim or create the listing they represent.
  if (s.role === "organization") {
    const claim = (s.orgClaims || [])[0];
    if (claim && claim.status === "approved") return "";
    if (claim) return card(`${closeBtn}<div class="flex flex-col gap-2 pr-10"><span class="text-xs font-bold tracking-widest text-[#DBEF76]">${claim.kind === "create" ? "NEW LISTING" : "ORGANIZATION CLAIM"} · UNDER REVIEW</span><h2 class="text-2xl sm:text-3xl font-bold">${esc(claim.orgName)} is with our team.</h2><div class="text-white/70 max-w-[720px]">We'll email ${esc(claim.email || s.email)} as soon as it's approved, usually within 1–2 business days.</div><div class="mt-2">${outlineButton("View status", { className: "!border-white !text-white", action: "" }).replace("<button", '<button data-go="claim"')}</div></div>`);
    return card(`${closeBtn}<div class="flex flex-col gap-2 pr-10"><span class="text-xs font-bold tracking-widest text-[#DBEF76]">YOUR ORGANIZATION</span><h2 class="text-2xl sm:text-3xl font-bold">Claim your organization.</h2><div class="text-white/70 max-w-[720px]">Find your school, club or program to manage its profile and respond to reviews, or add it if it isn't listed yet.</div><div class="mt-2">${primaryButton("Claim or add your organization", { type: "button", className: "" }).replace("<button", '<button data-go="claim"')}</div></div>`);
  }
  // Athlete + Parent: the Insight quest (complete profile + one review → free credit).
  if (questRoles.has(s.role)) {
    const copy = questCopy[s.role];
    const done = Number(!!s.profileDone) + Number(!!s.reviewDone);
    const unlocked = done === 2;
    const status = unlocked ? "CREDIT UNLOCKED" : done === 1 ? "1 PLAY FROM YOUR FREE CREDIT" : "2 PLAYS TO YOUR FREE CREDIT";
    const play = (n, isDone, title, meta, go) => `<li class="flex items-center gap-3 rounded-2xl ${isDone ? "bg-white/5" : "bg-white/10"} px-4 py-3"><span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${isDone ? "bg-[#10B772] text-white" : "bg-[image:var(--primary-gradient)] text-black font-bold"}">${isDone ? icons.check(16) : n}</span><span class="flex min-w-0 flex-1 flex-col"><strong class="text-sm">${title}</strong><small class="text-xs text-white/60">${isDone ? "Done" : meta}</small></span>${isDone ? "" : `<button type="button" data-go="${go}" class="shrink-0 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-black hover:bg-[#DBEF76]">${n === 1 ? "Start" : "Write"} →</button>`}</li>`;
    return card(`${closeBtn}<div class="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center"><div class="flex flex-col gap-3 pr-10 lg:pr-0"><span class="text-xs font-bold tracking-widest text-[#DBEF76]">⚡ ${copy.eyebrow} · ${status}</span><h2 class="text-2xl sm:text-3xl font-bold">${unlocked ? "You earned it. Your free Insight Athlete credit is live." : esc(copy.headline)}</h2><div class="text-white/70 max-w-[720px]">${unlocked ? esc(copy.unlocked) : `${esc(copy.pitch)} <strong class="text-white">Complete your profile and leave one review to unlock a free Insight Athlete credit.</strong>`}</div>${unlocked ? `<div>${primaryButton("Run my free Insight report", { type: "button", className: "" }).replace("<button", '<button data-go="insight"')}</div>` : `<ol class="grid gap-2 sm:grid-cols-2">${play(1, s.profileDone, "Complete your profile", "~2 min · sport, school, team", "profile")}${play(2, s.reviewDone, "Leave one review", "~1 min · a coach, club or event you know", "review")}</ol>`}</div><div class="flex items-center gap-4 rounded-2xl bg-white/5 px-5 py-4 lg:flex-col lg:items-start" aria-label="${unlocked ? "Reward unlocked" : `${done} of 2 complete`}"><span class="text-4xl font-bold text-[#DBEF76]">${done}<span class="text-white/40">/</span>2</span><span class="flex flex-col"><strong class="text-sm">1 FREE</strong><small class="text-xs text-white/60">Insight Athlete® credit</small></span><span class="hidden lg:block h-1.5 w-40 rounded-full bg-white/10"><em class="block h-full rounded-full bg-[image:var(--primary-gradient)]" style="width:${done * 50}%"></em></span></div></div>`);
  }
  // Coach + Agent: plain nudge. TODO: give these roles their own incentive (do not reuse the Insight quest).
  if (s.profileDone) return "";
  return card(`${closeBtn}<div class="flex flex-col gap-2 pr-10 sm:flex-row sm:items-center sm:justify-between sm:gap-6"><div class="flex flex-col gap-1"><span class="text-xs font-bold tracking-widest text-[#DBEF76]">FINISH YOUR PROFILE</span><h2 class="text-xl sm:text-2xl font-bold">Add your organization, team and verification.</h2><div class="text-white/70">It takes about two minutes and helps athletes and families find you.</div></div><div class="shrink-0">${primaryButton("Finish your profile", { type: "button", className: "" }).replace("<button", '<button data-go="profile"')}</div></div>`);
}

// ---------------------------------------------------------------- review modal
const TARGETS = [
  ["Roman Catholic High School", "Organization · Philadelphia, PA"],
  ["Monsignor Bonner & Archbishop Prendergast HS", "Organization · Drexel Hill, PA"],
  ["acfamf", "Travel Team · PA"],
  ["Lincoln Park High School", "School · Chicago, IL"],
  ["Northstar Academy", "Club / academy · Chicago, IL"],
  ["Elite Sports Management", "Agency"],
  ["Keystone State Games", "Tournament · Harrisburg, PA"],
];

export function openReviewModal(ctx, onDone) {
  const st = { target: "", rating: 0, text: "", anonymous: true, errors: {} };
  const d = document.createElement("div");
  d.className = "fixed inset-0 flex items-center justify-center bg-black/50 px-4";
  d.style.zIndex = "130";
  document.body.appendChild(d);
  const close = () => d.remove();
  const draw = () => {
    d.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="rv-title" class="relative w-full rounded-2xl bg-white p-6 sm:p-8 shadow-xl" style="max-width:560px"><button type="button" data-close aria-label="Close" class="absolute right-4 top-4 text-zinc-400 hover:text-zinc-700">${icons.x(20)}</button><h2 id="rv-title" class="text-xl sm:text-2xl font-bold">Share Your Experience</h2><div class="mt-1 text-sm text-zinc-500">Honest, verified reviews help athletes and families decide.</div><form class="mt-5 flex flex-col gap-4" novalidate><div class="flex flex-col gap-1"><label class="text-sm font-bold" for="rv-target">What are you reviewing?<span class="text-red-500 ml-1">*</span></label><select id="rv-target" name="target" class="Input-module__7Y8ocG__field border rounded-lg py-1.5 px-4 ${st.errors.target ? "border-red-500" : "border-zinc-300"}"><option value="">Search a program, coach, agent or event</option>${TARGETS.map(([n, m]) => `<option value="${esc(n)}" ${st.target === n ? "selected" : ""}>${esc(n)} — ${esc(m)}</option>`).join("")}</select>${st.errors.target ? `<span class="text-sm text-red-500">${st.errors.target}</span>` : ""}</div><div class="flex flex-col gap-1"><span class="text-sm font-bold">Your rating<span class="text-red-500 ml-1">*</span></span><div class="flex gap-1" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" role="radio" aria-checked="${st.rating === n}" aria-label="${n} star${n > 1 ? "s" : ""}" class="text-3xl leading-none ${n <= st.rating ? "text-[#F7931E]" : "text-zinc-300"}">★</button>`).join("")}</div>${st.errors.rating ? `<span class="text-sm text-red-500">${st.errors.rating}</span>` : ""}</div><div class="flex flex-col gap-1"><label class="text-sm font-bold" for="rv-text">Your review<span class="text-red-500 ml-1">*</span></label><textarea id="rv-text" name="text" rows="4" placeholder="What should other athletes and families know?" class="border rounded-lg py-2 px-4 ${st.errors.text ? "border-red-500" : "border-zinc-300"} focus:border-green-500 outline-none">${esc(st.text)}</textarea>${st.errors.text ? `<span class="text-sm text-red-500">${st.errors.text}</span>` : `<span class="text-xs text-zinc-400">At least 30 characters.</span>`}</div><label class="flex items-center gap-2 text-sm text-zinc-600"><input type="checkbox" name="anonymous" ${st.anonymous ? "checked" : ""} style="accent-color:#10B772"> Post anonymously</label>${primaryButton("Post review", {})}</form></div>`;
    d.querySelector("[data-close]").onclick = close;
    d.onclick = (e) => { if (e.target === d) close(); };
    const f = d.querySelector("form");
    f.target.onchange = (e) => (st.target = e.target.value);
    f.text.oninput = (e) => (st.text = e.target.value);
    f.anonymous.onchange = (e) => (st.anonymous = e.target.checked);
    d.querySelectorAll("[data-star]").forEach((b) => (b.onclick = () => { st.rating = +b.dataset.star; draw(); }));
    f.onsubmit = (e) => {
      e.preventDefault();
      st.errors = {};
      if (!st.target) st.errors.target = "Choose what you're reviewing.";
      if (!st.rating) st.errors.rating = "Choose a rating.";
      if (st.text.trim().length < 30) st.errors.text = "Write at least 30 characters.";
      if (Object.keys(st.errors).length) return draw();
      setSession({ reviewDone: true });
      close();
      toast.success("Thanks! Your review was posted.");
      onDone?.();
    };
  };
  draw();
  d.querySelector("select")?.focus();
}
