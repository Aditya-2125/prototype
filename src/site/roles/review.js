// Inline "Leave a Review" for the parent signup's first-review step.
// Port of components/WriteReview/ReviewModal.jsx (orgOnly + inline) →
// WriteReview.jsx (org/school path: location filter + school search, sport
// picker, the organization question set, page 2 overall rating + feedback +
// confirmations) and AddUser.jsx (add an org/agent not on Chinstrap yet).
// The Google-Places half of SchoolSearchField is replaced by the simulated
// directory's "On Chinstrap" matches; submission is simulated.
import { esc, asset, input, primaryButton, toast, sleep } from "../ui.js";
import { customSelect, locationInput, bindControls } from "./controls.js";
import { sportsList, organizationList, getSportLabel, getOrgDisplayName, isValidName, ORG_REVIEW_QUESTIONS, searchProfiles } from "./data.js";

const STAR = "M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z";
const SIZES = { sm: "w-4 h-4", md: "w-5 h-5", lg: "w-6 h-6", xl: "w-8 h-8" };
/** ui/inputs/Rating.jsx */
function rating(value, { size = "md", readonly = false, key = "" } = {}) {
  return `<div class="flex items-center gap-1"${key ? ` data-rating="${key}"` : ""}><div class="flex items-center gap-1">${[1, 2, 3, 4, 5]
    .map((n) => {
      const on = n <= value;
      return `<button type="button" data-star="${n}" class="${SIZES[size]} transition-colors duration-200 ${readonly ? "!cursor-auto" : "cursor-pointer"}"${readonly ? " disabled" : ""} aria-label="${n} star${n > 1 ? "s" : ""}"><svg class="w-full h-full ${on ? "" : "text-gray-300"}" fill="${on ? "#F7871B" : "currentColor"}" viewBox="0 0 20 20"><path d="${STAR}"></path></svg></button>`;
    })
    .join("")}</div></div>`;
}
const paintStars = (wrap, v) =>
  wrap.querySelectorAll("[data-star]").forEach((b) => {
    const on = +b.dataset.star <= v;
    const s = b.querySelector("svg");
    s.setAttribute("fill", on ? "#F7871B" : "currentColor");
    s.classList.toggle("text-gray-300", !on);
  });

const xIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>`;
const searchIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search h-5 w-5 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>`;
const spinIcon = `<svg class="animate-spin h-4 w-4 text-[#10B772] absolute right-3 top-1/2 -translate-y-1/2" viewBox="0 0 24 24" fill="none"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"></path></svg>`;
const orgLoc = (o) => [o?.location?.city, o?.location?.state, o?.location?.country].filter(Boolean).join(", ");

// AthleteCard.jsx (cross variant) for the review target.
const targetCard = (p, cross) =>
  `<div class="w-full flex items-center gap-3 p-3 border border-[#2626271F] rounded-xl cursor-pointer bg-[#FFFFFF]"><div class="relative"><img src="${esc(p.avatar || asset("/person/jordan.png"))}" alt="${esc(p.name)}" class="rounded-full object-cover" style="width:50px;height:50px"></div><div class="flex flex-col"><span class="text-lg font-semibold text-[#262627] flex items-center gap-1">${esc(p.name)}</span>${p.sub ? `<p class="text-sm text-[#262627]!">${esc(p.sub)}</p>` : ""}</div><div class="flex items-center gap-3 ml-auto">${cross ? `<button type="button" data-action="remove-target" aria-label="Remove" class="text-[#262627A3] hover:text-[#262627]">${xIcon}</button>` : ""}</div></div>`;

const AU_FIELDS = {
  organization: [
    ["organizationName", "Organization Name", "text"],
    ["organizationType", "Organization Type", "select", organizationList],
    ["mascot", "Mascot", "text"],
    ["location", "Location", "location"],
    ["primarySport", "Sport", "select", sportsList],
  ],
  agent: [
    ["fullName", "Full Name", "text"],
    ["sports", "Sports ", "multi", sportsList],
    ["agency", "Agency / Company", "text"],
    ["location", "Location", "location"],
  ],
};

/**
 * Mount the inline review form into `container`.
 * opts: { onSubmitted() } — fired after a successful (simulated) submit,
 * the equivalent of WriteReview's `review:created` event.
 */
export function mountInlineReview(container, { onSubmitted } = {}) {
  const st = {
    view: "write", // write | add
    page: 1,
    target: null, // { _id, name, avatar, sub, role, sports[] }
    locationFilter: "",
    query: "",
    matches: [],
    searching: false,
    hasSearched: false,
    open: false,
    sport: "",
    questions: {},
    review: "",
    isAnonymous: true,
    isChecked: false,
    errors: {},
    submitting: false,
    add: null,
  };
  let unbind = () => {};
  let timer;
  let alive = true;

  const sportOptions = () => (st.target?.sports || []).filter(Boolean).map((s) => ({ value: s, label: getSportLabel(s) || s }));
  const computed = () => Math.round(ORG_REVIEW_QUESTIONS.reduce((n, q) => n + Math.min(5, Math.max(1, st.questions[q.key] || 1)), 0) / ORG_REVIEW_QUESTIONS.length);

  const dropdownHtml = () => {
    if (!st.open || (!st.matches.length && st.query.trim().length < 2)) return "";
    const rows = st.matches
      .map((o, i) => `<li><button type="button" data-match="${i}" class="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 text-[#262627]"><span class="font-medium block">${esc(getOrgDisplayName(o) || o.orgName)}</span>${orgLoc(o) ? `<span class="text-xs text-zinc-400">${esc(orgLoc(o))}</span>` : ""}</button></li>`)
      .join("");
    const add = st.query.trim().length >= 2 ? `<li class="${st.matches.length ? "border-t border-zinc-100" : ""}"><button type="button" data-action="add-org" class="w-full text-left px-4 py-2.5 text-sm font-semibold text-[#10B772] hover:bg-gray-50">Can't find it? Add “${esc(st.query.trim())}”</button></li>` : "";
    if (!st.matches.length) return "";
    return `<ul data-school-dd class="absolute left-0 right-0 top-full mt-1 bg-white border border-zinc-200 rounded-lg shadow-lg z-[9999] max-h-60 overflow-y-auto">${st.matches.length ? `<li class="px-4 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">On Chinstrap</li>` : ""}${rows}${add}</ul>`;
  };
  const noMatchHtml = () =>
    st.hasSearched && !st.searching && st.query.trim().length >= 2 && !st.matches.length
      ? `<div class="mt-2 rounded-lg gap-1 p-3 border border-[#2626271F] bg-[#F4F4F4]"><span class="text-base font-bold text-[#262627]">Can't find the school you're looking for?</span><span class="font-normal text-sm"> It looks like this school or organization isn't on ChinStrap yet.</span><div class="flex flex-wrap gap-4 items-center mt-2"><button type="button" data-action="add-org" class="text-base text-[#10B772] leading-6 hover:underline">Add it to Leave a Review</button></div></div>`
      : "";

  const page1 = () => {
    const t = st.target;
    const sports = sportOptions();
    return `<div class="flex flex-col gap-6"><p class="text-2xl! font-bold! text-[#262627]!">Leave a Review</p><div class="flex flex-col gap-6"><div class="flex flex-col gap-1"><p class="text-[#262627A3]! text-sm font-bold! uppercase">You are reviewing</p><div class="flex flex-col gap-2">${t ? targetCard(t, true) : ""}${
      !t
        ? `<div class="w-full mt-2 relative"><label class="block text-sm font-semibold mb-2">Who are you reviewing? <span class="text-red-500!">*</span></label><p class="text-xs text-zinc-400 mb-3">Search for the school, college/university, or organization and pick it from the list. If it isn't on ChinStrap yet, add it and review it right away.</p><div class="mb-3">${locationInput({ name: "locationFilter", placeholder: "Filter by city, state or country...", value: st.locationFilter, className: "w-full text-sm" })}</div><div class="flex flex-col gap-1 w-full"><div class="relative" data-school-wrap><input type="text" data-school-input value="${esc(st.query)}" placeholder="Search for a school, college/university, or org..." class="w-full border rounded-lg py-1.5 px-3 pr-10 ${st.errors.selectedProfile ? "border-red-500" : "border-[#E4E5E8]"}" autocomplete="off">${st.searching ? spinIcon : searchIcon}${dropdownHtml()}</div>${noMatchHtml()}</div>${st.errors.selectedProfile ? `<span class="text-red-500 text-sm">${esc(st.errors.selectedProfile)}</span>` : ""}</div>`
        : ""
    }</div></div>${
      t && sports.length
        ? `<div class="flex flex-col gap-2"><p class="text-sm font-bold! text-[#262627]! uppercase">Which sport are you reviewing? <span class="text-red-500!">*</span></p>${customSelect({ name: "reviewSport", placeholder: "Select a sport", value: st.sport, options: sports })}${st.errors.sport ? `<p class="text-red-500! text-sm">${esc(st.errors.sport)}</p>` : ""}</div>`
        : ""
    }${
      t
        ? `<div class="flex flex-col gap-4"><p class="text-sm font-bold! text-[#262627]! uppercase">Rate your experience</p>${ORG_REVIEW_QUESTIONS.map((q) => `<div class="flex flex-col gap-2"><p class="text-sm text-[#262627]">${esc(q.label)}</p>${rating(st.questions[q.key] || 1, { size: "lg", key: q.key })}</div>`).join("")}</div>`
        : ""
    }<div class="sticky bottom-0 bg-white p-2">${primaryButton("Next", { type: "button", className: "w-full", action: "review-next" })}</div></div></div>`;
  };

  const page2 = () => {
    const r = computed();
    const v = st.errors.violations || [];
    return `<form data-review-form novalidate><div class="flex flex-col gap-6"><div class="flex items-center gap-3"><button type="button" data-action="review-back" class="text-[#262627] hover:opacity-70" aria-label="Back"><svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M15 18l-6-6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg></button><p class="text-2xl! font-bold! text-[#262627]!">Leave a Review</p></div><div class="flex flex-col gap-6">${st.target ? targetCard(st.target, false) : ""}<div class="flex flex-col gap-1 p-4 bg-[#F9F9F9] rounded-xl border border-[#2626271F]"><p class="text-sm font-bold! text-[#262627A3]! uppercase">Your overall rating</p><div class="flex items-center gap-3 mt-1">${rating(r, { size: "xl", readonly: true })}<span class="text-2xl font-bold text-[#262627]">${r > 0 ? r.toFixed(1) : "0"}</span></div><p class="text-xs text-[#262627A3] mt-1">Computed from your question ratings</p></div><div class="flex flex-col gap-1"><p class="text-sm font-bold! text-[#262627]!">Share your feedback</p><textarea name="review" rows="4" class="border border-[#2626273D] text-[#262627] py-3 px-4 rounded-lg outline-0" placeholder="Tell us what stood out about your experience...">${esc(st.review)}</textarea></div><div class="flex flex-col gap-3"><div class="flex items-center gap-2"><input type="checkbox" class="h-5 w-5" id="isAnonymous" name="isAnonymous"${!st.isAnonymous ? " checked" : ""}><label for="isAnonymous" class="leading-6 text-base! tracking-normal text-red-500!">Display User Name for this review.</label></div><div class="flex gap-2"><input type="checkbox" class="h-6 w-6" id="isChecked" name="isChecked"${st.isChecked ? " checked" : ""}><label for="isChecked" class="leading-6 text-base! tracking-normal text-[#262627]!">I confirm this review is honest and based on my personal experience. Read our<span class="ml-1 text-[#10B772] cursor-pointer font-bold!">Review Guidelines</span>.<span class="text-red-500!">*</span></label></div>${st.errors.isChecked ? `<p class="text-red-500! text-sm">${esc(st.errors.isChecked)}</p>` : ""}</div><div class="flex flex-col gap-2 sticky bottom-0 bg-white p-2">${primaryButton(st.submitting ? "Submitting..." : "Submit Review", { className: "w-full", loading: st.submitting, loadingText: "Submitting..." })}${v.length ? `<ul class="text-red-500! text-sm list-disc list-inside text-left">${v.map((x) => `<li>${esc(x.message)}</li>`).join("")}</ul>` : ""}${st.errors.backend ? `<p class="text-red-500! text-sm text-center">${esc(st.errors.backend)}</p>` : ""}</div></div></div></form>`;
  };

  const addUser = () => {
    const a = st.add;
    const fields = AU_FIELDS[a.role]
      .map(([k, label, type, opts]) => {
        const err = a.errors[k];
        if (type === "text") return input({ name: `au_${k}`, label, placeholder: `Enter ${label}`, value: a.values[k] || "", error: err });
        if (type === "select") return customSelect({ name: `au_${k}`, label, options: opts, value: a.values[k] || "", error: err, dropdownClassName: "min-h-10! overflow-y-auto!" });
        if (type === "multi") return customSelect({ name: `au_${k}`, label, multiple: true, options: opts, value: a.values[k] || [], error: err });
        return `<div class="flex flex-col gap-1"><label class="text-sm font-bold text-[#262627]">${esc(label)}</label>${locationInput({ name: `au_${k}`, value: a.values[k] || "", error: err, placeholder: "City, State, Country" })}</div>`;
      })
      .join("");
    const roleBtn = (v, label, icon) =>
      `<button type="button" data-au-role="${v}" class="w-full flex items-center justify-center gap-2 py-1 px-3 rounded-full border ${a.role === v ? "border-[#0aa162] bg-[#10B772]/10" : "border-gray-300"}"><img alt="${label}" width="16" height="16" src="${asset(icon)}"><p class="text-sm">${label}</p></button>`;
    return `<div class="flex flex-col gap-6"><div class="flex gap-2 items-center"><button type="button" data-action="au-back" aria-label="Back"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left"><path d="m15 18-6-6 6-6"></path></svg></button><span class="text-2xl font-bold text-[#262627]">Add User to Leave a Review</span></div><form data-au-form class="flex flex-col gap-4" novalidate><div class="flex flex-col gap-2"><span class="text-sm font-bold text-[#262627]">Who are you reviewing?*</span><div class="flex gap-2">${roleBtn("organization", "Organizations", "/icon/organization.png")}${roleBtn("agent", "Agents", "/icon/agent.png")}</div></div><div class="flex flex-col gap-3">${fields}</div>${primaryButton("Continue", { className: "w-full" })}</form></div>`;
  };

  const draw = () => {
    if (!alive) return;
    unbind();
    const a = document.activeElement;
    const focus = a && container.contains(a) ? { name: a.name || (a.hasAttribute("data-school-input") ? "__school" : ""), pos: a.selectionStart } : null;
    container.innerHTML = `<div class="w-full">${st.view === "add" ? addUser() : st.page === 1 ? page1() : page2()}</div>`;
    if (focus?.name) {
      const el = focus.name === "__school" ? container.querySelector("[data-school-input]") : container.querySelector(`[name="${focus.name}"]`);
      if (el) {
        el.focus({ preventScroll: true });
        try {
          el.setSelectionRange(focus.pos, focus.pos);
        } catch {}
      }
    }
    wire();
  };

  const runSearch = () => {
    clearTimeout(timer);
    const q = st.query;
    if (q.trim().length < 2) {
      st.matches = [];
      st.hasSearched = false;
      st.searching = false;
      return draw();
    }
    timer = setTimeout(async () => {
      st.searching = true;
      draw();
      const res = await searchProfiles(q, st.locationFilter);
      if (!alive || q !== st.query) return;
      st.matches = res.results || [];
      st.searching = false;
      st.hasSearched = true;
      st.open = true;
      draw();
    }, 400);
  };

  const pickOrg = (o) => {
    st.target = { _id: o._id, name: getOrgDisplayName(o) || o.orgName, avatar: o.avatar, sub: o.orgType, role: "organization", sports: o.sports || [] };
    st.query = "";
    st.matches = [];
    st.open = false;
    st.questions = {};
    st.sport = "";
    st.errors = {};
    draw();
  };
  const openAdd = (name) => {
    st.add = { role: "organization", values: { organizationName: (name || "").trim(), location: st.locationFilter || "" }, errors: {} };
    st.view = "add";
    draw();
  };

  const wire = () => {
    const on = (sel, ev, fn) => container.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, fn));
    if (st.view === "add") {
      const a = st.add;
      on("[data-action=au-back]", "click", () => {
        st.view = "write";
        draw();
      });
      on("[data-au-role]", "click", (e) => {
        const role = e.currentTarget.dataset.auRole;
        const prevName = a.values.organizationName || a.values.fullName || "";
        a.role = role;
        a.values = { ...a.values };
        if (prevName) role === "organization" ? (a.values.organizationName = prevName) : (a.values.fullName = prevName);
        a.errors = {};
        draw();
      });
      container.querySelectorAll("[data-au-form] input[name^=au_]").forEach((el) =>
        el.addEventListener("input", () => {
          const k = el.name.slice(3);
          a.values[k] = el.value;
          if (a.errors[k]) {
            delete a.errors[k];
            draw();
          }
        })
      );
      unbind = bindControls(container, {
        onChange: (name, v) => {
          const k = name.slice(3);
          a.values[k] = v;
          if (k === "location" && !v && !a.errors.location) return;
          delete a.errors[k];
          draw();
        },
      });
      container.querySelector("[data-au-form]").addEventListener("submit", (e) => {
        e.preventDefault();
        const errs = {};
        AU_FIELDS[a.role].forEach(([k]) => {
          const v = a.values[k];
          const empty = !v || (Array.isArray(v) && !v.length);
          if (empty) {
            if (k !== "mascot") errs[k] = "This field is required";
          } else if ((k === "organizationName" || k === "fullName") && !isValidName(v)) errs[k] = "Please enter a valid name";
        });
        if (Object.keys(errs).length) {
          a.errors = errs;
          return draw();
        }
        const name = a.role === "organization" ? a.values.organizationName : a.values.fullName;
        st.target = {
          _id: "new_" + Date.now(),
          name,
          avatar: "",
          sub: a.role === "organization" ? a.values.organizationType : a.values.agency,
          role: a.role,
          // userData.sports isn't set by AddUser, so no sport picker shows.
          sports: [],
        };
        st.questions = {};
        st.view = "write";
        st.page = 1;
        draw();
      });
      return;
    }

    if (st.page === 1) {
      const si = container.querySelector("[data-school-input]");
      if (si) {
        si.addEventListener("input", () => {
          st.query = si.value;
          st.open = true;
          if (st.errors.selectedProfile) delete st.errors.selectedProfile;
          runSearch();
        });
        si.addEventListener("focus", () => {
          if (st.matches.length && !st.open) {
            st.open = true;
            draw();
          }
        });
      }
      on("[data-match]", "click", (e) => pickOrg(st.matches[+e.currentTarget.dataset.match]));
      on("[data-action=add-org]", "click", () => openAdd(st.query));
      on("[data-action=remove-target]", "click", (e) => {
        e.stopPropagation();
        st.target = null;
        st.questions = {};
        draw();
      });
      container.querySelectorAll("[data-rating]").forEach((w) => {
        const key = w.dataset.rating;
        w.querySelectorAll("[data-star]").forEach((b) => {
          b.addEventListener("mouseenter", () => paintStars(w, +b.dataset.star));
          b.addEventListener("mouseleave", () => paintStars(w, st.questions[key] || 1));
          b.addEventListener("click", () => {
            st.questions[key] = Math.max(1, +b.dataset.star);
            paintStars(w, st.questions[key]);
          });
        });
      });
      unbind = bindControls(container, {
        onChange: (name, v) => {
          if (name === "locationFilter") {
            st.locationFilter = typeof v === "object" ? v.address : v;
            if (v && st.query.trim().length >= 2) runSearch();
            return;
          }
          if (name === "reviewSport") {
            st.sport = v;
            delete st.errors.sport;
            draw();
          }
        },
      });
      on("[data-action=review-next]", "click", () => {
        if (!st.target) {
          st.errors = { selectedProfile: "Please select a profile to review or Add Profile" };
          return draw();
        }
        if (st.target.role === "organization" && sportOptions().length > 0 && !st.sport) {
          st.errors = { sport: "Please select which sport you're reviewing" };
          return draw();
        }
        st.errors = {};
        st.page = 2;
        draw();
      });
      return;
    }

    // page 2
    on("[data-action=review-back]", "click", () => {
      st.page = 1;
      draw();
    });
    const ta = container.querySelector("[name=review]");
    ta.addEventListener("input", () => (st.review = ta.value));
    container.querySelector("#isAnonymous").addEventListener("change", (e) => (st.isAnonymous = !e.target.checked));
    container.querySelector("#isChecked").addEventListener("change", (e) => {
      st.isChecked = e.target.checked;
      if (st.errors.isChecked) {
        delete st.errors.isChecked;
        draw();
      }
    });
    container.querySelector("[data-review-form]").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (computed() < 1) return toast.error("Please give at least a 1-star rating before submitting.");
      if (!st.isChecked) {
        st.errors = { isChecked: "Please confirm that your review is honest" };
        return draw();
      }
      // Simulated rules-based moderation (links / emails / phone numbers).
      const violations = [];
      if (/https?:\/\/|www\./i.test(st.review)) violations.push({ code: "link", message: "Reviews can't include links." });
      if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(st.review)) violations.push({ code: "email", message: "Reviews can't include email addresses." });
      if (/\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/.test(st.review)) violations.push({ code: "phone", message: "Reviews can't include phone numbers." });
      st.errors = {};
      st.submitting = true;
      draw();
      await sleep(800);
      st.submitting = false;
      if (violations.length) {
        st.errors = { backend: "Your review doesn't meet our community guidelines. See the details below.", violations };
        toast.error(violations.map((v) => `• ${v.message}`).join("\n"));
        return draw();
      }
      toast.success("Review submitted successfully!");
      onSubmitted?.({ target: st.target, rating: computed(), sport: st.sport, reviewText: st.review, isAnonymous: st.isAnonymous });
    });
  };

  // Close the school dropdown on outside clicks (SchoolSearchField).
  const outside = (e) => {
    if (!st.open) return;
    const w = container.querySelector("[data-school-wrap]");
    if (w && !w.contains(e.target)) {
      st.open = false;
      draw();
    }
  };
  document.addEventListener("mousedown", outside);

  draw();
  return () => {
    alive = false;
    clearTimeout(timer);
    unbind();
    document.removeEventListener("mousedown", outside);
  };
}
