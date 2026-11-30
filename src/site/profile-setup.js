// In-app profile completion (#/profile-setup) for the chinstrap.com replica.
// Same persona steps, fields and validation as the web + mobile prototypes
// (src/onboarding.js "B"), shown inside chinstrap.com's own header and footer.
// Opened from the Home banner or the profile menu; never forced.
import "../onboarding-fields.css";
import "./site-onboarding.css";
import { profileFlow, personas, renderStep, validateStep, readValues, installOnboardingControls, syncConditional } from "../onboarding.js";
import { renderPublic } from "./public.js";
import { getSession, setSession } from "./store.js";
import { esc, icons, primaryButton, outlineButton, toast } from "./ui.js";

export async function renderProfileSetup(root, ctx) {
  const s = getSession();
  if (!s.loggedIn) {
    toast.info("Log in to finish your profile.");
    return ctx.navigate("/login?redirect=%2Fprofile-setup", { replace: true });
  }
  if (s.role === "organization") return ctx.navigate("/organizations/claim", { replace: true });
  const role = personas[s.role] ? s.role : "athlete";
  const steps = profileFlow(role);
  installOnboardingControls({ notify: (m) => toast.success(m), onLink: () => toast.success("Link request sent.") });

  let index = Math.min(s.profileStep || 0, steps.length - 1);
  let values = { fullName: s.fullName, ...(s.profileValues || {}) };

  const cleanup = await renderPublic(root, "home", { ...ctx, path: "/profile-setup" }, {
    main: `<div class="w-full px-4 sm:px-8 py-8 lg:py-12" style="background:#F4F4F4"><div class="mx-auto flex flex-col gap-5" style="max-width:820px" data-setup></div></div>`,
  });
  const host = root.querySelector("[data-setup]");

  const stepper = () => `<ol class="flex flex-wrap items-center gap-2" aria-label="Profile steps">${steps.map((st, i) => {
    const state = i < index ? "done" : i === index ? "current" : "todo";
    const cls = state === "current" ? "bg-[image:var(--primary-gradient)] text-black" : state === "done" ? "bg-white text-[#10B772] border border-[#10B772]" : "bg-white text-zinc-500 border border-zinc-200";
    return `<li class="flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ${cls}" ${state === "current" ? 'aria-current="step"' : ""}><span class="flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold ${state === "current" ? "bg-white/70" : ""}">${state === "done" ? icons.check(14) : i + 1}</span>${esc(st.title)}</li>`;
  }).join("")}</ol>`;

  const draw = () => {
    const step = steps[index];
    host.innerHTML = `<div class="flex flex-col gap-2"><a href="#/" class="inline-flex w-fit items-center gap-1 text-sm font-semibold text-zinc-600">${icons.chevronLeft(18)} Back to Home</a><h1 class="text-3xl lg:text-4xl font-bold text-[#0F1217]">Complete your profile</h1><div class="text-zinc-500">${esc(personas[role].label)} · Step ${index + 1} of ${steps.length}. You can stop anytime and pick up where you left off.</div></div>${stepper()}<form class="site-ob w-full rounded-2xl bg-white p-5 sm:p-8 shadow-md" novalidate>${renderStep(step, role, values, { prefix: "site", headingTag: "h2", gridClass: "site-ob-grid" })}<div class="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-6"><div>${index > 0 ? outlineButton("Back", { action: "back" }) : ""}</div><div class="flex flex-wrap items-center gap-3">${step.skippable ? `<button type="button" data-action="skip" class="text-sm text-zinc-500 underline hover:text-zinc-700">${esc(step.skippable)}</button>` : ""}${primaryButton(index === steps.length - 1 ? "Finish profile" : "Continue", { className: "min-w-[180px]" })}</div></div></form>`;
    const form = host.querySelector("form");
    syncConditional(form);
    form.querySelector("h2")?.focus({ preventScroll: true });
    const save = () => { values = { ...values, ...readValues(form) }; setSession({ profileValues: values, profileStep: index }); };
    form.addEventListener("input", save);
    form.addEventListener("change", save);
    form.querySelector("[data-action=back]")?.addEventListener("click", () => { save(); index -= 1; setSession({ profileStep: index }); draw(); window.scrollTo(0, 0); });
    form.querySelector("[data-action=skip]")?.addEventListener("click", () => advance(form, true));
    form.onsubmit = (e) => { e.preventDefault(); advance(form, false); };
  };

  const advance = (form, skipped) => {
    if (!skipped && !validateStep(form, steps[index], role)) return;
    values = { ...values, ...readValues(form) };
    if (index < steps.length - 1) {
      index += 1;
      setSession({ profileValues: values, profileStep: index });
      draw();
      window.scrollTo(0, 0);
      return;
    }
    setSession({ profileValues: values, profileStep: 0, profileDone: true, fullName: values.fullName || getSession().fullName });
    toast.success("Your profile is complete.");
    ctx.navigate("/");
  };

  draw();
  return cleanup;
}
