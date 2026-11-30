// /signup/role/organization — port of
// src/app/(auth)/signup/role/organization/page.jsx + hooks/useorganizationSignup.js
// (+ utils/validName.js, utils/orgDisplay.js).
// Five steps: org basics (→ "Is this your organization?" claim screen when
// ghost org profiles match) → sports → link coaches → admin details →
// verification. Backend + verification engine are simulated locally.
import { esc, icons, input, primaryButton, authShell, sleep } from "../ui.js";
import { getSession, setSession, saveRoleData } from "../store.js";
import {
  authStepper, customSelect, datePicker, locationInput, fileUploader, phoneInput, claimPendingBanner, bindControls,
} from "./controls.js";
import { sportsList, organizationList, isGenericEmailDomain, getSportLabel, searchCoaches } from "./data.js";

const ROLE = "organization";
const steps = [
  { step: 1, title: "Let’s get you started" },
  { step: 2, title: "Select Sports" },
  { step: 3, title: "Link your coaches" },
  { step: 4, title: "Admin Details" },
  { step: 5, title: "Verify your account" },
];

// ---------------------------------------------------------- utils/validName.js
const NAME_LETTER_RE = /[A-Za-zÀ-ÖØ-öø-ÿ]/g;
const NAME_SYMBOL_RE = /[&.,'-]/g;
const NAME_DISALLOWED_RE = /[^A-Za-zÀ-ÖØ-öø-ÿ0-9 &.,'-]/;
export function isValidName(raw) {
  const name = String(raw ?? "").trim();
  if (!name) return false;
  if (NAME_DISALLOWED_RE.test(name)) return false;
  const letters = (name.match(NAME_LETTER_RE) || []).length;
  const symbols = (name.match(NAME_SYMBOL_RE) || []).length;
  return letters > symbols;
}

// ---------------------------------------------------------- utils/orgDisplay.js
const SCHOOL_SUFFIX_RE = /\s+(?:(?:sr|jr|senior|junior)\.?\s+)?(?:high|secondary|middle|elementary|primary)\s+school\.?$/i;
const clean = (v) => (typeof v === "string" ? v.trim() : "");
export const getOrgDisplayName = (org) => {
  if (!org) return "";
  const athletic = clean(org.athleticName);
  if (athletic) return athletic;
  const name = clean(org.orgName) || clean(org.name) || clean(org.fullname);
  const mascot = clean(org.schoolMascot);
  if (!name) return mascot;
  if (!mascot) return name;
  const shortened = name.replace(SCHOOL_SUFFIX_RE, "").trim() || name;
  if (shortened.toLowerCase().endsWith(mascot.toLowerCase())) return shortened;
  return `${shortened} ${mascot}`;
};

// Unclaimed ("ghost") organization profiles the simulated backend returns
// after step 1 when the typed org name matches (the live API fuzzy-matches
// against bulk-imported orgs that already carry reviews).
const GHOST_ORGS = [
  { ghostUserId: "go1", reviewCount: 4, roleProfile: { orgName: "Springfield High School", schoolMascot: "Titans", location: "Springfield, IL", orgType: "High School", sports: ["mensFootball", "womensBasketball"] } },
  { ghostUserId: "go2", reviewCount: 1, roleProfile: { orgName: "Springfield College", schoolMascot: "Pride", location: "Springfield, MA", orgType: "College", sports: ["mensBasketball"] } },
  { ghostUserId: "go3", reviewCount: 2, roleProfile: { athleticName: "Cardinal O'Hara Lions", orgName: "Cardinal O'Hara High School", schoolMascot: "Lions", location: "Springfield, PA", orgType: "High School", sports: ["mensFootball"] } },
  { ghostUserId: "go4", reviewCount: 3, roleProfile: { orgName: "Lincoln Academy", schoolMascot: "Eagles", location: "Lincoln, NE", orgType: "High School", sports: ["womensSoccer"] } },
];
const GENERIC_WORDS = new Set(["high", "school", "college", "university", "academy", "the", "of", "and", "secondary", "middle"]);
function findClaimableOrgs(orgName) {
  const tokens = String(orgName || "").toLowerCase().split(/[^a-z0-9']+/).filter((t) => t.length >= 4 && !GENERIC_WORDS.has(t));
  if (!tokens.length) return [];
  return GHOST_ORGS.filter((g) => {
    const hay = `${g.roleProfile.orgName} ${g.roleProfile.athleticName || ""}`.toLowerCase();
    return tokens.some((t) => hay.includes(t));
  });
}

const locationText = (loc) => (typeof loc === "string" ? loc : loc?.address || loc?.formattedAddress || loc?.label || "");
const listOf = (res) => (Array.isArray(res) ? res : res?.results || res?.data || []);
const normCoach = (c) => ({
  _id: c._id || c.id || c.userId || c.value,
  fullname: c.fullname || c.fullName || c.name || c.label || "",
  avatar: c.avatar || c.image || "",
  primarySport: c.primarySport || c.sport || "",
});

const validateStep = {
  1: (d) => {
    const e = {};
    if (!d.orgName?.trim()) e.orgName = "Organization name is required.";
    else if (!isValidName(d.orgName)) e.orgName = "Please enter a valid organization name.";
    if (!d.orgType) e.orgType = "Organization type is required.";
    if (!String(d.establishmentDate || "").trim()) e.establishmentDate = "Establishment date is required.";
    if (!locationText(d.location).trim()) e.location = "Location is required.";
    return e;
  },
  2: (d) => {
    const e = {};
    if (!d.sports || d.sports.length === 0) e.sports = "Select at least one sport.";
    return e;
  },
  3: () => ({}),
  4: (d) => {
    const e = {};
    if (!d.adminRole?.trim()) e.adminRole = "Admin role/title is required.";
    if (!d.adminEmail?.trim()) e.adminEmail = "Admin work email is required.";
    if (!String(d.adminPhone || "").trim()) e.adminPhone = "Admin phone number is required.";
    return e;
  },
  5: (d) => {
    const e = {};
    const hasAnyProof = !!d.workEmail?.trim() || !!d.staffRosterUrl?.trim() || !!d.businessProof || !!d.schoolAffiliation;
    if (!hasAnyProof) e.proof = "Provide at least one: work email, staff/roster URL, or a verification document.";
    return e;
  },
};

const alertTriangle = (cls) => `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-triangle-alert ${cls}" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>`;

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
  if (!s.role) setSession({ role: ROLE });
  const data = s.roleData?.[ROLE] || {};
  const claimed = s.claimedProfile?.roleProfile || null;
  const claimedSports = Array.isArray(claimed?.sports) ? claimed.sports.filter((x) => typeof x === "string" && x.trim()) : [];

  const st = {
    step: 1,
    loading: false,
    initialLoading: true,
    hasPendingClaim,
    claimableProfiles: [],
    claimingId: null,
    submitError: "",
    submitErrorCode: null,
    verificationOutcome: null,
    sportsSearchQuery: "",
    coachSearchQuery: "",
    coachSearchResults: [],
    isSearchingCoaches: false,
    selectedCoaches: Array.isArray(data.coaches) && data.coaches[0]?.fullname ? data.coaches : [],
    v: {
      orgLogo: data.orgLogo || null,
      orgName: data.orgName || claimed?.orgName || "",
      orgType: data.orgType || claimed?.orgType || "",
      establishmentDate: data.establishmentDate || "",
      location: data.location || claimed?.location || "",
      schoolMascot: data.schoolMascot || claimed?.schoolMascot || "",
      grades: data.grades || claimed?.grades || "",
      sports: data.sports?.length ? data.sports : claimedSports,
      adminRole: data.adminRole || "",
      adminEmail: data.adminEmail || "",
      adminPhone: data.adminPhone ? String(data.adminPhone) : "",
      workEmail: data.workEmail || "",
      staffRosterUrl: data.staffRosterUrl || "",
      businessProof: data.businessProof || null,
      schoolAffiliation: data.schoolAffiliation || null,
    },
    errors: {},
  };
  if (s.signupCompleted && hasPendingClaim) {
    st.step = 5;
    if (data.verificationOutcome?.status && data.verificationOutcome.status !== "not_submitted") st.verificationOutcome = data.verificationOutcome;
  } else {
    st.step = Math.min(Math.max(s.role === ROLE ? s.roleStep || 1 : 1, 1), 5);
  }

  root.innerHTML = authShell("");
  const card = root.querySelector("#auth-card");
  let unbind = null;
  let coachTimer = null;

  const persist = () => saveRoleData(ROLE, { ...st.v, coaches: st.selectedCoaches }, st.step);
  const setStep = (n) => {
    st.step = n;
    st.submitError = "";
    st.submitErrorCode = null;
    persist();
  };

  // clearError(field, value): only clears when a value is present.
  const updateField = (field, value) => {
    st.v[field] = value;
    persist();
    if (st.errors[field] && value && value !== "") {
      st.errors[field] = undefined;
      return true;
    }
    return false;
  };

  // ------------------------------------------------------------- markup
  const submitErrorBox = () => {
    if (!st.submitError) return "";
    const tier = st.submitErrorCode === "tier-upgrade-required";
    return `<div class="mb-4 rounded-xl border p-3 flex items-start gap-2.5 ${tier ? "bg-amber-50 border-amber-200" : "bg-red-50 border-red-200"}">${alertTriangle(`mt-0.5 shrink-0 ${tier ? "text-amber-600" : "text-red-600"}`)}<div class="flex-1"><p class="text-sm leading-relaxed ${tier ? "text-amber-900" : "text-red-700"}">${esc(st.submitError)}</p>${tier ? `<a href="#/pricing" target="_blank" rel="noopener noreferrer" class="inline-block mt-1 text-sm font-bold text-amber-900 underline underline-offset-2">View plans →</a>` : ""}</div></div>`;
  };

  const claimScreen = () => {
    const rows = st.claimableProfiles.map((p) => `<div class="flex items-center justify-between border border-zinc-200 rounded-xl p-4"><div class="flex flex-col gap-0.5"><span class="font-semibold text-sm">${esc(getOrgDisplayName(p.roleProfile))}</span>${p.roleProfile?.location ? `<span class="text-xs text-zinc-400">${esc(p.roleProfile.location)}</span>` : ""}${p.reviewCount > 0 ? `<span class="text-xs text-[#10B772]">${p.reviewCount} review${p.reviewCount !== 1 ? "s" : ""}</span>` : ""}</div><button type="button" data-claim="${esc(p.ghostUserId)}"${st.claimingId !== null ? " disabled" : ""} class="text-sm font-medium text-white bg-[#10B772] px-4 py-2 rounded-lg disabled:opacity-50 flex items-center gap-1">${st.claimingId === p.ghostUserId ? icons.loader(14, "animate-spin") : "Claim"}</button></div>`).join("");
    return `<div class="flex flex-col gap-4"><h2 class="text-xl font-bold">Is this your organization?</h2><p class="text-sm text-zinc-500">We found existing profiles matching your organization name. Claim one to keep its reviews, or skip to continue.</p><div class="flex flex-col gap-3 max-h-[360px] overflow-y-auto pr-1">${rows}</div><button type="button" data-action="skip-claim"${st.claimingId !== null ? " disabled" : ""} class="text-sm text-zinc-500 hover:text-zinc-700 underline text-center disabled:opacity-50">None of these are mine, skip</button></div>`;
  };

  const continueBtn = (cls = "w-full mt-2") => primaryButton(st.loading ? "Saving..." : "Continue", { className: cls });

  const step1 = () => {
    const e = st.errors;
    return `<form class="flex flex-col gap-3" novalidate><div class="flex flex-col gap-3 overflow-y-auto max-h-[50vh] pb-2 scrollbar-hidden">${fileUploader({ name: "orgLogo", text: "Upload organization logo", value: st.v.orgLogo })}${input({ name: "orgName", label: "Organization Name", placeholder: "e.g., Springfield High School", value: st.v.orgName, error: e.orgName })}${customSelect({ name: "orgType", label: "Organization Type", options: organizationList, value: st.v.orgType, error: e.orgType })}${datePicker({ name: "establishmentDate", label: "Date of Establishment", placeholder: "DD/MM/YYYY", value: st.v.establishmentDate, dateRestriction: "past", maxDate: new Date(), error: e.establishmentDate })}${locationInput({ name: "location", label: "Location", placeholder: "City, State, Country", value: st.v.location, error: e.location })}${input({ name: "schoolMascot", label: "School Mascot", placeholder: "e.g., Titans", value: st.v.schoolMascot })}${input({ name: "grades", label: "Grades", placeholder: "e.g., 9-12", value: st.v.grades })}</div>${continueBtn()}</form>`;
  };

  const step2 = () => {
    const q = st.sportsSearchQuery.toLowerCase();
    const chips = sportsList
      .filter((sp) => sp.value.toLowerCase().includes(q))
      .map((sp) => {
        const sel = st.v.sports.includes(sp.value);
        return `<button type="button" data-sport="${esc(sp.value)}" class="border rounded-full px-3 py-1 ${sel ? "bg-green-500 text-white border-green-600" : "border-gray-300 text-zinc-600"}">${esc((sp.icon ? sp.icon + " " : "") + sp.label)}</button>`;
      })
      .join("");
    return `<form class="flex flex-col gap-3" novalidate><div class="flex flex-col gap-3 overflow-y-auto max-h-[50vh] pb-2 scrollbar-hidden"><p class="font-medium">Select all sports your organization offers</p>${st.errors.sports ? `<span class="text-red-500 text-sm">${esc(st.errors.sports)}</span>` : ""}<div class="w-full relative"><input data-search="sports" placeholder="Search sports name" value="${esc(st.sportsSearchQuery)}" class="focus-visible:outline-none border border-zinc-300 py-1.5 px-3 rounded-lg w-full"><button type="button" class="text-zinc-500 absolute right-4 top-1/2 -translate-y-1/2" tabindex="-1" aria-label="Search">${icons.search(18)}</button></div><div class="flex items-center gap-2 flex-wrap">${chips}</div></div>${continueBtn()}</form>`;
  };

  const avatar = (c) => `<div class="w-10 h-10 rounded-full bg-gray-200 overflow-hidden shrink-0">${c.avatar ? `<img src="${esc(c.avatar)}" alt="${esc(c.fullname)}" class="w-full h-full object-cover">` : `<div class="w-full h-full flex items-center justify-center text-gray-500 font-bold">${esc((c.fullname || "").charAt(0).toUpperCase())}</div>`}</div>`;
  const coachInfo = (c) => `<div class="flex-1"><p class="text-sm font-semibold">${esc(c.fullname)}</p>${c.primarySport ? `<span class="text-xs text-gray-600">${esc(getSportLabel(c.primarySport))}</span>` : ""}</div>`;

  const step3 = () => {
    const selected = st.selectedCoaches.length
      ? `<div class="flex flex-col gap-2 mb-2">${st.selectedCoaches.map((c) => `<div class="flex items-center gap-3 bg-zinc-100 border border-zinc-300 rounded-lg px-3 py-2">${avatar(c)}${coachInfo(c)}<button type="button" data-remove-coach="${esc(c._id)}" class="text-zinc-500 hover:text-zinc-700" aria-label="Remove ${esc(c.fullname)}">${icons.x(18)}</button></div>`).join("")}</div>`
      : "";
    const results = st.coachSearchResults.length
      ? `<div class="border border-zinc-300 rounded-lg bg-white shadow p-2 max-h-60 overflow-y-auto">${st.coachSearchResults.map((c) => {
          const isSel = st.selectedCoaches.some((x) => x._id === c._id);
          return `<div data-pick-coach="${esc(c._id)}" class="flex items-center gap-3 p-2 cursor-pointer rounded ${isSel ? "bg-gray-200 cursor-not-allowed opacity-50" : "hover:bg-gray-100"}">${avatar(c)}${coachInfo(c)}${isSel ? `<span class="text-green-600 font-semibold text-sm shrink-0">✓ Selected</span>` : ""}</div>`;
        }).join("")}</div>`
      : "";
    return `<form class="flex flex-col gap-3" novalidate>${claimPendingBanner({ hasPendingClaim: st.hasPendingClaim, verificationStatus: st.verificationOutcome?.status || null, rejectionReason: st.verificationOutcome?.rejectionReason || null })}<label class="font-medium">Link coaches</label>${selected}<div class="w-full relative"><input type="text" data-search="coaches" value="${esc(st.coachSearchQuery)}" class="border border-zinc-300 py-1.5 px-3 rounded-lg w-full" placeholder="Search name or @username"><button type="button" class="text-zinc-500 absolute right-4 top-1/2 -translate-y-1/2" tabindex="-1" aria-label="Search">${icons.search(18)}</button></div>${results}${st.errors.coaches ? `<p class="text-red-500 text-xs">${esc(st.errors.coaches)}</p>` : ""}${continueBtn("w-full")}</form>`;
  };

  const step4 = () => {
    const e = st.errors;
    return `<form class="flex flex-col gap-3" novalidate><div class="flex flex-col gap-3 overflow-y-auto max-h-[50vh] pb-2 scrollbar-hidden">${input({ name: "adminRole", label: "Your Role / Title", placeholder: "e.g., Athletic Director", value: st.v.adminRole, error: e.adminRole })}${input({ name: "adminEmail", label: "Work Email", placeholder: "your.name@organization.com", type: "email", value: st.v.adminEmail, error: e.adminEmail })}${phoneInput({ name: "adminPhone", label: "Work Phone", placeholder: "000-000-0000", value: st.v.adminPhone, error: e.adminPhone })}</div>${continueBtn()}</form>`;
  };

  const outcomeLine = () => {
    const o = st.verificationOutcome;
    if (!o) return "";
    if (o.status === "rejected")
      return `<p class="text-sm text-red-500 text-center">${esc(o.rejectionReason || "Verification couldn't be confirmed. Please review what you submitted and resubmit.")}</p>`;
    if (o.workEmail && !o.workEmailVerifiedAt)
      return `<p class="text-sm text-blue-600 text-center">We sent a verification link to <span class="font-semibold">${esc(o.workEmail)}</span>. Open that email and click the link to confirm it — this page updates once it's confirmed.</p>`;
    return `<p class="text-sm text-green-600 text-center">Your verification was submitted and is under review — you'll get access once it's approved.</p>`;
  };

  const step5 = () => {
    const e = st.errors;
    const label = st.loading ? "Verifying..." : st.verificationOutcome ? "Resubmit" : "Verify account";
    return `<form class="flex flex-col gap-4 " novalidate><p class="text-zinc-500 text-sm">Verify your organization and admin with the documents below. You can skip and finish later in Settings.</p><div class="max-h-[40vh] overflow-y-auto scrollbar-hidden flex flex-col gap-3"><div><span class="text-sm font-semibold">Work Email</span>${input({ name: "workEmail", placeholder: "you@yourorganization.org", value: st.v.workEmail, error: e.workEmail })}<p class="text-xs text-zinc-400 mt-1">An email on your organization's domain — we send a verification link.</p></div><div><span class="text-sm font-semibold">Staff / Roster Page URL</span>${input({ name: "staffRosterUrl", placeholder: "https://yourorganization.org/staff", value: st.v.staffRosterUrl, error: e.staffRosterUrl })}<p class="text-xs text-zinc-400 mt-1">A public page listing your organization's staff or roster.</p></div><div><span class="text-sm font-semibold">Official Business/Entity Registration</span>${fileUploader({ name: "businessProof", variant: "rectangle", text: "Upload registration, license, or tax ID", value: st.v.businessProof, error: e.businessProof, accept: "image/*,application/pdf" })}</div><div><span class="text-sm font-semibold">Admin School / Team Affiliation</span>${fileUploader({ name: "schoolAffiliation", variant: "rectangle", text: "Upload a document showing your affiliation", value: st.v.schoolAffiliation, error: e.schoolAffiliation, accept: "image/*,application/pdf" })}</div></div>${e.proof ? `<p class="text-sm text-red-500 text-center">${esc(e.proof)}</p>` : ""}${outcomeLine()}<p class="text-xs text-zinc-400">Your verification documents are used only for account verification and are never shown publicly.</p><div class="flex flex-col gap-1.5"><div class="flex flex-col sm:flex-row items-start gap-2 sm:gap-3"><div class="w-full sm:flex-1">${primaryButton(label, { className: "w-full" })}</div>${!st.hasPendingClaim ? `<div class="w-full sm:flex-1"><a href="#/" data-action="verify-later" class="block w-full border border-gray-300 rounded-full py-2.5 text-gray-700 font-semibold text-center hover:bg-gray-50 transition">Verify later</a></div>` : ""}</div>${!st.hasPendingClaim ? `<p class="text-xs text-gray-500 text-center">You'll have temporary, limited access until you verify.</p>` : ""}</div>${st.hasPendingClaim ? `<p class="text-xs text-zinc-500 text-center">Verification is required to finalize your claimed profile. App access unlocks once verification is approved.</p>` : ""}</form>`;
  };

  const draw = () => {
    if (unbind) unbind();
    unbind = null;
    if (st.initialLoading) {
      card.innerHTML = `<div class="flex flex-col gap-3 bg-white rounded-2xl p-10"><p class="text-center">Loading your progress...</p></div>`;
      return;
    }
    let body = "";
    if (st.step === 1 && st.claimableProfiles.length > 0) body = claimScreen();
    else if (st.step === 1) body = step1();
    else body = [null, null, step2, step3, step4, step5][st.step]();
    card.innerHTML = `<div class="flex flex-col gap-3 bg-white rounded-2xl">${authStepper(steps, st.step)}<div class="px-5 py-4 xl:px-10 xl:py-8 flex flex-col">${submitErrorBox()}${body}</div></div>`;
    wire();
  };
  const redraw = () => keepFocus(card, draw);

  const back = () => {
    if (st.step === 1) {
      if (history.length > 1) history.back();
      else ctx.navigate("/signup/role");
      return;
    }
    setStep(st.step - 1);
    draw();
  };

  const finish = () => {
    persist();
    setSession({ signupCompleted: true });
    ctx.navigate("/");
  };

  const runCoachSearch = () => {
    clearTimeout(coachTimer);
    if (!st.coachSearchQuery.trim()) {
      st.coachSearchResults = [];
      return redraw();
    }
    coachTimer = setTimeout(async () => {
      try {
        st.isSearchingCoaches = true;
        const res = await searchCoaches(st.coachSearchQuery);
        st.coachSearchResults = listOf(res).map(normCoach);
      } catch {
        /* ignore */
      } finally {
        st.isSearchingCoaches = false;
      }
      if (st.step === 3) redraw();
    }, 400);
  };

  const wire = () => {
    unbind = bindControls(card, {
      onChange: (name, value, extra) => {
        // PhoneInput always emits the dial code; an empty number is empty.
        if (name === "adminPhone" && extra && !String(extra.phoneNumber || "").replace(/\D/g, "")) value = "";
        if (value instanceof Date) value = value.toISOString().slice(0, 10);
        updateField(name, value);
        redraw();
      },
    });
    bindStepperBack(card, back);

    card.querySelectorAll("[data-claim]").forEach((b) => (b.onclick = () => handleClaim(b.dataset.claim)));
    const skip = card.querySelector("[data-action=skip-claim]");
    if (skip) skip.onclick = () => { st.claimableProfiles = []; setStep(2); draw(); };

    const form = card.querySelector("form");
    if (!form) return;
    form.querySelectorAll("input[name]").forEach((el) => {
      if (el.closest("[data-control]")) return;
      el.addEventListener("input", () => { if (updateField(el.name, el.value)) redraw(); });
    });

    const sportsSearch = form.querySelector("[data-search=sports]");
    if (sportsSearch) sportsSearch.addEventListener("input", () => { st.sportsSearchQuery = sportsSearch.value; redraw(); });
    form.querySelectorAll("[data-sport]").forEach((b) => (b.onclick = () => {
      const val = b.dataset.sport;
      const isSel = st.v.sports.includes(val);
      const updated = isSel ? st.v.sports.filter((x) => x !== val) : [...st.v.sports, val];
      st.v.sports = updated;
      persist();
      if (st.errors.sports && updated.length > 0) st.errors.sports = undefined;
      redraw();
    }));

    const coachSearch = form.querySelector("[data-search=coaches]");
    if (coachSearch) coachSearch.addEventListener("input", () => { st.coachSearchQuery = coachSearch.value; runCoachSearch(); });
    form.querySelectorAll("[data-pick-coach]").forEach((row) => (row.onclick = () => {
      const c = st.coachSearchResults.find((x) => String(x._id) === row.dataset.pickCoach);
      if (!c || st.selectedCoaches.some((x) => x._id === c._id)) return;
      st.selectedCoaches = [...st.selectedCoaches, c];
      st.coachSearchQuery = "";
      st.coachSearchResults = [];
      persist();
      draw();
    }));
    form.querySelectorAll("[data-remove-coach]").forEach((b) => (b.onclick = () => {
      st.selectedCoaches = st.selectedCoaches.filter((x) => String(x._id) !== b.dataset.removeCoach);
      persist();
      draw();
    }));

    const later = form.querySelector("[data-action=verify-later]");
    if (later) later.onclick = (e) => { e.preventDefault(); finish(); };
    form.onsubmit = handleSubmit;
  };

  const handleClaim = async (ghostUserId) => {
    st.claimingId = ghostUserId;
    draw();
    await sleep(800);
    const p = st.claimableProfiles.find((x) => x.ghostUserId === ghostUserId);
    // Simulated claimProfile(): the claim stays pending until verification.
    setSession({ claimedProfile: { ...p, role: ROLE } });
    st.hasPendingClaim = true;
    st.claimingId = null;
    st.claimableProfiles = [];
    setStep(2);
    draw();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validateStep[st.step](st.v, st.selectedCoaches);
    if (st.step === 5) {
      const workEmail = st.v.workEmail?.trim() || "";
      if (workEmail && isGenericEmailDomain(workEmail))
        errs.workEmail = "Use your organization email, not a personal address (Gmail, Yahoo, etc.).";
    }
    st.errors = errs;
    if (Object.keys(errs).length) return draw();

    st.loading = true;
    st.submitError = "";
    st.submitErrorCode = null;
    draw();
    await sleep(600);

    if (st.step === 5) {
      st.verificationOutcome = null;
      // Simulated verification engine: org verification is 2-of-4 proofs.
      const proofs = [st.v.workEmail?.trim(), st.v.staffRosterUrl?.trim(), st.v.businessProof, st.v.schoolAffiliation].filter(Boolean).length;
      const status = proofs >= 2 ? "approved" : "pending";
      if (st.hasPendingClaim) {
        if (status === "approved") {
          setSession({ claimedProfile: null });
          st.loading = false;
          return finish();
        }
        st.verificationOutcome = { status, rejectionReason: "", workEmail: st.v.workEmail?.trim() || "", workEmailVerifiedAt: null };
        saveRoleData(ROLE, { verificationOutcome: st.verificationOutcome }, 5);
        setSession({ signupCompleted: true });
        st.loading = false;
        return draw();
      }
      st.loading = false;
      return finish();
    }

    if (st.step === 1 && !st.hasPendingClaim) {
      const matches = findClaimableOrgs(st.v.orgName);
      if (matches.length) {
        st.claimableProfiles = matches;
        st.loading = false;
        persist();
        return draw();
      }
    }
    st.loading = false;
    setStep(st.step + 1);
    draw();
  };

  draw();
  const t = setTimeout(() => { st.initialLoading = false; draw(); }, 250);
  return () => {
    clearTimeout(t);
    clearTimeout(coachTimer);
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
    const search = a.getAttribute("data-search");
    const ctl = a.closest("[data-control]");
    let sel = null;
    try { sel = [a.selectionStart, a.selectionEnd]; } catch {}
    let find = null;
    if (search) find = () => card.querySelector(`[data-search="${search}"]`);
    else if (name && !ctl) find = () => card.querySelector(`[name="${CSS.escape(name)}"]`);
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
