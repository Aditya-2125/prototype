// /signup/role/coach — port of src/app/(auth)/signup/role/coach/page.jsx.
// Three steps: profile basics → team & role → verification (any one proof,
// or "Verify later"). Backend calls are simulated; uploads keep metadata only.
import { esc, asset, icons, input, primaryButton, authShell, sleep } from "../ui.js";
import { getSession, setSession, saveRoleData } from "../store.js";
import { authStepper, customSelect, locationInput, fileUploader, claimPendingBanner, bindControls } from "./controls.js";
import { sportsList, isGenericEmailDomain, searchOrganizations, getTeamsByOrg } from "./data.js";

const ROLE = "coach";
const steps = [
  { step: 1, title: "Let’s get you started" },
  { step: 2, title: "Team & role" },
  { step: 3, title: "Verify your account" },
];

// camelCase org type → "High School"; spaced strings pass through.
const prettyOrgType = (t) => {
  if (!t) return "";
  const spaced = String(t).trim().replace(/([a-z])([A-Z])/g, "$1 $2");
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : "";
};

// utils/orgDisplay.js
const SCHOOL_SUFFIX_RE = /\s+(?:(?:sr|jr|senior|junior)\.?\s+)?(?:high|secondary|middle|elementary|primary)\s+school\.?$/i;
const clean = (v) => (typeof v === "string" ? v.trim() : "");
const getOrgDisplayName = (org) => {
  if (!org) return "";
  const athletic = clean(org.athleticName);
  if (athletic) return athletic;
  const name = clean(org.orgName) || clean(org.name) || clean(org.fullname) || clean(org.label);
  const mascot = clean(org.schoolMascot);
  if (!name) return mascot;
  if (!mascot) return name;
  const shortened = name.replace(SCHOOL_SUFFIX_RE, "").trim() || name;
  if (shortened.toLowerCase().endsWith(mascot.toLowerCase())) return shortened;
  return `${shortened} ${mascot}`;
};

const listOf = (res) => (Array.isArray(res) ? res : res?.data || res?.results || []);
const locationText = (loc) =>
  typeof loc === "string" ? loc : loc?.address || loc?.formattedAddress || loc?.label || "";

const minusIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-minus text-zinc-500" aria-hidden="true"><path d="M5 12h14"></path></svg>`;

const validateStep1 = (d) => {
  const e = {};
  if (!d.primarySport || !String(d.primarySport).trim()) e.primarySport = "Primary sport is required.";
  if (!d.experience || d.experience < 1) e.experience = "Minimum 1 year of experience is required.";
  if (!locationText(d.location).trim()) e.location = "Location is required.";
  return e;
};
const validateStep2 = (d) => {
  const e = {};
  if (!d.role || !d.role.trim()) e.role = "Role/Title is required.";
  return e;
};
const validateStep3 = (d) => {
  const e = {};
  const hasAnyProof = !!d.workEmail?.trim() || !!d.staffRosterUrl?.trim() || !!d.sportsProof || !!d.schoolAffiliation;
  if (!hasAnyProof) e.proof = "Provide at least one: work email, staff/roster URL, or a verification document.";
  return e;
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

  const st = {
    step: s.signupCompleted && hasPendingClaim ? 3 : Math.min(Math.max(s.role === ROLE ? s.roleStep || 1 : 1, 1), 3),
    loading: false,
    initialLoading: true,
    hasPendingClaim,
    verificationStatus: saved.verificationStatus || null,
    rejectionReason: saved.rejectionReason || null,
    teamList: [],
    v: {
      avatar: saved.avatar || null,
      primarySport: saved.primarySport || claimed?.primarySport || "",
      experience: saved.experience || 0,
      location: saved.location || claimed?.location || "",
      currentOrganization: saved.currentOrganization || "",
      currentOrganizationLabel: saved.currentOrganizationLabel || "",
      currentTeam: saved.currentTeam || "",
      role: saved.role || "",
      workEmail: saved.workEmail || "",
      staffRosterUrl: saved.staffRosterUrl || "",
      sportsProof: saved.sportsProof || null,
      schoolAffiliation: saved.schoolAffiliation || null,
    },
    errors: { 1: {}, 2: {}, 3: {} },
  };
  if (!s.role) setSession({ role: ROLE });

  root.innerHTML = authShell("");
  const card = root.querySelector("#auth-card");
  let unbind = null;

  const persist = () => saveRoleData(ROLE, st.v, st.step);

  const loadTeams = async (orgId) => {
    try {
      const res = await getTeamsByOrg(orgId);
      st.teamList = listOf(res).map((t) => ({ label: t.teamName || t.label || t.name, value: t._id || t.value || t.id }));
    } catch {
      st.teamList = [];
    }
  };

  const setField = (field, value) => {
    const errs = st.errors[st.step];
    const hadError = !!errs[field];
    if (field === "currentOrganization") {
      st.v.currentOrganization = value;
      st.v.currentTeam = "";
      st.teamList = [];
      persist();
      if (value) loadTeams(value).then(redraw);
      else redraw();
      return;
    }
    st.v[field] = value;
    if (errs[field]) errs[field] = "";
    persist();
    return hadError;
  };

  // ------------------------------------------------------------- markup
  const experienceField = (errors) => `<div><label class="text-sm font-bold">Years of experience</label><div class="flex justify-between items-center rounded-lg py-1.5 px-3 border ${errors.experience ? "border-red-500 bg-red-50" : "border-zinc-300"}"><button type="button" data-action="exp-dec" aria-label="Decrease">${minusIcon}</button><input class="w-10 text-center focus-visible:outline-0" value="${esc(st.v.experience)}" readonly aria-label="Years of experience"><button type="button" data-action="exp-inc" aria-label="Increase">${icons.plus(18, "text-zinc-500")}</button></div>${errors.experience ? `<span class="text-red-500 text-sm">${esc(errors.experience)}</span>` : ""}</div>`;

  const step1 = () => {
    const e = st.errors[1];
    return `<form class="flex flex-col gap-3" novalidate><div class="flex flex-col gap-3 overflow-y-auto max-h-[50vh] pb-2 scrollbar-hidden"><div>${fileUploader({ name: "avatar", value: st.v.avatar })}</div>${customSelect({ name: "primarySport", label: "Primary Sport", options: sportsList, value: st.v.primarySport, error: e.primarySport })}${experienceField(e)}${locationInput({ name: "location", label: "Location", required: true, value: st.v.location, error: e.location, placeholder: "City, State, Country" })}</div>${primaryButton("Continue", { className: "w-full mt-2", loading: st.loading })}</form>`;
  };

  const step2 = () => {
    const e = st.errors[2];
    const orgOpt = st.v.currentOrganization
      ? [{ label: st.v.currentOrganizationLabel || st.v.currentOrganization, value: st.v.currentOrganization }]
      : [];
    return `<form class="flex flex-col gap-3" novalidate><div class="flex flex-col gap-3 overflow-y-auto max-h-[50vh] pb-2 scrollbar-hidden">${customSelect({ name: "currentOrganization", label: "Organization", labelClassName: "text-black!", className: "gap-1", selectClassName: "px-4! py-1.5!", value: st.v.currentOrganization, options: orgOpt, searchable: true, asyncSearch: true, error: e.currentOrganization })}${customSelect({ name: "currentTeam", label: "Current Team/club", labelClassName: "text-black!", className: "gap-1", selectClassName: "px-4! py-1.5!", value: st.v.currentTeam, options: st.teamList, searchable: true, error: e.currentTeam })}${input({ name: "role", label: "Your Role", placeholder: "e.g. Head Coach, Trainer", value: st.v.role, error: e.role })}</div>${primaryButton("Continue", { className: "w-full mt-2", loading: st.loading })}</form>`;
  };

  const step3 = () => {
    const e = st.errors[3];
    return `<form class="flex flex-col gap-3" novalidate>${claimPendingBanner({ hasPendingClaim: st.hasPendingClaim, verificationStatus: st.verificationStatus, rejectionReason: st.rejectionReason })}<span class="text-zinc-500 text-sm">Choose one way to verify now, or skip and do it later in Settings. One approved method is enough.</span><div class="max-h-[50vh] overflow-y-auto flex flex-col gap-4 scrollbar-hidden"><div><span class="text-sm font-bold">Work Email</span>${input({ name: "workEmail", placeholder: "you@school.edu", value: st.v.workEmail, error: e.workEmail })}<p class="text-xs text-zinc-400 mt-1">An email on your school / organization domain — we email a verification link.</p></div><div><span class="text-sm font-bold">Staff / Roster Page URL</span>${input({ name: "staffRosterUrl", placeholder: "https://yourschool.org/staff", value: st.v.staffRosterUrl, error: e.staffRosterUrl })}<p class="text-xs text-zinc-400 mt-1">A public staff or roster page listing your name with your organization.</p></div><div><span class="text-sm font-bold">Sports Proof</span>${fileUploader({ name: "sportsProof", variant: "rectangle", text: "Provide your coaching license or federation ID to confirm your professional credentials.", value: st.v.sportsProof, error: e.sportsProof, accept: "image/*,application/pdf" })}</div><div><span class="text-sm font-bold">School / Team Affiliation</span>${fileUploader({ name: "schoolAffiliation", variant: "rectangle", text: "Attach a document showing your link with a school, club, or academy", value: st.v.schoolAffiliation, error: e.schoolAffiliation, accept: "image/*,application/pdf" })}</div></div><div class="flex flex-col bg-white">${e.proof ? `<p class="text-sm text-red-500 text-center mb-2">${esc(e.proof)}</p>` : ""}<p class="text-xs text-zinc-400 mb-2">Your verification documents are used only for account verification and are never shown publicly.</p><div class="flex flex-col sm:flex-row items-start gap-2 sm:gap-3"><div class="w-full sm:flex-1">${primaryButton("Verify account", { className: "w-full", loading: st.loading, loadingText: "Submitting..." })}</div>${!st.hasPendingClaim ? `<div class="w-full sm:flex-1"><button type="button" data-action="verify-later" class="w-full border border-gray-300 rounded-full py-2.5 text-gray-700 font-semibold hover:bg-gray-50 transition disabled:opacity-50"${st.loading ? " disabled" : ""}>Verify later</button><p class="text-xs text-gray-500 text-center mt-1.5">You'll have temporary, limited access until you verify.</p></div>` : ""}</div>${st.hasPendingClaim ? `<p class="text-xs text-zinc-500 text-center mt-2">Verification is required to finalize your claimed profile. App access unlocks once verification is approved.</p>` : ""}</div></form>`;
  };

  const draw = () => {
    if (unbind) unbind();
    unbind = null;
    if (st.initialLoading) {
      card.innerHTML = `<div class="flex flex-col gap-3 bg-white rounded-2xl p-10"><p class="text-center">Loading your progress...</p></div>`;
      return;
    }
    const body = st.step === 1 ? step1() : st.step === 2 ? step2() : step3();
    card.innerHTML = `<div class="flex flex-col gap-3 bg-white rounded-2xl">${authStepper(steps, st.step)}<div class="px-5 py-4 xl:px-10 xl:py-6 flex flex-col">${body}</div></div>`;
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

  const wire = () => {
    unbind = bindControls(card, {
      onChange: (name, value, extra) => {
        if (name === "currentOrganization") st.v.currentOrganizationLabel = extra?.label || "";
        setField(name, value);
        if (name !== "currentOrganization") redraw();
      },
      loaders: {
        currentOrganization: async (query) => {
          const res = await searchOrganizations(query);
          const items = listOf(res).map((o) => {
            if (o.label && o.value && !o.orgName && !o.name) return o;
            const loc = [o.location?.city, o.location?.state].filter(Boolean).join(", ") || o.location?.formattedAddress || (typeof o.location === "string" ? o.location : "");
            return {
              label: getOrgDisplayName(o),
              value: o.userId || o._id || o.id || o.value,
              image: o.avatar || asset("/icon/schoolIcon.png"),
              description: [prettyOrgType(o.orgType || o.type), loc].filter(Boolean).join(" · "),
            };
          });
          st.orgCache = items;
          return items;
        },
      },
    });
    bindStepperBack(card, back);
    const form = card.querySelector("form");
    // plain text inputs
    form.querySelectorAll("input[name]").forEach((el) => {
      if (el.closest("[data-control]")) return;
      el.addEventListener("input", () => {
        if (setField(el.name, el.value)) redraw();
      });
    });
    const dec = card.querySelector("[data-action=exp-dec]");
    const inc = card.querySelector("[data-action=exp-inc]");
    if (dec) dec.onclick = () => { setField("experience", st.v.experience > 1 ? st.v.experience - 1 : 1); redraw(); };
    if (inc) inc.onclick = () => { setField("experience", (st.v.experience || 0) + 1); redraw(); };
    const later = card.querySelector("[data-action=verify-later]");
    if (later) later.onclick = () => finish();
    form.onsubmit = submit;
  };

  const finish = () => {
    persist();
    setSession({ signupCompleted: true });
    ctx.navigate("/");
  };

  const submit = async (e) => {
    e.preventDefault();
    let errs = {};
    if (st.step === 1) errs = validateStep1(st.v);
    if (st.step === 2) errs = validateStep2(st.v);
    if (st.step === 3) {
      errs = validateStep3(st.v);
      const workEmail = st.v.workEmail?.trim() || "";
      if (workEmail && isGenericEmailDomain(workEmail))
        errs.workEmail = "Use your work or organization email, not a personal address (Gmail, Yahoo, etc.).";
    }
    st.errors[st.step] = errs;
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

  // "Loading your progress..." while the (simulated) signup status loads.
  draw();
  const t = setTimeout(async () => {
    if (st.v.currentOrganization) await loadTeams(st.v.currentOrganization);
    st.initialLoading = false;
    draw();
  }, 250);

  return () => {
    clearTimeout(t);
    if (unbind) unbind();
  };
}

// AuthStepper's back chevron: step 1 → router.back(), otherwise previous step.
function bindStepperBack(card, back) {
  const btn = card.querySelector("[data-action=stepper-back]");
  if (btn) btn.onclick = (e) => { e.preventDefault(); back(); };
}

// Re-render without losing the caret or the inner scroll position.
function keepFocus(card, draw) {
  const a = document.activeElement;
  let restore = null;
  if (a && card.contains(a)) {
    const name = a.getAttribute("name");
    const ctl = a.closest("[data-control]");
    let sel = null;
    try { sel = [a.selectionStart, a.selectionEnd]; } catch {}
    if (name && !ctl) restore = () => card.querySelector(`[name="${CSS.escape(name)}"]`);
    else if (ctl) {
      const focusables = [...ctl.querySelectorAll("input,button,textarea")];
      const idx = focusables.indexOf(a);
      const key = `[data-control="${ctl.dataset.control}"][data-name="${CSS.escape(ctl.dataset.name || "")}"]`;
      restore = () => card.querySelector(key)?.querySelectorAll("input,button,textarea")[idx];
    }
    const fn = restore;
    restore = fn && (() => {
      const el = fn();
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
