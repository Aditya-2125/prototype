// /signup/role/parent — port of chinstrap/src/app/(auth)/signup/role/parent/page.jsx
// Steps: 1 "Let's get you started" → 2 "Link your athlete" (skippable) →
// 3 FullAccess ("leave your first review") → 4 inline first review.
// Backend calls are simulated; progress persists via saveRoleData.
import { esc, input, primaryButton, authShell, sleep } from "../ui.js";
import { getSession, setSession, saveRoleData } from "../store.js";
import { authStepper, customSelect, locationInput, fileUploader, fullAccess, bindControls, locationText } from "./controls.js";
import { getSportLabel, searchAthletes } from "./data.js";
import { mountInlineReview } from "./review.js";

const ROLE = "parent";
const steps = [
  { step: 1, title: "Let’s get you started" },
  { step: 2, title: "Link your athlete" },
];
const relationshipOptions = [
  { label: "Mother", value: "mother" },
  { label: "Father", value: "father" },
  { label: "Guardian", value: "guardian" },
  { label: "Step Parent", value: "step-parent" },
  { label: "Grandparent", value: "grandparent" },
  { label: "Sibling", value: "sibling" },
  { label: "Other", value: "other" },
];
const xIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>`;
const searchIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>`;

const avatar = (a) =>
  `<div class="w-10 h-10 rounded-full bg-gray-200 overflow-hidden shrink-0">${a.avatar ? `<img src="${esc(a.avatar)}" alt="${esc(a.fullname)}" class="w-full h-full object-cover">` : `<div class="w-full h-full flex items-center justify-center text-gray-500 font-bold">${esc((a.fullname || "").charAt(0).toUpperCase())}</div>`}</div>`;

export function render(root, { navigate }) {
  root.innerHTML = authShell("");
  const card = root.querySelector("#auth-card");
  card.innerHTML = `<div class="flex flex-col gap-3 bg-white rounded-2xl p-10"><p class="text-center">Loading your progress...</p></div>`;

  const st = {
    step: 1,
    form: { fullname: "", relationshipType: "", location: "", avatar: null, linkedAthlete: "" },
    errors: {},
    searchResults: [],
    isSearching: false,
    selected: [],
    busy: false,
  };
  let unbind = () => {};
  let unmountReview = () => {};
  let alive = true;
  let searchTimer;

  const beforeUnload = (e) => {
    e.preventDefault();
    e.returnValue = "You have unsaved changes. Are you sure you want to leave?";
    return e.returnValue;
  };
  window.addEventListener("beforeunload", beforeUnload);
  const leave = (path = "/") => {
    window.removeEventListener("beforeunload", beforeUnload);
    setSession({ signupCompleted: true });
    navigate(path);
  };

  const persist = () =>
    saveRoleData(ROLE, { fullname: st.form.fullname, relationshipType: st.form.relationshipType, location: st.form.location, avatar: st.form.avatar, linkedAthletes: st.selected }, st.step - 1);
  const goStep = (n) => {
    st.step = n;
    persist();
    draw();
  };
  const handleChange = (name, value) => {
    st.form[name] = value;
    const had = !!st.errors[name];
    st.errors = { ...st.errors, [name]: "" };
    return had;
  };

  // ---------------------------------------------------------------- views
  const view1 = () => {
    const e = st.errors;
    return `<form data-form class="flex flex-col gap-3" novalidate><div data-scroll class="flex flex-col gap-3 overflow-y-auto max-h-[50vh] pb-2 scrollbar-hidden">${fileUploader({ name: "avatar", value: st.form.avatar })}${input({ name: "fullname", label: "Full Name", placeholder: "Enter your full name", value: st.form.fullname, error: e.fullname, disabled: true, className: "bg-gray-100 cursor-not-allowed" })}${customSelect({ name: "relationshipType", label: "Relationship Type*", value: st.form.relationshipType, options: relationshipOptions, error: e.relationshipType })}${locationInput({ name: "location", label: "Location", required: true, value: st.form.location, error: e.location, placeholder: "City, State, Country" })}${e.api ? `<p class="text-red-500 text-xs">${esc(e.api)}</p>` : ""}</div>${primaryButton("Continue", { className: "w-full mt-2", loading: st.busy })}</form>`;
  };

  const view2 = () => {
    const sel = st.selected
      .map((a) => `<div class="flex items-center gap-3 bg-zinc-100 border border-zinc-300 rounded-lg px-3 py-2">${avatar(a)}<div class="flex-1 min-w-0"><span class="block text-sm font-semibold capitalize truncate">${esc(a.fullname)}</span>${a.primarySport ? `<span class="block text-xs text-gray-600">${esc(getSportLabel(a.primarySport))}</span>` : ""}</div><button type="button" data-remove="${esc(a._id)}" aria-label="Remove ${esc(a.fullname)}" class="text-zinc-500 hover:text-zinc-700">${xIcon}</button></div>`)
      .join("");
    const results = st.searchResults
      .map((a) => {
        const isSel = st.selected.some((x) => x._id === a._id);
        return `<div data-result="${esc(a._id)}" class="flex items-center gap-3 p-2 cursor-pointer rounded ${isSel ? "bg-gray-200 cursor-not-allowed opacity-50" : "hover:bg-gray-100"}">${avatar(a)}<div class="flex-1 min-w-0"><span class="block text-sm capitalize font-semibold truncate">${esc(a.fullname)}</span>${a.primarySport ? `<span class="block text-xs text-gray-600">${esc(getSportLabel(a.primarySport))}</span>` : ""}</div>${isSel ? `<span class="text-green-600 font-semibold text-sm shrink-0">✓ Selected</span>` : ""}</div>`;
      })
      .join("");
    return `<form data-form class="flex flex-col gap-3" novalidate><div data-scroll class="flex flex-col gap-3 overflow-y-auto max-h-[50vh] pb-2 scrollbar-hidden"><label for="linkedAthlete">Link athletes</label>${sel ? `<div class="flex flex-col gap-2 mb-2">${sel}</div>` : ""}<div class="w-full relative"><input type="text" id="linkedAthlete" name="linkedAthlete" value="${esc(st.form.linkedAthlete)}" class="border border-zinc-300 py-1.5 px-3 rounded-lg w-full" placeholder="Search name or @username" autocomplete="off"><button type="button" aria-label="Search" class="text-zinc-500 absolute right-4 top-1/2 -translate-y-1/2">${searchIcon}</button></div>${st.isSearching ? `<span class="text-sm text-gray-500">Searching...</span>` : ""}${results ? `<div class="border border-zinc-300 rounded-lg bg-white shadow p-2 max-h-60 overflow-y-auto">${results}</div>` : ""}${st.errors.linkedAthlete ? `<span class="text-red-500 text-sm">${esc(st.errors.linkedAthlete)}</span>` : ""}</div>${primaryButton("Finish Setup", { className: "w-full mt-2", loading: st.busy })}<button type="button" data-action="skip" class="w-full text-sm text-[#26262799] hover:text-[#262627] transition cursor-pointer"${st.busy ? " disabled" : ""}>Skip for now</button></form>`;
  };

  const view4 = () =>
    `<div class="flex flex-col gap-4"><p class="text-sm text-zinc-600">Chinstrap reviews are community-powered. Review a school or organization below to unlock the full reviews feed — it only takes a minute.</p><div data-review-slot></div><button type="button" data-action="review-skip" class="text-green-500 font-bold">Skip for now</button></div>`;

  // ---------------------------------------------------------------- draw / wire
  const draw = () => {
    if (!alive) return;
    unbind();
    unmountReview();
    unmountReview = () => {};
    const sc = card.querySelector("[data-scroll]");
    const scroll = sc ? sc.scrollTop : 0;
    const same = card.dataset.step === String(st.step);
    const a = document.activeElement;
    const focus = a && card.contains(a) && a.name ? { name: a.name, pos: a.selectionStart } : null;

    const body =
      st.step === 1 ? view1() : st.step === 2 ? view2() : st.step === 3 ? fullAccess({ text: "One last step — leave your first review to unlock reading everyone else's.", skip: true }) : st.step === 4 ? view4() : "";
    card.innerHTML = `<div class="flex flex-col gap-3 bg-white rounded-2xl">${st.step <= steps.length ? authStepper(steps, st.step) : ""}<div class="px-5 py-4 xl:px-10 xl:py-8 flex flex-col">${body}</div></div>`;
    card.dataset.step = String(st.step);
    const nsc = card.querySelector("[data-scroll]");
    if (nsc && same) nsc.scrollTop = scroll;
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
    const on = (sel, ev, fn) => card.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, fn));
    on("[data-action=stepper-back]", "click", () => {
      if (st.step === 1) history.back();
      else goStep(st.step - 1);
    });
    on("[data-action=full-access-next]", "click", () => goStep(4));
    on("[data-action=full-access-skip]", "click", () => leave("/"));
    on("[data-action=review-skip]", "click", () => leave("/"));

    if (st.step === 1) {
      unbind = bindControls(card, {
        onChange: (name, v) => {
          if (name === "location") {
            const had = handleChange("location", v);
            if (had && v) draw();
            else if (had) draw();
            return;
          }
          handleChange(name, v);
          draw();
        },
      });
    }

    if (st.step === 2) {
      const si = card.querySelector("[name=linkedAthlete]");
      si.addEventListener("input", () => {
        handleChange("linkedAthlete", si.value);
        clearTimeout(searchTimer);
        if (!si.value.trim()) {
          st.searchResults = [];
          return draw();
        }
        const q = si.value;
        searchTimer = setTimeout(async () => {
          st.isSearching = true;
          draw();
          try {
            const res = await searchAthletes(q);
            if (!alive || q !== st.form.linkedAthlete) return;
            st.searchResults = res.results || [];
          } catch {}
          st.isSearching = false;
          draw();
        }, 400);
      });
      on("[data-result]", "click", (e) => {
        const ath = st.searchResults.find((x) => x._id === e.currentTarget.dataset.result);
        if (!ath || st.selected.some((x) => x._id === ath._id)) return;
        st.selected = [...st.selected, ath];
        st.form.linkedAthlete = "";
        st.searchResults = [];
        st.errors = { ...st.errors, linkedAthlete: "" };
        persist();
        draw();
      });
      on("[data-remove]", "click", (e) => {
        const id = e.currentTarget.dataset.remove;
        st.selected = st.selected.filter((x) => x._id !== id);
        persist();
        draw();
      });
      on("[data-action=skip]", "click", async () => {
        st.busy = true;
        draw();
        await sleep(500); // parentSignup({ step: 2, linkedAthletes: [] })
        st.busy = false;
        st.selected = [];
        setSession({ signupCompleted: true });
        goStep(3);
      });
    }

    if (st.step === 4) {
      unmountReview = mountInlineReview(card.querySelector("[data-review-slot]"), {
        onSubmitted: (review) => {
          saveRoleData(ROLE, { firstReview: review });
          leave("/");
        },
      });
    }

    const form = card.querySelector("form[data-form]");
    if (form) form.addEventListener("submit", (e) => {
      e.preventDefault();
      handleSubmit();
    });
  };

  const validateStep = () => {
    const e = {};
    if (st.step === 1) {
      if (!st.form.fullname.trim()) e.fullname = "Full name is required.";
      if (!st.form.relationshipType) e.relationshipType = "Select a relationship.";
      if (!locationText(st.form.location).trim()) e.location = "Location is required.";
    }
    if (st.step === 2 && st.selected.length === 0) e.linkedAthlete = "You must link at least one athlete.";
    st.errors = e;
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateStep()) return draw();
    if (st.step === 1) {
      st.busy = true;
      draw();
      await sleep(550); // parentSignup({ step: 1, … })
      st.busy = false;
      return goStep(2);
    }
    if (st.step === 2) {
      st.busy = true;
      draw();
      await sleep(600); // parentSignup({ step: 2, linkedAthletes })
      st.busy = false;
      saveRoleData(ROLE, { linkedAthletes: st.selected, linkRequests: st.selected.map((a) => ({ athleteId: a._id, status: "pending" })) });
      setSession({ signupCompleted: true });
      return goStep(3);
    }
  };

  // ---------------------------------------------------------------- resume (getSignupStatus)
  (async () => {
    await sleep(350);
    if (!alive) return;
    const s = getSession();
    if (s.role && s.role !== ROLE) return navigate(`/signup/role/${s.role}`, { replace: true });
    if (s.signupCompleted) {
      window.removeEventListener("beforeunload", beforeUnload);
      return navigate("/", { replace: true });
    }
    const saved = s.roleData?.[ROLE] || {};
    const claimed = s.claimedProfile && s.claimedProfile.role === ROLE ? s.claimedProfile : null;
    st.form = {
      fullname: saved.fullname || s.fullName || claimed?.fullname || "",
      relationshipType: saved.relationshipType || "",
      location: saved.location || claimed?.roleProfile?.location || "",
      avatar: saved.avatar || null,
      linkedAthlete: "",
    };
    st.selected = Array.isArray(saved.linkedAthletes) ? saved.linkedAthletes : [];
    st.step = s.roleStep > 0 ? s.roleStep + 1 : 1;
    if (![1, 2, 3, 4].includes(st.step)) st.step = 1;
    draw();
  })();

  return () => {
    alive = false;
    clearTimeout(searchTimer);
    unbind();
    unmountReview();
    window.removeEventListener("beforeunload", beforeUnload);
  };
}
