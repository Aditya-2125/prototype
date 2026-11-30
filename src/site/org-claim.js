// Organization claim / create workflow (#/organizations/claim) for the
// chinstrap.com replica. Drawn inside chinstrap.com's own header + footer.
//
//   Find  → search the directory (claimed / unclaimed / your pending claim)
//   Claim → your role → verify (organization-domain email code, or an
//           authorization document) → review & submit
//   Create (not listed) → organization details → your role → verify → submit
//
// Domain-email verification approves instantly; document verification goes to
// review. Everything is simulated locally; only file metadata is kept.
import "./site-onboarding.css";
import { organizations as protoOrgs, locations, sports } from "../onboarding.js";
import { renderPublic } from "./public.js";
import { getSession, setSession } from "./store.js";
import { esc, icons, input, primaryButton, outlineButton, otpInput, bindOtp, toast, sleep, asset } from "./ui.js";

const slug = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "");
const DIRECTORY = [
  { id: "roman-catholic-hs", name: "Roman Catholic High School", type: "School", city: "Philadelphia, PA", domain: "romancatholichs.com", claimed: false, reviews: 2 },
  { id: "bonner-prendie", name: "Monsignor Bonner & Archbishop Prendergast HS", type: "School", city: "Drexel Hill, PA", domain: "bonner-prendie.org", claimed: false, reviews: 1 },
  { id: "acfamf", name: "acfamf", type: "Club / academy", city: "Philadelphia, PA", domain: "acfamf.org", claimed: false, reviews: 1 },
  { id: "la-salle-college-hs", name: "La Salle College High School", type: "School", city: "Wyndmoor, PA", domain: "lschs.org", claimed: true, reviews: 4 },
  ...protoOrgs.map((o) => ({ id: o.id, name: o.name, type: o.type, city: o.city, domain: `${slug(o.name).slice(0, 18)}.org`, claimed: o.id === "northwestern", reviews: (o.name.length % 5) + 1 })),
];
const ORG_TYPES = ["High school", "College / university", "Club / academy", "Travel team", "Training facility", "Tournament / league"];
const STAFF_ROLES = ["Athletic Director", "Head Coach", "Assistant Coach", "Principal / Administrator", "Club Director", "Owner / Founder", "Communications / Marketing", "Other staff"];
const GENERIC = /@(gmail|yahoo|hotmail|outlook|icloud|aol|proton|protonmail|live|msn)\./i;

const orgIcon = (cls = "h-12 w-12") => `<span class="${cls} shrink-0 rounded-xl bg-[#F4F4F4] flex items-center justify-center"><img src="${asset("/icon/schoolIcon.png")}" alt="" class="h-6 w-6 object-contain" onerror="this.replaceWith(document.createTextNode('🏫'))"></span>`;

export async function renderOrgClaim(root, ctx) {
  const s0 = getSession();
  if (!s0.loggedIn) {
    toast.info("Log in or create a free account to claim an organization.");
    return ctx.navigate("/login?redirect=%2Forganizations%2Fclaim", { replace: true });
  }
  const pre = ctx.query.get("org");
  const st = {
    mode: pre ? "claim" : "find", // find | claim | create | done
    step: 0,
    q: "",
    org: DIRECTORY.find((o) => o.id === pre) || null,
    details: { name: "", type: "", location: "", locationLabel: "", sports: [], website: "" },
    staffRole: "", fullName: s0.fullName || "", phone: "",
    method: "email", workEmail: "", codeSent: false, otp: "", emailVerified: false,
    files: [], staffUrl: "", confirm: false,
    errors: {}, loading: false, result: null,
  };

  const cleanup = await renderPublic(root, "organizations", { ...ctx, path: "/organizations" }, {
    main: `<div class="w-full px-4 sm:px-8 py-8 lg:py-12" style="background:#F4F4F4"><div class="mx-auto flex flex-col gap-5" style="max-width:860px" data-claim></div></div>`,
  });
  const host = root.querySelector("[data-claim]");

  // ---------------------------------------------------------------- helpers
  const claims = () => getSession().orgClaims || [];
  const claimFor = (id) => claims().find((c) => c.orgId === id);
  const stepsFor = () => (st.mode === "create" ? ["Organization details", "Your role", "Verify", "Review & submit"] : ["Your role", "Verify", "Review & submit"]);
  const stepKey = () => {
    const k = stepsFor()[st.step];
    return { "Organization details": "details", "Your role": "role", Verify: "verify", "Review & submit": "review" }[k];
  };
  const targetName = () => (st.mode === "create" ? st.details.name.trim() : st.org?.name || "");
  const targetDomain = () => {
    if (st.mode === "claim") return st.org?.domain || "";
    try { return st.details.website ? new URL(/^https?:/.test(st.details.website) ? st.details.website : `https://${st.details.website}`).hostname.replace(/^www\./, "") : ""; } catch { return ""; }
  };
  const err = (k) => (st.errors[k] ? `<span class="text-sm text-red-500">${esc(st.errors[k])}</span>` : "");
  const stepper = () => `<ol class="flex flex-wrap items-center gap-2" aria-label="Steps">${stepsFor().map((t, i) => {
    const state = i < st.step ? "done" : i === st.step ? "current" : "todo";
    const cls = state === "current" ? "bg-[image:var(--primary-gradient)] text-black" : state === "done" ? "bg-white text-[#10B772] border border-[#10B772]" : "bg-white text-zinc-500 border border-zinc-200";
    return `<li class="flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ${cls}" ${state === "current" ? 'aria-current="step"' : ""}><span class="flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold">${state === "done" ? icons.check(14) : i + 1}</span>${esc(t)}</li>`;
  }).join("")}</ol>`;
  const header = (title, sub) => `<div class="flex flex-col gap-2"><button type="button" data-action="${st.mode === "find" ? "home" : "to-find"}" class="inline-flex w-fit items-center gap-1 text-sm font-semibold text-zinc-600">${icons.chevronLeft(18)} ${st.mode === "find" ? "Back to Schools & Organizations" : "Back to search"}</button><h1 class="text-3xl lg:text-4xl font-bold text-[#0F1217]">${esc(title)}</h1>${sub ? `<div class="text-zinc-500">${sub}</div>` : ""}</div>`;
  const orgSummary = (o, extra = "") => `<div class="flex items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-4">${orgIcon()}<div class="flex min-w-0 flex-1 flex-col"><span class="font-semibold text-[#0F1217]">${esc(o.name)}</span><span class="text-sm text-zinc-500">${esc(o.type)} · ${esc(o.city)}</span></div>${extra}</div>`;
  const badge = (text, tone) => {
    const t = { green: "bg-green-50 text-[#10B772] border-green-200", amber: "bg-[#FFF7E6] text-[#B7791F] border-[#F6D58E]", zinc: "bg-zinc-100 text-zinc-500 border-zinc-200" }[tone];
    return `<span class="shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${t}">${esc(text)}</span>`;
  };

  // ---------------------------------------------------------------- views
  const viewFind = () => {
    const mine = claims();
    const q = st.q.trim().toLowerCase();
    const hits = q ? DIRECTORY.filter((o) => `${o.name} ${o.city} ${o.type}`.toLowerCase().includes(q)).slice(0, 8) : [];
    const myList = mine.length
      ? `<section class="flex flex-col gap-3 rounded-2xl bg-white p-5 sm:p-6 shadow-md"><h2 class="text-lg font-bold">Your organizations</h2>${mine.map((c) => orgSummary({ name: c.orgName, type: c.type, city: c.city }, c.status === "approved" ? `${badge("You manage this", "green")}` : `${badge(c.kind === "create" ? "New listing · under review" : "Claim under review", "amber")}<button type="button" data-withdraw="${esc(c.orgId)}" class="ml-2 text-sm text-zinc-500 underline hover:text-zinc-700">Withdraw</button>`)).join("")}</section>`
      : "";
    const results = !q
      ? `<div class="text-sm text-zinc-500">Start typing to search schools, colleges, clubs, travel teams and tournaments already on Chinstrap.</div>`
      : hits.length
        ? `<div class="flex flex-col gap-3" role="list">${hits.map((o) => {
            const c = claimFor(o.id);
            const action = c ? badge(c.status === "approved" ? "You manage this" : "Your claim is under review", c.status === "approved" ? "green" : "amber")
              : o.claimed ? badge("Already claimed", "zinc")
              : `<button type="button" data-claim="${o.id}" class="shrink-0 rounded-lg bg-[#10B772] px-4 py-2 text-sm font-medium text-white hover:opacity-90">Claim</button>`;
            return `<div role="listitem">${orgSummary(o, `<span class="hidden sm:inline text-xs text-zinc-400 mr-2">${o.reviews} review${o.reviews === 1 ? "" : "s"}</span>${action}`)}</div>`;
          }).join("")}</div>`
        : `<div class="text-sm text-zinc-500">No organizations match “${esc(st.q.trim())}”.</div>`;
    return `${header("Claim or add your organization", "Manage your program's profile, respond to reviews and invite your staff. Claiming is free.")}${myList}<section class="site-ob flex flex-col gap-4 rounded-2xl bg-white p-5 sm:p-8 shadow-md"><div class="flex flex-col gap-1"><label for="org-q" class="text-sm font-bold">Find your organization</label><div class="relative"><span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400">${icons.search(18)}</span><input id="org-q" type="text" autocomplete="off" placeholder="Search by name or city" value="${esc(st.q)}" style="padding-left:44px"></div></div><div data-results>${results}</div><div class="mt-2 flex flex-col gap-3 rounded-2xl border border-dashed border-zinc-300 p-5 sm:flex-row sm:items-center sm:justify-between"><div><div class="font-semibold text-[#0F1217]">Can't find your organization?</div><div class="text-sm text-zinc-500">Add it to Chinstrap. We'll verify you before it goes live.</div></div>${outlineButton("Add your organization", { action: "create" })}</div></section>`;
  };

  const viewDetails = () => {
    const d = st.details;
    const dup = d.name.trim().length > 3 ? DIRECTORY.find((o) => slug(o.name).includes(slug(d.name)) || slug(d.name).includes(slug(o.name))) : null;
    const locHits = d.locationQuery ? locations.filter((l) => l.name.toLowerCase().includes(d.locationQuery.toLowerCase())).slice(0, 6) : [];
    return `<h2 class="text-2xl font-bold">Tell us about your organization.</h2><div class="mt-1 text-sm text-zinc-500">This is what athletes and families see on its profile.</div><div class="site-ob-grid">${field("Organization name", `<input type="text" name="name" placeholder="e.g. Springfield High School" value="${esc(d.name)}" ${st.errors.name ? 'aria-invalid="true"' : ""}>`, "name", true, true)}${dup ? `<div class="ob-field span-2"><div class="flex flex-col gap-2 rounded-xl border border-[#F6D58E] bg-[#FFF7E6] p-4 text-sm sm:flex-row sm:items-center sm:justify-between"><span><strong>${esc(dup.name)}</strong> (${esc(dup.city)}) is already on Chinstrap.</span>${dup.claimed ? badge("Already claimed", "zinc") : `<button type="button" data-claim="${dup.id}" class="font-semibold text-[#10B772] hover:underline">Claim it instead</button>`}</div></div>` : ""}${field("Organization type", `<select name="type" ${st.errors.type ? 'aria-invalid="true"' : ""}><option value="">Select an option</option>${ORG_TYPES.map((t) => `<option ${t === d.type ? "selected" : ""}>${t}</option>`).join("")}</select>`, "type", true)}${field("Location", `<div class="ob-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="text" name="locationQuery" autocomplete="off" placeholder="Search for your city" value="${esc(d.location ? d.locationLabel : d.locationQuery || "")}" ${st.errors.location ? 'aria-invalid="true"' : ""}>${locHits.length && !d.location ? `<ul class="ob-options" role="listbox">${locHits.map((l) => `<li role="option" data-loc="${esc(l.id)}">${esc(l.name)}</li>`).join("")}</ul>` : ""}</div>`, "location", true)}${field("Sports offered", `<div class="flex flex-wrap gap-2">${sports.map((sp) => { const on = d.sports.includes(sp); return `<button type="button" data-sport="${esc(sp)}" aria-pressed="${on}" class="rounded-full border px-3 py-1.5 text-sm ${on ? "border-[#10B772] bg-green-50 text-[#0F1217]" : "border-zinc-300 text-zinc-600 hover:border-zinc-400"}">${on ? "✓ " : ""}${esc(sp)}</button>`; }).join("")}</div>`, "sports", true, true)}${field("Website", `<input type="text" name="website" placeholder="yourorganization.org" value="${esc(d.website)}">`, "website", false, true, "Used to confirm staff email addresses.")}</div>`;
  };

  const viewRole = () => `<h2 class="text-2xl font-bold">Your role at ${esc(targetName())}</h2><div class="mt-1 text-sm text-zinc-500">Only staff authorized to represent the organization can manage its profile.</div><div class="mt-5">${st.mode === "claim" ? orgSummary(st.org) : ""}</div><div class="site-ob-grid">${field("Full name", `<input type="text" name="fullName" value="${esc(st.fullName)}" placeholder="Your full name" ${st.errors.fullName ? 'aria-invalid="true"' : ""}>`, "fullName", true)}${field("Your role / title", `<select name="staffRole" ${st.errors.staffRole ? 'aria-invalid="true"' : ""}><option value="">Select an option</option>${STAFF_ROLES.map((r) => `<option ${r === st.staffRole ? "selected" : ""}>${r}</option>`).join("")}</select>`, "staffRole", true)}${field("Work phone", `<input type="text" name="phone" inputmode="tel" placeholder="000-000-0000" value="${esc(st.phone)}">`, "phone", false)}</div>`;

  const viewVerify = () => {
    const domain = targetDomain();
    const methodBtn = (id, title, copy) => `<label class="flex flex-1 cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 ${st.method === id ? "border-[#10B772] bg-green-50" : "border-gray-200 hover:border-gray-300"}"><input type="radio" name="method" value="${id}" ${st.method === id ? "checked" : ""} style="accent-color:#10B772;margin-top:3px"><span class="flex flex-col"><strong class="text-sm">${title}</strong><small class="text-xs text-zinc-500">${copy}</small></span></label>`;
    const emailBlock = `<div class="flex flex-col gap-3">${input({ name: "workEmail", label: "Work email", type: "email", placeholder: domain ? `you@${domain}` : "you@yourorganization.org", value: st.workEmail, error: st.errors.workEmail, disabled: st.emailVerified || st.codeSent })}${st.emailVerified ? `<div class="flex items-center gap-2 text-sm text-[#10B772]">${icons.checkCircle(16, "")} Email verified</div>` : st.codeSent ? `<div class="flex flex-col gap-2"><div class="text-sm text-zinc-500">Enter the 6-digit code sent to <span class="font-semibold text-zinc-700">${esc(st.workEmail)}</span>. <button type="button" data-action="change-email" class="text-[#10B772] hover:underline">Change</button></div>${otpInput(st.otp, st.errors.otp)}${err("otp")}<div class="flex flex-wrap items-center gap-3">${outlineButton("Verify code", { action: "verify-code" })}<button type="button" data-action="send-code" class="text-sm text-[#10B772] hover:underline">Resend code</button></div></div>` : `<div>${outlineButton("Send code", { action: "send-code" })}</div>`}</div>`;
    const docBlock = `<div class="site-ob flex flex-col gap-3"><div class="ob-field"><label for="org-docs">Authorization document</label><input id="org-docs" type="file" name="docs" multiple accept=".pdf,image/*" ${st.errors.docs ? 'aria-invalid="true"' : ""}><small class="ob-hint">${st.files.length ? `${st.files.length} selected: ${esc(st.files.map((f) => f.name).join(", "))}` : "An organization-issued letter or ID showing your role · PDF or image"}</small>${st.errors.docs ? `<small class="ob-error">${esc(st.errors.docs)}</small>` : ""}</div><div class="ob-field"><label for="org-staff">Public staff page <em class="ob-optional">(optional)</em></label><input id="org-staff" type="text" name="staffUrl" placeholder="https://yourorganization.org/staff" value="${esc(st.staffUrl)}"></div></div>`;
    return `<h2 class="text-2xl font-bold">Verify you represent ${esc(targetName())}</h2><div class="mt-1 text-sm text-zinc-500">An email on the organization's domain is the fastest way and is approved right away. Documents are reviewed by our team.</div><div class="mt-5 flex flex-col gap-3 sm:flex-row" role="radiogroup">${methodBtn("email", "Organization email", domain ? `Instant · an address ending in @${domain}` : "Instant · an address on your organization's domain")}${methodBtn("doc", "Authorization document", "Reviewed in 1–2 business days")}</div><div class="mt-5">${st.method === "email" ? emailBlock : docBlock}</div>`;
  };

  const viewReview = () => {
    const rows = [
      ["Organization", st.mode === "create" ? `${st.details.name.trim()} (new listing)` : st.org.name],
      ...(st.mode === "create" ? [["Type", st.details.type], ["Location", st.details.locationLabel], ["Sports", st.details.sports.join(", ")], ...(st.details.website ? [["Website", st.details.website]] : [])] : [["Location", st.org.city]]),
      ["You", `${st.fullName} · ${st.staffRole}`],
      ["Verification", st.method === "email" ? `${st.workEmail} (verified)` : `${st.files.length} document${st.files.length === 1 ? "" : "s"}${st.staffUrl ? " + staff page" : ""}`],
    ];
    return `<h2 class="text-2xl font-bold">Review and submit</h2><div class="mt-1 text-sm text-zinc-500">${st.method === "email" ? "Your organization email is verified, so you'll get access as soon as you submit." : "Our team reviews document submissions, usually within 1–2 business days."}</div><dl class="mt-5 divide-y divide-zinc-100 rounded-2xl border border-zinc-200">${rows.map(([k, v]) => `<div class="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:gap-6"><dt class="text-sm text-zinc-500 sm:w-40 shrink-0">${esc(k)}</dt><dd class="text-sm font-semibold text-[#0F1217] break-words">${esc(v)}</dd></div>`).join("")}</dl><label class="mt-5 flex items-start gap-3 text-sm text-zinc-600"><input type="checkbox" name="confirm" ${st.confirm ? "checked" : ""} style="accent-color:#10B772;margin-top:3px"> <span>I confirm I'm authorized to represent ${esc(targetName())} and agree to Chinstrap's <a href="#/terms" class="text-[#10B772] hover:underline">Terms of Service</a>.</span></label>${err("confirm")}`;
  };

  const viewDone = () => {
    const r = st.result;
    const approved = r.status === "approved";
    return `<div class="flex flex-col items-center gap-4 rounded-2xl bg-white p-8 sm:p-12 text-center shadow-md"><span class="flex h-16 w-16 items-center justify-center rounded-full ${approved ? "bg-green-50 text-[#10B772]" : "bg-[#FFF7E6] text-[#B7791F]"}">${approved ? icons.checkCircle(34, "") : icons.alertCircle(34, "")}</span><h1 class="text-2xl sm:text-3xl font-bold text-[#0F1217]">${approved ? (r.kind === "create" ? `${esc(r.orgName)} is live on Chinstrap` : `You now manage ${esc(r.orgName)}`) : (r.kind === "create" ? "Your listing is under review" : "Your claim is under review")}</h1><div class="max-w-[560px] text-zinc-500">${approved ? "Your organization email confirmed it. You can now update the profile, respond to reviews and invite your staff." : `We'll review your documents and email ${esc(getSession().email)} within 1–2 business days. ${r.kind === "create" ? "The listing appears publicly once it's approved." : "Reviews stay visible on the profile while we check."}`}</div><div class="mt-2 flex flex-wrap items-center justify-center gap-3">${primaryButton("Back to Home", { type: "button", action: "home-root", className: "" })}${outlineButton(approved ? "Manage profile" : "View my organizations", { action: approved ? "manage" : "to-find" })}</div>${approved ? `<button type="button" data-action="to-find" class="text-sm text-zinc-500 underline hover:text-zinc-700">Claim or add another organization</button>` : ""}</div>`;
  };

  function field(label, control, name, required, wide, hint) {
    return `<div class="ob-field ${wide ? "span-2" : ""}" data-field="${name}"><label>${esc(label)}${required ? "" : ' <em class="ob-optional">(optional)</em>'}</label>${control}${hint ? `<small class="ob-hint">${esc(hint)}</small>` : ""}${st.errors[name] ? `<small class="ob-error">${esc(st.errors[name])}</small>` : ""}</div>`;
  }

  // ---------------------------------------------------------------- draw + wire
  const draw = () => {
    if (st.mode === "find") host.innerHTML = viewFind();
    else if (st.mode === "done") host.innerHTML = viewDone();
    else {
      const k = stepKey();
      const body = { details: viewDetails, role: viewRole, verify: viewVerify, review: viewReview }[k]();
      const last = st.step === stepsFor().length - 1;
      host.innerHTML = `${header(st.mode === "create" ? "Add your organization" : `Claim ${st.org.name}`, st.mode === "create" ? "Add a school, club or program that isn't on Chinstrap yet." : "Claiming is free and takes about two minutes.")}${stepper()}<form class="site-ob w-full rounded-2xl bg-white p-5 sm:p-8 shadow-md" novalidate>${body}<div class="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-6"><div>${st.step > 0 ? outlineButton("Back", { action: "back" }) : ""}</div>${primaryButton(last ? (st.mode === "create" ? "Submit listing" : "Submit claim") : "Continue", { loading: st.loading, className: "" })}</div></form>`;
    }
    wire();
  };

  const wire = () => {
    const $ = (sel) => host.querySelector(sel);
    const on = (sel, fn) => host.querySelectorAll(sel).forEach((el) => el.addEventListener("click", fn));
    on("[data-action=home]", () => ctx.navigate("/organizations"));
    on("[data-action=home-root]", () => ctx.navigate("/"));
    on("[data-action=manage]", () => toast.info("Your organization dashboard opens here on chinstrap.com."));
    on("[data-action=to-find]", () => { Object.assign(st, { mode: "find", step: 0, errors: {} }); draw(); window.scrollTo(0, 0); });
    on("[data-action=create]", () => { Object.assign(st, { mode: "create", step: 0, org: null, errors: {}, details: { ...st.details, name: st.details.name || st.q.trim() } }); resetVerify(); draw(); window.scrollTo(0, 0); });
    host.querySelectorAll("[data-claim]").forEach((b) => (b.onclick = () => { Object.assign(st, { mode: "claim", step: 0, org: DIRECTORY.find((o) => o.id === b.dataset.claim), errors: {} }); resetVerify(); draw(); window.scrollTo(0, 0); }));
    host.querySelectorAll("[data-withdraw]").forEach((b) => (b.onclick = () => { setSession({ orgClaims: claims().filter((c) => c.orgId !== b.dataset.withdraw) }); toast.success("Claim withdrawn."); draw(); }));

    if (st.mode === "find") {
      const q = $("#org-q");
      q.addEventListener("input", () => {
        st.q = q.value;
        const tmp = document.createElement("div");
        tmp.innerHTML = viewFind();
        $("[data-results]").replaceWith(tmp.querySelector("[data-results]"));
        host.querySelectorAll("[data-claim]").forEach((b) => (b.onclick = () => { Object.assign(st, { mode: "claim", step: 0, org: DIRECTORY.find((o) => o.id === b.dataset.claim), errors: {} }); resetVerify(); draw(); window.scrollTo(0, 0); }));
      });
      if (!claims().length) q.focus({ preventScroll: true });
      return;
    }
    if (st.mode === "done") return;

    const form = $("form");
    on("[data-action=back]", () => { st.step -= 1; st.errors = {}; draw(); });
    const k = stepKey();
    if (k === "details") {
      const d = st.details;
      form.elements.name.addEventListener("input", (e) => { d.name = e.target.value; });
      form.elements.name.addEventListener("change", () => draw());
      form.elements.type.onchange = (e) => (d.type = e.target.value);
      form.elements.website.addEventListener("input", (e) => (d.website = e.target.value));
      const loc = form.elements.locationQuery;
      loc.addEventListener("input", () => {
        d.locationQuery = loc.value; d.location = ""; d.locationLabel = "";
        draw();
        const again = host.querySelector("[name=locationQuery]");
        again.focus(); again.setSelectionRange(again.value.length, again.value.length);
      });
      host.querySelectorAll("[data-loc]").forEach((li) => li.addEventListener("mousedown", (e) => { e.preventDefault(); d.location = li.dataset.loc; d.locationLabel = li.textContent; d.locationQuery = ""; delete st.errors.location; draw(); }));
      host.querySelectorAll("[data-sport]").forEach((b) => (b.onclick = () => { const sp = b.dataset.sport; d.sports = d.sports.includes(sp) ? d.sports.filter((x) => x !== sp) : [...d.sports, sp]; delete st.errors.sports; draw(); }));
    }
    if (k === "role") {
      form.elements.fullName.addEventListener("input", (e) => (st.fullName = e.target.value));
      form.elements.staffRole.onchange = (e) => (st.staffRole = e.target.value);
      form.elements.phone.addEventListener("input", (e) => (st.phone = e.target.value));
    }
    if (k === "verify") {
      host.querySelectorAll("[name=method]").forEach((r) => (r.onchange = () => { st.method = r.value; st.errors = {}; draw(); }));
      const em = host.querySelector("[name=workEmail]");
      em?.addEventListener("input", (e) => (st.workEmail = e.target.value));
      on("[data-action=send-code]", async () => {
        const v = st.workEmail.trim();
        const domain = targetDomain();
        st.errors = {};
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) st.errors.workEmail = "Enter a valid email address.";
        else if (GENERIC.test(v)) st.errors.workEmail = "Use your work email on the organization's domain, not a personal address.";
        else if (domain && !v.toLowerCase().endsWith(`@${domain}`) && !v.toLowerCase().endsWith(`.${domain}`)) st.errors.workEmail = `Use an address ending in @${domain}, or verify with a document instead.`;
        if (st.errors.workEmail) return draw();
        st.codeSent = true; st.otp = ""; draw();
        toast.success(`We sent a 6-digit code to ${v}.`);
      });
      on("[data-action=change-email]", () => { st.codeSent = false; st.otp = ""; draw(); });
      if (st.codeSent && !st.emailVerified) {
        bindOtp(host, (c) => (st.otp = c));
        host.querySelector("[data-otp]")?.focus();
      }
      on("[data-action=verify-code]", async () => {
        if (!/^\d{6}$/.test(st.otp)) { st.errors = { otp: "Enter the 6-digit code." }; return draw(); }
        st.errors = {}; await sleep(400);
        st.emailVerified = true; draw();
      });
      const docs = host.querySelector("[name=docs]");
      docs?.addEventListener("change", () => { st.files = [...docs.files].map((f) => ({ name: f.name, size: f.size, type: f.type })); delete st.errors.docs; draw(); });
      host.querySelector("[name=staffUrl]")?.addEventListener("input", (e) => (st.staffUrl = e.target.value));
    }
    if (k === "review") form.elements.confirm.onchange = (e) => (st.confirm = e.target.checked);

    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!validate(k)) return draw();
      if (st.step < stepsFor().length - 1) { st.step += 1; st.errors = {}; draw(); window.scrollTo(0, 0); return; }
      st.loading = true; draw(); await sleep(900); st.loading = false;
      submit();
    };
  };

  function resetVerify() {
    Object.assign(st, { method: "email", workEmail: "", codeSent: false, otp: "", emailVerified: false, files: [], staffUrl: "", confirm: false });
  }

  function validate(k) {
    const e = {};
    if (k === "details") {
      const d = st.details;
      if (!d.name.trim()) e.name = "Enter the organization's name.";
      else if (d.name.trim().length < 3) e.name = "Organization name must be at least 3 characters.";
      if (!d.type) e.type = "Choose an option.";
      if (!d.location) e.location = d.locationQuery ? "Choose a location from the list." : "Search and select a location.";
      if (!d.sports.length) e.sports = "Choose at least one sport.";
    }
    if (k === "role") {
      if (st.fullName.trim().length < 2) e.fullName = "Enter your full name.";
      if (!st.staffRole) e.staffRole = "Choose an option.";
    }
    if (k === "verify") {
      if (st.method === "email" && !st.emailVerified) {
        if (st.codeSent) e.otp = "Enter the code we sent to verify your email.";
        else e.workEmail = st.workEmail.trim() ? "Send a code to verify this email." : "Enter your work email.";
      }
      if (st.method === "doc" && !st.files.length) e.docs = "Upload at least one document.";
    }
    if (k === "review" && !st.confirm) e.confirm = "Confirm you're authorized to continue.";
    st.errors = e;
    if (Object.keys(e).length) toast.error("Please fix the highlighted fields.");
    return !Object.keys(e).length;
  }

  function submit() {
    const approved = st.method === "email";
    const isCreate = st.mode === "create";
    const record = {
      orgId: isCreate ? `new-${slug(st.details.name)}` : st.org.id,
      orgName: isCreate ? st.details.name.trim() : st.org.name,
      type: isCreate ? st.details.type : st.org.type,
      city: isCreate ? st.details.locationLabel : st.org.city,
      kind: isCreate ? "create" : "claim",
      staffRole: st.staffRole,
      method: st.method,
      email: st.method === "email" ? st.workEmail.trim() : "",
      documents: st.files,
      status: approved ? "approved" : "pending",
      submittedAt: new Date().toISOString(),
    };
    const s = getSession();
    setSession({
      orgClaims: [...(s.orgClaims || []).filter((c) => c.orgId !== record.orgId), record],
      ...(s.role === "organization" ? { profileDone: approved } : {}),
      fullName: s.fullName || st.fullName.trim(),
    });
    st.result = record;
    st.mode = "done";
    draw();
    window.scrollTo(0, 0);
    toast.success(approved ? "Verified. You now manage this organization." : "Submitted for review.");
  }

  draw();
  return cleanup;
}
