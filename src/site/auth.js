// Auth screens: /login, /forgot, /signup, /signup/role.
// Structure, copy and step order follow chinstrap.com (live DOM + original
// Next.js source). Backend calls are simulated locally.
import {
  esc, asset, icons, input, primaryButton, backHeader, otpInput, bindOtp, bindReveal,
  toast, authShell, cardBody, errorBanner, sleep,
} from "./ui.js";
import { getSession, setSession, resetSession } from "./store.js";

const isValidEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
export function passwordStrength(pw) {
  if (!pw) return null;
  const c = {
    length: pw.length >= 8,
    uppercase: /[A-Z]/.test(pw),
    lowercase: /[a-z]/.test(pw),
    number: /\d/.test(pw),
    special: /[!@#$%^&*(),.?":{}|<>]/.test(pw),
  };
  const strength = Object.values(c).filter(Boolean).length;
  const valid = Object.values(c).every(Boolean);
  const missing = [];
  if (!c.length) missing.push("8+ characters");
  if (!c.uppercase) missing.push("an uppercase letter");
  if (!c.lowercase) missing.push("a lowercase letter");
  if (!c.number) missing.push("a number");
  if (!c.special) missing.push("a special character");
  return { strength, valid, message: valid ? "Strong password" : `Add ${missing.slice(0, 2).join(" and ")}` };
}

/** Mount an auth screen and give back the card element. */
function mount(root, html) {
  root.innerHTML = authShell(html);
  return root.querySelector("#auth-card");
}

// Where a signed-in user lands. Profile completion is never forced: everyone
// goes Home (or back to the member feature they asked for).
export function routeBySignupStatus(navigate, redirect) {
  navigate(redirect && redirect.startsWith("/") && !redirect.startsWith("/signup") ? redirect : "/");
}

const socialButtons = (labelPrefix) => `<div class="flex items-center gap-4"><button type="button" data-social="google" aria-label="${labelPrefix} Google" class="flex-1 flex justify-center items-center gap-2 min-h-12 rounded-3xl py-3 bg-[#F4F4F4] hover:bg-[#ededed] disabled:opacity-60 disabled:cursor-not-allowed"><img alt="" width="28" height="28" src="${asset("/iconsvg/google.svg")}"></button><button type="button" data-social="apple" aria-label="${labelPrefix} Apple" class="flex-1 flex justify-center items-center gap-2 min-h-12 rounded-3xl py-3 bg-[#F4F4F4] hover:bg-[#ededed] disabled:opacity-60 disabled:cursor-not-allowed"><img alt="" width="28" height="28" src="${asset("/iconsvg/appleDark.svg")}"></button></div>`;
const spinner = '<span class="w-6 h-6 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></span>';

async function socialAuth(btn, navigate, { signup, role, redirect }) {
  btn.disabled = true;
  btn.classList.add("bg-gray-200");
  btn.innerHTML = spinner;
  await sleep(900);
  const provider = btn.dataset.social === "google" ? "Google" : "Apple";
  const s = getSession();
  if (signup) {
    // Google/Apple sign-up skips the email, code and password steps.
    setSession({ ...resetSession(), role, fullName: `${provider} User`, email: `you@${provider.toLowerCase()}.com`, verified: true, passwordSet: true, signupCompleted: true, loggedIn: true });
    toast.success("Your account is ready. Welcome to Chinstrap!");
    return navigate("/");
  }
  if (!s.email) setSession({ ...resetSession(), fullName: `${provider} User`, email: `you@${provider.toLowerCase()}.com`, role: "athlete", verified: true, passwordSet: true, signupCompleted: true, profileDone: true });
  setSession({ loggedIn: true });
  routeBySignupStatus(navigate, redirect);
}

// ---------------------------------------------------------------- /login
export function renderLogin(root, { navigate, query }) {
  const redirect = query?.get("redirect") || "";
  const st = { email: "", password: "", errors: {}, loading: false };
  const card = mount(root, "");
  const draw = () => {
    card.innerHTML = `<div class="w-full flex flex-col gap-4 sm:gap-6 bg-white px-5 py-5 sm:px-6 sm:py-6 xl:px-10 xl:py-8 rounded-2xl"><form novalidate="" class="flex flex-col gap-4 sm:gap-6" aria-busy="${st.loading}">${errorBanner(st.errors.general)}<h2 class="text-xl sm:text-2xl font-bold leading-tight">Train hard. Connect smart.<br>Rise stronger.</h2>${input({ name: "email", label: "Email", type: "email", placeholder: "you@example.com", value: st.email, error: st.errors.email, attrs: 'autocomplete="username"' })}<div class="flex flex-col gap-1">${input({ name: "password", label: "Password", type: "password", placeholder: "Enter your password", value: st.password, error: st.errors.password, autocomplete: "current-password" })}<a class="self-end inline-flex w-fit text-[16px] font-semibold mt-2 text-zinc-500" href="#/forgot">Forgot password?</a></div>${primaryButton("Login", { className: "w-full !text-base !font-normal", loading: st.loading, loadingText: "Processing..." })}${socialButtons("Sign in with")}<p class="text-base font-normal text-center text-zinc-500">Don't have an account? <button type="button" data-action="to-signup" class="text-[#10B772] hover:underline">Sign Up</button></p></form></div>`;
    bindReveal(card);
    card.querySelector("[name=email]").addEventListener("input", (e) => (st.email = e.target.value));
    card.querySelector("[name=password]").addEventListener("input", (e) => (st.password = e.target.value));
    card.querySelector("[data-action=to-signup]").onclick = () => navigate("/signup");
    card.querySelectorAll("[data-social]").forEach((b) => (b.onclick = () => socialAuth(b, navigate, { signup: false, redirect })));
    card.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      const errors = {};
      if (!st.email.trim()) errors.email = "Email is required";
      if (!st.password) errors.password = "Password is required";
      st.errors = errors;
      if (Object.keys(errors).length) return draw();
      st.loading = true;
      draw();
      await sleep(700);
      const s = getSession();
      if (s.email && s.email.toLowerCase() === st.email.trim().toLowerCase()) {
        setSession({ loggedIn: true });
      } else {
        // Unknown email in the simulation = an existing, fully onboarded member.
        setSession({ ...resetSession(), email: st.email.trim(), fullName: "", verified: true, passwordSet: true, role: "athlete", signupCompleted: true, profileDone: true, loggedIn: true });
      }
      routeBySignupStatus(navigate, redirect);
    };
  };
  draw();
}

// ---------------------------------------------------------------- /forgot
export function renderForgot(root, { navigate }) {
  const st = { step: 0, email: "", otp: "", newPassword: "", confirmPassword: "", error: "", loading: false, cooldown: 0 };
  const card = mount(root, "");
  let timer;
  const tick = () => {
    clearInterval(timer);
    timer = setInterval(() => {
      st.cooldown = Math.max(0, st.cooldown - 1);
      const b = card.querySelector("[data-action=resend]");
      if (b) {
        b.textContent = st.cooldown > 0 ? `Resend code in ${st.cooldown}s` : "Resend code";
        b.disabled = st.cooldown > 0;
        b.className = `text-sm font-bold text-left ${st.cooldown > 0 ? "text-gray-400 cursor-not-allowed" : "text-green-500 hover:underline"}`;
      }
      if (!st.cooldown) clearInterval(timer);
    }, 1000);
  };
  const draw = () => {
    const e = st.error ? `<p class="text-red-500 text-sm">${esc(st.error)}</p>` : "";
    let inner = "";
    if (st.step === 0) {
      inner = `<div class="flex gap-2 items-center"><a aria-label="Back to login" href="#/login">${icons.chevronLeft()}</a><h2 class="text-xl sm:text-2xl font-bold">Forgot password?</h2></div><div class="flex gap-3 flex-col"><p>No worries,</p><p>Enter your registered email, and we'll send you a code to reset your password.</p></div>${input({ name: "email", label: "Email Address", placeholder: "example@email.com", value: st.email, error: st.error })}${e}${primaryButton(st.loading ? "Sending..." : "Send Reset code", { type: "button", action: "send", disabled: st.loading || !st.email })}`;
    } else if (st.step === 1) {
      inner = `<div class="flex gap-2 items-center"><button type="button" data-action="back">${icons.chevronLeft()}</button><h2 class="text-xl sm:text-2xl font-bold">Check your email</h2></div><p class="text-sm sm:text-base wrap-break-word">We've sent a 6-digit code to <strong class="break-all">${esc(st.email)}</strong>. It will expire in 10 minutes.</p>${otpInput(st.otp, st.error)}${e}<div class="flex flex-col gap-2"><p>Didn't receive it? Check your spam folder or try again</p><button type="button" data-action="resend" class="text-sm font-bold text-left ${st.cooldown > 0 ? "text-gray-400 cursor-not-allowed" : "text-green-500 hover:underline"}"${st.cooldown > 0 ? " disabled" : ""}>${st.cooldown > 0 ? `Resend code in ${st.cooldown}s` : "Resend code"}</button></div>${primaryButton(st.loading ? "Verifying..." : "Continue", { type: "button", action: "verify", disabled: st.loading || st.otp.length !== 6 })}<a href="#/login" class="text-sm font-bold text-green-500 text-center">Return to Login</a>`;
    } else if (st.step === 2) {
      inner = `<div class="flex gap-2 items-center"><button type="button" data-action="back">${icons.chevronLeft()}</button><h2 class="text-xl sm:text-2xl font-bold">Password Reset</h2></div>${input({ name: "newPassword", type: "password", label: "New Password", value: st.newPassword, error: st.error })}${input({ name: "confirmPassword", type: "password", label: "Confirm Password", value: st.confirmPassword, error: st.error })}${e}${primaryButton(st.loading ? "Resetting..." : "Reset Password", { type: "button", action: "reset", disabled: st.loading || !st.newPassword || !st.confirmPassword })}`;
    } else {
      inner = `<div class="flex flex-col gap-5 items-center"><img src="${asset("/auth/lock.png")}" alt="lock" height="200" width="250" class="max-w-[180px] sm:max-w-[250px] h-auto"><h2 class="text-xl sm:text-2xl font-bold text-center">Password reset successful!</h2>${primaryButton("Back to Login", { type: "button", action: "to-login" })}</div>`;
    }
    card.innerHTML = cardBody(inner, "gap-4 sm:gap-6");
    bindReveal(card);
    const on = (a, fn) => card.querySelector(`[data-action=${a}]`)?.addEventListener("click", fn);
    const em = card.querySelector("[name=email]");
    if (em) em.addEventListener("input", (ev) => {
      st.email = ev.target.value;
      const btn = card.querySelector("[data-action=send]");
      const ok = !!st.email;
      btn.disabled = !ok;
      btn.classList.toggle("opacity-60", !ok);
      btn.classList.toggle("pointer-events-none", !ok);
      btn.classList.toggle("cursor-not-allowed", !ok);
    });
    ["newPassword", "confirmPassword"].forEach((n) => {
      const el = card.querySelector(`[name=${n}]`);
      if (el) el.addEventListener("input", (ev) => {
        st[n] = ev.target.value;
        const btn = card.querySelector("[data-action=reset]");
        const ok = st.newPassword && st.confirmPassword;
        btn.disabled = !ok;
        btn.classList.toggle("opacity-60", !ok);
        btn.classList.toggle("pointer-events-none", !ok);
      });
    });
    if (st.step === 1) bindOtp(card, (code) => {
      st.otp = code;
      st.error = "";
      const btn = card.querySelector("[data-action=verify]");
      const ok = code.length === 6;
      btn.disabled = !ok;
      btn.classList.toggle("opacity-60", !ok);
      btn.classList.toggle("pointer-events-none", !ok);
      btn.classList.toggle("cursor-not-allowed", !ok);
    });
    on("back", () => { st.step -= 1; st.error = ""; st.otp = ""; draw(); });
    on("send", async () => {
      if (!isValidEmail(st.email.trim())) { st.error = "Please enter a valid email address"; return draw(); }
      st.loading = true; draw(); await sleep(700);
      st.loading = false; st.step = 1; st.cooldown = 60; st.error = ""; draw(); tick();
    });
    on("resend", async () => { st.cooldown = 60; toast.success("A new code is on its way."); draw(); tick(); });
    on("verify", async () => {
      st.loading = true; draw(); await sleep(600);
      st.loading = false; st.step = 2; st.error = ""; draw();
    });
    on("reset", async () => {
      const ps = passwordStrength(st.newPassword);
      if (!ps.valid) { st.error = "Use uppercase, lowercase, numbers, and special characters."; return draw(); }
      if (st.newPassword !== st.confirmPassword) { st.error = "Passwords do not match"; return draw(); }
      st.loading = true; draw(); await sleep(700);
      st.newPassword = st.confirmPassword = ""; // never kept
      st.loading = false; st.step = 3; draw();
    });
    on("to-login", () => navigate("/login", { replace: true }));
  };
  draw();
  return () => clearInterval(timer);
}

// ---------------------------------------------------------------- /signup
// The prototype's pre-app signup (src/onboarding.js "A"): role → full name +
// email → 6-digit email code → create + confirm password → enter Chinstrap.
// Account creation only; persona details are completed later, in the app.
// Drawn with the live chinstrap.com auth card, role cards and fields.
const ROLE_CARDS = [
  { route: "athlete", image: "/auth/svg/athlete.png", title: "Athlete", description: "Rank teams and programs anonymously, connect with other athletes, and use Insight Athlete® A.I. to find your best fit." },
  { route: "coach", image: "/auth/svg/coach.png", title: "Athletic Director/Coach", description: "Build your presence, connect with athletes, and understand how your program is viewed by the athlete community." },
  { route: "parent", image: "/auth/svg/parent.png", title: "Parent / Guardian", description: "Follow your athlete's journey, review programs, and access trusted insights to support better sports decisions." },
  { route: "agent", image: "/auth/svg/agent.png", title: "Agent / Advisor", description: "Support athlete decisions, build trusted connections, and stay informed on program reputation and fit." },
  { route: "organization", image: "/auth/svg/organization.png", title: "Organization", description: "Claim your school, college or club with your official email. Once we verify it, we send you an invite to set up access." },
];
const ARTICLE = { athlete: "an athlete", coach: "a coach or athletic director", parent: "a parent or guardian", agent: "an agent or advisor", organization: "an organization" };

export const PASSWORD_RULES = [
  { key: "length", label: "At least 8 characters", test: (v) => v.length >= 8 },
  { key: "upper", label: "One uppercase letter", test: (v) => /[A-Z]/.test(v) },
  { key: "lower", label: "One lowercase letter", test: (v) => /[a-z]/.test(v) },
  { key: "special", label: "One special character (e.g. ! @ # $)", test: (v) => /[^A-Za-z0-9\s]/.test(v) },
];

const STEPS = ["role", "details", "code", "password", "done"];

export function renderSignup(root, { navigate, query }) {
  const st = {
    step: 0,
    role: query?.get("role") && ROLE_CARDS.some((c) => c.route === query.get("role")) ? query.get("role") : "",
    fullName: "", email: "", otp: "", password: "", confirmPassword: "",
    errors: {}, loading: false, cooldown: 0,
  };
  const card = mount(root, "");
  let timer;
  const resendHtml = () => (st.cooldown > 0 ? `<span class="text-zinc-400">Resend in ${st.cooldown}s</span>` : `<button type="button" data-action="resend" class="ml-1 text-[#10B772] hover:underline">Resend code</button>`);
  const bindResend = () => {
    const b = card.querySelector("[data-action=resend]");
    if (b) b.onclick = () => { toast.success("A new code is on its way."); startCooldown(); };
  };
  const startCooldown = () => {
    st.cooldown = 60;
    const paint = () => { const slot = card.querySelector("[data-resend-slot]"); if (slot) { slot.innerHTML = resendHtml(); bindResend(); } };
    paint();
    clearInterval(timer);
    timer = setInterval(() => { st.cooldown = Math.max(0, st.cooldown - 1); paint(); if (!st.cooldown) clearInterval(timer); }, 1000);
  };
  const progress = () => {
    const n = Math.min(st.step, 3);
    return `<div class="flex items-center gap-2" aria-label="Step ${n + 1} of 4">${[0, 1, 2, 3].map((i) => `<span class="h-1 flex-1 rounded ${i <= n ? "bg-[#10B772]" : "bg-gray-200"}"></span>`).join("")}</div><p class="-mt-2 text-xs text-zinc-400">Step ${n + 1} of 4</p>`;
  };
  const rulesList = () => `<ul class="flex flex-col gap-1" data-rules aria-label="Password requirements">${PASSWORD_RULES.map((r) => {
    const met = r.test(st.password);
    return `<li data-rule="${r.key}" class="flex items-center gap-2 text-xs ${met ? "text-[#10B772]" : "text-zinc-400"}">${met ? icons.checkCircle(14, "") : `<span class="inline-block w-3.5 h-3.5 rounded-full border border-zinc-300"></span>`}<span>${esc(r.label)}</span></li>`;
  }).join("")}</ul>`;

  const draw = () => {
    const step = STEPS[st.step];
    let inner = "";
    if (step === "role") {
      const cards = ROLE_CARDS.map((c) => {
        const sel = st.role === c.route;
        return `<div role="radio" tabindex="0" aria-checked="${sel}" data-role="${c.route}" class="flex items-center gap-3 border-2 p-2.5 sm:p-3 rounded-2xl cursor-pointer transition-all duration-200 ${sel ? "border-[#10B772] bg-green-50 shadow-lg ring-2 ring-[#10B772]/20" : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"}"><img alt="" width="70" height="70" class="h-12 w-12 sm:h-[70px] sm:w-[70px] shrink-0" src="${asset(c.image)}"><div class="min-w-0"><h3 class="text-base sm:text-lg font-bold">${esc(c.title)}</h3><p class="text-xs sm:text-sm text-zinc-500">${esc(c.description)}</p></div>${sel ? `<div class="ml-auto"><div class="w-6 h-6 rounded-full bg-[#10B772] flex items-center justify-center"><svg class="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg></div></div>` : ""}</div>`;
      }).join("");
      inner = `<form class="flex flex-col gap-3 sm:gap-4 xl:gap-6" novalidate>${progress()}<h2 class="text-xl sm:text-2xl font-bold">Choose your role on Chinstrap</h2><div data-role-list class="flex flex-col gap-3 mt-1 sm:mt-3 overflow-auto max-h-[55vh] sm:max-h-[50vh] scrollbar-hidden h-auto ">${cards}</div>${st.errors.role ? `<p class="text-sm text-red-500">${esc(st.errors.role)}</p>` : ""}${primaryButton("Next", { loading: st.loading })}<span class="text-center text-zinc-500">Already have an account?<button type="button" data-action="to-login" class="ml-1 cursor-pointer text-[#10B772] hover:underline">Login</button></span></form>`;
    } else if (step === "details") {
      inner = `<form class="flex flex-col gap-3 sm:gap-4 xl:gap-6" novalidate>${progress()}<div class="flex flex-col items-center gap-1"><img alt="logo" width="150" height="100" class="h-auto max-w-[110px] sm:max-w-[150px]" src="${asset("/auth/center.png")}"><div class="flex w-full items-center gap-2"><button type="button" data-action="back" aria-label="Back">${icons.chevronLeft()}</button><h2 class="flex-1 text-center text-xl font-bold sm:text-2xl">Let's Get You Started</h2><span class="w-6"></span></div><p class="text-center text-sm text-zinc-500">You're joining as ${esc(ARTICLE[st.role])}. We'll send a code to confirm it's you.</p></div><div class="flex flex-col gap-1">${input({ name: "fullName", label: "Full Name", placeholder: "Enter your full name", value: st.fullName, required: true, error: st.errors.fullName, maxLength: 100, disabled: st.loading })}<p class="text-[13px] text-zinc-400">Must match the name on your team's roster.</p></div>${input({ name: "email", label: "Email", type: "email", placeholder: "you@example.com", value: st.email, required: true, error: st.errors.email, disabled: st.loading })}${primaryButton("Continue", { className: "w-full !text-base !font-normal", loading: st.loading })}<div class="flex items-center gap-4"><button type="button" data-social="google" aria-label="Continue with google" class="flex flex-1 items-center justify-center rounded-3xl py-3 transition bg-[#F4F4F4] hover:bg-[#ededed]"><img alt="google" width="28" height="28" src="${asset("/iconsvg/google.svg")}"></button><button type="button" data-social="apple" aria-label="Continue with apple" class="flex flex-1 items-center justify-center rounded-3xl py-3 transition bg-[#F4F4F4] hover:bg-[#ededed]"><img alt="apple" width="28" height="28" src="${asset("/iconsvg/appleDark.svg")}"></button></div><span class="text-center text-zinc-500">Already have an account?<button type="button" data-action="to-login" class="ml-1 cursor-pointer text-[#10B772] hover:underline">Login</button></span></form>`;
    } else if (step === "code") {
      inner = `<form class="flex flex-col gap-3 xl:gap-6" novalidate>${progress()}${backHeader("Verify Email", "back", { disabled: st.loading })}<p class="text-sm text-zinc-500">Enter the 6-digit code sent to <span class="break-all font-semibold text-zinc-700">${esc(st.email || "your email")}</span>. The code expires in 10 minutes.</p>${otpInput(st.otp, st.errors.otp)}${st.errors.otp ? `<p class="mt-1 text-sm text-red-500">${esc(st.errors.otp)}</p>` : ""}<p class="mt-2 text-sm text-zinc-500">Didn't receive it? <span data-resend-slot>${resendHtml()}</span></p>${primaryButton("Verify", { className: "mt-2 w-full", loading: st.loading })}</form>`;
    } else if (step === "password") {
      inner = `<form class="flex flex-col gap-3 xl:gap-6 " novalidate>${progress()}${backHeader("Set Password", "back", { disabled: st.loading })}<p class="text-sm text-zinc-500">Make it strong, then you're in.</p><div class="flex flex-col gap-2">${input({ name: "password", type: "password", label: "New Password", placeholder: "Enter a strong password", value: st.password, required: true, error: st.errors.password, disabled: st.loading })}${rulesList()}</div>${input({ name: "confirmPassword", type: "password", label: "Confirm Password", placeholder: "Re-enter your password", value: st.confirmPassword, required: true, error: st.errors.confirmPassword, disabled: st.loading })}${primaryButton("Create account", { loading: st.loading })}</form>`;
    } else {
      inner = `<div class="flex flex-col items-center gap-4 text-center"><img src="${asset("/auth/full-access.png")}" alt="" width="220" class="h-auto max-w-[160px] sm:max-w-[200px]"><h2 class="text-xl sm:text-2xl font-bold">You're in, ${esc(st.fullName.split(/\s+/)[0] || "champ")}!</h2><p class="text-sm text-zinc-500">Your Chinstrap account is ready. Explore honest reviews now, and finish your profile from Home whenever you like.</p>${primaryButton("Enter Chinstrap", { type: "button", action: "enter" })}</div>`;
    }
    card.innerHTML = cardBody(inner);
    bindReveal(card);
    wire(step);
  };

  const wire = (step) => {
    const form = card.querySelector("form");
    const field = (n) => card.querySelector(`[name=${n}]`);
    card.querySelectorAll("[data-action=to-login]").forEach((b) => (b.onclick = () => navigate("/login")));
    card.querySelector("[data-action=back]")?.addEventListener("click", () => { st.step -= 1; st.errors = {}; st.otp = ""; draw(); });
    if (step === "role") {
      card.querySelectorAll("[data-role]").forEach((el) => {
        const pick = () => { st.role = el.dataset.role; st.errors = {}; const s = card.querySelector("[data-role-list]").scrollTop; draw(); card.querySelector("[data-role-list]").scrollTop = s; };
        el.onclick = pick;
        el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } };
      });
      form.onsubmit = (e) => {
        e.preventDefault();
        if (!st.role) { st.errors = { role: "Choose your role to continue." }; toast.warning("Please select a role to continue"); return draw(); }
        // Organization accounts are created from a verified claim invite, not here.
        if (st.role === "organization") return navigate("/organizations/claim");
        st.step = 1; draw();
      };
    } else if (step === "details") {
      field("fullName").addEventListener("input", (e) => { st.fullName = e.target.value; });
      field("email").addEventListener("input", (e) => { st.email = e.target.value; });
      card.querySelectorAll("[data-social]").forEach((b) => (b.onclick = () => socialAuth(b, navigate, { signup: true, role: st.role })));
      form.onsubmit = async (e) => {
        e.preventDefault();
        const errors = {};
        const name = st.fullName.trim();
        if (!name) errors.fullName = "Full name is required";
        else if (name.length < 2) errors.fullName = "Name must be at least 2 characters";
        if (!st.email.trim()) errors.email = "Email is required";
        else if (!isValidEmail(st.email.trim())) errors.email = "Please enter a valid email address";
        st.errors = errors;
        if (Object.keys(errors).length) return draw();
        st.loading = true; draw(); await sleep(700); st.loading = false;
        st.step = 2; st.otp = ""; draw(); startCooldown();
      };
    } else if (step === "code") {
      bindOtp(card, (code) => { st.otp = code; });
      bindResend();
      card.querySelector("[data-otp]")?.focus();
      form.onsubmit = async (e) => {
        e.preventDefault();
        if (!st.otp.trim()) { st.errors = { otp: "Please enter the OTP code" }; return draw(); }
        if (!/^\d{6}$/.test(st.otp)) { st.errors = { otp: "OTP must be exactly 6 digits" }; return draw(); }
        st.errors = {}; st.loading = true; draw(); await sleep(700); st.loading = false;
        clearInterval(timer);
        st.step = 3; draw();
      };
    } else if (step === "password") {
      field("password").addEventListener("input", (e) => {
        st.password = e.target.value;
        card.querySelector("[data-rules]").outerHTML = rulesList();
      });
      field("confirmPassword").addEventListener("input", (e) => { st.confirmPassword = e.target.value; });
      form.onsubmit = async (e) => {
        e.preventDefault();
        const errors = {};
        const missing = PASSWORD_RULES.filter((r) => !r.test(st.password));
        if (!st.password) errors.password = "Password is required";
        else if (missing.length) errors.password = `Password needs ${missing.map((r) => r.label.replace(/ \(.*\)$/, "").toLowerCase()).join(", ")}.`;
        if (!st.confirmPassword) errors.confirmPassword = "Please confirm your password";
        else if (st.password && st.password !== st.confirmPassword) errors.confirmPassword = "Passwords do not match";
        st.errors = errors;
        if (Object.keys(errors).length) return draw();
        st.loading = true; draw(); await sleep(700); st.loading = false;
        st.password = st.confirmPassword = ""; // never kept
        setSession({ ...resetSession(), role: st.role, fullName: st.fullName.trim(), email: st.email.trim(), verified: true, passwordSet: true, signupCompleted: true, loggedIn: true });
        st.step = 4; draw();
      };
    } else {
      card.querySelector("[data-action=enter]").onclick = () => navigate("/");
    }
  };
  draw();
  return () => clearInterval(timer);
}

export { mount as mountAuth };
