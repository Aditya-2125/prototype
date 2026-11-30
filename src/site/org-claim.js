// Organization claim (#/organizations/claim) — steps 1–2 of the verified
// ownership plan, drawn inside chinstrap.com's own header and footer.
//
//   Find      search the directory (Unclaimed / Invited / Active / Suspended)
//   Claim     your details + official email (live domain check) → proof →
//             review & submit → status page
//   Not listed: request a new listing (details → same steps; always reviewed)
//   Status    #/organizations/claim?status=<claimId>: timeline, add a letter
//
// No account is needed to claim: an approved owner gets a single-use invite
// at the official email and sets their own password there (see invite.js).
import "./site-onboarding.css";
import { locations, sports } from "../onboarding.js";
import { renderPublic } from "./public.js";
import { getSession, setSession } from "./store.js";
import { load, getOrg, openClaimFor, checkOfficialEmail, submitClaim, withdrawClaim, addClaimLetter, STATUS_LABEL, CLAIM_LABEL } from "../org-store.js";
import { esc, icons, primaryButton, outlineButton, toast, sleep, asset } from "./ui.js";

const ORG_TYPES = ["High school", "College / university", "Club / academy", "Travel team", "Training facility", "Tournament / league"];
const STAFF_ROLES = ["Athletic Director", "Registrar", "Admissions Office", "Head Coach", "Principal / Administrator", "Club Director", "Owner / Founder", "Communications / Marketing", "Other staff"];
const slug = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "");
const fmt = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");

export const orgIcon = (cls = "h-12 w-12") => `<span class="${cls} shrink-0 rounded-xl bg-[#F4F4F4] flex items-center justify-center"><img src="${asset("/icon/schoolIcon.png")}" alt="" class="h-6 w-6 object-contain"></span>`;
export function badge(text, tone) {
  const t = { green: "bg-green-50 text-[#10B772] border-green-200", amber: "bg-[#FFF7E6] text-[#B7791F] border-[#F6D58E]", red: "bg-red-50 text-red-600 border-red-200", blue: "bg-blue-50 text-blue-600 border-blue-200", zinc: "bg-zinc-100 text-zinc-500 border-zinc-200" }[tone];
  return `<span class="shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${t}">${esc(text)}</span>`;
}
export const statusTone = { unclaimed: "zinc", invited: "blue", active: "green", suspended: "red" };
export const claimTone = { pending: "amber", "needs-letter": "amber", approved: "green", rejected: "red", withdrawn: "zinc" };

/** Email-check panel shared with the admin dashboard. */
export function checkPanel(check, { compact = false } = {}) {
  if (!check?.checks?.length) return "";
  const tone = { strong: "border-green-200 bg-green-50", ok: "border-green-200 bg-green-50", letter: "border-[#F6D58E] bg-[#FFF7E6]", fail: "border-red-200 bg-red-50" }[check.verdict];
  const head = { strong: "Official address confirmed", ok: "Official domain · office address", letter: "Authorization letter required", fail: "This email can't be used" }[check.verdict];
  return `<div class="rounded-xl border ${tone} ${compact ? "p-3" : "p-4"} flex flex-col gap-2" data-check><span class="text-sm font-semibold text-[#0F1217]">${head}</span><ul class="flex flex-col gap-1">${check.checks.map((c) => `<li class="flex items-center gap-2 text-xs ${c.ok ? "text-[#0E8C53]" : "text-zinc-600"}">${c.ok ? icons.check(14) : icons.x(14)}<span>${esc(c.label)}</span></li>`).join("")}</ul>${compact ? "" : `<span class="text-xs text-zinc-600">${esc(check.message)}</span>`}</div>`;
}

export async function renderOrgClaim(root, ctx) {
  const s0 = getSession();
  const statusId = ctx.query.get("status");
  const pre = ctx.query.get("org");
  const st = {
    mode: statusId ? "status" : pre ? "claim" : "find", // find | claim | create | status
    step: 0, q: "",
    orgId: pre || null,
    claimId: statusId || null,
    details: { name: "", type: "", location: "", locationLabel: "", locationQuery: "", sports: [], website: "" },
    name: s0.loggedIn ? s0.fullName : "", title: "", email: "", phone: "",
    files: [], staffUrl: "", note: "", confirm: false,
    errors: {}, loading: false,
  };

  const cleanup = await renderPublic(root, "organizations", { ...ctx, path: "/organizations" }, {
    main: `<div class="w-full px-4 sm:px-8 py-8 lg:py-12" style="background:#F4F4F4"><div class="mx-auto flex flex-col gap-5" style="max-width:860px" data-claim></div></div>`,
  });
  const host = root.querySelector("[data-claim]");
  const onStore = () => { if (st.mode === "status" || st.mode === "find") draw(); };
  window.addEventListener("orgstore:change", onStore);

  // ---------------------------------------------------------------- helpers
  const myClaimIds = () => getSession().orgClaims || [];
  const domainOf = (w) => { try { return w ? new URL(/^https?:/.test(w) ? w : `https://${w}`).hostname.replace(/^www\./, "").toLowerCase() : ""; } catch { return ""; } };
  const org = () => (st.mode === "create" ? { name: st.details.name.trim(), domain: domainOf(st.details.website), listedEmails: [] } : getOrg(st.orgId));
  const stepsFor = () => (st.mode === "create" ? ["Organization", "Your details", "Proof", "Review & submit"] : ["Your details", "Proof", "Review & submit"]);
  const stepKey = () => ({ Organization: "org", "Your details": "details", Proof: "proof", "Review & submit": "review" })[stepsFor()[st.step]];
  const check = () => checkOfficialEmail(st.email, org());
  const letterRequired = () => st.mode === "create" || check().verdict === "letter";
  const stepper = () => `<ol class="flex flex-wrap items-center gap-2" aria-label="Steps">${stepsFor().map((t, i) => {
    const s = i < st.step ? "done" : i === st.step ? "current" : "todo";
    const cls = s === "current" ? "bg-[image:var(--primary-gradient)] text-black" : s === "done" ? "bg-white text-[#10B772] border border-[#10B772]" : "bg-white text-zinc-500 border border-zinc-200";
    return `<li class="flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ${cls}" ${s === "current" ? 'aria-current="step"' : ""}><span class="flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold">${s === "done" ? icons.check(14) : i + 1}</span>${esc(t)}</li>`;
  }).join("")}</ol>`;
  const header = (title, sub, back = "to-find", backLabel = "Back to search") => `<div class="flex flex-col gap-2"><button type="button" data-action="${back}" class="inline-flex w-fit items-center gap-1 text-sm font-semibold text-zinc-600">${icons.chevronLeft(18)} ${esc(backLabel)}</button><h1 class="text-3xl lg:text-4xl font-bold text-[#0F1217]">${esc(title)}</h1>${sub ? `<div class="text-zinc-500">${sub}</div>` : ""}</div>`;
  const orgSummary = (o, extra = "") => `<div class="flex items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-4">${orgIcon()}<div class="flex min-w-0 flex-1 flex-col"><span class="font-semibold text-[#0F1217]">${esc(o.name)}</span><span class="text-sm text-zinc-500">${esc(o.type || "")}${o.city ? ` · ${esc(o.city)}` : ""}${o.domain ? ` · ${esc(o.domain)}` : ""}</span></div>${extra}</div>`;
  function field(label, control, name, required, wide, hint) {
    return `<div class="ob-field ${wide ? "span-2" : ""}" data-field="${name}"><label>${esc(label)}${required ? "" : ' <em class="ob-optional">(optional)</em>'}</label>${control}${hint ? `<small class="ob-hint">${hint}</small>` : ""}${st.errors[name] ? `<small class="ob-error">${esc(st.errors[name])}</small>` : ""}</div>`;
  }

  // ---------------------------------------------------------------- views
  const viewFind = () => {
    const d = load();
    const mine = myClaimIds().map((id) => d.claims.find((c) => c.id === id)).filter(Boolean);
    const q = st.q.trim().toLowerCase();
    const hits = q ? d.orgs.filter((o) => !o.pendingListing && `${o.name} ${o.city} ${o.type}`.toLowerCase().includes(q)).slice(0, 8) : [];
    const myList = mine.length ? `<section class="flex flex-col gap-3 rounded-2xl bg-white p-5 sm:p-6 shadow-md"><h2 class="text-lg font-bold">Your claims</h2>${mine.map((c) => { const o = getOrg(c.orgId, d); return orgSummary(o, `${badge(CLAIM_LABEL[c.status], claimTone[c.status])}<button type="button" data-status="${c.id}" class="ml-2 text-sm font-semibold text-[#10B772] hover:underline">View</button>`); }).join("")}</section>` : "";
    const action = (o) => {
      const open = openClaimFor(o.id, d);
      if (open) return myClaimIds().includes(open.id) ? badge("Your claim is under review", "amber") : badge("Claim under review", "amber");
      if (o.status === "unclaimed") return `<button type="button" data-claim="${o.id}" class="shrink-0 rounded-lg bg-[#10B772] px-4 py-2 text-sm font-medium text-white hover:opacity-90">Claim</button>`;
      if (o.status === "suspended") return badge("Temporarily unavailable", "red");
      return badge("Has a verified owner", "green");
    };
    const results = !q ? `<div class="text-sm text-zinc-500">Start typing to search schools, colleges, clubs and programs already on Chinstrap.</div>`
      : hits.length ? `<div class="flex flex-col gap-3" role="list">${hits.map((o) => `<div role="listitem">${orgSummary(o, `<span class="hidden sm:inline text-xs text-zinc-400 mr-2">${o.reviews} review${o.reviews === 1 ? "" : "s"}</span>${action(o)}`)}</div>`).join("")}</div>`
      : `<div class="text-sm text-zinc-500">No organizations match “${esc(st.q.trim())}”.</div>`;
    return `${header("Claim your organization", "Every school, college and club on Chinstrap can have one verified owner who keeps its information up to date. Claiming is free.", "home", "Back to Schools & Organizations")}${myList}<section class="site-ob flex flex-col gap-4 rounded-2xl bg-white p-5 sm:p-8 shadow-md"><div class="flex flex-col gap-1"><label for="org-q" class="text-sm font-bold">Find your organization</label><div class="relative"><span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400">${icons.search(18)}</span><input id="org-q" type="text" autocomplete="off" placeholder="Search by name or city" value="${esc(st.q)}" style="padding-left:44px"></div></div><div data-results>${results}</div><div class="mt-2 flex flex-col gap-3 rounded-2xl border border-dashed border-zinc-300 p-5 sm:flex-row sm:items-center sm:justify-between"><div><div class="font-semibold text-[#0F1217]">Can't find your organization?</div><div class="text-sm text-zinc-500">Request a new listing. We'll review it before it goes live.</div></div>${outlineButton("Request a listing", { action: "create" })}</div></section><section class="grid gap-3 sm:grid-cols-3">${[["1", "Submit a claim", "Use your official email and add proof of your role."], ["2", "We verify", "Our team checks the email domain and approves the claim."], ["3", "Set up access", "You get a one-time invite link to set your password."]].map(([n, t, c]) => `<div class="rounded-2xl bg-white p-4 shadow-md"><span class="flex h-7 w-7 items-center justify-center rounded-full bg-[image:var(--primary-gradient)] text-sm font-bold">${n}</span><div class="mt-2 font-semibold text-[#0F1217]">${t}</div><div class="text-sm text-zinc-500">${c}</div></div>`).join("")}</section>`;
  };

  const viewOrg = () => {
    const d = st.details;
    const all = load().orgs.filter((o) => !o.pendingListing);
    const dup = d.name.trim().length > 3 ? all.find((o) => slug(o.name).includes(slug(d.name)) || slug(d.name).includes(slug(o.name))) : null;
    const locHits = d.locationQuery && !d.location ? locations.filter((l) => l.name.toLowerCase().includes(d.locationQuery.toLowerCase())).slice(0, 6) : [];
    return `<h2 class="text-2xl font-bold">Tell us about the organization.</h2><div class="mt-1 text-sm text-zinc-500">New listings are always reviewed by our team before they go live.</div><div class="site-ob-grid">${field("Organization name", `<input type="text" name="orgName" placeholder="e.g. Springfield High School" value="${esc(d.name)}" ${st.errors.orgName ? 'aria-invalid="true"' : ""}>`, "orgName", true, true)}${dup ? `<div class="ob-field span-2"><div class="flex flex-col gap-2 rounded-xl border border-[#F6D58E] bg-[#FFF7E6] p-4 text-sm sm:flex-row sm:items-center sm:justify-between"><span><strong>${esc(dup.name)}</strong> (${esc(dup.city)}) is already on Chinstrap.</span>${dup.status === "unclaimed" && !openClaimFor(dup.id) ? `<button type="button" data-claim="${dup.id}" class="font-semibold text-[#10B772] hover:underline">Claim it instead</button>` : badge(STATUS_LABEL[dup.status], statusTone[dup.status])}</div></div>` : ""}${field("Organization type", `<select name="orgType" ${st.errors.orgType ? 'aria-invalid="true"' : ""}><option value="">Select an option</option>${ORG_TYPES.map((t) => `<option ${t === d.type ? "selected" : ""}>${t}</option>`).join("")}</select>`, "orgType", true)}${field("Location", `<div class="ob-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="text" name="locationQuery" autocomplete="off" placeholder="Search for your city" value="${esc(d.location ? d.locationLabel : d.locationQuery)}" ${st.errors.location ? 'aria-invalid="true"' : ""}>${locHits.length ? `<ul class="ob-options" role="listbox">${locHits.map((l) => `<li role="option" data-loc="${esc(l.id)}">${esc(l.name)}</li>`).join("")}</ul>` : ""}</div>`, "location", true)}${field("Official website", `<input type="text" name="website" placeholder="yourorganization.org" value="${esc(d.website)}" ${st.errors.website ? 'aria-invalid="true"' : ""}>`, "website", true, true, "We match your email against this domain.")}${field("Sports offered", `<div class="flex flex-wrap gap-2">${sports.map((sp) => { const on = d.sports.includes(sp); return `<button type="button" data-sport="${esc(sp)}" aria-pressed="${on}" class="rounded-full border px-3 py-1.5 text-sm ${on ? "border-[#10B772] bg-green-50 text-[#0F1217]" : "border-zinc-300 text-zinc-600 hover:border-zinc-400"}">${on ? "✓ " : ""}${esc(sp)}</button>`; }).join("")}</div>`, "sports", true, true)}</div>`;
  };

  const viewDetails = () => {
    const o = org();
    const c = st.email.includes("@") ? check() : null;
    return `<h2 class="text-2xl font-bold">Your details</h2><div class="mt-1 text-sm text-zinc-500">Use your official ${esc(o.name || "organization")} email. Office addresses like registrar@, admissions@ or athletics@ are preferred.</div>${st.mode === "claim" ? `<div class="mt-5">${orgSummary(o)}</div>` : ""}<div class="site-ob-grid">${field("Full name", `<input type="text" name="name" autocomplete="name" placeholder="Your full name" value="${esc(st.name)}" ${st.errors.name ? 'aria-invalid="true"' : ""}>`, "name", true)}${field("Your role / title", `<select name="title" ${st.errors.title ? 'aria-invalid="true"' : ""}><option value="">Select an option</option>${STAFF_ROLES.map((r) => `<option ${r === st.title ? "selected" : ""}>${r}</option>`).join("")}</select>`, "title", true)}${field("Official email", `<input type="email" name="email" autocomplete="email" placeholder="${o.domain ? `admissions@${esc(o.domain)}` : "you@yourorganization.org"}" value="${esc(st.email)}" ${st.errors.email ? 'aria-invalid="true"' : ""}>`, "email", true, true, o.domain ? `Must end in @${esc(o.domain)}. Personal and student emails can't be used.` : "Must be on your organization's official domain.")}<div class="ob-field span-2" data-check-slot>${c ? checkPanel(c) : ""}</div>${field("Work phone", `<input type="text" name="phone" inputmode="tel" placeholder="000-000-0000" value="${esc(st.phone)}">`, "phone", false)}</div>`;
  };

  const viewProof = () => {
    const req = letterRequired();
    const c = check();
    return `<h2 class="text-2xl font-bold">Proof of your role</h2><div class="mt-1 text-sm text-zinc-500">${req ? (st.mode === "create" ? "New listings need an authorization letter on the organization's letterhead." : "We couldn't confirm your email is an official office address, so an authorization letter is required.") : "Your email looks official. A letter or staff page link helps us approve faster."}</div><div class="mt-4">${st.mode === "claim" ? checkPanel(c, { compact: true }) : ""}</div><div class="site-ob-grid">${field("Authorization letter", `<input type="file" name="docs" multiple accept=".pdf,image/*" ${st.errors.docs ? 'aria-invalid="true"' : ""}>`, "docs", req, true, st.files.length ? `${st.files.length} selected: ${esc(st.files.map((f) => f.name).join(", "))}` : "On letterhead, signed by the principal, registrar or athletic director · PDF or image")}${field("Staff page that lists you", `<input type="text" name="staffUrl" placeholder="https://${esc(org().domain || "yourorganization.org")}/staff" value="${esc(st.staffUrl)}">`, "staffUrl", false, true)}${field("Anything else we should know", `<input type="text" name="note" placeholder="e.g. best time to call the main office" value="${esc(st.note)}">`, "note", false, true)}</div>`;
  };

  const viewReview = () => {
    const o = org();
    const rows = [["Organization", st.mode === "create" ? `${o.name} (new listing)` : o.name], ...(st.mode === "create" ? [["Type", st.details.type], ["Location", st.details.locationLabel], ["Website", o.domain], ["Sports", st.details.sports.join(", ")]] : [["Location", o.city]]), ["You", `${st.name} · ${st.title}`], ["Official email", st.email], ...(st.phone ? [["Work phone", st.phone]] : []), ["Proof", [st.files.length ? `${st.files.length} document${st.files.length === 1 ? "" : "s"}` : "", st.staffUrl ? "staff page" : ""].filter(Boolean).join(" + ") || "None"]];
    return `<h2 class="text-2xl font-bold">Review and submit</h2><div class="mt-1 text-sm text-zinc-500">Our team reviews claims within 1–2 business days. If approved, we'll send a one-time invite link to ${esc(st.email)} to set your password. We'll also let the organization's office know.</div><dl class="mt-5 divide-y divide-zinc-100 rounded-2xl border border-zinc-200">${rows.map(([k, v]) => `<div class="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:gap-6"><dt class="text-sm text-zinc-500 sm:w-40 shrink-0">${esc(k)}</dt><dd class="text-sm font-semibold text-[#0F1217] break-words">${esc(v)}</dd></div>`).join("")}</dl><label class="mt-5 flex items-start gap-3 text-sm text-zinc-600"><input type="checkbox" name="confirm" ${st.confirm ? "checked" : ""} style="accent-color:#10B772;margin-top:3px"> <span>I'm authorized to represent ${esc(o.name)} and agree to Chinstrap's <a href="#/terms" class="text-[#10B772] hover:underline">Terms of Service</a>.</span></label>${st.errors.confirm ? `<span class="text-sm text-red-500">${esc(st.errors.confirm)}</span>` : ""}`;
  };

  const viewStatus = () => {
    const d = load();
    const c = d.claims.find((x) => x.id === st.claimId);
    if (!c) return `${header("Claim not found", "This claim link isn't valid anymore.")}`;
    const o = getOrg(c.orgId, d);
    const mineOwner = o.owner?.email === c.email && c.status === "approved";
    const used = mineOwner && d.invites.some((i) => i.orgId === o.id && i.email === c.email && i.usedAt);
    const steps = [
      ["Claim submitted", true, fmt(c.submittedAt)],
      ["Email domain checked", true, { strong: "Listed on the organization's website", ok: "Official office address", letter: "Authorization letter required", fail: "Failed" }[c.check.verdict]],
      ["Admin review", c.status === "approved" || c.status === "rejected", c.status === "rejected" ? "Not approved" : c.status === "approved" ? "Approved" : c.status === "needs-letter" ? "Waiting for your letter" : "In progress"],
      ["Invite sent to your official email", mineOwner && ["invited", "active", "suspended"].includes(o.status), mineOwner ? c.email : ""],
      ["Password set", used, ""],
      ["Organization active", o.status === "active" && mineOwner, ""],
    ];
    const tl = `<ol class="flex flex-col gap-3">${steps.map(([t, done, meta], i) => { const current = !done && steps.slice(0, i).every((x) => x[1]) && c.status !== "rejected"; return `<li class="flex items-start gap-3"><span class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-[#10B772] text-white" : current ? "bg-[image:var(--primary-gradient)] text-black" : "bg-zinc-100 text-zinc-400"}">${done ? icons.check(14) : i + 1}</span><span class="flex flex-col"><span class="text-sm font-semibold ${done || current ? "text-[#0F1217]" : "text-zinc-400"}">${t}</span>${meta ? `<span class="text-xs text-zinc-500">${esc(meta)}</span>` : ""}</span></li>`; }).join("")}</ol>`;
    const extra = c.status === "needs-letter"
      ? `<form class="site-ob flex flex-col gap-3 rounded-xl border border-[#F6D58E] bg-[#FFF7E6] p-4" data-letter novalidate><div class="text-sm font-semibold text-[#0F1217]">Our team asked for an authorization letter</div><div class="text-sm text-zinc-600">On ${esc(o.name)} letterhead, confirming your role as ${esc(c.title)}.</div><input type="file" name="letter" accept=".pdf,image/*" multiple>${st.errors.letter ? `<small class="ob-error">${esc(st.errors.letter)}</small>` : ""}<div>${primaryButton("Send letter", { className: "" })}</div></form>`
      : c.status === "rejected" ? `<div class="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><strong>Reason:</strong> ${esc(c.reason || "")}</div><div>${outlineButton("Submit a new claim", { action: "reclaim" })}</div>`
      : mineOwner && o.status === "invited" && !used ? `<div class="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-[#0E8C53]">Approved! We sent a one-time invite link to <strong>${esc(c.email)}</strong>. Open it to set your password. It expires in 72 hours.</div>`
      : mineOwner && o.status === "invited" && used ? `<div class="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-[#0E8C53]">Your password is set. Finish setting up ${esc(o.name)} to make it active. <a href="#/organizations/onboarding" class="font-semibold underline">Continue setup</a></div>`
      : mineOwner && o.status === "active" ? `<div class="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-[#0E8C53]">${esc(o.name)} is active and managed by you. <a href="#/organizations/manage" class="font-semibold underline">Manage profile</a></div>` : "";
    return `${header(`Claim for ${o.name}`, `${badge(CLAIM_LABEL[c.status], claimTone[c.status])} <span class="ml-2 text-sm">Submitted by ${esc(c.name)} · ${esc(c.email)}</span>`)}<section class="flex flex-col gap-5 rounded-2xl bg-white p-5 sm:p-8 shadow-md">${tl}${extra}${["pending", "needs-letter"].includes(c.status) ? `<button type="button" data-withdraw="${c.id}" class="w-fit text-sm text-zinc-500 underline hover:text-zinc-700">Withdraw this claim</button>` : ""}</section>`;
  };

  // ---------------------------------------------------------------- draw + wire
  const draw = () => {
    if (st.mode === "find") host.innerHTML = viewFind();
    else if (st.mode === "status") host.innerHTML = viewStatus();
    else {
      const k = stepKey();
      const body = { org: viewOrg, details: viewDetails, proof: viewProof, review: viewReview }[k]();
      const last = st.step === stepsFor().length - 1;
      const o = org();
      host.innerHTML = `${header(st.mode === "create" ? "Request a new listing" : `Claim ${o.name}`, st.mode === "create" ? "Add a school, club or program that isn't on Chinstrap yet." : "It takes about two minutes. No account needed.")}${stepper()}<form class="site-ob w-full rounded-2xl bg-white p-5 sm:p-8 shadow-md" novalidate>${body}<div class="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-6"><div>${st.step > 0 ? outlineButton("Back", { action: "back" }) : ""}</div>${primaryButton(last ? "Submit claim" : "Continue", { loading: st.loading, className: "" })}</div></form>`;
    }
    wire();
  };

  const goFind = () => { Object.assign(st, { mode: "find", step: 0, errors: {} }); history.replaceState(null, "", "#/organizations/claim"); draw(); window.scrollTo(0, 0); };
  const startClaim = (id) => { Object.assign(st, { mode: "claim", step: 0, orgId: id, errors: {}, email: "", files: [], staffUrl: "", note: "", confirm: false }); draw(); window.scrollTo(0, 0); };
  const showStatus = (id) => { Object.assign(st, { mode: "status", claimId: id, errors: {} }); history.replaceState(null, "", `#/organizations/claim?status=${id}`); draw(); window.scrollTo(0, 0); };

  const wire = () => {
    const $ = (sel) => host.querySelector(sel);
    const on = (sel, fn) => host.querySelectorAll(sel).forEach((el) => el.addEventListener("click", fn));
    on("[data-action=home]", () => ctx.navigate("/organizations"));
    on("[data-action=to-find]", goFind);
    on("[data-action=reclaim]", () => { const c = load().claims.find((x) => x.id === st.claimId); startClaim(c.orgId); });
    on("[data-action=create]", () => { Object.assign(st, { mode: "create", step: 0, orgId: null, errors: {}, email: "", files: [], confirm: false, details: { ...st.details, name: st.details.name || st.q.trim() } }); draw(); window.scrollTo(0, 0); });
    host.querySelectorAll("[data-claim]").forEach((b) => (b.onclick = () => startClaim(b.dataset.claim)));
    host.querySelectorAll("[data-status]").forEach((b) => (b.onclick = () => showStatus(b.dataset.status)));
    host.querySelectorAll("[data-withdraw]").forEach((b) => (b.onclick = () => { withdrawClaim(b.dataset.withdraw); toast.success("Claim withdrawn."); }));

    if (st.mode === "find") {
      const q = $("#org-q");
      q.addEventListener("input", () => {
        st.q = q.value;
        const tmp = document.createElement("div");
        tmp.innerHTML = viewFind();
        $("[data-results]").replaceWith(tmp.querySelector("[data-results]"));
        host.querySelectorAll("[data-results] [data-claim]").forEach((b) => (b.onclick = () => startClaim(b.dataset.claim)));
      });
      if (!myClaimIds().length) q.focus({ preventScroll: true });
      return;
    }
    if (st.mode === "status") {
      const lf = $("[data-letter]");
      if (lf) lf.onsubmit = (e) => {
        e.preventDefault();
        const files = [...lf.elements.letter.files].map((f) => ({ name: f.name, size: f.size, type: f.type }));
        if (!files.length) { st.errors = { letter: "Choose your letter to upload." }; return draw(); }
        st.errors = {};
        addClaimLetter(st.claimId, files);
        toast.success("Letter sent. We'll review your claim shortly.");
      };
      return;
    }

    const form = $("form");
    const el = form.elements;
    on("[data-action=back]", () => { st.step -= 1; st.errors = {}; draw(); });
    const k = stepKey();
    if (k === "org") {
      const d = st.details;
      el.orgName.addEventListener("input", (e) => (d.name = e.target.value));
      el.orgName.addEventListener("change", () => draw());
      el.orgType.onchange = (e) => (d.type = e.target.value);
      el.website.addEventListener("input", (e) => (d.website = e.target.value));
      el.locationQuery.addEventListener("input", (e) => {
        d.locationQuery = e.target.value; d.location = ""; d.locationLabel = "";
        draw();
        const again = host.querySelector("[name=locationQuery]");
        again.focus(); again.setSelectionRange(again.value.length, again.value.length);
      });
      host.querySelectorAll("[data-loc]").forEach((li) => li.addEventListener("mousedown", (e) => { e.preventDefault(); d.location = li.dataset.loc; d.locationLabel = li.textContent; d.locationQuery = ""; delete st.errors.location; draw(); }));
      host.querySelectorAll("[data-sport]").forEach((b) => (b.onclick = () => { const sp = b.dataset.sport; d.sports = d.sports.includes(sp) ? d.sports.filter((x) => x !== sp) : [...d.sports, sp]; delete st.errors.sports; draw(); }));
    }
    if (k === "details") {
      el.name.addEventListener("input", (e) => (st.name = e.target.value));
      el.title.onchange = (e) => (st.title = e.target.value);
      el.phone.addEventListener("input", (e) => (st.phone = e.target.value));
      el.email.addEventListener("input", (e) => {
        st.email = e.target.value;
        delete st.errors.email;
        host.querySelector("[data-check-slot]").innerHTML = st.email.includes("@") ? checkPanel(check()) : "";
      });
    }
    if (k === "proof") {
      el.docs.addEventListener("change", () => { st.files = [...el.docs.files].map((f) => ({ name: f.name, size: f.size, type: f.type })); delete st.errors.docs; draw(); });
      el.staffUrl.addEventListener("input", (e) => (st.staffUrl = e.target.value));
      el.note.addEventListener("input", (e) => (st.note = e.target.value));
    }
    if (k === "review") el.confirm.onchange = (e) => (st.confirm = e.target.checked);

    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!validate(k)) return draw();
      if (st.step < stepsFor().length - 1) { st.step += 1; st.errors = {}; draw(); window.scrollTo(0, 0); return; }
      st.loading = true; draw(); await sleep(800); st.loading = false;
      const claim = submitClaim({
        orgId: st.mode === "claim" ? st.orgId : null,
        newOrg: st.mode === "create" ? { name: st.details.name.trim(), type: st.details.type, city: st.details.locationLabel, domain: domainOf(st.details.website), website: st.details.website, sports: st.details.sports } : null,
        name: st.name.trim(), title: st.title, email: st.email, phone: st.phone, proofs: st.files, staffUrl: st.staffUrl, note: st.note,
      });
      setSession({ orgClaims: [...myClaimIds(), claim.id] });
      toast.success("Claim submitted. We'll email you once it's reviewed.");
      showStatus(claim.id);
    };
  };

  function validate(k) {
    const e = {};
    if (k === "org") {
      const d = st.details;
      if (d.name.trim().length < 3) e.orgName = d.name.trim() ? "Organization name must be at least 3 characters." : "Enter the organization's name.";
      if (!d.type) e.orgType = "Choose an option.";
      if (!d.location) e.location = d.locationQuery ? "Choose a location from the list." : "Search and select a location.";
      if (!domainOf(d.website).includes(".")) e.website = "Enter the organization's official website.";
      if (!d.sports.length) e.sports = "Choose at least one sport.";
    }
    if (k === "details") {
      if (st.name.trim().length < 2) e.name = "Enter your full name.";
      if (!st.title) e.title = "Choose an option.";
      const c = check();
      if (!st.email.trim()) e.email = "Enter your official email.";
      else if (c.verdict === "fail") e.email = c.message;
      else if (st.mode === "claim" && openClaimFor(st.orgId)) e.email = "Someone already submitted a claim for this organization. Our team will review it first.";
    }
    if (k === "proof" && letterRequired() && !st.files.length) e.docs = "Upload an authorization letter.";
    if (k === "review" && !st.confirm) e.confirm = "Confirm you're authorized to continue.";
    st.errors = e;
    if (Object.keys(e).length) toast.error("Please fix the highlighted fields.");
    return !Object.keys(e).length;
  }

  draw();
  return () => { window.removeEventListener("orgstore:change", onStore); if (typeof cleanup === "function") cleanup(); };
}
