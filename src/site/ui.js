// Shared UI primitives for the chinstrap.com replica.
// Markup mirrors the live site's rendered DOM (Tailwind classes + CSS modules)
// so the compiled live stylesheet in ./vendor styles everything exactly.

export const esc = (v = "") =>
  String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const A = "assets/site";
export const asset = (p) => `${A}${p}`;

let uid = 0;
export const nextId = (p = "f") => `${p}_${++uid}`;

// --- lucide icons (same paths the live site renders) ----------------------
const svg = (size, body, cls = "", stroke = "currentColor") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide ${cls}" aria-hidden="true">${body}</svg>`;
export const icons = {
  dot: (size = 32, color = "black") => svg(size, '<circle cx="12.1" cy="12.1" r="1"></circle>', "lucide-dot", color),
  chevronLeft: (size = 24) => svg(size, '<path d="m15 18-6-6 6-6"></path>', "lucide-chevron-left"),
  chevronDown: (size = 18, cls = "") => svg(size, '<path d="m6 9 6 6 6-6"></path>', `lucide-chevron-down ${cls}`),
  eye: (size = 18) => svg(size, '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"></path><circle cx="12" cy="12" r="3"></circle>', "lucide-eye"),
  eyeClosed: (size = 18) => svg(size, '<path d="m15 18-.722-3.25"></path><path d="M2 8a10.645 10.645 0 0 0 20 0"></path><path d="m20 15-1.726-2.05"></path><path d="m4 15 1.726-2.05"></path><path d="m9 18 .722-3.25"></path>', "lucide-eye-closed"),
  loader: (size = 16, cls = "animate-spin mr-2") => svg(size, '<path d="M21 12a9 9 0 1 1-6.219-8.56"></path>', `lucide-loader-circle ${cls}`),
  check: (size = 16, cls = "") => svg(size, '<path d="M20 6 9 17l-5-5"></path>', `lucide-check ${cls}`),
  x: (size = 18, cls = "") => svg(size, '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>', `lucide-x ${cls}`),
  search: (size = 18, cls = "") => svg(size, '<circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path>', `lucide-search ${cls}`),
  upload: (size = 20, cls = "") => svg(size, '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" x2="12" y1="3" y2="15"></line>', `lucide-upload ${cls}`),
  calendar: (size = 18, cls = "") => svg(size, '<path d="M8 2v4"></path><path d="M16 2v4"></path><rect width="18" height="18" x="3" y="4" rx="2"></rect><path d="M3 10h18"></path>', `lucide-calendar ${cls}`),
  mapPin: (size = 18, cls = "") => svg(size, '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"></path><circle cx="12" cy="10" r="3"></circle>', `lucide-map-pin ${cls}`),
  plus: (size = 18, cls = "") => svg(size, '<path d="M5 12h14"></path><path d="M12 5v14"></path>', `lucide-plus ${cls}`),
  checkCircle: (size = 20, cls = "text-green-500") => svg(size, '<path d="M21.801 10A10 10 0 1 1 17 3.335"></path><path d="m9 11 3 3L22 4"></path>', `lucide-circle-check-big ${cls}`),
  xCircle: (size = 20, cls = "text-red-500") => svg(size, '<circle cx="12" cy="12" r="10"></circle><path d="m15 9-6 6"></path><path d="m9 9 6 6"></path>', `lucide-circle-x ${cls}`),
  alertCircle: (size = 20, cls = "text-yellow-500") => svg(size, '<circle cx="12" cy="12" r="10"></circle><line x1="12" x2="12" y1="8" y2="12"></line><line x1="12" x2="12.01" y1="16" y2="16"></line>', `lucide-circle-alert ${cls}`),
  info: (size = 20, cls = "text-blue-500") => svg(size, '<circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path>', `lucide-info ${cls}`),
};

// --- form controls ---------------------------------------------------------
const FIELD = "Input-module__7Y8ocG__field border rounded-lg py-1.5 px-4 ";
const borderCls = (error) => (error ? " border-red-500 focus:border-red-500" : " border-zinc-300 focus:border-green-500");

/** Text-like input. opts: {name,label,placeholder,type,value,required,error,disabled,maxLength,hint,attrs} */
export function input(o = {}) {
  const id = o.id || nextId("in");
  const label = o.label
    ? `<label for="${id}" class="text-sm font-bold ${o.labelClassName || ""}">${esc(o.label)}${o.required ? '<span class="text-red-500 ml-1">*</span>' : ""}</label>`
    : "";
  if (o.type === "password") {
    return `<div class="flex flex-col gap-1 w-full" data-field="${esc(o.name || "")}">${label}<div class="Input-module__7Y8ocG__passwordGroup" data-invalid="${o.error ? "true" : "false"}" data-disabled="${o.disabled ? "true" : "false"}"><input type="password" autocomplete="${o.autocomplete || "new-password"}" placeholder="${esc(o.placeholder || "")}" id="${id}" name="${esc(o.name || "")}" class="Input-module__7Y8ocG__field Input-module__7Y8ocG__passwordField rounded-lg py-1.5 px-3 " value="${esc(o.value || "")}"${o.error ? ' aria-invalid="true"' : ""}${o.disabled ? " disabled" : ""}><button type="button" class="Input-module__7Y8ocG__reveal" aria-label="Show password" aria-pressed="false" aria-controls="${id}" data-reveal>${icons.eyeClosed(18)}</button></div>${errorLine(o.error)}</div>`;
  }
  return `<div class="flex flex-col gap-1 w-full" data-field="${esc(o.name || "")}">${label}<input type="${o.type || "text"}" placeholder="${esc(o.placeholder || "")}" id="${id}" name="${esc(o.name || "")}" class="${FIELD}${borderCls(o.error)} ${o.className || ""}" value="${esc(o.value ?? "")}"${o.maxLength ? ` maxlength="${o.maxLength}"` : ""}${o.error ? ' aria-invalid="true"' : ""}${o.disabled ? " disabled" : ""}${o.attrs ? " " + o.attrs : ""}>${errorLine(o.error)}</div>`;
}
const errorLine = (e) => (e ? `<span class="text-sm text-red-500 mt-0.5">${esc(e)}</span>` : "");

/** Primary gradient pill button (Button.jsx variant="primary"). */
export function primaryButton(label, o = {}) {
  const loading = !!o.loading;
  const disabled = !!o.disabled;
  const pad = loading ? "px-2.5" : "pl-4 pr-2";
  const extra = o.className || "w-full";
  const content = loading ? `${icons.loader(16)}${esc(o.loadingText || "Processing...")}` : `${esc(label)}${icons.dot(32)}`;
  return `<div class="${extra} p-px rounded-full bg-[image:var(--primary-border)] w-fit"><button class="inline-flex items-center justify-center rounded-full py-0.5 xl:py-1 font-normal cursor-pointer disabled:cursor-not-allowed! disabled:opacity-60 ${pad} text-black border border-transparent bg-[image:var(--primary-gradient)] ${extra}${loading ? " opacity-70 cursor-wait" : ""}${disabled ? " cursor-not-allowed opacity-60 pointer-events-none" : ""}" type="${o.type || "submit"}"${o.action ? ` data-action="${o.action}"` : ""}${loading || disabled ? " disabled" : ""}>${content}</button></div>`;
}

/** Outline / secondary pill (Button.jsx variant="outline"). */
export function outlineButton(label, o = {}) {
  return `<button class="inline-flex items-center justify-center rounded-full py-0.5 xl:py-1 font-normal cursor-pointer disabled:cursor-not-allowed! disabled:opacity-60 pl-4 pr-2 bg-transparent text-black border border-black ${o.className || ""}" type="${o.type || "button"}"${o.action ? ` data-action="${o.action}"` : ""}>${esc(label)}${icons.dot(24)}</button>`;
}

export function backHeader(title, action = "back", o = {}) {
  return `<div class="flex items-center gap-2"><button type="button" data-action="${action}" aria-label="Back"${o.disabled ? ' disabled class="opacity-50 cursor-not-allowed"' : ""}>${icons.chevronLeft()}</button><h2 class="text-xl sm:text-2xl font-bold">${esc(title)}</h2></div>`;
}

export function otpInput(value = "", error = "", length = 6) {
  const cls = error
    ? "border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500"
    : "border-gray-300 focus:border-[#10B772] focus:ring-2 focus:ring-[#10B772]";
  const boxes = Array.from({ length }, (_, i) =>
    `<input type="text" inputmode="numeric" maxlength="1" value="${esc(value[i] || "")}" data-otp="${i}" aria-label="Digit ${i + 1}" class="w-16 h-16 flex-1 border rounded-xl text-center text-xl font-medium text-gray-700 focus:outline-none transition-all ${cls} ">`
  ).join("");
  return `<div class="flex flex-col gap-2" data-otp-group><div class="flex gap-3 justify-center w-full">${boxes}</div></div>`;
}

/** Wire OTP boxes: auto-advance, backspace, paste. onChange(code). */
export function bindOtp(root, onChange) {
  const boxes = [...root.querySelectorAll("[data-otp]")];
  const emit = () => onChange(boxes.map((b) => b.value).join(""));
  boxes.forEach((b, i) => {
    b.addEventListener("input", () => {
      b.value = b.value.replace(/\D/g, "").slice(-1);
      if (b.value && i < boxes.length - 1) boxes[i + 1].focus();
      emit();
    });
    b.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !b.value && i > 0) boxes[i - 1].focus();
    });
    b.addEventListener("paste", (e) => {
      e.preventDefault();
      const d = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, boxes.length).split("");
      d.forEach((c, j) => (boxes[j].value = c));
      boxes[Math.min(d.length, boxes.length - 1)].focus();
      emit();
    });
  });
}

/** Password reveal toggles inside root. */
export function bindReveal(root) {
  root.querySelectorAll("[data-reveal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const inp = root.querySelector("#" + btn.getAttribute("aria-controls"));
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      btn.setAttribute("aria-pressed", String(show));
      btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
      btn.innerHTML = show ? icons.eye(18) : icons.eyeClosed(18);
    });
  });
}

// --- toast (ToastProvider + Toast.jsx) ------------------------------------
let toastRoot;
export function toast(message, type = "info", title = "") {
  if (!toastRoot || !document.body.contains(toastRoot)) {
    toastRoot = document.createElement("div");
    toastRoot.className = "fixed top-4 right-4 z-9999 flex flex-col gap-2 pointer-events-none";
    toastRoot.style.top = "68px";
    document.body.appendChild(toastRoot);
  }
  const ic = { success: icons.checkCircle(), error: icons.xCircle(), warning: icons.alertCircle(), info: icons.info() }[type] || icons.info();
  const bg = { success: "bg-green-50 border-green-200", error: "bg-red-50 border-red-200", warning: "bg-yellow-50 border-yellow-200", info: "bg-blue-50 border-blue-200" }[type] || "bg-blue-50 border-blue-200";
  const el = document.createElement("div");
  el.className = "pointer-events-auto";
  el.innerHTML = `<div class="flex items-start gap-3 p-4 rounded-lg border shadow-lg min-w-[300px] max-w-[400px] animate-slide-in ${bg}" role="alert"><div class="shrink-0 mt-0.5">${ic}</div><div class="flex-1">${title ? `<h4 class="font-semibold text-sm text-gray-900 mb-1">${esc(title)}</h4>` : ""}<p class="text-sm text-gray-700 whitespace-pre-line">${esc(message)}</p></div><button class="shrink-0 text-gray-400 hover:text-gray-600 transition-colors" aria-label="Close toast">${icons.x(18)}</button></div>`;
  el.querySelector("button").onclick = () => el.remove();
  toastRoot.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}
toast.success = (m, t) => toast(m, "success", t);
toast.error = (m, t) => toast(m, "error", t);
toast.warning = (m, t) => toast(m, "warning", t);
toast.info = (m, t) => toast(m, "info", t);

// --- auth shell ((auth)/layout.jsx, as rendered live) ----------------------
export function authShell(cardInner) {
  return `<div class="min-h-dvh w-full relative flex flex-col items-center px-4 py-6 sm:px-6 sm:py-8 md:px-10 md:py-10 bg-[linear-gradient(143.26deg,#EAF16F_7.29%,#3EE19E_93.99%)] overflow-y-auto site-auth"><a href="#/" aria-label="Chinstrap home" class="relative z-10"><img alt="logo" width="129" height="100" decoding="async" class="relative z-10 max-w-[110px] sm:max-w-[100px] xl:max-w-none h-auto" style="color:transparent" src="${asset("/auth/blackLogo.png")}"></a><div class="relative z-10 w-full flex-1 flex justify-center items-center py-6 sm:py-0"><div class="w-full max-w-[480px] rounded-2xl shadow-md" id="auth-card">${cardInner}</div></div><div class="hidden sm:block fixed inset-x-0 bottom-0 h-1/2 pointer-events-none z-0" aria-hidden="true"><img alt="" decoding="async" style="position:absolute;height:100%;width:100%;left:0;top:0;right:0;bottom:0;color:transparent" src="${asset("/auth/background.png")}"><img alt="" width="180" height="300" decoding="async" class="hidden md:block absolute bottom-10 left-10 xl:left-20 2xl:left-40 h-auto w-[120px] lg:w-40 xl:w-[180px]" style="color:transparent" src="${asset("/auth/male.png")}"><img alt="" width="180" height="300" decoding="async" class="hidden md:block absolute bottom-10 right-10 xl:right-20 2xl:right-40 h-auto w-[120px] lg:w-40 xl:w-[180px]" style="color:transparent" src="${asset("/auth/female.png")}"></div></div>`;
}

/** White card body wrapper used by every auth step. */
export const cardBody = (inner, gap = "gap-3 sm:gap-4 xl:gap-6") =>
  `<div class="w-full flex flex-col ${gap} bg-white px-5 py-5 sm:px-6 sm:py-6 xl:px-10 xl:py-8 rounded-2xl">${inner}</div>`;

export const errorBanner = (msg) => (msg ? `<p class="text-red-500 bg-red-50 p-2 rounded-md text-sm">${esc(msg)}</p>` : "");

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
