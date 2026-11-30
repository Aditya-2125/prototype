// /signup/role/athlete — port of chinstrap/src/app/(auth)/signup/role/athlete/page.jsx
// Steps: 1 "Let's get you started" → 2 "Your sport, your stage" →
// 3 "Complete your profile" (optional) → 6 verification (only when no school
// email was given). Steps 4/5 (FullAccess / first review) are kept for parity
// even though nothing in the current flow routes to them. All backend calls
// are simulated; progress persists via saveRoleData so a reload resumes.
import { esc, asset, input, primaryButton, toast, authShell, sleep } from "../ui.js";
import { getSession, setSession, saveRoleData } from "../store.js";
import {
  authStepper, customSelect, datePicker, yearPicker, locationInput, fileUploader, fullAccess,
  bindControls, rememberOption, viewModal, locationText,
} from "./controls.js";
import {
  genericSportsList, sportsList, genderList, organizationList, isGenericEmailDomain, schoolSearchTypeForLevel,
  isValidDate, dobAgeError, getOrgDisplayName, isValidName, searchOrganizations, getOrganization, getTeamsByOrg,
  suggestOrganization, suggestTeam,
} from "./data.js";

const ROLE = "athlete";
const steps = [
  { step: 1, title: "Let’s get you started" },
  { step: 2, title: "Your sport, your stage" },
  { step: 3, title: "Complete your profile" },
];
const experienceLevels = [
  { label: "Elite", value: "elite", description: "For non-USA high-level athletes" },
  { label: "High School", value: "highSchool" },
  { label: "College", value: "college" },
  { label: "Professional", value: "professional" },
];
const prettyOrgType = (t) => {
  if (!t) return "";
  const spaced = String(t).trim().replace(/([a-z])([A-Z])/g, "$1 $2");
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : "";
};
const orgOption = (o) => {
  const loc = [o.location?.city, o.location?.state].filter(Boolean).join(", ") || o.location?.formattedAddress || "";
  return {
    label: getOrgDisplayName(o),
    value: o._id || o.userId,
    image: o.avatar || asset("/icon/schoolIcon.png"),
    description: [prettyOrgType(o.orgType), loc].filter(Boolean).join(" · "),
  };
};
const hint = (cls, text) => `<p class="${cls}">${esc(text)}</p>`;

export function render(root, { navigate }) {
  root.innerHTML = authShell("");
  const card = root.querySelector("#auth-card");
  card.innerHTML = `<div class="flex flex-col gap-3 bg-white rounded-2xl p-10"><p class="text-center">Loading your progress...</p></div>`;

  const st = {
    step: 1,
    loading: false,
    hasPendingClaim: false,
    teams: [],
    schoolLabel: "",
    errors: { step1: {}, step2: {}, step3: {}, survey: {} },
    step1: { fullname: "", username: "", dob: "", gender: "", location: "", avatar: null },
    step2: { primarySport: "", experienceLevel: "", teamClub: "", schoolCollege: "", graduationYear: "", schoolEmail: "", isCurrentAthlete: true, teamName: "", teamNotListed: false },
    step3: { schoolEmail: "", sportsProof: null, schoolAffiliation: null },
  };
  let unbind = () => {};
  let alive = true;
  let teamsToken = 0;

  // Prevent navigation away from signup until completed (beforeunload).
  const beforeUnload = (e) => {
    e.preventDefault();
    e.returnValue = "You have unsaved changes. Are you sure you want to leave?";
    return e.returnValue;
  };
  window.addEventListener("beforeunload", beforeUnload);

  const persist = () =>
    saveRoleData(
      ROLE,
      { step1: { ...st.step1 }, step2: { ...st.step2 }, schoolLabel: st.schoolLabel, step3: { schoolEmail: st.step3.schoolEmail } },
      st.step - 1
    );
  const goStep = (n) => {
    st.step = n;
    persist();
    draw();
  };
  const finishTo = (path = "/") => {
    window.removeEventListener("beforeunload", beforeUnload);
    setSession({ signupCompleted: true });
    navigate(path);
  };

  const fetchTeams = async () => {
    const orgId = String(st.step2.schoolCollege || "").trim();
    const token = ++teamsToken;
    if (!/^[a-fA-F0-9]{24}$/.test(orgId)) {
      st.teams = [];
      return;
    }
    try {
      const res = await getTeamsByOrg(orgId);
      if (token !== teamsToken || !alive) return;
      st.teams = res?.data ?? [];
    } catch {
      st.teams = [];
    }
    if (st.step === 3) draw();
  };

  // ------------------------------------------------------------ change handlers
  const setStep1 = (f, v) => {
    st.step1[f] = v;
    if (st.errors.step1[f]) {
      st.errors.step1[f] = "";
      return true;
    }
    return false;
  };
  const setStep2 = (f, v) => {
    st.step2[f] = v;
    if (f === "schoolCollege") {
      st.step2.teamClub = "";
      st.teams = [];
      fetchTeams();
    }
    if (st.errors.step2[f]) st.errors.step2[f] = "";
  };
  const setStep3 = (f, v) => {
    st.step3[f] = v;
    st.errors.step3 = { ...st.errors.step3, [f]: "", proof: "" };
  };

  // ------------------------------------------------------------ views
  const viewStep1 = () => {
    const e = st.errors.step1;
    return `<form data-form="step1" class="flex flex-col gap-3" novalidate><div data-scroll class="flex flex-col gap-3 overflow-y-auto max-h-[50vh] pb-2 scrollbar-hidden"><div>${fileUploader({ name: "avatar", variant: "circle", value: st.step1.avatar, disabled: st.loading })}</div><div id="step1-field-fullname" class="flex flex-col gap-1">${input({ name: "fullname", label: "Full name", placeholder: "Enter your full name", value: st.step1.fullname, error: e.fullname, required: true })}${hint("text-[13px] text-zinc-400", "Must match the name on your team's roster.")}</div><div id="step1-field-username" class="flex flex-col gap-1">${input({ name: "username", label: "Profile Name", placeholder: "Enter your profile name", value: st.step1.username, error: e.username, required: true })}${hint("text-xs text-zinc-400", "Will be hidden for reviews and comments on organizations.")}</div><div id="step1-field-dob">${datePicker({ name: "dob", label: "Date of Birth", placeholder: "DD/MM/YYYY", required: true, value: st.step1.dob, error: e.dob, dateRestriction: "past" })}</div><div>${customSelect({ name: "gender", label: "Gender", options: genderList, value: st.step1.gender, error: e.gender })}${hint("text-xs text-zinc-400 mt-1", "Gender assigned at birth.")}</div><div id="step1-field-location">${locationInput({ name: "location", label: "Location", required: true, value: st.step1.location, error: e.location, placeholder: "City, State, Country" })}</div></div>${e.general ? `<p class="text-sm text-red-500 mt-1">${esc(e.general)}</p>` : ""}${primaryButton("Continue", { className: "w-full mt-2", loading: st.loading })}</form>`;
  };

  const viewStep2 = () => {
    const e = st.errors.step2;
    return `<form data-form="step2" class="flex flex-col gap-3" novalidate><p class="text-zinc-500 text-sm -mt-1">Help us personalize your Chinstrap experience.</p><div data-scroll class="flex flex-col gap-4 overflow-y-auto max-h-[50vh] pb-2 scrollbar-hidden">${customSelect({ name: "primarySport", label: "Primary Sport", options: genericSportsList, value: st.step2.primarySport, error: e.primarySport, searchable: true, searchPlaceholder: "Type to search sport" })}${customSelect({ name: "experienceLevel", label: "Level of play", options: experienceLevels, value: st.step2.experienceLevel, error: e.experienceLevel })}${customSelect({ name: "isCurrentAthlete", label: "Are you a current or former athlete?", options: [{ label: "Current athlete", value: "current" }, { label: "Former athlete", value: "former" }], value: st.step2.isCurrentAthlete ? "current" : "former", clearable: false })}<div>${input({ name: "schoolEmail", label: "Official School/College Email (optional)", type: "email", placeholder: "you@school.edu", value: st.step2.schoolEmail, error: e.schoolEmail })}${hint("text-xs text-zinc-400 mt-1", "Enter your school email to verify by link. No email? You can verify with documents on the next step.")}</div></div>${primaryButton("Continue", { className: "w-full mt-2", loading: st.loading })}</form>`;
  };

  const viewStep3 = () => {
    const s2 = st.step2;
    const e3 = st.errors.step3;
    return `<form data-form="step3" class="flex flex-col gap-3" novalidate><p class="text-zinc-500 text-sm -mt-1">Optional — add these now or anytime from your profile.</p><div data-scroll class="max-h-[50vh] overflow-y-auto flex flex-col gap-4 scrollbar-hidden"><div>${customSelect({ name: "schoolCollege", label: "School/College (current/prior)", options: s2.schoolCollege && st.schoolLabel ? [{ label: st.schoolLabel, value: s2.schoolCollege }] : [], value: s2.schoolCollege, searchable: true, searchPlaceholder: "Search your school", addNew: true, addNewLabel: "Can't find your school? Add it" })}${hint("text-xs text-zinc-400 mt-1", "Don’t see your school? Skip this — you can add it later.")}</div><div class="flex flex-col gap-2">${customSelect({ name: "teamClub", label: "Travel team/club (current/prior)", searchable: true, value: s2.teamClub, options: st.teams.map((t) => ({ label: t.teamName, value: t._id })), disabled: !s2.schoolCollege, searchPlaceholder: "Search your team", addNew: !!s2.schoolCollege, addNewLabel: "Can't find your team? Add it" })}${hint("text-xs text-zinc-400", s2.schoolCollege ? "Pick your team, or add it if it isn't listed." : "Select your school first to see or add its teams.")}</div>${yearPicker({ name: "graduationYear", label: "Graduation Year (optional)", value: s2.graduationYear, selectClassName: "py-1.5! pl-3! pr-5!" })}</div><div class="flex flex-col bg-white">${e3.general ? `<p class="text-sm text-red-500 text-center mb-2">${esc(e3.general)}</p>` : ""}${primaryButton("Continue", { className: "w-full", loading: st.loading })}<button type="button" data-action="skip-finish" class="text-green-500 font-bold mt-2"${st.loading ? " disabled" : ""}>Skip for now</button></div></form>`;
  };

  const viewStep6 = () => {
    const e3 = st.errors.step3;
    return `<form data-form="step6" class="flex flex-col gap-3" novalidate><h2 class="text-xl sm:text-2xl font-bold text-center">Verify your account</h2><p class="text-zinc-500 text-sm -mt-1">Choose one way to verify now, or skip and do it later in Settings. One approved method is enough.</p><div data-scroll class="max-h-[50vh] overflow-y-auto flex flex-col gap-4 scrollbar-hidden"><div><span class="text-sm font-bold">School / College Email</span>${input({ name: "verifySchoolEmail", type: "email", placeholder: "you@school.edu", value: st.step3.schoolEmail, error: e3.schoolEmail })}<p class="text-xs text-zinc-400 mt-1">An email on your school's domain — we email a verification link.</p></div><div><span class="text-sm font-bold">Sports Proof</span>${fileUploader({ name: "sportsProof", variant: "rectangle", text: "Athlete profile (Hudl), roster screenshot, or registration confirmation.", value: st.step3.sportsProof, error: e3.sportsProof, accept: "image/*,application/pdf" })}</div><div><span class="text-sm font-bold">School / Team Affiliation</span>${fileUploader({ name: "schoolAffiliation", variant: "rectangle", text: "A document showing your link with a school, club, or academy.", value: st.step3.schoolAffiliation, error: e3.schoolAffiliation, accept: "image/*,application/pdf" })}</div></div><div class="flex flex-col bg-white">${e3.proof ? `<p class="text-sm text-red-500! text-center mb-2">${esc(e3.proof)}</p>` : ""}${e3.general ? `<p class="text-sm text-red-500! text-center mb-2">${esc(e3.general)}</p>` : ""}<p class="text-xs text-zinc-400 mb-2">Your verification documents are used only for account verification and are never shown publicly.</p><div class="flex flex-col sm:flex-row items-start gap-2 sm:gap-3"><div class="w-full sm:flex-1">${primaryButton("Verify account", { className: "w-full", loading: st.loading, loadingText: "Submitting..." })}</div><div class="w-full sm:flex-1"><button type="button" data-action="verify-later" class="w-full border border-gray-300 rounded-full py-2.5 text-gray-700 font-semibold hover:bg-gray-50 transition disabled:opacity-50"${st.loading ? " disabled" : ""}>Verify later</button></div></div><p class="text-xs text-gray-500 text-center mt-2">You'll have temporary, limited access until you verify.</p></div></form>`;
  };

  const viewStep5 = () =>
    `<div class="flex flex-col gap-4"><h2 class="text-xl font-bold">Leave your first review</h2><p class="text-sm text-zinc-600">Chinstrap reviews are community-powered. To keep them honest, you can read other members' reviews once you've shared your own.</p><div class="rounded-lg border border-[#2626271F] bg-[#F4F4F4] p-3"><p class="text-sm text-[#262627]">You'll be able to review schools and organizations as soon as your account is verified. You can do it anytime from your profile — until then, the reviews feed stays locked.</p></div>${primaryButton("Continue to Chinstrap", { type: "button", className: "w-full", action: "to-home" })}</div>`;

  // ------------------------------------------------------------ draw
  const draw = () => {
    if (!alive) return;
    unbind();
    const sc = card.querySelector("[data-scroll]");
    const scroll = sc ? sc.scrollTop : 0;
    const prevStep = card.dataset.step;
    const a = document.activeElement;
    const focus = a && card.contains(a) && a.name ? { name: a.name, pos: a.selectionStart } : null;

    const body =
      st.step === 1 ? viewStep1() : st.step === 2 ? viewStep2() : st.step === 3 ? viewStep3() : st.step === 6 ? viewStep6() : st.step === 4 ? fullAccess({}) : st.step === 5 ? viewStep5() : "";
    card.innerHTML = `<div class="flex flex-col gap-3 bg-white rounded-2xl">${st.step <= steps.length ? authStepper(steps, st.step) : ""}<div class="px-5 py-4 xl:px-10 xl:py-8 flex flex-col">${body}</div></div>`;
    card.dataset.step = String(st.step);

    const nsc = card.querySelector("[data-scroll]");
    if (nsc && prevStep === String(st.step)) nsc.scrollTop = scroll;
    if (focus) {
      const el = card.querySelector(`[name="${focus.name}"]`);
      if (el) {
        el.focus({ preventScroll: true });
        try {
          el.setSelectionRange(focus.pos, focus.pos);
        } catch {}
      }
    }
    wire();
  };

  const wire = () => {
    const on = (sel, ev, fn) => card.querySelector(sel)?.addEventListener(ev, fn);
    on("[data-action=stepper-back]", "click", () => {
      if (st.step === 1) history.back();
      else goStep(st.step - 1);
    });

    // Plain text inputs
    const text = (name, fn) =>
      on(`[name="${name}"]`, "input", (e) => {
        if (fn(e.target.value)) draw();
      });
    text("fullname", (v) => setStep1("fullname", v));
    text("username", (v) => setStep1("username", v));
    text("schoolEmail", (v) => {
      const had = !!st.errors.step2.schoolEmail;
      setStep2("schoolEmail", v);
      return had;
    });
    text("verifySchoolEmail", (v) => {
      const had = !!(st.errors.step3.schoolEmail || st.errors.step3.proof);
      setStep3("schoolEmail", v);
      return had;
    });

    unbind = bindControls(card, {
      loaders: {
        schoolCollege: async (query) => {
          const res = await searchOrganizations(query, schoolSearchTypeForLevel(st.step2.experienceLevel));
          return res.data.map(orgOption);
        },
      },
      onAddNew: (name, term) => (name === "schoolCollege" ? openAddSchool(term) : name === "teamClub" ? openAddTeam(term) : null),
      onChange: (name, value, opt) => {
        if (st.step === 1) {
          if (name === "location") {
            // Typing emits "" (pick-only); only redraw when an error must clear.
            const had = !!st.errors.step1.location;
            setStep1("location", value);
            if (had && value) draw();
            else if (had && !value) {
              st.errors.step1.location = "";
              draw();
            }
            return;
          }
          if (name === "dob") {
            if (setStep1("dob", value)) draw();
            return;
          }
          setStep1(name, value);
          return draw();
        }
        if (st.step === 2) {
          if (name === "isCurrentAthlete") setStep2("isCurrentAthlete", value === "current");
          else setStep2(name, value);
          return draw();
        }
        if (st.step === 3) {
          if (name === "schoolCollege") {
            setStep2("schoolCollege", value);
            st.schoolLabel = opt?.label || "";
            st.errors.step2.experienceLevel = "";
            st.errors.step3.general = "";
          } else setStep2(name, value);
          persist();
          return draw();
        }
        if (st.step === 6) {
          setStep3(name, value);
          return draw();
        }
      },
    });

    // Step submits
    const form = card.querySelector("form");
    if (form) form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (st.step === 1) handleStep1();
      else if (st.step === 2) handleEssentials();
      else if (st.step === 3) handleFinish();
      else if (st.step === 6) handleStep3();
    });
    on("[data-action=skip-finish]", "click", () => handleFinish());
    on("[data-action=verify-later]", "click", () => finishTo("/"));
    on("[data-action=full-access-next]", "click", () => goStep(5));
    on("[data-action=to-home]", "click", () => finishTo("/"));
  };

  // ------------------------------------------------------------ submits
  const handleStep1 = async () => {
    const s = st.step1;
    const errs = {};
    if (!s.fullname || !s.fullname.trim()) errs.fullname = "Full name is required";
    if (!s.username || !s.username.trim()) errs.username = "Profile name is required";
    if (!s.dob) errs.dob = "Date of birth is required";
    else if (!isValidDate(s.dob)) errs.dob = "Please enter a valid date (DD/MM/YYYY)";
    if (!s.location) errs.location = "Location is Required";
    if (Object.keys(errs).length) {
      st.errors.step1 = errs;
      draw();
      const first = ["fullname", "username", "dob", "gender", "location"].find((f) => errs[f]);
      if (first) setTimeout(() => card.querySelector(`#step1-field-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
      return;
    }
    st.loading = true;
    draw();
    await sleep(650);
    st.loading = false;
    // Backend age rule (16+ / ≤66 for athletes) — shown under the date picker.
    const ageErr = dobAgeError(s.dob, ROLE);
    if (ageErr) {
      st.errors.step1 = { dob: ageErr };
      return draw();
    }
    st.step1.fullname = s.fullname.trim();
    st.step1.username = s.username.trim();
    setSession({ fullName: st.step1.fullname });
    st.errors.step1 = {};
    goStep(2);
  };

  const handleEssentials = () => {
    const s = st.step2;
    const errs = {};
    if (!s.primarySport) errs.primarySport = "Primary sport is required";
    if (!s.experienceLevel) errs.experienceLevel = "Level of play is required";
    const email = s.schoolEmail?.trim() || "";
    if (email && isGenericEmailDomain(email)) errs.schoolEmail = "Use your school or college email, not a personal address (Gmail, Yahoo, etc.).";
    if (Object.keys(errs).length) {
      st.errors.step2 = errs;
      return draw();
    }
    st.errors.step2 = {};
    goStep(3);
  };

  const handleFinish = async () => {
    const s = st.step2;
    const schoolEmail = s.schoolEmail?.trim() || "";
    if (schoolEmail && !s.schoolCollege) {
      st.errors.step3 = { ...st.errors.step3, general: "Select your school to verify with your school email, or clear the email to verify another way." };
      return draw();
    }
    st.loading = true;
    draw();
    try {
      if (s.schoolCollege && (s.experienceLevel === "highSchool" || s.experienceLevel === "college")) {
        const org = await getOrganization(s.schoolCollege);
        const orgType = org?.orgType || "";
        const isCollege = /college|university/i.test(orgType);
        let message = "";
        if (s.experienceLevel === "highSchool" && isCollege)
          message = "Your level of play is High School, but the school you selected is a college/university. Pick your high school, or change your level of play.";
        else if (s.experienceLevel === "college" && orgType && !isCollege)
          message = "Your level of play is College, but the school you selected is a high school. Pick your college/university, or change your level of play.";
        if (message) {
          st.errors.step3 = { ...st.errors.step3, general: message };
          st.loading = false;
          return draw();
        }
      }
      await sleep(600); // athleteSignup(2, …)
      saveRoleData(ROLE, { step2: { ...s }, schoolLabel: st.schoolLabel });
      setSession({ signupCompleted: true });
      if (schoolEmail) {
        await sleep(300); // athleteSignup(3, { schoolEmail })
        toast.success("We’ve emailed a verification link to your school email — open it to confirm your school affiliation.");
        st.loading = false;
        return finishTo("/");
      }
      st.loading = false;
      goStep(6);
    } catch {
      st.loading = false;
      st.errors.step3 = { general: "Something went wrong" };
      draw();
    }
  };

  const handleStep3 = async () => {
    const s = st.step3;
    if (!(s.schoolEmail?.trim() || s.sportsProof || s.schoolAffiliation)) {
      st.errors.step3 = { proof: "Provide at least one: school email, sports proof, or a school / team affiliation document." };
      return draw();
    }
    if (s.schoolEmail?.trim() && isGenericEmailDomain(s.schoolEmail.trim())) {
      st.errors.step3 = { schoolEmail: "Use your school or college email, not a personal address (Gmail, Yahoo, etc.)." };
      return draw();
    }
    st.loading = true;
    draw();
    await sleep(800);
    st.loading = false;
    saveRoleData(ROLE, { verification: { schoolEmail: s.schoolEmail?.trim() || "", sportsProof: s.sportsProof, schoolAffiliation: s.schoolAffiliation, status: "pending" } });
    finishTo("/");
  };

  // ------------------------------------------------------------ modals
  const openAddSchool = (name) => {
    const inferOrgType = (n = "") => (/universit/i.test(n) ? "University" : /college/i.test(n) ? "College" : "");
    const f = { orgName: (name || "").trim(), orgType: inferOrgType(name), mascot: "", location: "", sport: "" };
    let errors = {};
    let submitting = false;
    let mUnbind = () => {};
    const m = viewModal("", { className: "md:max-w-[560px] p-4", onClose: () => mUnbind() });
    const mdraw = () => {
      mUnbind();
      const a = document.activeElement;
      const focus = a && m.el.contains(a) && a.name ? { name: a.name, pos: a.selectionStart } : null;
      m.el.innerHTML = `<form class="flex flex-col gap-4" novalidate><div class="flex flex-col gap-1"><h2 class="text-2xl font-bold text-[#262627]">Add your school</h2><p class="text-sm text-[#26262799]">Can't find it in search? Add it here and our team will review it.</p></div>${input({ name: "orgName", label: "School Name*", placeholder: "e.g. Bonner Prendie", value: f.orgName, error: errors.orgName })}${customSelect({ name: "orgType", label: "Organization Type*", placeholder: "e.g. High School, College/University", value: f.orgType, options: organizationList, error: errors.orgType })}${input({ name: "mascot", label: "Mascot", placeholder: "e.g. Friars", value: f.mascot })}${locationInput({ name: "location", label: "Location*", value: f.location, placeholder: "City, State, Country", error: errors.location })}${customSelect({ name: "sport", label: "Sport*", placeholder: "Select a sport", value: f.sport, options: sportsList, error: errors.sport })}${primaryButton("Add School", { className: "w-full mt-2", loading: submitting })}</form>`;
      if (focus) {
        const el = m.el.querySelector(`[name="${focus.name}"]`);
        el?.focus();
        try {
          el?.setSelectionRange(focus.pos, focus.pos);
        } catch {}
      }
      ["orgName", "mascot"].forEach((k) =>
        m.el.querySelector(`[name="${k}"]`).addEventListener("input", (e) => {
          f[k] = e.target.value;
          if (errors[k]) {
            errors[k] = "";
            mdraw();
          }
        })
      );
      mUnbind = bindControls(m.el, {
        onChange: (k, v) => {
          f[k] = v;
          if (k === "location") {
            if (errors.location && v) {
              errors.location = "";
              mdraw();
            }
            return;
          }
          errors[k] = "";
          mdraw();
        },
      });
      m.el.querySelector("form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const n = f.orgName.trim();
        const ne = {};
        if (!n) ne.orgName = "School name is required.";
        else if (!isValidName(n)) ne.orgName = "Please enter a valid school name.";
        if (!f.orgType) ne.orgType = "Organization type is required.";
        if (!locationText(f.location).trim()) ne.location = "Location is required.";
        if (!f.sport) ne.sport = "Sport is required.";
        if (Object.keys(ne).length) {
          errors = ne;
          return mdraw();
        }
        submitting = true;
        mdraw();
        try {
          const res = await suggestOrganization({ orgName: n, orgType: f.orgType, mascot: f.mascot.trim(), location: f.location, sport: f.sport });
          toast.success(res?.message || (res?.existed ? "This school is already on Chinstrap." : "School added — thanks! It'll be reviewed by our team."));
          m.close();
          if (res?.data?.id) {
            const label = res.data.orgName || n;
            rememberOption("schoolCollege", { label, value: res.data.id });
            setStep2("schoolCollege", res.data.id);
            st.schoolLabel = label;
            persist();
            draw();
          }
        } catch (err) {
          submitting = false;
          toast.error(err?.message || "Couldn't add the school. Please try again.");
          mdraw();
        }
      });
    };
    mdraw();
  };

  const openAddTeam = (name) => {
    if (!st.step2.schoolCollege) return toast.error("Select your school first, then add the team.");
    const cat = String(st.step1.gender || "").toLowerCase();
    const f = { teamName: (name || "").trim(), sport: st.step2.primarySport || "", category: cat === "male" ? "men" : cat === "female" ? "women" : "", location: "" };
    let errors = {};
    let submitting = false;
    let mUnbind = () => {};
    const m = viewModal("", { className: "md:max-w-[560px] p-4", onClose: () => mUnbind() });
    const mdraw = () => {
      mUnbind();
      const a = document.activeElement;
      const focus = a && m.el.contains(a) && a.name ? { name: a.name, pos: a.selectionStart } : null;
      m.el.innerHTML = `<form class="flex flex-col gap-4" novalidate><div class="flex flex-col gap-1"><h2 class="text-2xl font-bold text-[#262627]">Add your team</h2><p class="text-sm text-[#26262799]">Can't find your travel team/club? Add it here and it'll be linked to your school.</p></div>${input({ name: "teamName", label: "Team Name*", placeholder: "e.g. Drexel Hill Panthers 16U", value: f.teamName, error: errors.teamName })}${customSelect({ name: "sport", label: "Sport*", placeholder: "Select a sport", value: f.sport, options: genericSportsList, error: errors.sport })}${customSelect({ name: "category", label: "Category", placeholder: "Men's / Women's", value: f.category, options: [{ label: "Men's", value: "men" }, { label: "Women's", value: "women" }] })}${input({ name: "teamLocation", label: "Location", placeholder: "City, State (optional)", value: f.location })}${primaryButton("Add Team", { className: "w-full mt-2", loading: submitting })}</form>`;
      if (focus) {
        const el = m.el.querySelector(`[name="${focus.name}"]`);
        el?.focus();
        try {
          el?.setSelectionRange(focus.pos, focus.pos);
        } catch {}
      }
      m.el.querySelector('[name="teamName"]').addEventListener("input", (e) => {
        f.teamName = e.target.value;
        if (errors.teamName) {
          errors.teamName = "";
          mdraw();
        }
      });
      m.el.querySelector('[name="teamLocation"]').addEventListener("input", (e) => (f.location = e.target.value));
      mUnbind = bindControls(m.el, {
        onChange: (k, v) => {
          f[k] = v;
          errors[k] = "";
          mdraw();
        },
      });
      m.el.querySelector("form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const ne = {};
        if (!f.teamName.trim()) ne.teamName = "Team name is required.";
        else if (!isValidName(f.teamName)) ne.teamName = "Please enter a valid team name.";
        if (!f.sport) ne.sport = "Sport is required.";
        if (Object.keys(ne).length) {
          errors = ne;
          return mdraw();
        }
        submitting = true;
        mdraw();
        try {
          const res = await suggestTeam({ teamName: f.teamName.trim(), organization: st.step2.schoolCollege, sport: f.sport, category: f.category || undefined, location: f.location.trim() || undefined });
          toast.success(res?.existed ? "This team is already on Chinstrap." : res?.message || "Team added — thanks!");
          m.close();
          if (res?.data?.id) {
            const teamName = res.data.teamName || f.teamName.trim();
            if (!st.teams.some((t) => String(t._id) === String(res.data.id))) st.teams = [...st.teams, { _id: res.data.id, teamName }];
            setStep2("teamClub", res.data.id);
            // setStep2 doesn't refetch for teamClub; keep the added team listed.
            persist();
            draw();
          }
        } catch (err) {
          submitting = false;
          toast.error(err?.message || "Couldn't add the team. Please try again.");
          mdraw();
        }
      });
    };
    mdraw();
  };

  // ------------------------------------------------------------ resume (getSignupStatus)
  (async () => {
    await sleep(350);
    if (!alive) return;
    const s = getSession();
    if (s.role && s.role !== ROLE) return navigate(`/signup/role/${s.role}`, { replace: true });
    const claimed = s.claimedProfile && (s.claimedProfile.role || ROLE) === ROLE ? s.claimedProfile : null;
    st.hasPendingClaim = !!claimed;
    if (s.signupCompleted) {
      if (st.hasPendingClaim && s.roleData?.[ROLE]?.verification?.status !== "pending") {
        st.step = 3;
      } else {
        window.removeEventListener("beforeunload", beforeUnload);
        return navigate("/", { replace: true });
      }
    }
    const saved = s.roleData?.[ROLE] || {};
    const cp = claimed?.roleProfile || claimed || {};
    const claimedSport = Array.isArray(cp.sports) ? cp.sports.find((x) => x.isPrimary)?.sport || cp.sports[0]?.sport || "" : cp.primarySport || "";
    Object.assign(st.step1, {
      fullname: saved.step1?.fullname || s.fullName || claimed?.fullname || "",
      username: saved.step1?.username || "",
      dob: saved.step1?.dob || "",
      gender: saved.step1?.gender || "",
      location: saved.step1?.location || cp.location || "",
      avatar: saved.step1?.avatar || null,
    });
    Object.assign(st.step2, saved.step2 || {});
    if (!st.step2.primarySport && claimedSport) st.step2.primarySport = claimedSport;
    if (!st.step2.schoolCollege && cp.school) st.step2.schoolCollege = cp.school;
    st.schoolLabel = saved.schoolLabel || "";
    st.step3.schoolEmail = saved.step3?.schoolEmail || st.step2.schoolEmail || "";
    if (st.step2.schoolCollege && st.schoolLabel) rememberOption("schoolCollege", { label: st.schoolLabel, value: st.step2.schoolCollege });
    if (!s.signupCompleted) st.step = s.roleStep > 0 ? s.roleStep + 1 : 1;
    if (![1, 2, 3, 4, 5, 6].includes(st.step)) st.step = 1;
    if (st.step2.schoolCollege) await fetchTeams();
    draw();
  })();

  return () => {
    alive = false;
    unbind();
    window.removeEventListener("beforeunload", beforeUnload);
    document.querySelectorAll("[aria-modal=true]").forEach((m) => m.querySelector("[data-modal-close]")?.click());
  };
}
