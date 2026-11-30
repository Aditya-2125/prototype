// /signup/role/agent — port of src/app/(auth)/signup/role/agent/page.jsx.
// Three steps: agency basics → business details → verification (agency work
// email AND business document, or "Verify later"). Simulated; uploads keep
// metadata only.
import { esc, icons, input, primaryButton, authShell, sleep } from "../ui.js";
import { getSession, setSession, saveRoleData } from "../store.js";
import { authStepper, customSelect, locationInput, fileUploader, claimPendingBanner, bindControls } from "./controls.js";
import { sportsList, serviceTypeList, isGenericEmailDomain } from "./data.js";

const ROLE = "agent";
const steps = [
  { step: 1, title: "Let’s get you started" },
  { step: 2, title: "Business details" },
  { step: 3, title: "Verify your account" },
];

const locationText = (loc) =>
  typeof loc === "string" ? loc : loc?.address || loc?.formattedAddress || loc?.label || "";

const minusIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-minus text-zinc-500" aria-hidden="true"><path d="M5 12h14"></path></svg>`;

const validate = {
  1: (d) => {
    const e = {};
    if (!d.company.trim()) e.company = "Agency/Company name is required.";
    if (!locationText(d.location).trim()) e.location = "Location is required.";
    if (d.experience < 1) e.experience = "Experience must be 1 or higher.";
    return e;
  },
  2: (d) => {
    const e = {};
    if (!String(d.serviceType || "").trim()) e.serviceType = "Select a service type.";
    if (!d.region.trim()) e.region = "Region is required.";
    return e;
  },
  3: (d) => {
    const e = {};
    if (!d.workEmail?.trim()) e.workEmail = "Agency work email is required.";
    if (!d.businessProof) e.businessProof = "Upload your business registration document.";
    return e;
  },
};

export function render(root, ctx) {
  const s = getSession();
  if (s.role && s.role !== ROLE) {
    ctx.navigate(`/signup/role/${s.role}`, { replace: true });
    return;
  }
  const hasPendingClaim = !!s.claimedProfile && (!s.claimedProfile.role || s.claimedProfile.role === ROLE);
  if (s.signupCompleted && !hasPendingClaim) {
    ctx.navigate("/", { replace: true });
    return;
  }
  const saved = s.roleData?.[ROLE] || {};
  const claimed = s.claimedProfile?.roleProfile || null;
  if (!s.role) setSession({ role: ROLE });

  const st = {
    step: s.signupCompleted && hasPendingClaim ? 3 : Math.min(Math.max(s.role === ROLE ? s.roleStep || 1 : 1, 1), 3),
    loading: false,
    initialLoading: true,
    hasPendingClaim,
    verificationStatus: saved.verificationStatus || null,
    rejectionReason: saved.rejectionReason || null,
    // Resume hydration mirrors the source: claimed profile wins for
    // company/location/sports; experience falls back to 0.
    v: {
      avatar: saved.avatar || null,
      company: claimed?.company || saved.company || "",
      experience: saved.experience || 0,
      location: claimed?.location || saved.location || "",
      serviceType: saved.serviceType || "",
      sports: claimed?.sports || saved.sports || [],
      region: saved.region || "",
      businessProof: saved.businessProof || null,
      workEmail: saved.workEmail || "",
    },
    errors: {},
  };

  root.innerHTML = authShell("");
  const card = root.querySelector("#auth-card");
  let unbind = null;
  const persist = () => saveRoleData(ROLE, st.v, st.step);

  const update = (field, value) => {
    st.v[field] = value;
    let had = false;
    if (st.errors[field]) { st.errors[field] = null; had = true; }
    persist();
    return had;
  };

  const step1 = () => {
    const e = st.errors;
    return `<form class="flex flex-col gap-3" novalidate><div class="flex flex-col gap-3 overflow-y-auto max-h-[50vh] pb-2 scrollbar-hidden"><div>${fileUploader({ name: "avatar", value: st.v.avatar })}</div>${input({ name: "company", label: "Agency/Company", placeholder: "Enter agency or company name", value: st.v.company, error: e.company })}<div><label class="text-sm font-bold">Experience (years)*</label><div class="flex justify-between items-center border rounded-lg ${e.experience ? "border-red-500 bg-red-50" : "border-zinc-300"} py-1.5 px-3"><button type="button" data-action="exp-dec" aria-label="Decrease">${minusIcon}</button><input class="w-10 text-center focus-visible:outline-0" value="${esc(st.v.experience)}" readonly aria-label="Experience (years)"><button type="button" data-action="exp-inc" aria-label="Increase">${icons.plus(18, "text-zinc-500")}</button></div>${e.experience ? `<span class="text-red-500 text-sm">${esc(e.experience)}</span>` : ""}</div>${locationInput({ name: "location", label: "Location", required: true, placeholder: "City, State, Country", value: st.v.location, error: e.location })}</div>${primaryButton("Continue", { className: "w-full mt-2", loading: st.loading })}</form>`;
  };

  const step2 = () => {
    const e = st.errors;
    return `<form class="flex flex-col gap-3" novalidate><div class="flex flex-col gap-3 overflow-y-auto max-h-[50vh] pb-2 scrollbar-hidden">${customSelect({ name: "serviceType", label: "Service Type", options: serviceTypeList, placeholder: "e.g. NIL Deals, Sponsorships...", value: st.v.serviceType, error: e.serviceType })}${customSelect({ name: "sports", label: "Sport", options: sportsList, placeholder: "Select Sport", multiple: true, multiSelect: true, value: st.v.sports, error: e.sports })}${input({ name: "region", label: "Region of Operation", placeholder: "e.g. USA – Midwest, Europe – UK", value: st.v.region, error: e.region })}</div>${primaryButton("Continue", { className: "w-full mt-2", loading: st.loading })}</form>`;
  };

  const step3 = () => {
    const e = st.errors;
    return `<form class="flex flex-col gap-3" novalidate>${claimPendingBanner({ hasPendingClaim: st.hasPendingClaim, verificationStatus: st.verificationStatus, rejectionReason: st.rejectionReason })}<p class="text-zinc-500 text-sm">Verify your agency — both your agency work email and a business document are required. You can skip and finish later in Settings.</p><div><span class="text-sm font-bold">Agency work email<span class="text-red-500 ml-1">*</span></span>${input({ name: "workEmail", type: "email", placeholder: "you@youragency.com", value: st.v.workEmail, error: e.workEmail })}<p class="text-xs text-zinc-400 mt-1">Use an email on your agency's own domain — we'll send a verification link.</p></div><div><span class="text-sm font-bold">Business proof / registration<span class="text-red-500 ml-1">*</span></span>${fileUploader({ name: "businessProof", variant: "rectangle", text: "Upload your business registration, license, or tax ID.", value: st.v.businessProof, error: e.businessProof, accept: "image/*,application/pdf" })}</div><p class="text-xs text-zinc-400">Your verification documents are used only for account verification and are never shown publicly.</p><div class="flex flex-col sm:flex-row items-start gap-2 sm:gap-3"><div class="w-full sm:flex-1">${primaryButton("Verify account", { className: "w-full", loading: st.loading, loadingText: "Submitting..." })}</div>${!st.hasPendingClaim ? `<div class="w-full sm:flex-1"><a href="#/" data-action="verify-later" class="block w-full border border-gray-300 rounded-full py-2.5 text-gray-700 font-semibold text-center hover:bg-gray-50 transition">Verify later</a><p class="text-xs text-gray-500 text-center mt-1.5">You'll have temporary, limited access until you verify.</p></div>` : ""}</div>${st.hasPendingClaim ? `<p class="text-xs text-zinc-500 text-center mt-2">Verification is required to finalize your claimed profile. App access unlocks once verification is approved.</p>` : ""}</form>`;
  };

  const draw = () => {
    if (unbind) unbind();
    unbind = null;
    if (st.initialLoading) {
      card.innerHTML = `<div class="flex flex-col gap-3 bg-white rounded-2xl p-10"><p class="text-center">Loading your progress...</p></div>`;
      return;
    }
    const body = st.step === 1 ? step1() : st.step === 2 ? step2() : step3();
    card.innerHTML = `<div class="flex flex-col gap-3 bg-white rounded-2xl">${authStepper(steps, st.step)}<div class="px-5 py-4 xl:px-10 xl:py-8 flex flex-col">${body}</div></div>`;
    wire();
  };
  const redraw = () => keepFocus(card, draw);

  const back = () => {
    if (st.step === 1) {
      if (history.length > 1) history.back();
      else ctx.navigate("/signup/role");
      return;
    }
    st.step -= 1;
    persist();
    draw();
  };

  const finish = () => {
    persist();
    setSession({ signupCompleted: true });
    ctx.navigate("/");
  };

  const wire = () => {
    unbind = bindControls(card, {
      onChange: (name, value) => {
        // Sports changes never clear an error in the source (setFormData only).
        if (name === "sports") { st.v.sports = Array.isArray(value) ? value : value ? [value] : []; persist(); return redraw(); }
        update(name, value);
        redraw();
      },
    });
    bindStepperBack(card, back);
    const form = card.querySelector("form");
    form.querySelectorAll("input[name]").forEach((el) => {
      if (el.closest("[data-control]")) return;
      el.addEventListener("input", () => { if (update(el.name, el.value)) redraw(); });
    });
    const dec = card.querySelector("[data-action=exp-dec]");
    const inc = card.querySelector("[data-action=exp-inc]");
    // Clamp at 1; once experience >= 1 the experience error clears.
    if (dec) dec.onclick = () => { update("experience", Math.max(1, (st.v.experience || 1) - 1)); redraw(); };
    if (inc) inc.onclick = () => { update("experience", (st.v.experience || 0) + 1); redraw(); };
    const later = card.querySelector("[data-action=verify-later]");
    if (later) later.onclick = (e) => { e.preventDefault(); finish(); };
    form.onsubmit = submit;
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate[st.step](st.v);
    if (st.step === 3) {
      const workEmail = st.v.workEmail?.trim() || "";
      if (workEmail && isGenericEmailDomain(workEmail))
        errs.workEmail = "Use your agency work email, not a personal address (Gmail, Yahoo, etc.).";
    }
    st.errors = errs;
    if (Object.keys(errs).length) return draw();
    st.loading = true;
    draw();
    await sleep(600);
    st.loading = false;
    if (st.step === 3) {
      saveRoleData(ROLE, { ...st.v, verificationStatus: "pending" }, 3);
      return finish();
    }
    st.step += 1;
    persist();
    draw();
  };

  draw();
  const t = setTimeout(() => { st.initialLoading = false; draw(); }, 250);
  return () => {
    clearTimeout(t);
    if (unbind) unbind();
  };
}

function bindStepperBack(card, back) {
  const btn = card.querySelector("[data-action=stepper-back]");
  if (btn) btn.onclick = (e) => { e.preventDefault(); back(); };
}

function keepFocus(card, draw) {
  const a = document.activeElement;
  let restore = null;
  if (a && card.contains(a)) {
    const name = a.getAttribute("name");
    const ctl = a.closest("[data-control]");
    let sel = null;
    try { sel = [a.selectionStart, a.selectionEnd]; } catch {}
    let find = null;
    if (name && !ctl) find = () => card.querySelector(`[name="${CSS.escape(name)}"]`);
    else if (ctl) {
      const idx = [...ctl.querySelectorAll("input,button,textarea")].indexOf(a);
      const key = `[data-control="${ctl.dataset.control}"][data-name="${CSS.escape(ctl.dataset.name || "")}"]`;
      find = () => card.querySelector(key)?.querySelectorAll("input,button,textarea")[idx];
    }
    restore = find && (() => {
      const el = find();
      if (!el) return;
      el.focus();
      if (sel && sel[0] != null) try { el.setSelectionRange(sel[0], sel[1]); } catch {}
    });
  }
  const scrolls = [...card.querySelectorAll(".overflow-y-auto")].map((el) => el.scrollTop);
  draw();
  card.querySelectorAll(".overflow-y-auto").forEach((el, i) => { if (scrolls[i]) el.scrollTop = scrolls[i]; });
  if (restore) restore();
}
