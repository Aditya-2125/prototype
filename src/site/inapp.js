// In-app additions to the live chinstrap.com Home, drawn in its own style:
// the profile-completion banner and the "leave a review" modal.
import { questCopy, questRoles } from "../onboarding.js";
import { getSession, setSession, firstName } from "./store.js";
import { orgOwnedBy } from "../org-store.js";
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
  wrap.querySelector("[data-go=owner-onboarding]")?.addEventListener("click", () => ctx.navigate("/organizations/onboarding"));
  wrap.querySelector("[data-go=review]")?.addEventListener("click", () => openReviewModal(ctx));
  wrap.querySelector("[data-go=insight]")?.addEventListener("click", () => toast.info("Your free Insight Athlete® credit is ready in the Chinstrap app."));
  wrap.querySelector("[data-go=dismiss]")?.addEventListener("click", () => { setSession({ questDismissed: true }); wrap.remove(); });
}

const card = (inner, extra = "") =>
  `<section class="relative overflow-hidden rounded-3xl p-px bg-[image:var(--primary-border)] ${extra}"><div class="relative rounded-3xl bg-[#0F1217] text-white px-5 py-6 sm:px-8 sm:py-7">${inner}</div></section>`;
const closeBtn = `<button type="button" data-go="dismiss" aria-label="Hide" class="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20">${icons.x(16)}</button>`;

function bannerHtml(s) {
  if (s.questDismissed) return "";
  const name = firstName(s);
  // Organization owners (accounts created from a verified claim invite).
  const owned = orgOwnedBy(s.email);
  if (owned) {
    if (owned.status !== "invited") return "";
    return card(`${closeBtn}<div class="flex flex-col gap-2 pr-10"><span class="text-xs font-bold tracking-widest text-[#DBEF76]">VERIFIED OWNER · ONE STEP LEFT</span><h2 class="text-2xl sm:text-3xl font-bold">Finish setting up ${esc(owned.name)}.</h2><div class="text-white/70 max-w-[720px]">Update its profile, sports and teams to make it active on Chinstrap.</div><div class="mt-2">${primaryButton("Continue setup", { type: "button", className: "" }).replace("<button", '<button data-go="owner-onboarding"')}</div></div>`);
  }
  // Athlete + Parent: the Insight quest (complete profile + one review → free credit).
  if (questRoles.has(s.role)) {
    const copy = questCopy[s.role];
    const done = Number(!!s.profileDone) + Number(!!s.reviewDone);
    const unlocked = done === 2;
    const status = unlocked ? "CREDIT UNLOCKED" : done === 1 ? "1 PLAY FROM YOUR FREE CREDIT" : "2 PLAYS TO YOUR FREE CREDIT";
    const play = (n, isDone, title, meta, go) => `<li class="flex items-center gap-3 rounded-2xl ${isDone ? "bg-white/5" : "bg-white/10"} px-4 py-3"><span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${isDone ? "bg-[#10B772] text-white" : "bg-[image:var(--primary-gradient)] text-black font-bold"}">${isDone ? icons.check(16) : n}</span><span class="flex min-w-0 flex-1 flex-col"><strong class="text-sm">${title}</strong><small class="text-xs text-white/60">${isDone ? "Done" : meta}</small></span>${isDone ? "" : `<button type="button" data-go="${go}" class="shrink-0 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-black hover:bg-[#DBEF76]">${n === 1 ? "Start" : "Write"} →</button>`}</li>`;
    return card(`${closeBtn}<div class="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center"><div class="flex flex-col gap-3 pr-10 lg:pr-0"><span class="text-xs font-bold tracking-widest text-[#DBEF76]">⚡ ${copy.eyebrow} · ${status}</span><h2 class="text-2xl sm:text-3xl font-bold">${unlocked ? "You earned it. Your free Insight Athlete credit is live." : esc(copy.headline)}</h2><div class="text-white/70 max-w-[720px]">${unlocked ? esc(copy.unlocked) : `${esc(copy.pitch)} <strong class="text-white">Complete your profile and leave one review to unlock a free Insight Athlete credit.</strong>`}</div>${unlocked ? `<div>${primaryButton("Run my free Insight report", { type: "button", className: "" }).replace("<button", '<button data-go="insight"')}</div>` : `<ol class="grid gap-2 sm:grid-cols-2">${play(1, s.profileDone, "Complete your profile", "~2 min · sport, school, team", "profile")}${play(2, s.reviewDone, "Leave one review", "~2 min · a coach, club or event you know", "review")}</ol>`}</div><div class="flex items-center gap-4 rounded-2xl bg-white/5 px-5 py-4 lg:flex-col lg:items-start" aria-label="${unlocked ? "Reward unlocked" : `${done} of 2 complete`}"><span class="text-4xl font-bold text-[#DBEF76]">${done}<span class="text-white/40">/</span>2</span><span class="flex flex-col"><strong class="text-sm">1 FREE</strong><small class="text-xs text-white/60">Insight Athlete® credit</small></span><span class="hidden lg:block h-1.5 w-40 rounded-full bg-white/10"><em class="block h-full rounded-full bg-[image:var(--primary-gradient)]" style="width:${done * 50}%"></em></span></div></div>`);
  }
  // Coach + Agent: plain nudge. TODO: give these roles their own incentive (do not reuse the Insight quest).
  if (s.profileDone) return "";
  return card(`${closeBtn}<div class="flex flex-col gap-2 pr-10 sm:flex-row sm:items-center sm:justify-between sm:gap-6"><div class="flex flex-col gap-1"><span class="text-xs font-bold tracking-widest text-[#DBEF76]">FINISH YOUR PROFILE</span><h2 class="text-xl sm:text-2xl font-bold">Add your organization, team and verification.</h2><div class="text-white/70">It takes about two minutes and helps athletes and families find you.</div></div><div class="shrink-0">${primaryButton("Finish your profile", { type: "button", className: "" }).replace("<button", '<button data-go="profile"')}</div></div>`);
}

// The full review flow lives at #/reviews/write (review-flow.js).
export function openReviewModal(ctx) {
  ctx.navigate("/reviews/write");
}
