// Vanilla ports of the shared inputs used by the chinstrap.com role steppers.
// Each control renders an HTML string (same markup + Tailwind classes as the
// original React component) whose root carries
//   data-control="<type>" data-name="<name>"
// and `bindControls(root, { onChange, loaders, onAddNew })` wires every
// control inside `root`. State always comes from the `value` option, so a
// parent can re-render via innerHTML at any time and simply bind again.
//
// Sources (chinstrap/src/components):
//   authStepper   ← ui/display/AuthStepper.jsx
//   customSelect  ← ui/inputs/CustomSelect.jsx
//   datePicker    ← ui/inputs/DatePicker.jsx
//   yearPicker    ← ui/inputs/YearPicker.jsx
//   locationInput ← ui/inputs/LocationInput.jsx   (suggestions simulated)
//   fileUploader  ← ui/inputs/FileUploader.jsx    (nothing is uploaded)
//   phoneInput    ← ui/inputs/PhoneInput.jsx
//   surveyQuestion← ui/inputs/SurveyQuestion.jsx
//   fullAccess    ← design/FullAccess.jsx
//   claimPendingBanner ← auth/ClaimPendingBanner.jsx
import { esc, asset, icons, primaryButton, toast } from "../ui.js";

// ---------------------------------------------------------------- helpers
const svg = (size, body, cls = "", extra = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide ${cls}" aria-hidden="true"${extra}>${body}</svg>`;
const ic = {
  chevronDown: (cls) => svg(24, '<path d="m6 9 6 6 6-6"></path>', `lucide-chevron-down ${cls}`),
  chevronLeft: (size = 24, cls = "") => svg(size, '<path d="m15 18-6-6 6-6"></path>', `lucide-chevron-left ${cls}`),
  chevronRight: (size = 24, cls = "") => svg(size, '<path d="m9 18 6-6-6-6"></path>', `lucide-chevron-right ${cls}`),
  check: (cls) => svg(24, '<path d="M20 6 9 17l-5-5"></path>', `lucide-check ${cls}`),
  x: (size = 24, cls = "", extra = "") => svg(size, '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>', `lucide-x ${cls}`, extra),
  calendar: (size = 18, cls = "") => svg(size, '<path d="M8 2v4"></path><path d="M16 2v4"></path><rect width="18" height="18" x="3" y="4" rx="2"></rect><path d="M3 10h18"></path>', `lucide-calendar ${cls}`),
  camera: (cls = "") => svg(24, '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"></path><circle cx="12" cy="13" r="3"></circle>', `lucide-camera ${cls}`),
  folderOpen: (size = 18) => svg(size, '<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"></path>', "lucide-folder-open"),
  fileText: (size = 18, cls = "") => svg(size, '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path><path d="M14 2v4a2 2 0 0 0 2 2h4"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path>', `lucide-file-text ${cls}`),
  alertTriangle: (size = 18, cls = "") => svg(size, '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path>', `lucide-triangle-alert ${cls}`),
  xCircle: (size = 18, cls = "") => svg(size, '<circle cx="12" cy="12" r="10"></circle><path d="m15 9-6 6"></path><path d="m9 9 6 6"></path>', `lucide-circle-x ${cls}`),
};

const enc = (o) => esc(JSON.stringify(o ?? {}));
const dec = (el) => {
  try {
    return JSON.parse(el.getAttribute("data-config") || "{}");
  } catch {
    return {};
  }
};
const vm = (a, b) => a === b || (a != null && b != null && String(a) === String(b));
const labelHtml = (o) =>
  o.label
    ? `<label class="text-sm font-bold ${o.labelClassName || ""}">${esc(o.label)}${o.required ? '<span class="text-red-500 ml-1">*</span>' : ""}</label>`
    : "";
const rootAttrs = (type, o, cfg) =>
  `data-control="${type}" data-name="${esc(o.name || "")}"${cfg ? ` data-config="${enc(cfg)}"` : ""}`;

// Labels of options picked from async lists, so a re-render can still show
// the selection even though the static `options` list doesn't contain it.
const labelCache = {};
const remember = (name, opt) => {
  if (!opt || opt.value == null) return;
  (labelCache[name] ||= {})[String(opt.value)] = opt;
};
/** Seed the label cache (e.g. after a resume) so async values display. */
export function rememberOption(name, opt) {
  remember(name, opt);
}

// One popover open at a time across the page; module-level listeners route
// outside-clicks / scroll / resize / keys to it, so nothing leaks between
// re-renders.
let current = null; // { owner, pop, close(), onScroll?(e), reposition?(), onKey?(e) }
const openPopover = (p) => {
  if (current && current !== p) current.close();
  current = p;
};
const closeCurrent = () => current && current.close();
document.addEventListener("mousedown", (e) => {
  if (!current) return;
  const { owner, pop } = current;
  if ((owner && owner.contains(e.target)) || (pop && pop.contains(e.target))) return;
  current.close();
});
document.addEventListener(
  "scroll",
  (e) => {
    if (!current) return;
    if (current.pop && current.pop.contains(e.target)) return;
    if (current.owner && e.target instanceof Node && current.owner.contains(e.target)) return;
    current.onScroll ? current.onScroll(e) : current.close();
  },
  true
);
window.addEventListener("resize", () => current?.reposition?.());
document.addEventListener("keydown", (e) => {
  if (!current) return;
  current.onKey?.(e);
  if (e.key === "Escape") e.preventDefault();
});

/** Position a fixed popover against an anchor (flip upward when short on room). */
function place(pop, anchor, { height = 200, gap = 6, matchWidth = true } = {}) {
  const r = anchor.getBoundingClientRect();
  const below = window.innerHeight - r.bottom;
  const above = r.top;
  const up = below < height && above > below;
  pop.style.position = "fixed";
  pop.style.top = up ? "auto" : `${r.bottom + gap}px`;
  pop.style.bottom = up ? `${window.innerHeight - r.top + gap}px` : "auto";
  pop.style.left = `${Math.max(4, Math.min(r.left, window.innerWidth - (matchWidth ? r.width : pop.offsetWidth || 0) - 4))}px`;
  if (matchWidth) pop.style.width = `${r.width}px`;
  return up;
}

// Focus/caret restore for text-typing controls when the parent re-renders in
// response to onChange. Set right before onChange; consumed by the next bind.
let lastEdit = null;
const noteEdit = (e) => {
  lastEdit = e;
  setTimeout(() => lastEdit === e && (lastEdit = null), 0);
};
// Multi-select stays open across a parent re-render.
let reopen = null;

// ---------------------------------------------------------------- AuthStepper
/**
 * Grey stepper header. `current` is 1-based. The back button carries
 * data-action="stepper-back": the page decides (step 1 → history back,
 * otherwise step - 1), like AuthStepper.handleBack.
 */
export function authStepper(steps, current) {
  const pct = Math.min(100, (current / steps.length) * 100);
  return `<div class="bg-[#F4F4F4] flex gap-5 p-4 rounded-t-2xl" data-stepper><button type="button" data-action="stepper-back" aria-label="Back" class="bg-white rounded-full h-8 w-8 flex justify-center items-center">${ic.chevronLeft()}</button><div class="flex-1"><p class="text-sm font-normal">Step ${current} of ${steps.length}</p><p class="text-2xl font-bold">${esc(steps[current - 1]?.title || "")}</p><div class="w-full h-1 rounded-full bg-gray-300 mt-3"><div class="bg-green-400 rounded-full h-1 transition-all duration-500" style="width:${pct}%;max-width:100%"></div></div></div></div>`;
}

// ---------------------------------------------------------------- CustomSelect
function selectedOf(cfg, value) {
  const known = [...(cfg.options || []), ...(cfg.selectedOptions || []), ...Object.values(labelCache[cfg.name] || {})];
  const find = (v) => known.find((k) => vm(k.value, v));
  if (cfg.multiple) return (Array.isArray(value) ? value : []).map(find).filter(Boolean);
  return value === "" || value == null ? null : find(value) || null;
}

function selectTriggerInner(cfg, value) {
  const sel = selectedOf(cfg, value);
  const empty = cfg.multiple ? !sel.length : !sel;
  const text = cfg.displayValue || (cfg.multiple ? (sel.length ? sel.map((o) => o.label).join(", ") : cfg.placeholder) : sel ? sel.label : cfg.placeholder);
  const clear = cfg.clearable !== false && !empty && !cfg.disabled
    ? ic.x(24, "h-4 w-4 text-gray-400 hover:text-gray-600", ' role="button" aria-label="Clear selection" data-clear="" style="pointer-events:auto"')
    : "";
  return `<span data-display class="truncate ${empty ? "text-zinc-400 font-normal" : ""}">${cfg.displayPrefix ? `<span class="text-gray-500">${esc(cfg.displayPrefix)} </span>` : ""}${esc(text)}</span><span class="flex items-center gap-1 shrink-0">${clear}${ic.chevronDown("h-4 w-4 transition-transform")}</span>`;
}

/**
 * opts: {name,label,placeholder="Select",value,required,error,disabled,
 *   options:[{label,value,image?,description?}], searchable, multiple
 *   (alias multiSelect), searchPlaceholder, clearable=true, addNew (bool),
 *   addNewLabel, selectedOptions (extra known options for label lookup),
 *   displayValue, displayPrefix, pill, className, labelClassName,
 *   selectClassName, dropdownClassName}
 * Async search is on when bindControls gets `loaders[name]`.
 */
export function customSelect(o = {}) {
  const multiple = !!(o.multiple || o.multiSelect);
  const cfg = {
    name: o.name || "",
    options: o.options || [],
    selectedOptions: o.selectedOptions || [],
    placeholder: o.placeholder || "Select",
    multiple,
    searchable: !!o.searchable,
    searchPlaceholder: o.searchPlaceholder || "Search...",
    clearable: o.clearable !== false,
    addNew: !!o.addNew,
    addNewLabel: o.addNewLabel || "Can't find it? Add it",
    disabled: !!o.disabled,
    displayValue: o.displayValue || "",
    displayPrefix: o.displayPrefix || "",
    dropdownClassName: o.dropdownClassName || "",
    value: multiple ? (Array.isArray(o.value) ? o.value : []) : o.value ?? "",
  };
  const btnCls = `flex w-full items-center justify-between gap-4 border bg-white pr-5 pl-3 py-1.5 text-base font-medium ${o.pill ? "rounded-full" : "rounded-lg"} ${o.error ? "border-red-500" : "border-[#DADADA] focus:ring-[#3EE19E]/60"} ${o.disabled ? "opacity-50 cursor-not-allowed" : ""} ${o.selectClassName || ""}`;
  return `<div ${rootAttrs("select", o, cfg)} class="relative inline-flex flex-col gap-1 w-full ${o.className || ""}">${labelHtml(o)}<button type="button" data-trigger aria-haspopup="listbox" aria-expanded="false" class="${btnCls}"${o.disabled ? " disabled" : ""}>${selectTriggerInner(cfg, cfg.value)}</button>${o.error ? `<span class="text-sm text-red-500">${esc(o.error)}</span>` : ""}</div>`;
}

const matchesLabel = (label, q) => {
  const text = String(label ?? "").toLowerCase();
  const query = q.toLowerCase();
  if (!query) return true;
  const tokens = text.split(/[\s'’`\-/]+/).filter(Boolean);
  if (tokens.some((t) => t.startsWith(query))) return true;
  return query.length >= 4 && text.includes(query);
};

function bindSelect(el, ctx) {
  const cfg = dec(el);
  const name = cfg.name;
  const loader = ctx.loaders?.[name];
  const trigger = el.querySelector("[data-trigger]");
  let value = cfg.value;
  let st = null; // open state

  const optionsFor = () => {
    if (loader) return !st.search ? (st.results.length ? st.results : cfg.options) : st.results;
    return !st.search ? cfg.options : cfg.options.filter((x) => matchesLabel(x.label, st.search));
  };
  const isSel = (opt) => (cfg.multiple ? (value || []).some((v) => vm(opt.value, v)) : vm(opt.value, value));

  const refreshTrigger = () => {
    trigger.innerHTML = selectTriggerInner(cfg, value);
    trigger.querySelector("svg.lucide-chevron-down")?.classList.toggle("rotate-180", !!st);
  };

  const renderList = () => {
    if (!st) return;
    const ul = st.pop;
    ul.querySelectorAll("li:not([data-search])").forEach((li) => li.remove());
    const list = optionsFor();
    st.list = list;
    if (st.active >= list.length) st.active = list.length - 1;
    let html = list
      .map((opt, i) => {
        const sel = isSel(opt);
        const act = i === st.active ? " ring-1 ring-inset ring-[#10B772]" : "";
        const img = opt.image
          ? `<img src="${esc(opt.image)}" alt="" class="mr-2 h-8 w-8 shrink-0 rounded-full object-cover bg-gray-100" data-fallback="${esc(asset("/icon/organization.png"))}">`
          : "";
        return `<li><button type="button" role="option" aria-selected="${sel}" data-opt="${i}" class="flex items-center w-full px-4 py-2 text-left text-sm font-medium ${sel ? "text-[#0F8A57] bg-[#EAF7F1]" : "text-gray-600 hover:bg-gray-50"}${act}">${img}<span class="flex flex-col min-w-0"><span>${esc(opt.label)}</span>${opt.description ? `<span class="text-xs text-zinc-400 font-normal">${esc(opt.description)}</span>` : ""}</span>${sel ? ic.check("ml-auto h-4 w-4 shrink-0 text-[#10B772]") : ""}</button></li>`;
      })
      .join("");
    if (cfg.searchable && !list.length && !cfg.addNew) html += `<li class="px-4 py-2 text-sm text-gray-500">No results found</li>`;
    if (cfg.addNew && st.search.trim().length >= 2)
      html += `<li class="sticky bottom-0 bg-white border-t"><button type="button" data-addnew class="w-full px-4 py-2.5 text-left text-sm font-semibold text-[#10B772] hover:bg-gray-50">${esc(cfg.addNewLabel)}</button></li>`;
    ul.insertAdjacentHTML("beforeend", html);
    ul.querySelectorAll("img[data-fallback]").forEach((img) => {
      img.onerror = () => {
        if (!img.src.endsWith(img.dataset.fallback)) img.src = img.dataset.fallback;
      };
    });
  };

  const runSearch = () => {
    if (!loader || !st) return;
    const term = st.search.trim();
    clearTimeout(st.timer);
    const token = (st.token = (st.token || 0) + 1);
    const go = async () => {
      let res = [];
      try {
        res = await loader(term);
      } catch {}
      if (!st || token !== st.token) return;
      st.results = Array.isArray(res) ? res : [];
      renderList();
    };
    if (!term) go();
    else st.timer = setTimeout(go, 400);
  };

  const close = () => {
    if (!st) return;
    clearTimeout(st.timer);
    st.pop.remove();
    st = null;
    if (current && current.owner === el) current = null;
    trigger.setAttribute("aria-expanded", "false");
    refreshTrigger();
  };

  const choose = (opt) => {
    if (!cfg.multiple) {
      const same = vm(opt.value, value);
      value = same ? "" : opt.value;
      if (!same) remember(name, opt);
      close();
      refreshTrigger();
      ctx.onChange?.(name, value, same ? null : opt);
      return;
    }
    const exists = (value || []).some((v) => vm(v, opt.value));
    value = exists ? value.filter((v) => !vm(v, opt.value)) : [...(value || []), opt.value];
    if (!exists) remember(name, opt);
    refreshTrigger();
    renderList();
    reopen = { name, search: st?.search || "" };
    setTimeout(() => (reopen = null), 0);
    ctx.onChange?.(name, value, opt);
  };

  const open = (search = "") => {
    if (cfg.disabled || st) return;
    const ul = document.createElement("ul");
    ul.setAttribute("role", "listbox");
    ul.className = `rounded-2xl border border-gray-400 bg-white shadow-lg max-h-48 overflow-y-auto ${cfg.dropdownClassName}`;
    ul.style.zIndex = "9999";
    ul.innerHTML = cfg.searchable
      ? `<li data-search class="sticky top-0 z-10 bg-white px-3 py-2 border-b"><input value="${esc(search)}" placeholder="${esc(cfg.searchPlaceholder)}" class="w-full border rounded-md px-3 py-1.5 text-sm focus:outline-none" aria-label="${esc(cfg.searchPlaceholder)}"></li>`
      : "";
    document.body.appendChild(ul);
    st = { pop: ul, search, results: [], active: -1, list: [] };
    place(ul, el, { height: 200 });
    requestAnimationFrame(() => st && st.pop === ul && place(ul, el, { height: 200 }));
    trigger.setAttribute("aria-expanded", "true");
    refreshTrigger();
    renderList();
    runSearch();
    const si = ul.querySelector("[data-search] input");
    if (si) {
      si.focus({ preventScroll: true });
      si.setSelectionRange(si.value.length, si.value.length);
      si.addEventListener("input", () => {
        st.search = si.value;
        st.active = -1;
        if (loader) runSearch();
        renderList();
      });
    }
    ul.addEventListener("click", (e) => {
      const b = e.target.closest("[data-opt]");
      if (b) return choose(st.list[+b.dataset.opt]);
      if (e.target.closest("[data-addnew]")) {
        const term = st.search.trim();
        close();
        ctx.onAddNew?.(name, term);
      }
    });
    openPopover({
      owner: el,
      pop: ul,
      close,
      reposition: () => st && place(ul, el, { height: 200 }),
      onKey: (e) => {
        if (!st) return;
        if (e.key === "Escape") {
          e.preventDefault();
          close();
          trigger.focus();
        } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const n = st.list.length;
          if (!n) return;
          st.active = e.key === "ArrowDown" ? (st.active + 1) % n : (st.active - 1 + n) % n;
          renderList();
          ul.querySelector(`[data-opt="${st.active}"]`)?.scrollIntoView({ block: "nearest" });
        } else if (e.key === "Enter" && st.active >= 0 && st.list[st.active]) {
          e.preventDefault();
          choose(st.list[st.active]);
        }
      },
    });
  };

  trigger.addEventListener("click", (e) => {
    if (cfg.disabled) return;
    if (e.target.closest("[data-clear]")) {
      e.stopPropagation();
      value = cfg.multiple ? [] : "";
      close();
      refreshTrigger();
      ctx.onChange?.(name, value, null);
      return;
    }
    st ? close() : open();
  });
  trigger.addEventListener("keydown", (e) => {
    if (!st && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      open();
    }
  });
  return { name, open, close };
}

// ---------------------------------------------------------------- DatePicker
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad = (n) => String(n).padStart(2, "0");
/** Parse "DD/MM/YYYY", "YYYY-MM-DD" (or ISO) to a local Date, else null. */
export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value) ? null : value;
  const s = String(value);
  let d = null;
  if (s.includes("/")) {
    const p = s.split("/");
    if (p.length === 3 && p[2].length === 4) d = new Date(+p[2], +p[1] - 1, +p[0]);
  } else {
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) d = new Date(+m[1], +m[2] - 1, +m[3]);
  }
  return d && !isNaN(d) ? d : null;
}
const toDisplay = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
const toValue = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * opts: {name,label,placeholder="DD/MM/YYYY",value ("YYYY-MM-DD" | "DD/MM/YYYY"),
 *   required,error,disabled,minDate,maxDate,dateRestriction:"any"|"past"|"future",
 *   className,labelClassName,inputClassName}. onChange value is "YYYY-MM-DD"
 *   (or the raw typed text while it isn't a full date).
 */
export function datePicker(o = {}) {
  const d = parseDate(o.value);
  const shown = d ? toDisplay(d) : o.value || "";
  const cfg = {
    name: o.name || "",
    value: o.value || "",
    minDate: o.minDate ? new Date(o.minDate).toISOString() : "",
    maxDate: o.maxDate ? new Date(o.maxDate).toISOString() : "",
    dateRestriction: o.dateRestriction || "any",
    disabled: !!o.disabled,
  };
  const cls = `w-full border rounded-lg py-1.5 px-4 pr-10 focus-visible:outline-0 transition-all ${o.error ? "border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20" : "border-zinc-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/20"} ${o.disabled ? "opacity-50 cursor-not-allowed bg-gray-50" : ""} ${o.inputClassName || ""}`;
  return `<div ${rootAttrs("date", o, cfg)} class="relative flex flex-col gap-1 w-full ${o.className || ""}">${labelHtml(o)}<div class="relative"><input type="text" data-input value="${esc(shown)}" placeholder="${esc(o.placeholder || "DD/MM/YYYY")}" class="${cls}"${o.disabled ? " disabled" : ""}><button type="button" data-toggle aria-label="Open calendar" class="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 transition-colors ${o.disabled ? "cursor-not-allowed" : "cursor-pointer"}"${o.disabled ? " disabled" : ""}>${ic.calendar(18)}</button></div>${o.error ? `<span class="text-sm text-red-500 mt-0.5">${esc(o.error)}</span>` : ""}</div>`;
}

function bindDate(el, ctx) {
  const cfg = dec(el);
  const name = cfg.name;
  const inp = el.querySelector("[data-input]");
  const minD = cfg.minDate ? new Date(cfg.minDate) : null;
  const maxD = cfg.maxDate ? new Date(cfg.maxDate) : null;
  let selected = parseDate(cfg.value);
  let st = null;

  const today0 = () => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  };
  const years = (() => {
    const y = new Date().getFullYear();
    let s = y - 100;
    let e = y + 50;
    if (cfg.dateRestriction === "past") e = y;
    if (cfg.dateRestriction === "future") s = y;
    if (minD) s = Math.max(s, minD.getFullYear());
    if (maxD) e = Math.min(e, maxD.getFullYear());
    const out = [];
    for (let i = s; i <= e; i++) out.push(i);
    return out;
  })();
  const restricted = (d) => {
    const t = today0();
    return (cfg.dateRestriction === "past" && d >= t) || (cfg.dateRestriction === "future" && d <= t);
  };
  const disabledDay = (d) => restricted(d) || (minD && d < minD) || (maxD && d > maxD);

  const render = () => {
    const { month, year } = st;
    const first = new Date(year, month, 1).getDay();
    const dim = new Date(year, month + 1, 0).getDate();
    const t = new Date();
    let cells = "";
    for (let i = 0; i < first; i++) cells += `<div class="h-6 sm:h-7"></div>`;
    for (let day = 1; day <= dim; day++) {
      const date = new Date(year, month, day);
      const dis = disabledDay(date);
      const isRule = restricted(date);
      const isToday = day === t.getDate() && month === t.getMonth() && year === t.getFullYear();
      const isSel = selected && day === selected.getDate() && month === selected.getMonth() && year === selected.getFullYear();
      const a = dis ? (isRule ? "text-gray-300 bg-gray-100 cursor-not-allowed! border border-gray-200" : "text-zinc-300 cursor-not-allowed") : "hover:bg-green-100 cursor-pointer active:scale-95";
      const b = isSel ? "bg-green-500 text-white hover:bg-green-600 shadow-md" : isToday && !dis ? "bg-green-50 text-green-700 font-semibold border border-green-200" : !dis ? "text-zinc-700" : "";
      cells += `<button type="button" data-day="${day}" class="h-6 w-6 sm:h-7 sm:w-7 rounded-lg text-[10px] sm:text-xs font-medium transition-all ${a} ${b}"${dis ? " disabled" : ""}>${day}</button>`;
    }
    let yearSel = "";
    if (st.showYears) {
      const page = years.slice(st.yearStart, st.yearStart + 12);
      yearSel = `<div data-years class="absolute top-12 left-0 right-0 z-10000 bg-white border border-zinc-200 rounded-lg shadow-lg p-3 max-h-[200px] mb-2"><div class="flex items-center justify-between mb-2 pb-2 border-b border-zinc-200"><button type="button" data-yprev class="p-1 hover:bg-gray-100 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed" aria-label="Previous years"${st.yearStart === 0 ? " disabled" : ""}>${ic.chevronLeft(14)}</button><span class="text-xs font-medium text-gray-600">${years[st.yearStart] ?? ""} - ${years[Math.min(st.yearStart + 11, years.length - 1)] ?? ""}</span><button type="button" data-ynext class="p-1 hover:bg-gray-100 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed" aria-label="Next years"${st.yearStart + 12 >= years.length ? " disabled" : ""}>${ic.chevronRight(14)}</button></div><div class="grid grid-cols-4 gap-1 max-h-[140px] overflow-y-auto">${page.map((y) => `<button type="button" data-year="${y}" class="px-2 py-1.5 text-xs sm:text-sm rounded transition-colors ${y === year ? "bg-green-500 text-white font-semibold" : "hover:bg-green-50 text-gray-700"}">${y}</button>`).join("")}</div></div>`;
    }
    st.pop.innerHTML = `<div class="flex items-center justify-between mb-2 sm:mb-3"><button type="button" data-prev class="p-1 sm:p-1.5 hover:bg-gray-100 rounded transition-colors" aria-label="Previous month">${ic.chevronLeft(16, "sm:w-5 sm:h-5")}</button><div class="flex items-center gap-2 relative"><button type="button" data-ytoggle class="text-xs sm:text-sm font-semibold text-gray-800 hover:text-green-600 transition-colors px-2 py-1 rounded hover:bg-gray-50" aria-label="Select year">${MONTHS[month]} ${year}</button></div><button type="button" data-next class="p-1 sm:p-1.5 hover:bg-gray-100 rounded transition-colors" aria-label="Next month">${ic.chevronRight(16, "sm:w-5 sm:h-5")}</button></div>${yearSel}<div class="grid grid-cols-7 gap-0.5 mb-1.5">${DAYS.map((d) => `<div class="text-[9px] sm:text-[10px] font-medium text-zinc-600 text-center py-0.5 sm:py-1">${d}</div>`).join("")}</div><div class="grid grid-cols-7 gap-0.5">${cells}</div><div class="flex gap-2 mt-2 sm:mt-3 pt-2 sm:pt-3 border-t border-zinc-200"><button type="button" data-today class="flex-1 px-2 py-1 sm:py-1.5 text-[10px] sm:text-xs font-medium text-green-600 hover:bg-green-50 rounded-lg transition-colors">Today</button><button type="button" data-clearbtn class="flex-1 px-2 py-1 sm:py-1.5 text-[10px] sm:text-xs font-medium text-zinc-600 hover:bg-zinc-100 rounded-lg transition-colors">Clear</button></div>`;
  };

  const reposition = () => {
    if (!st) return;
    const r = el.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    const above = r.top;
    if (below < 320 && above > below) {
      st.pop.style.maxHeight = `${Math.min(window.innerHeight * 0.9, r.top - 20)}px`;
      st.pop.style.bottom = `${window.innerHeight - r.top + 8}px`;
      st.pop.style.top = "auto";
    } else {
      st.pop.style.maxHeight = `${Math.min(window.innerHeight * 0.9, below - 20)}px`;
      st.pop.style.top = `${r.bottom + 8}px`;
      st.pop.style.bottom = "auto";
    }
    const w = st.pop.offsetWidth || 240;
    st.pop.style.left = `${Math.max(4, Math.min(r.left, window.innerWidth - w - 4))}px`;
  };

  const close = () => {
    if (!st) return;
    st.pop.remove();
    st = null;
    if (current && current.owner === el) current = null;
  };
  const emit = (v) => {
    ctx.onChange?.(name, v);
  };
  const pick = (d) => {
    if (disabledDay(new Date(d.getFullYear(), d.getMonth(), d.getDate()))) return;
    selected = d;
    inp.value = toDisplay(d);
    close();
    emit(toValue(d));
  };
  const open = () => {
    if (cfg.disabled || st) return;
    const base = selected || new Date();
    const pop = document.createElement("div");
    pop.className = "fixed z-9999 bg-white border border-zinc-200 rounded-xl shadow-xl p-2 sm:p-3 w-[240px] sm:w-[280px]";
    pop.style.overflowY = "auto";
    document.body.appendChild(pop);
    st = { pop, month: base.getMonth(), year: base.getFullYear(), showYears: false, yearStart: 0 };
    render();
    reposition();
    pop.addEventListener("mousedown", (e) => {
      // Clicking inside the calendar but outside the year grid closes the grid.
      if (st?.showYears && !e.target.closest("[data-years]") && !e.target.closest("[data-ytoggle]")) {
        st.showYears = false;
        render();
      }
    });
    pop.addEventListener("click", (e) => {
      const t = e.target.closest("button");
      if (!t || !st) return;
      if (t.dataset.day) return pick(new Date(st.year, st.month, +t.dataset.day));
      if (t.hasAttribute("data-prev")) {
        st.month === 0 ? ((st.month = 11), st.year--) : st.month--;
      } else if (t.hasAttribute("data-next")) {
        st.month === 11 ? ((st.month = 0), st.year++) : st.month++;
      } else if (t.hasAttribute("data-ytoggle")) {
        st.showYears = !st.showYears;
        if (st.showYears) {
          const last = Math.max(0, years.length - 12);
          const idx = years.indexOf(st.year);
          st.yearStart = idx === -1 ? last : Math.min(Math.floor(idx / 12) * 12, last);
        }
      } else if (t.hasAttribute("data-yprev")) st.yearStart = Math.max(0, st.yearStart - 12);
      else if (t.hasAttribute("data-ynext")) st.yearStart = Math.min(years.length - 12, st.yearStart + 12);
      else if (t.dataset.year) {
        st.year = +t.dataset.year;
        st.showYears = false;
      } else if (t.hasAttribute("data-today")) {
        const d = new Date();
        selected = d;
        inp.value = toDisplay(d);
        close();
        return emit(toValue(d));
      } else if (t.hasAttribute("data-clearbtn")) {
        selected = null;
        inp.value = "";
        close();
        return emit("");
      }
      render();
    });
    openPopover({ owner: el, pop, close, onScroll: reposition, reposition, onKey: (e) => e.key === "Escape" && close() });
  };

  inp.addEventListener("focus", open);
  inp.addEventListener("click", open);
  inp.addEventListener("input", () => {
    const d = parseDate(inp.value);
    const v = d && /^\d{2}\/\d{2}\/\d{4}$/.test(inp.value) ? toValue(d) : inp.value;
    if (d) selected = d;
    noteEdit({ name, text: inp.value, caret: inp.selectionStart, kind: "date" });
    emit(v);
  });
  el.querySelector("[data-toggle]").addEventListener("click", () => (st ? close() : open()));
  return { name, input: inp, open, close };
}

// ---------------------------------------------------------------- YearPicker
/**
 * opts: {name,label,placeholder="Select year",value,required,error,disabled,
 *   minYear,maxYear (defaults now-60 / now+10),className,labelClassName,
 *   inputClassName,selectClassName}. onChange value is the year string.
 */
export function yearPicker(o = {}) {
  const now = new Date().getFullYear();
  const cfg = {
    name: o.name || "",
    value: o.value ? String(o.value) : "",
    minYear: Number.isFinite(o.minYear) ? o.minYear : now - 60,
    maxYear: Number.isFinite(o.maxYear) ? o.maxYear : now + 10,
    disabled: !!o.disabled,
  };
  const btn = `flex w-full items-center justify-between gap-4 border bg-white px-4 py-3 text-base font-medium rounded-lg ${o.error ? "border-red-500" : "border-[#DADADA] focus:ring-[#3EE19E]/60"} ${o.disabled ? "bg-gray-50 cursor-not-allowed opacity-70" : "cursor-pointer"} ${o.inputClassName || ""} ${o.selectClassName || ""}`;
  return `<div ${rootAttrs("year", o, cfg)} class="flex flex-col gap-1 w-full relative ${o.className || ""}">${labelHtml(o)}<button type="button" data-trigger class="${btn}"${o.disabled ? " disabled" : ""}><span class="${cfg.value ? "text-[#262627]" : "text-[#7d7d7d] font-normal"}">${esc(cfg.value || o.placeholder || "Select year")}</span>${ic.calendar(16, "text-[#7d7d7d] shrink-0")}</button>${o.error ? `<span class="text-xs text-red-500">${esc(o.error)}</span>` : ""}</div>`;
}

function bindYear(el, ctx) {
  const cfg = dec(el);
  const now = new Date().getFullYear();
  const trigger = el.querySelector("[data-trigger]");
  let st = null;
  const render = () => {
    const ys = Array.from({ length: 12 }, (_, i) => st.start + i);
    const canPrev = st.start > cfg.minYear;
    const canNext = st.start + 11 < cfg.maxYear;
    st.pop.innerHTML = `<div class="flex items-center justify-between mb-2"><button type="button" data-prev class="p-1 rounded ${canPrev ? "text-[#262627] hover:bg-[#F4F4F4]" : "text-[#7d7d7d] cursor-not-allowed opacity-50"}" aria-label="Previous decade"${canPrev ? "" : " disabled"}>${ic.chevronLeft(18)}</button><span class="text-sm font-semibold text-[#262627]">${st.start} – ${st.start + 11}</span><button type="button" data-next class="p-1 rounded ${canNext ? "text-[#262627] hover:bg-[#F4F4F4]" : "text-[#7d7d7d] cursor-not-allowed opacity-50"}" aria-label="Next decade"${canNext ? "" : " disabled"}>${ic.chevronRight(18)}</button></div><div class="grid grid-cols-3 gap-2">${ys
      .map((y) => {
        const sel = String(y) === cfg.value;
        const out = y < cfg.minYear || y > cfg.maxYear;
        const c = sel ? "bg-[#262627] text-white" : out ? "text-[#7d7d7d]/40 cursor-not-allowed" : y === now ? "bg-[#EAFBF3] text-[#0E8C53] hover:bg-[#D6F5E5]" : "text-[#262627] hover:bg-[#F4F4F4]";
        return `<button type="button" data-y="${y}" class="h-10 rounded-lg text-sm font-medium transition ${c}"${out ? " disabled" : ""}>${y}</button>`;
      })
      .join("")}</div>`;
  };
  const close = () => {
    if (!st) return;
    st.pop.remove();
    st = null;
    if (current && current.owner === el) current = null;
  };
  const open = () => {
    if (cfg.disabled || st) return;
    const raw = Number(cfg.value);
    const anchor = Number.isFinite(raw) && raw > 0 ? raw : now;
    const pop = document.createElement("div");
    pop.className = "bg-white rounded-2xl border border-gray-400 shadow-lg p-3 w-[260px] max-w-full";
    pop.style.zIndex = "9999";
    document.body.appendChild(pop);
    st = { pop, start: Math.floor(anchor / 10) * 10 - 1 };
    render();
    place(pop, el, { height: 300, matchWidth: false });
    pop.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b || b.disabled || !st) return;
      if (b.hasAttribute("data-prev")) st.start = Math.max(cfg.minYear, st.start - 12);
      else if (b.hasAttribute("data-next")) st.start = Math.min(cfg.maxYear - 11, st.start + 12);
      else if (b.dataset.y) {
        cfg.value = b.dataset.y;
        trigger.querySelector("span").className = "text-[#262627]";
        trigger.querySelector("span").textContent = cfg.value;
        close();
        return ctx.onChange?.(cfg.name, cfg.value);
      }
      render();
    });
    openPopover({ owner: el, pop, close, reposition: () => st && place(pop, el, { height: 300, matchWidth: false }), onKey: (e) => e.key === "Escape" && close() });
  };
  trigger.addEventListener("click", () => (st ? close() : open()));
  return { name: cfg.name, open, close };
}

// ---------------------------------------------------------------- LocationInput
// Simulated Google Places predictions: "City, ST, USA".
export const US_CITIES = [
  "Philadelphia, PA", "Drexel Hill, PA", "Pittsburgh, PA", "Harrisburg, PA", "Allentown, PA", "Bethlehem, PA", "Lancaster, PA", "Reading, PA", "Scranton, PA", "Erie, PA",
  "King of Prussia, PA", "Media, PA", "Norristown, PA", "West Chester, PA", "Doylestown, PA", "Bryn Mawr, PA", "Villanova, PA", "Radnor, PA", "Havertown, PA", "Upper Darby, PA",
  "Conshohocken, PA", "Ardmore, PA", "Malvern, PA", "State College, PA", "Chester, PA", "Springfield, PA", "Newtown, PA", "Lansdale, PA", "Abington, PA", "Wynnewood, PA",
  "Camden, NJ", "Cherry Hill, NJ", "Newark, NJ", "Jersey City, NJ", "Trenton, NJ", "Princeton, NJ", "Hoboken, NJ", "Paterson, NJ", "Edison, NJ", "Toms River, NJ",
  "Voorhees, NJ", "Haddonfield, NJ", "Moorestown, NJ", "Glassboro, NJ", "Atlantic City, NJ", "New Brunswick, NJ", "Montclair, NJ", "Morristown, NJ", "Red Bank, NJ", "Mount Laurel, NJ",
  "Wilmington, DE", "Newark, DE", "Dover, DE", "Baltimore, MD", "Annapolis, MD", "Bethesda, MD", "Towson, MD",
  "New York, NY", "Brooklyn, NY", "Buffalo, NY", "Rochester, NY", "Albany, NY", "Syracuse, NY", "White Plains, NY",
  "Boston, MA", "Cambridge, MA", "Worcester, MA", "Hartford, CT", "New Haven, CT", "Stamford, CT", "Providence, RI",
  "Washington, DC", "Richmond, VA", "Arlington, VA", "Virginia Beach, VA", "Charlotte, NC", "Raleigh, NC", "Durham, NC",
  "Atlanta, GA", "Savannah, GA", "Miami, FL", "Orlando, FL", "Tampa, FL", "Jacksonville, FL", "Tallahassee, FL",
  "Columbus, OH", "Cleveland, OH", "Cincinnati, OH", "Detroit, MI", "Ann Arbor, MI", "Chicago, IL", "Evanston, IL", "Indianapolis, IN", "South Bend, IN",
  "Nashville, TN", "Memphis, TN", "Louisville, KY", "Lexington, KY", "Birmingham, AL", "Tuscaloosa, AL", "New Orleans, LA", "Baton Rouge, LA",
  "Houston, TX", "Dallas, TX", "Austin, TX", "San Antonio, TX", "Fort Worth, TX", "Oklahoma City, OK", "Kansas City, MO", "St. Louis, MO",
  "Minneapolis, MN", "Milwaukee, WI", "Madison, WI", "Omaha, NE", "Denver, CO", "Boulder, CO", "Salt Lake City, UT", "Phoenix, AZ", "Tucson, AZ", "Las Vegas, NV",
  "Los Angeles, CA", "San Diego, CA", "San Francisco, CA", "San Jose, CA", "Sacramento, CA", "Palo Alto, CA", "Seattle, WA", "Portland, OR", "Eugene, OR", "Honolulu, HI",
].map((c) => `${c}, USA`);

export function searchCities(input) {
  const q = String(input || "").trim().toLowerCase();
  if (!q) return [];
  const starts = [];
  const contains = [];
  US_CITIES.forEach((c) => {
    const l = c.toLowerCase();
    if (l.startsWith(q) || l.split(/[\s,]+/).some((t) => t && t.startsWith(q))) starts.push(c);
    else if (l.includes(q)) contains.push(c);
  });
  return [...starts, ...contains].slice(0, 5).map((d) => ({ description: d, place_id: "sim_" + d.replace(/\W+/g, "_").toLowerCase() }));
}

/** Location text from "" | string | {address} | {formattedAddress}. */
export const locationText = (v) => (!v ? "" : typeof v === "string" ? v : v.address || v.formattedAddress || "");

/**
 * opts: {name,label,placeholder="Enter location",value ("" | string |
 *   {address,placeId}),required,error,className,labelClassName}.
 * Pick-only: typing emits "" until a suggestion is picked, which emits
 * {address, placeId}.
 */
export function locationInput(o = {}) {
  const cls = `border rounded-lg py-1.5 px-4 w-full focus-visible:outline-0 ${o.error ? "border-red-500 focus:border-red-500" : "border-zinc-300 focus:border-green-500"} ${o.className || ""}`;
  return `<div ${rootAttrs("location", o, { name: o.name || "" })} class="flex flex-col gap-1 w-full">${labelHtml(o)}<input type="text" data-input value="${esc(locationText(o.value))}" placeholder="${esc(o.placeholder || "Enter location")}" class="${cls}" autocomplete="off"${o.disabled ? " disabled" : ""}>${o.error ? `<span class="text-sm text-red-500 mt-0.5" data-err>${esc(o.error)}</span>` : ""}</div>`;
}

function bindLocation(el, ctx) {
  const name = dec(el).name;
  const inp = el.querySelector("[data-input]");
  let suggestions = [];
  let timer;
  let st = null;
  const hint = (on) => {
    if (el.querySelector("[data-err]")) return;
    const h = el.querySelector("[data-hint]");
    if (on && !h) inp.insertAdjacentHTML("afterend", `<span data-hint class="text-sm text-zinc-400 mt-0.5">Select a location from the suggestions.</span>`);
    if (!on && h) h.remove();
  };
  const close = () => {
    if (!st) return;
    st.pop.remove();
    st = null;
    if (current && current.owner === el) current = null;
  };
  const show = () => {
    if (!suggestions.length) return close();
    if (!st) {
      const ul = document.createElement("ul");
      ul.className = "fixed bg-white border border-zinc-200 rounded-lg shadow-lg z-[9999] max-h-52 overflow-y-auto";
      document.body.appendChild(ul);
      st = { pop: ul, active: -1 };
      ul.addEventListener("click", (e) => {
        const b = e.target.closest("[data-i]");
        if (b) select(suggestions[+b.dataset.i]);
      });
      openPopover({
        owner: el,
        pop: ul,
        close,
        onScroll: () => {
          close();
          inp.blur();
        },
        reposition: () => st && place(st.pop, inp, { height: 208, gap: 4 }),
        onKey: (e) => {
          if (!st) return;
          if (e.key === "Escape") close();
          else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const n = suggestions.length;
            st.active = e.key === "ArrowDown" ? (st.active + 1) % n : (st.active - 1 + n) % n;
            draw();
          } else if (e.key === "Enter" && st.active >= 0) {
            e.preventDefault();
            select(suggestions[st.active]);
          }
        },
      });
    }
    draw();
    place(st.pop, inp, { height: 208, gap: 4 });
  };
  const draw = () => {
    st.pop.innerHTML = suggestions
      .map((s, i) => `<li><button type="button" data-i="${i}" class="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 text-[#262627]${i === st.active ? " bg-gray-50" : ""}">${esc(s.description)}</button></li>`)
      .join("");
  };
  const select = (p) => {
    inp.value = p.description;
    suggestions = [];
    close();
    hint(false);
    ctx.onChange?.(name, { address: p.description, placeId: p.place_id });
  };
  inp.addEventListener("input", () => {
    hint(true);
    clearTimeout(timer);
    const text = inp.value;
    timer = setTimeout(() => {
      suggestions = searchCities(text);
      if (document.contains(inp)) show();
    }, 300);
    noteEdit({ name, text, caret: inp.selectionStart, kind: "location" });
    ctx.onChange?.(name, "");
  });
  inp.addEventListener("focus", () => suggestions.length && show());
  return {
    name,
    input: inp,
    restore: (text) => {
      hint(true);
      clearTimeout(timer);
      timer = setTimeout(() => {
        suggestions = searchCities(text);
        if (document.contains(inp)) show();
      }, 300);
    },
    close,
  };
}

// ---------------------------------------------------------------- FileUploader
// Previews live only in memory as object URLs; state keeps {name,size,type}.
const previews = {}; // key → { sig, url }
const sigOf = (f) => (f ? `${f.name}|${f.size}|${f.type}` : "");
const meta = (f) => ({ name: f.name, size: f.size, type: f.type });
const previewFor = (key, v) => {
  if (!v) return null;
  if (typeof v === "string") return v;
  if (v.url) return v.url;
  const p = previews[key];
  return p && p.sig === sigOf(v) ? p.url : null;
};
const isImageMeta = (v) => typeof v === "string" || (v && String(v.type || "").startsWith("image/"));
const fileChip = (v, small = false) =>
  `<div class="w-full max-w-xs ${small ? "h-48" : "h-48"} rounded-lg border border-zinc-200 bg-zinc-50 flex flex-col items-center justify-center gap-2 px-3 text-center">${ic.fileText(28, "text-green-500")}<span class="text-sm font-medium text-[#262627] break-all">${esc(v.name || "Document")}</span>${v.size ? `<span class="text-xs text-zinc-400">${(v.size / 1024 / 1024).toFixed(2)} MB</span>` : ""}</div>`;

/**
 * opts: {name, variant:"circle"|"rectangle", text, value ({name,size,type} |
 *   url string | null; dual: {front, back}), error, disabled,
 *   accept="image/*", preview=true, dualMode, frontLabel, backLabel, className}
 */
export function fileUploader(o = {}) {
  const variant = o.variant || "circle";
  const accept = o.accept || "image/*";
  const name = o.name || "";
  const cfg = { name, accept, dualMode: !!o.dualMode && variant !== "circle", value: o.value ?? null };
  const id = `fu_${name.replace(/\W/g, "_")}`;
  const err = o.error ? `<span class="text-sm text-red-500 mt-0.5">${esc(o.error)}</span>` : "";
  const preview = o.preview !== false;
  const border = o.error ? "border-red-400 hover:border-red-500" : "border-green-400 hover:border-green-500";
  const fileInput = (side, sid) => `<input type="file" id="${sid}" data-file="${side}" accept="${esc(accept)}" class="hidden"${o.disabled ? " disabled" : ""}>`;

  if (cfg.dualMode) {
    const v = o.value || { front: null, back: null };
    const fUrl = previewFor(name + ":front", v.front);
    const bUrl = previewFor(name + ":back", v.back);
    const hasF = !!v.front;
    const hasB = !!v.back;
    const side = (label, val, url, s) =>
      `<div class="flex-1 flex flex-col gap-2 items-center min-w-0"><p class="text-xs text-[#262627A3] font-medium">${esc(label)}</p>${
        val
          ? `${url && isImageMeta(val) ? `<div class="relative w-full max-w-xs h-48 rounded-lg overflow-hidden border border-zinc-200 bg-zinc-50"><img src="${esc(url)}" alt="${s === "front" ? "Front" : "Back"} side preview" class="object-contain" style="position:absolute;inset:0;width:100%;height:100%"></div>` : fileChip(val)}${o.disabled ? "" : `<button type="button" data-remove="${s}" class="text-xs text-red-500 hover:text-red-600 font-medium transition-colors">Remove</button>`}`
          : `<div class="w-full max-w-xs h-48 rounded-lg border-2 border-dashed border-zinc-300 flex items-center justify-center"><span class="text-xs text-zinc-400">No file</span></div>`
      }</div>`;
    const inner =
      preview && (hasF || hasB)
        ? `<div class="w-full flex flex-col gap-4 items-center"><div class="w-full flex flex-col sm:flex-row gap-4 justify-center items-start">${side(o.frontLabel || "Front Side", v.front, fUrl, "front")}${side(o.backLabel || "Back Side", v.back, bUrl, "back")}</div>${o.disabled ? "" : `<div class="w-full flex flex-col sm:flex-row gap-2 justify-center items-center mt-2"><button type="button" data-pick="front" class="px-4 py-2 text-sm bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors">${hasF ? "Change Front" : "Upload Front"}</button><button type="button" data-pick="back" class="px-4 py-2 text-sm bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors">${hasB ? "Change Back" : "Upload Back"}</button></div>`}</div>`
        : `<div class="flex items-center text-green-500 gap-2">${ic.folderOpen(18)}<span class="font-bold text-sm">Choose File</span></div>${o.text ? `<span class="text-zinc-500 text-sm font-normal text-center">${esc(o.text)}</span>` : ""}<div class="flex gap-2 mt-2"><button type="button" data-pick="front" class="px-3 py-1.5 text-xs bg-green-500 text-white rounded hover:bg-green-600 transition-colors">Upload Front</button><button type="button" data-pick="back" class="px-3 py-1.5 text-xs bg-green-500 text-white rounded hover:bg-green-600 transition-colors">Upload Back</button></div>`;
    return `<div ${rootAttrs("file", o, cfg)} class="flex flex-col gap-1 ${o.className || ""}"><div><label for="${id}" class="border-2 border-dashed flex flex-col gap-2 justify-center items-center text-sm font-normal p-4 rounded-lg cursor-pointer transition-all ${border} ${o.disabled ? "opacity-50 cursor-not-allowed!" : ""}">${inner}</label>${fileInput("front", id)}${fileInput("back", id + "_back")}</div>${err}</div>`;
  }

  const v = o.value || null;
  const url = previewFor(name, v);
  if (variant === "circle") {
    const has = preview && v && url;
    return `<div ${rootAttrs("file", o, cfg)} class="flex flex-col gap-1 ${o.className || ""}"><div class="relative inline-block"><label for="${id}" class="relative h-36 w-36 rounded-full border-2 border-dashed flex flex-col gap-2 justify-center items-center text-sm font-normal cursor-pointer transition-all ${border} ${o.disabled ? "opacity-50 cursor-not-allowed" : ""} ${has ? "border-solid" : ""}">${
      has
        ? `<div class="absolute inset-0 rounded-full overflow-hidden"><img src="${esc(url)}" alt="Profile preview" class="object-cover" style="position:absolute;inset:0;width:100%;height:100%"></div>${o.disabled ? "" : `<button type="button" data-remove="front" class="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors z-10 shadow-md" aria-label="Remove image">${ic.x(14)}</button>`}`
        : `${ic.camera("text-green-400")}<span class="text-xs text-zinc-600 text-center">${esc(o.text || "")}</span>`
    }</label>${fileInput("front", id)}</div>${err}</div>`;
  }
  const inner =
    preview && v
      ? `<div class="w-full flex flex-col gap-2 items-center">${url && isImageMeta(v) ? `<div class="relative w-full max-w-xs h-48 rounded-lg overflow-hidden border border-zinc-200 bg-zinc-50"><img src="${esc(url)}" alt="Image preview" class="object-contain" style="position:absolute;inset:0;width:100%;height:100%"></div>` : fileChip(v)}${o.disabled ? "" : `<button type="button" data-remove="front" class="text-sm text-red-500 hover:text-red-600 font-medium transition-colors">${isImageMeta(v) ? "Remove Image" : "Remove File"}</button>`}</div>`
      : `<div class="flex items-center text-green-500 gap-2">${ic.folderOpen(18)}<span class="font-bold text-sm">Choose File</span></div>${o.text ? `<span class="text-zinc-500 text-sm font-normal text-center">${esc(o.text)}</span>` : ""}`;
  return `<div ${rootAttrs("file", o, cfg)} class="flex flex-col gap-1 ${o.className || ""}"><div><label for="${id}" class="border-2 border-dashed flex flex-col gap-2 justify-center items-center text-sm font-normal p-4 rounded-lg cursor-pointer transition-all ${border} ${o.disabled ? "opacity-50 cursor-not-allowed!" : ""}">${inner}</label>${fileInput("front", id)}</div>${err}</div>`;
}

function bindFile(el, ctx) {
  const cfg = dec(el);
  const name = cfg.name;
  const inputs = { front: el.querySelector('[data-file="front"]'), back: el.querySelector('[data-file="back"]') };
  const emit = (side, val) => {
    if (!cfg.dualMode) return ctx.onChange?.(name, val);
    const cur = cfg.value || { front: null, back: null };
    ctx.onChange?.(name, { front: cur.front || null, back: cur.back || null, [side]: val });
  };
  const keyOf = (side) => (cfg.dualMode ? `${name}:${side}` : name);
  Object.entries(inputs).forEach(([side, inp]) => {
    if (!inp) return;
    inp.addEventListener("change", () => {
      const file = inp.files?.[0];
      if (!file) return;
      const pdf = cfg.accept.includes("application/pdf");
      const img = cfg.accept.includes("image");
      const ok = (img && file.type.startsWith("image/")) || (pdf && file.type === "application/pdf");
      if (!ok) {
        if (pdf && img) toast.error("Please select an image or PDF file");
        else if (img) toast.error("Please select an image file");
        else if (pdf) toast.error("Please select a PDF file");
        inp.value = "";
        return;
      }
      const max = pdf ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
      if (file.size > max) {
        toast.error(`File size must be less than ${pdf ? "10MB" : "5MB"}`);
        inp.value = "";
        return;
      }
      const k = keyOf(side);
      if (previews[k]) URL.revokeObjectURL(previews[k].url);
      previews[k] = { sig: sigOf(file), url: URL.createObjectURL(file) };
      emit(side, meta(file));
    });
  });
  el.querySelectorAll("[data-pick]").forEach((b) =>
    b.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      inputs[b.dataset.pick]?.click();
    })
  );
  el.querySelectorAll("[data-remove]").forEach((b) => {
    b.addEventListener("mousedown", (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    b.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const side = b.dataset.remove;
      const k = keyOf(side);
      if (previews[k]) {
        URL.revokeObjectURL(previews[k].url);
        delete previews[k];
      }
      if (inputs[side]) inputs[side].value = "";
      emit(side, null);
    });
  });
  return { name };
}

// ---------------------------------------------------------------- PhoneInput
export const COUNTRIES = [
  ["US", "+1", "United States"], ["GB", "+44", "United Kingdom"], ["CA", "+1", "Canada"], ["AU", "+61", "Australia"], ["DE", "+49", "Germany"], ["FR", "+33", "France"],
  ["IT", "+39", "Italy"], ["ES", "+34", "Spain"], ["NL", "+31", "Netherlands"], ["BE", "+32", "Belgium"], ["CH", "+41", "Switzerland"], ["AT", "+43", "Austria"],
  ["SE", "+46", "Sweden"], ["NO", "+47", "Norway"], ["DK", "+45", "Denmark"], ["FI", "+358", "Finland"], ["PL", "+48", "Poland"], ["IE", "+353", "Ireland"],
  ["PT", "+351", "Portugal"], ["GR", "+30", "Greece"], ["CZ", "+420", "Czech Republic"], ["HU", "+36", "Hungary"], ["RO", "+40", "Romania"], ["BG", "+359", "Bulgaria"],
  ["HR", "+385", "Croatia"], ["SK", "+421", "Slovakia"], ["SI", "+386", "Slovenia"], ["LT", "+370", "Lithuania"], ["LV", "+371", "Latvia"], ["EE", "+372", "Estonia"],
  ["JP", "+81", "Japan"], ["CN", "+86", "China"], ["IN", "+91", "India"], ["KR", "+82", "South Korea"], ["SG", "+65", "Singapore"], ["MY", "+60", "Malaysia"],
  ["TH", "+66", "Thailand"], ["PH", "+63", "Philippines"], ["ID", "+62", "Indonesia"], ["VN", "+84", "Vietnam"], ["TW", "+886", "Taiwan"], ["HK", "+852", "Hong Kong"],
  ["NZ", "+64", "New Zealand"], ["ZA", "+27", "South Africa"], ["EG", "+20", "Egypt"], ["NG", "+234", "Nigeria"], ["KE", "+254", "Kenya"], ["BR", "+55", "Brazil"],
  ["MX", "+52", "Mexico"], ["AR", "+54", "Argentina"], ["CL", "+56", "Chile"], ["CO", "+57", "Colombia"], ["PE", "+51", "Peru"], ["VE", "+58", "Venezuela"],
  ["AE", "+971", "United Arab Emirates"], ["SA", "+966", "Saudi Arabia"], ["IL", "+972", "Israel"], ["TR", "+90", "Turkey"], ["RU", "+7", "Russia"], ["UA", "+380", "Ukraine"],
  ["PK", "+92", "Pakistan"], ["BD", "+880", "Bangladesh"], ["LK", "+94", "Sri Lanka"], ["NP", "+977", "Nepal"],
].map(([code, dialCode, name]) => ({ code, dialCode, name }));
const phoneCountry = {}; // name → code (keeps CA vs US across re-renders)
const fmtPhone = (v) => {
  const d = String(v || "").replace(/\D/g, "");
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6, 10)}`;
};
const flag = (c) => `https://flagcdn.com/w20/${c.code.toLowerCase()}.png`;
function phoneState(o) {
  const val = String(o.value || "");
  let country = COUNTRIES.find((c) => c.code === phoneCountry[o.name]) || COUNTRIES.find((c) => c.code === (o.defaultCountry || "US")) || COUNTRIES[0];
  if (val && !val.startsWith(country.dialCode)) country = COUNTRIES.find((c) => val.startsWith(c.dialCode)) || country;
  const number = val.startsWith(country.dialCode) ? fmtPhone(val.slice(country.dialCode.length)) : "";
  return { country, number };
}

/**
 * opts: {name,label,value ("+15551234567"),placeholder="000-000-0000",
 *   defaultCountry="US",error,className,labelClassName,dropdownDirection}.
 * onChange(name, fullNumber, {country, phoneNumber, fullNumber}).
 */
export function phoneInput(o = {}) {
  const { country, number } = phoneState(o);
  const cfg = { name: o.name || "", value: o.value || "", defaultCountry: o.defaultCountry || "US", dropdownDirection: o.dropdownDirection || "down" };
  return `<div ${rootAttrs("phone", o, cfg)} class="flex flex-col gap-1">${o.label ? `<label class="text-sm font-bold ${o.labelClassName || ""}">${esc(o.label)}</label>` : ""}<div class="flex border border-zinc-300 rounded-lg"><div class="relative" data-wrap><button type="button" data-trigger aria-label="Country code" class="flex items-center gap-1.5 bg-white px-3 py-1.5 hover:bg-gray-50 transition-colors focus-visible:outline-0 border-r border-zinc-300 h-full"><img src="${flag(country)}" alt="${esc(country.name)}" class="w-5 h-5 object-cover rounded-full">${svg(14, '<path d="m6 9 6 6 6-6"></path>', "lucide-chevron-down text-gray-400 transition-transform")}</button></div><input type="tel" data-input value="${esc(number)}" placeholder="${esc(o.placeholder || "000-000-0000")}" class="flex-1 py-1.5 px-3 focus-visible:outline-none border-0 bg-white text-sm ${o.className || ""}" maxlength="12"></div>${o.error ? `<span class="text-red-500 text-sm">${esc(o.error)}</span>` : ""}</div>`;
}

function bindPhone(el, ctx) {
  const cfg = dec(el);
  const name = cfg.name;
  const inp = el.querySelector("[data-input]");
  const wrap = el.querySelector("[data-wrap]");
  const trigger = el.querySelector("[data-trigger]");
  let { country } = phoneState(cfg);
  let dd = null;
  const emit = () => {
    const full = `${country.dialCode}${inp.value.replace(/\D/g, "")}`;
    ctx.onChange?.(name, full, { country, phoneNumber: inp.value, fullNumber: full });
  };
  const close = () => {
    if (!dd) return;
    dd.remove();
    dd = null;
    trigger.querySelector("svg").classList.remove("rotate-180");
    if (current && current.owner === el) current = null;
  };
  trigger.addEventListener("click", () => {
    if (dd) return close();
    dd = document.createElement("div");
    dd.className = `absolute left-0 z-50 bg-white border border-zinc-300 rounded-lg shadow-lg max-h-64 overflow-y-auto w-64 ${cfg.dropdownDirection === "up" ? "bottom-full mb-1" : "top-full mt-1"}`;
    dd.innerHTML = COUNTRIES.map(
      (c) => `<button type="button" data-code="${c.code}" class="w-full flex items-center gap-3 px-4 py-2 text-left hover:bg-gray-50 transition-colors ${c.code === country.code ? "bg-gray-50" : ""}"><img src="${flag(c)}" alt="${esc(c.name)}" class="w-5 h-5 object-cover rounded-full" loading="lazy"><div class="flex-1"><div class="text-sm font-medium text-gray-900">${esc(c.name)}</div><div class="text-xs text-gray-500">${c.dialCode}</div></div>${c.code === country.code ? '<span class="h-2 w-2 rounded-full bg-[#3EE19E]"></span>' : ""}</button>`
    ).join("");
    wrap.appendChild(dd);
    trigger.querySelector("svg").classList.add("rotate-180");
    dd.addEventListener("click", (e) => {
      const b = e.target.closest("[data-code]");
      if (!b) return;
      country = COUNTRIES.find((c) => c.code === b.dataset.code);
      phoneCountry[name] = country.code;
      trigger.querySelector("img").src = flag(country);
      trigger.querySelector("img").alt = country.name;
      close();
      emit();
    });
    openPopover({ owner: el, pop: dd, close, onScroll: () => {}, onKey: (e) => e.key === "Escape" && close() });
  });
  inp.addEventListener("input", () => {
    inp.value = fmtPhone(inp.value);
    noteEdit({ name, text: inp.value, caret: inp.selectionStart, kind: "phone" });
    emit();
  });
  return { name, input: inp, close };
}

// ---------------------------------------------------------------- SurveyQuestion
/** opts: {name, question, value (1-5)} */
export function surveyQuestion(o = {}) {
  return `<div ${rootAttrs("survey", o, { name: o.name || "" })} class="w-full"><span class="text-sm font-bold">${esc(o.question || "")}</span><div class="flex items-center gap-2">${[1, 2, 3, 4, 5]
    .map((n) => `<button type="button" data-val="${n}" class="flex-1 border h-10 border-zinc-300 rounded-lg text-zinc-500 ${o.value === n ? "bg-green-500 text-white!" : ""}">${n}</button>`)
    .join("")}</div></div>`;
}
function bindSurvey(el, ctx) {
  const name = dec(el).name;
  el.querySelectorAll("[data-val]").forEach((b) =>
    b.addEventListener("click", () => {
      el.querySelectorAll("[data-val]").forEach((x) => x.classList.remove("bg-green-500", "text-white!"));
      b.classList.add("bg-green-500", "text-white!");
      ctx.onChange?.(name, +b.dataset.val);
    })
  );
  return { name };
}

// ---------------------------------------------------------------- FullAccess
/**
 * opts: {text, skip (bool), nextAction="full-access-next",
 *   skipAction="full-access-skip"}. The page wires the two data-actions.
 */
export function fullAccess(o = {}) {
  const text = o.text ?? "\n        Before you start connecting with coaches or leaving reviews, take a\n        quick 2-minute survey.";
  return `<div class="flex flex-col gap-3 items-center"><img alt="full-access" width="250" height="200" decoding="async" style="color:transparent" src="${asset("/auth/full-access.png")}"><h2 class="text-2xl font-bold">Unlock Full Access!</h2><p class="text-sm text-zinc-500 font-normal text-center">${esc(text)}</p>${primaryButton("Take Survey", { type: "button", action: o.nextAction || "full-access-next" })} ${o.skip ? `<button type="button" data-action="${o.skipAction || "full-access-skip"}" class="text-green-500 text-sm font-bold">Maybe Later</button>` : ""}</div>`;
}

// ---------------------------------------------------------------- ClaimPendingBanner
/** opts: {hasPendingClaim, verificationStatus, rejectionReason} */
export function claimPendingBanner(o = {}) {
  if (!o.hasPendingClaim) return "";
  const rej = o.verificationStatus === "rejected";
  return `<div class="flex items-start gap-3 rounded-xl border px-4 py-3 mb-4 ${rej ? "border-[#B91C1C33] bg-[#FEF2F2]" : "border-[#A96A0033] bg-[#FFF7E6]"}">${rej ? ic.xCircle(18, "shrink-0 mt-0.5 text-[#B91C1C]") : ic.alertTriangle(18, "shrink-0 mt-0.5 text-[#A96A00]")}<div class="flex flex-col gap-1"><span class="text-xs font-bold uppercase tracking-wide ${rej ? "text-[#B91C1C]" : "text-[#A96A00]"}">${rej ? "Verification rejected" : "Verification required"}</span><p class="text-xs text-[#262627] leading-relaxed">${esc(
    rej
      ? o.rejectionReason || "Your previous proofs did not meet the requirements. Reset and submit different proofs to finalize your claim and unlock the app."
      : "You claimed an existing profile. Complete the verification step below to unlock the rest of the app."
  )}</p></div></div>`;
}

// ---------------------------------------------------------------- ViewModal
/**
 * ui/modal/ViewModal.jsx — portaled overlay with body scroll lock, Escape and
 * outside-click close. Returns { el (content container), close() }.
 * opts: {className, cross=true, closeOnOutsideClick=true, onClose}
 */
export function viewModal(innerHtml, o = {}) {
  const body = document.body;
  const scrollY = window.scrollY;
  const orig = { position: body.style.position, top: body.style.top, left: body.style.left, right: body.style.right, width: body.style.width, overflow: body.style.overflow };
  Object.assign(body.style, { position: "fixed", top: `-${scrollY}px`, left: "0", right: "0", width: "100%", overflow: "hidden" });
  const overlay = document.createElement("div");
  overlay.className = "fixed inset-0 flex items-center justify-center bg-black/40 z-999 max-w-screen max-h-screen p-4 max-md:p-3";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.innerHTML = `<div data-modal-box class="${o.className || ""} bg-white rounded-2xl w-full max-w-lg relative shadow-[0px_4px_40px_0px_#26262729] max-md:rounded-xl" style="max-height:calc(100dvh - 32px);overflow-y:auto">${o.cross === false ? "" : '<button type="button" data-modal-close class="absolute top-4 right-4 text-gray-500 hover:text-black text-lg z-10" aria-label="Close modal">✕</button>'}<div class="w-full" data-modal-content>${innerHtml}</div></div>`;
  body.appendChild(overlay);
  let closed = false;
  const onKey = (e) => {
    if (e.key === "Escape" && !e.defaultPrevented) close();
  };
  const close = () => {
    if (closed) return;
    closed = true;
    if (current && current.owner && overlay.contains(current.owner)) current.close();
    document.removeEventListener("keydown", onKey);
    overlay.remove();
    Object.assign(body.style, orig);
    window.scrollTo(0, scrollY);
    o.onClose?.();
  };
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay && o.closeOnOutsideClick !== false) close();
  });
  overlay.querySelector("[data-modal-close]")?.addEventListener("click", close);
  document.addEventListener("keydown", onKey);
  return { el: overlay.querySelector("[data-modal-content]"), overlay, close };
}

// ---------------------------------------------------------------- binding
const BINDERS = { select: bindSelect, date: bindDate, year: bindYear, location: bindLocation, file: bindFile, phone: bindPhone, survey: bindSurvey };

/**
 * Wire every [data-control] inside root.
 *   onChange(name, value, extra)  — extra: picked option (select) / meta (phone)
 *   loaders: { [name]: async (query) => [{label, value, image?, description?}] }
 *            turns that select into an async-search select
 *   onAddNew(name, searchTerm)    — "Can't find it? Add it" footer (addNew: true)
 * Returns unbind(), which closes any popover owned by root.
 */
export function bindControls(root, opts = {}) {
  // A popover whose control was replaced by a re-render is now orphaned.
  if (current && current.owner && !document.contains(current.owner)) current.close();
  const ctx = { onChange: opts.onChange, loaders: opts.loaders || {}, onAddNew: opts.onAddNew };
  const bound = [];
  root.querySelectorAll("[data-control]").forEach((el) => {
    const fn = BINDERS[el.dataset.control];
    if (fn) bound.push(fn(el, ctx));
  });
  // Restore typing focus/caret after a parent re-render triggered by onChange.
  if (lastEdit) {
    const b = bound.find((x) => x.name === lastEdit.name && x.input);
    if (b) {
      if (b.input.value !== lastEdit.text) b.input.value = lastEdit.text;
      b.input.focus({ preventScroll: true });
      try {
        b.input.setSelectionRange(lastEdit.caret, lastEdit.caret);
      } catch {}
      if (lastEdit.kind === "location") b.restore?.(lastEdit.text);
    }
    lastEdit = null;
  }
  if (reopen) {
    const b = bound.find((x) => x.name === reopen.name && x.open);
    if (b) b.open(reopen.search);
    reopen = null;
  }
  return () => {
    if (current && current.owner && root.contains(current.owner)) current.close();
  };
}

export { closeCurrent as closePopovers };
