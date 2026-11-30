/*
 * Verified organization ownership UI for the Web and Mobile prototypes.
 * Same plan, store and rules as Chinstrap.com (src/org-store.js): claim with an
 * official email + proof → domain check → admin approval → single-use invite
 * → owner sets password → owner onboarding → Active (or Suspended).
 *
 * mountOrg(container, {
 *   route,                     // "claim" | "claim?org=ID" | "claim?status=ID" | "invite/TOKEN"
 *                              // | "owner-setup" | "owner" | "admin" | "admin/SECTION"
 *   go(route),                 // host navigation for org routes
 *   exit(),                    // leave the org area (host home / back)
 *   user(),                    // → { loggedIn, email, name }
 *   signInOwner({ name, email, orgId }),
 *   toast(message), variant: "web" | "mobile",
 * }) → { destroy() }
 * Styling: review-ui.css tokens/controls (.rvf) + org-ui.css.
 */
import * as S from "./org-store.js";
import { locations, sports, passwordRules } from "./onboarding.js";

const MY_CLAIMS = "chinstrap-my-org-claims-v1";
const myClaims = () => { try { return JSON.parse(localStorage.getItem(MY_CLAIMS)) || []; } catch { return []; } };
const addMyClaim = (id) => { try { localStorage.setItem(MY_CLAIMS, JSON.stringify([...myClaims(), id])); } catch {} };

const esc = (v = "") => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ago = (iso) => { if (!iso) return ""; const m = Math.round((Date.now() - new Date(iso)) / 60000); if (m < 1) return "just now"; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 24) return `${h} h ago`; return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }); };
const slug = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "");
const OK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
const NO = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
const TONE = { unclaimed: "zinc", invited: "blue", active: "green", suspended: "red", pending: "amber", "needs-letter": "amber", approved: "green", rejected: "red", withdrawn: "zinc" };
const badge = (text, tone) => `<span class="ou-badge ou-badge--${tone}">${esc(text)}</span>`;
const ORG_TYPES = ["High school", "College / university", "Club / academy", "Travel team", "Training facility", "Tournament / league"];
const STAFF_ROLES = ["Athletic Director", "Registrar", "Admissions Office", "Head Coach", "Principal / Administrator", "Club Director", "Owner / Founder", "Communications / Marketing", "Other staff"];
const REJECT_REASONS = ["The email isn't on the organization's official domain.", "We couldn't confirm the email belongs to an office or staff member.", "The authorization letter couldn't be verified.", "The organization's office didn't confirm this request.", "Another person already manages this organization."];

export function checkPanel(check) {
  if (!check?.checks?.length) return "";
  const head = { strong: "Official address confirmed", ok: "Official domain · office address", letter: "Authorization letter required", fail: "This email can't be used" }[check.verdict];
  return `<div class="ou-check ou-check--${check.verdict}" data-check><strong>${head}</strong><ul>${check.checks.map((c) => `<li class="${c.ok ? "is-ok" : ""}">${c.ok ? OK : NO}${esc(c.label)}</li>`).join("")}</ul><small>${esc(check.message)}</small></div>`;
}

export function mountOrg(container, host) {
  container.classList.add("rvf", "ou", `ou--${host.variant || "web"}`);
  const parse = (r) => { const [path, q = ""] = String(r || "claim").split("?"); return { path, q: new URLSearchParams(q) }; };
  let { path, q } = parse(host.route);
  const ui = { mode: "find", step: 0, search: "", orgId: q.get("org"), claimId: q.get("status"), d: { name: "", type: "", location: "", locQuery: "", sports: [], website: "" }, name: host.user()?.name || "", title: "", email: "", phone: "", files: [], staffUrl: "", note: "", confirm: false, errors: {}, pw: "", pw2: "", owner: null, filter: "all", oq: "", tab: "open", mail: null, transfer: null, rejecting: null, simOrg: "temple-university", tryEmail: "" };
  if (ui.claimId) ui.mode = "status"; else if (ui.orgId) ui.mode = "claim";

  const err = (k) => (ui.errors[k] ? `<small class="rvf-error" role="alert">${esc(ui.errors[k])}</small>` : "");
  const field = (label, control, k, req = true, hint = "") => `<label class="ou-field"><span class="rvf-label">${esc(label)}${req ? '<em class="rvf-req">*</em>' : ' <em class="rvf-opt">(optional)</em>'}</span>${control}${hint ? `<small class="rvf-hint">${hint}</small>` : ""}${err(k)}</label>`;
  const chip = (label, on, attrs) => `<button type="button" class="rvf-chip ${on ? "is-on" : ""}" aria-pressed="${on}" ${attrs}>${on ? OK : ""}${esc(label)}</button>`;
  const orgRow = (o, extra = "") => `<div class="ou-org"><span class="ou-org__icon" aria-hidden="true">${esc(o.name.slice(0, 1))}</span><div><strong>${esc(o.name)}</strong><small>${esc(o.type || "")}${o.city ? ` · ${esc(o.city)}` : ""}${o.domain ? ` · ${esc(o.domain)}` : ""}</small></div>${extra}</div>`;
  const steps = (list, cur) => `<ol class="rvf-steps">${list.map((t, i) => `<li class="${i < cur ? "is-done" : i === cur ? "is-current" : ""}"><span>${i < cur ? OK : i + 1}</span><b>${esc(t)}</b></li>`).join("")}</ol>`;
  const btn = (label, act, kind = "secondary", extra = "") => `<button type="button" class="rvf-btn rvf-btn--${kind}" data-act="${act}" ${extra}>${label}</button>`;
  const top = (title, sub, back = "exit", backLabel = "Back") => `<div class="ou-top"><button type="button" class="ou-back" data-act="${back}">‹ ${esc(backLabel)}</button><h2>${esc(title)}</h2>${sub ? `<p class="rvf-hint">${sub}</p>` : ""}</div>`;
  const domainOf = (w) => { try { return w ? new URL(/^https?:/.test(w) ? w : `https://${w}`).hostname.replace(/^www\./, "").toLowerCase() : ""; } catch { return ""; } };
  const claimOrg = () => (ui.mode === "create" ? { name: ui.d.name.trim(), domain: domainOf(ui.d.website), listedEmails: [] } : S.getOrg(ui.orgId));
  const claimSteps = () => (ui.mode === "create" ? ["Organization", "Your details", "Proof", "Review & submit"] : ["Your details", "Proof", "Review & submit"]);
  const claimKey = () => ({ Organization: "org", "Your details": "details", Proof: "proof", "Review & submit": "review" })[claimSteps()[ui.step]];
  const check = () => S.checkOfficialEmail(ui.email, claimOrg());
  const letterRequired = () => ui.mode === "create" || check().verdict === "letter";

  // ================================================================ CLAIM
  function viewFind() {
    const d = S.load();
    const mine = myClaims().map((id) => d.claims.find((c) => c.id === id)).filter(Boolean);
    const term = ui.search.trim().toLowerCase();
    const hits = term ? d.orgs.filter((o) => !o.pendingListing && `${o.name} ${o.city} ${o.type}`.toLowerCase().includes(term)).slice(0, 8) : [];
    const action = (o) => {
      const open = S.openClaimFor(o.id, d);
      if (open) return badge(myClaims().includes(open.id) ? "Your claim is under review" : "Claim under review", "amber");
      if (o.status === "unclaimed") return `<button type="button" class="rvf-btn rvf-btn--primary ou-sm" data-claim="${o.id}">Claim</button>`;
      if (o.status === "suspended") return badge("Temporarily unavailable", "red");
      return badge("Has a verified owner", "green");
    };
    return `${top("Claim your organization", "Every school, college and club can have one verified owner who keeps its information up to date. Claiming is free.")}${mine.length ? `<section class="ou-card"><span class="rvf-label">Your claims</span>${mine.map((c) => orgRow(S.getOrg(c.orgId, d), `${badge(S.CLAIM_LABEL[c.status], TONE[c.status])}<button type="button" class="rvf-link" data-status="${c.id}">View</button>`)).join("")}</section>` : ""}<section class="ou-card"><label class="rvf-label" for="ou-q">Find your organization</label><div class="rvf-search"><input id="ou-q" type="text" autocomplete="off" placeholder="Search by name or city" value="${esc(ui.search)}"></div><div class="ou-list" data-results>${!term ? `<p class="rvf-hint">Start typing to search schools, colleges and clubs already on Chinstrap.</p>` : hits.length ? hits.map((o) => orgRow(o, action(o))).join("") : `<p class="rvf-hint">No organizations match “${esc(ui.search.trim())}”.</p>`}</div><div class="ou-dashed"><div><strong>Can't find your organization?</strong><small>Request a new listing. We'll review it before it goes live.</small></div>${btn("Request a listing", "create")}</div></section><ol class="ou-how">${[["Submit a claim", "Use your official email and add proof of your role."], ["We verify", "Our team checks the email domain and approves the claim."], ["Set up access", "You get a one-time invite link to set your password."]].map(([t, c], i) => `<li><b>${i + 1}</b><strong>${t}</strong><small>${c}</small></li>`).join("")}</ol>`;
  }

  function viewClaimStep() {
    const o = claimOrg();
    const k = claimKey();
    let body = "";
    if (k === "org") {
      const all = S.load().orgs.filter((x) => !x.pendingListing);
      const dup = ui.d.name.trim().length > 3 ? all.find((x) => slug(x.name).includes(slug(ui.d.name)) || slug(ui.d.name).includes(slug(x.name))) : null;
      const locHits = ui.d.locQuery && !ui.d.location ? locations.filter((l) => l.name.toLowerCase().includes(ui.d.locQuery.toLowerCase())).slice(0, 6) : [];
      body = `<h3>Tell us about the organization.</h3><p class="rvf-hint">New listings are always reviewed before they go live.</p>${field("Organization name", `<input class="rvf-select ou-input" data-f="d.name" value="${esc(ui.d.name)}" placeholder="e.g. Springfield High School">`, "orgName")}${dup ? `<div class="ou-note"><span><strong>${esc(dup.name)}</strong> (${esc(dup.city)}) is already on Chinstrap.</span>${dup.status === "unclaimed" && !S.openClaimFor(dup.id) ? `<button type="button" class="rvf-link" data-claim="${dup.id}">Claim it instead</button>` : badge(S.STATUS_LABEL[dup.status], TONE[dup.status])}</div>` : ""}${field("Organization type", `<select class="rvf-select ou-input" data-f="d.type"><option value="">Select an option</option>${ORG_TYPES.map((t) => `<option ${t === ui.d.type ? "selected" : ""}>${t}</option>`).join("")}</select>`, "orgType")}${field("Location", `<input class="rvf-select ou-input" data-loc-input value="${esc(ui.d.location || ui.d.locQuery)}" placeholder="Search for your city" autocomplete="off">${locHits.length ? `<div class="ou-options">${locHits.map((l) => `<button type="button" data-loc="${esc(l.name)}">${esc(l.name)}</button>`).join("")}</div>` : ""}`, "location")}${field("Official website", `<input class="rvf-select ou-input" data-f="d.website" value="${esc(ui.d.website)}" placeholder="yourorganization.org">`, "website", true, "We match your email against this domain.")}<div class="rvf-group"><span class="rvf-label">Sports offered<em class="rvf-req">*</em></span><div class="rvf-chips">${sports.map((sp) => chip(sp, ui.d.sports.includes(sp), `data-osport="${esc(sp)}"`)).join("")}</div>${err("sports")}</div>`;
    } else if (k === "details") {
      const c = ui.email.includes("@") ? check() : null;
      body = `<h3>Your details</h3><p class="rvf-hint">Use your official ${esc(o.name || "organization")} email. Office addresses like registrar@, admissions@ or athletics@ are preferred.</p>${ui.mode === "claim" ? orgRow(o) : ""}${field("Full name", `<input class="rvf-select ou-input" data-f="name" value="${esc(ui.name)}" autocomplete="name">`, "name")}${field("Your role / title", `<select class="rvf-select ou-input" data-f="title"><option value="">Select an option</option>${STAFF_ROLES.map((r) => `<option ${r === ui.title ? "selected" : ""}>${r}</option>`).join("")}</select>`, "title")}${field("Official email", `<input class="rvf-select ou-input" type="email" data-f="email" value="${esc(ui.email)}" placeholder="${o.domain ? `admissions@${esc(o.domain)}` : "you@yourorganization.org"}" autocomplete="email">`, "email", true, o.domain ? `Must end in @${esc(o.domain)}. Personal and student emails can't be used.` : "Must be on your organization's official domain.")}<div data-check-slot>${c ? checkPanel(c) : ""}</div>${field("Work phone", `<input class="rvf-select ou-input" data-f="phone" value="${esc(ui.phone)}" inputmode="tel" placeholder="000-000-0000">`, "phone", false)}`;
    } else if (k === "proof") {
      const req = letterRequired();
      body = `<h3>Proof of your role</h3><p class="rvf-hint">${req ? (ui.mode === "create" ? "New listings need an authorization letter on the organization's letterhead." : "We couldn't confirm your email is an official office address, so an authorization letter is required.") : "Your email looks official. A letter or staff page link helps us approve faster."}</p>${field("Authorization letter", `<input class="ou-file" type="file" data-files multiple accept=".pdf,image/*">`, "docs", req, ui.files.length ? `${ui.files.length} selected: ${esc(ui.files.map((f) => f.name).join(", "))}` : "On letterhead, signed by the principal, registrar or athletic director · PDF or image")}${field("Staff page that lists you", `<input class="rvf-select ou-input" data-f="staffUrl" value="${esc(ui.staffUrl)}" placeholder="https://${esc(o.domain || "yourorganization.org")}/staff">`, "staffUrl", false)}${field("Anything else we should know", `<input class="rvf-select ou-input" data-f="note" value="${esc(ui.note)}" placeholder="e.g. best time to call the main office">`, "note", false)}`;
    } else {
      const rows = [["Organization", ui.mode === "create" ? `${o.name} (new listing)` : o.name], ...(ui.mode === "create" ? [["Type", ui.d.type], ["Location", ui.d.location], ["Website", o.domain], ["Sports", ui.d.sports.join(", ")]] : [["Location", o.city]]), ["You", `${ui.name} · ${ui.title}`], ["Official email", ui.email], ["Proof", [ui.files.length ? `${ui.files.length} document${ui.files.length === 1 ? "" : "s"}` : "", ui.staffUrl ? "staff page" : ""].filter(Boolean).join(" + ") || "None"]];
      body = `<h3>Review and submit</h3><p class="rvf-hint">Our team reviews claims within 1–2 business days. If approved, we'll send a one-time invite link to ${esc(ui.email)} to set your password, and let the organization's office know.</p><dl class="ou-dl">${rows.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl><label class="rvf-check"><input type="checkbox" data-f="confirm" ${ui.confirm ? "checked" : ""}> I'm authorized to represent ${esc(o.name)} and agree to Chinstrap's Terms of Service.</label>${err("confirm")}`;
    }
    const last = ui.step === claimSteps().length - 1;
    return `${top(ui.mode === "create" ? "Request a new listing" : `Claim ${o.name}`, ui.mode === "create" ? "Add a school, club or program that isn't on Chinstrap yet." : "About two minutes. No account needed.", "find", "Back to search")}${steps(claimSteps(), ui.step)}<section class="ou-card">${body}<footer class="rvf-footer">${ui.step ? btn("Back", "claim-back") : "<span></span>"}${btn(last ? "Submit claim" : "Continue", "claim-next", "primary")}</footer></section>`;
  }

  function validateClaim(k) {
    const e = {};
    if (k === "org") {
      if (ui.d.name.trim().length < 3) e.orgName = ui.d.name.trim() ? "Organization name must be at least 3 characters." : "Enter the organization's name.";
      if (!ui.d.type) e.orgType = "Choose an option.";
      if (!ui.d.location) e.location = ui.d.locQuery ? "Choose a location from the list." : "Search and select a location.";
      if (!domainOf(ui.d.website).includes(".")) e.website = "Enter the organization's official website.";
      if (!ui.d.sports.length) e.sports = "Choose at least one sport.";
    }
    if (k === "details") {
      if (ui.name.trim().length < 2) e.name = "Enter your full name.";
      if (!ui.title) e.title = "Choose an option.";
      const c = check();
      if (!ui.email.trim()) e.email = "Enter your official email.";
      else if (c.verdict === "fail") e.email = c.message;
      else if (ui.mode === "claim" && S.openClaimFor(ui.orgId)) e.email = "Someone already submitted a claim for this organization. Our team will review it first.";
    }
    if (k === "proof" && letterRequired() && !ui.files.length) e.docs = "Upload an authorization letter.";
    if (k === "review" && !ui.confirm) e.confirm = "Confirm you're authorized to continue.";
    return e;
  }

  function viewStatus() {
    const d = S.load();
    const c = d.claims.find((x) => x.id === ui.claimId);
    if (!c) return `${top("Claim not found", "This claim link isn't valid anymore.", "find", "Back to search")}`;
    const o = S.getOrg(c.orgId, d);
    const mineOwner = o.owner?.email === c.email && c.status === "approved";
    const used = mineOwner && d.invites.some((i) => i.orgId === o.id && i.email === c.email && i.usedAt);
    const st = [
      ["Claim submitted", true, ago(c.submittedAt)],
      ["Email domain checked", true, { strong: "Listed on the organization's website", ok: "Official office address", letter: "Authorization letter required", fail: "Failed" }[c.check.verdict]],
      ["Admin review", c.status === "approved" || c.status === "rejected", c.status === "rejected" ? "Not approved" : c.status === "approved" ? "Approved" : c.status === "needs-letter" ? "Waiting for your letter" : "In progress"],
      ["Invite sent to your official email", mineOwner, mineOwner ? c.email : ""],
      ["Password set", used, ""],
      ["Organization active", mineOwner && o.status === "active", ""],
    ];
    const tl = `<ol class="ou-timeline">${st.map(([t, done, meta], i) => { const cur = !done && st.slice(0, i).every((x) => x[1]) && c.status !== "rejected"; return `<li class="${done ? "is-done" : cur ? "is-current" : ""}"><span>${done ? OK : i + 1}</span><div><strong>${t}</strong>${meta ? `<small>${esc(meta)}</small>` : ""}</div></li>`; }).join("")}</ol>`;
    const extra = c.status === "needs-letter" ? `<div class="ou-note ou-note--amber"><div><strong>Our team asked for an authorization letter</strong><small>On ${esc(o.name)} letterhead, confirming your role as ${esc(c.title)}.</small></div><input class="ou-file" type="file" data-letter accept=".pdf,image/*" multiple>${err("letter")}${btn("Send letter", "send-letter", "primary")}</div>`
      : c.status === "rejected" ? `<div class="ou-note ou-note--red"><strong>Reason:</strong> ${esc(c.reason || "")}</div>${btn("Submit a new claim", "reclaim")}`
      : mineOwner && o.status === "invited" && !used ? `<div class="ou-note ou-note--green">Approved! We sent a one-time invite link to <strong>${esc(c.email)}</strong>. Open it to set your password. It expires in ${S.INVITE_TTL_HOURS} hours.</div>`
      : mineOwner && o.status === "invited" ? `<div class="ou-note ou-note--green">Your password is set. Finish setting up ${esc(o.name)} to make it active. ${btn("Continue setup", "to-owner-setup", "primary")}</div>`
      : mineOwner && o.status === "active" ? `<div class="ou-note ou-note--green">${esc(o.name)} is active and managed by you. ${btn("Manage profile", "to-owner")}</div>` : "";
    return `${top(`Claim for ${o.name}`, `${badge(S.CLAIM_LABEL[c.status], TONE[c.status])} Submitted by ${esc(c.name)} · ${esc(c.email)}`, "find", "Back to search")}<section class="ou-card">${tl}${extra}${["pending", "needs-letter"].includes(c.status) ? `<button type="button" class="rvf-link" data-withdraw="${c.id}">Withdraw this claim</button>` : ""}</section>`;
  }

  // ================================================================ INVITE (steps 4–5)
  function viewInvite(token) {
    const s = S.inviteState(token);
    if (s.state !== "valid") {
      const copy = { used: ["This invite link was already used", "Each invite works once. If you already set your password, sign in with your official email."], expired: ["This invite link has expired", `Invite links expire after ${S.INVITE_TTL_HOURS} hours for security. Ask the Chinstrap team to send a new one.`], revoked: ["This invite link is no longer valid", "A newer invite was sent, or access was changed by the Chinstrap team."], invalid: ["This invite link isn't valid", "Check that you opened the full link from your email."] }[s.state];
      return `<section class="ou-card ou-center"><h2>${copy[0]}</h2><p class="rvf-hint">${copy[1]}</p>${btn("Done", "exit", "primary")}</section>`;
    }
    if (ui.owner == null) ui.owner = s.org.owner?.name || "";
    const rules = `<ul class="ou-rules" data-rules>${passwordRules.map((r) => `<li class="${r.test(ui.pw) ? "is-ok" : ""}">${r.test(ui.pw) ? OK : "<span></span>"}${esc(r.label)}</li>`).join("")}</ul>`;
    const hours = Math.max(1, Math.round((new Date(s.inv.expiresAt) - new Date()) / 3600e3));
    return `<section class="ou-card ou-narrow">${orgRow(s.org, badge("You're approved", "green"))}<h2>Set up your owner account</h2><p class="rvf-hint">Create a password for your official email. Only you will know it. This link works once and expires in ${hours} hour${hours === 1 ? "" : "s"}.</p>${field("Official email", `<input class="rvf-select ou-input" value="${esc(s.inv.email)}" disabled>`, "x", true)}${field("Full name", `<input class="rvf-select ou-input" data-f="owner" value="${esc(ui.owner)}" autocomplete="name">`, "owner")}${field("Create a password", `<input class="rvf-select ou-input" type="password" data-f="pw" autocomplete="new-password">${rules}`, "pw")}${field("Confirm password", `<input class="rvf-select ou-input" type="password" data-f="pw2" autocomplete="new-password">`, "pw2")}${btn("Set password", `accept:${token}`, "primary")}</section>`;
  }

  // ================================================================ OWNER (steps 6–7)
  const OWNER_STEPS = ["Profile", "Sports & teams", "About", "Review & activate"];
  function ownerOrg() { const u = host.user(); return u?.loggedIn ? S.orgOwnedBy(u.email) : null; }
  function ownerDraft(org) {
    if (ui.v && ui.v.id === org.id) return ui.v;
    const p = org.profile || {};
    ui.v = { id: org.id, displayName: p.displayName || org.name, type: p.type || org.type || "", location: p.location || org.city || "", address: p.address || org.address || "", phone: p.phone || org.phone || "", website: p.website || (org.domain ? `https://${org.domain}` : ""), sports: p.sports || [], teams: p.teams || [], teamDraft: "", about: p.about || "", mascot: p.mascot || "" };
    return ui.v;
  }
  function viewOwnerSetup() {
    const org = ownerOrg();
    if (!org) return `<section class="ou-card ou-center"><h2>Sign in with your official email</h2><p class="rvf-hint">Your organization account is created from the invite we email after approval.</p>${btn("Claim an organization", "find", "primary")}</section>`;
    if (org.status === "suspended") return viewOwner();
    const v = ownerDraft(org);
    const editing = org.status === "active";
    let body;
    if (ui.step === 0) body = `<h3>Your organization's profile</h3>${field("Display name", `<input class="rvf-select ou-input" data-f="v.displayName" value="${esc(v.displayName)}">`, "displayName")}${field("Type", `<select class="rvf-select ou-input" data-f="v.type"><option value="">Select an option</option>${ORG_TYPES.map((t) => `<option ${t === v.type ? "selected" : ""}>${t}</option>`).join("")}</select>`, "type")}${field("City", `<select class="rvf-select ou-input" data-f="v.location"><option value="">Select a city</option>${[...new Set([v.location, ...locations.map((l) => l.name)].filter(Boolean))].map((c) => `<option ${c === v.location ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>`, "location")}${field("Street address", `<input class="rvf-select ou-input" data-f="v.address" value="${esc(v.address)}">`, "address", false)}${field("Main office phone", `<input class="rvf-select ou-input" data-f="v.phone" value="${esc(v.phone)}">`, "phone")}${field("Website", `<input class="rvf-select ou-input" data-f="v.website" value="${esc(v.website)}">`, "website", false)}`;
    else if (ui.step === 1) body = `<h3>Sports & teams</h3><div class="rvf-group"><span class="rvf-label">Sports offered<em class="rvf-req">*</em></span><div class="rvf-chips">${sports.map((sp) => chip(sp, v.sports.includes(sp), `data-vsport="${esc(sp)}"`)).join("")}</div>${err("sports")}</div><div class="rvf-group"><span class="rvf-label">Teams <em class="rvf-opt">(optional)</em></span><div class="ou-inline"><input class="rvf-select ou-input" data-f="v.teamDraft" value="${esc(v.teamDraft)}" placeholder="e.g. Varsity Soccer">${btn("Add", "add-team")}</div><div class="rvf-chips">${v.teams.map((t, i) => `<button type="button" class="rvf-chip is-on" data-rmteam="${i}" aria-label="Remove ${esc(t)}">${esc(t)} ✕</button>`).join("")}</div></div>`;
    else if (ui.step === 2) body = `<h3>About ${esc(v.displayName)}</h3>${field("About", `<textarea class="rvf-textarea" rows="5" data-f="v.about" placeholder="Programs, facilities, coaching philosophy, achievements…">${esc(v.about)}</textarea>`, "about", true, "At least 40 characters.")}${field("Mascot", `<input class="rvf-select ou-input" data-f="v.mascot" value="${esc(v.mascot)}">`, "mascot", false)}`;
    else body = `<h3>${editing ? "Review your changes" : "Review and activate"}</h3><dl class="ou-dl">${[["Display name", v.displayName], ["Type", v.type], ["City", v.location], ["Phone", v.phone], ["Website", v.website || "—"], ["Sports", v.sports.join(", ")], ["Teams", v.teams.join(", ") || "—"], ["About", v.about]].map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>`;
    const last = ui.step === OWNER_STEPS.length - 1;
    return `${top(editing ? `Update ${org.name}` : `Set up ${org.name}`, editing ? "Keep your organization's information current." : "Finish these steps to make your organization active on Chinstrap.", editing ? "to-owner" : "exit", "Back")}${steps(OWNER_STEPS, ui.step)}<section class="ou-card">${body}<footer class="rvf-footer">${ui.step ? btn("Back", "owner-back") : "<span></span>"}${btn(last ? (editing ? "Save changes" : "Activate organization") : "Continue", "owner-next", "primary")}</footer></section>`;
  }
  function viewOwner() {
    const org = ownerOrg();
    if (!org) return viewOwnerSetup();
    const p = org.profile || {};
    const notice = org.status === "suspended" ? `<div class="ou-note ou-note--red">This organization is temporarily suspended by the Chinstrap team, so its profile can't be edited.</div>` : org.status === "invited" ? `<div class="ou-note ou-note--amber">Finish onboarding to make ${esc(org.name)} active. ${btn("Continue setup", "to-owner-setup", "primary")}</div>` : "";
    const log = S.load().audit.filter((a) => a.orgId === org.id).slice(0, 5);
    return `${top(p.displayName || org.name, `${badge(S.STATUS_LABEL[org.status], TONE[org.status])} ${org.status === "active" ? "Verified owner" : ""}`)}${notice}<section class="ou-card">${orgRow(org)}${p.about ? `<p>${esc(p.about)}</p>` : ""}<dl class="ou-dl">${[["Type", p.type || org.type], ["City", p.location || org.city], ["Phone", p.phone || org.phone || "—"], ["Sports", (p.sports || []).join(", ") || "—"], ["Teams", (p.teams || []).join(", ") || "—"], ["Owner", `${org.owner?.name || ""} · ${org.owner?.title || ""}`]].map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>${org.status === "active" ? btn("Edit profile", "to-owner-setup", "primary") : ""}</section><section class="ou-card"><span class="rvf-label">Recent activity</span>${log.map((a) => `<div class="ou-log"><strong>${esc(a.action)}</strong><small>${ago(a.at)}</small></div>`).join("")}</section>`;
  }

  // ================================================================ ADMIN
  const NAV = [["", "Overview"], ["organizations", "Organizations"], ["claims", "Claims"], ["invites", "Invites"], ["outbox", "Email outbox"], ["audit", "Audit log"], ["simulator", "Workflow simulator"]];
  const pill = (label, attrs, tone = "neutral") => `<button type="button" class="ou-pill ou-pill--${tone}" ${attrs}>${label}</button>`;
  function viewAdmin(section) {
    const d = S.load();
    const open = d.claims.filter((c) => c.status === "pending" || c.status === "needs-letter");
    const nav = `<nav class="ou-adminnav" aria-label="Admin sections">${NAV.map(([s, l]) => `<button type="button" data-admin="${s}" class="${section === s ? "is-on" : ""}">${l}${s === "claims" && open.length ? ` <b>${open.length}</b>` : ""}</button>`).join("")}</nav>`;
    let body = "";
    if (!section) {
      const count = (s) => d.orgs.filter((o) => o.status === s && !o.pendingListing).length;
      body = `<div class="ou-stats">${[["Claims to review", open.length, "claims"], ["Unclaimed", count("unclaimed"), "organizations"], ["Invited", count("invited"), "organizations"], ["Active", count("active"), "organizations"], ["Suspended", count("suspended"), "organizations"]].map(([l, n, s]) => `<button type="button" data-admin="${s}"><small>${l}</small><strong>${n}</strong></button>`).join("")}</div><section class="ou-card"><span class="rvf-label">Recent activity</span>${d.audit.slice(0, 6).map((a) => `<div class="ou-log"><strong>${esc(a.action)}</strong><small>${esc(S.getOrg(a.orgId, d)?.name || "")} · ${ago(a.at)}</small></div>`).join("")}</section>`;
    } else if (section === "claims") {
      const rows = ui.tab === "open" ? open : d.claims.filter((c) => !["pending", "needs-letter"].includes(c.status));
      body = `<div class="rvf-chips">${chip(`To review (${open.length})`, ui.tab === "open", 'data-ctab="open"')}${chip("Decided", ui.tab === "decided", 'data-ctab="decided"')}</div>${rows.length ? rows.map((c) => { const o = S.getOrg(c.orgId, d); const isOpen = ["pending", "needs-letter"].includes(c.status); return `<section class="ou-card">${orgRow(o, badge(S.CLAIM_LABEL[c.status], TONE[c.status]))}<small class="rvf-hint">${esc(c.name)} · ${esc(c.title)} · ${esc(c.email)} · ${ago(c.submittedAt)}${c.kind === "create" ? " · new listing" : ""}</small>${checkPanel(c.check)}<small class="rvf-hint">Website emails: ${o?.listedEmails?.length ? o.listedEmails.map(esc).join(", ") : "none on file"} · Office phone: ${esc(o?.phone || "—")}${c.called ? ` · called: ${esc(c.called.outcome)}` : ""}</small><small class="rvf-hint">Documents: ${c.proofs.length ? c.proofs.map((f) => esc(f.name)).join(", ") : "none"}${c.reason ? ` · Rejected: ${esc(c.reason)}` : ""}</small>${isOpen ? (ui.rejecting === c.id ? `<div class="ou-reasons">${REJECT_REASONS.map((r, i) => `<label class="rvf-check"><input type="radio" name="rr-${c.id}" value="${i}" ${i === 0 ? "checked" : ""}> ${esc(r)}</label>`).join("")}<div class="ou-actions">${pill("Cancel", 'data-act="reject-cancel"')}${pill("Reject claim", `data-reject-ok="${c.id}"`, "red")}</div></div>` : `<div class="ou-actions">${pill("Reject", `data-reject="${c.id}"`, "red")}${c.status === "pending" ? pill("Request letter", `data-letterreq="${c.id}"`) : ""}${o?.phone && !c.called ? pill("Log call: confirmed", `data-call="${c.id}"`) : ""}${pill("Approve", `data-approve="${c.id}"`, "green")}</div>`) : ""}</section>`; }).join("") : `<p class="rvf-hint">Nothing to show.</p>`}`;
    } else if (section === "organizations") {
      const term = ui.oq.trim().toLowerCase();
      const list = d.orgs.filter((o) => !o.pendingListing && (ui.filter === "all" || o.status === ui.filter) && (!term || `${o.name} ${o.owner?.email || ""}`.toLowerCase().includes(term)));
      body = `<input class="rvf-select ou-input" data-oq placeholder="Search organizations or owner emails" value="${esc(ui.oq)}"><div class="rvf-chips">${["all", "unclaimed", "invited", "active", "suspended"].map((s) => chip(s === "all" ? "All" : S.STATUS_LABEL[s], ui.filter === s, `data-filter="${s}"`)).join("")}</div>${list.map((o) => `<section class="ou-card">${orgRow(o, badge(S.STATUS_LABEL[o.status], TONE[o.status]))}<small class="rvf-hint">${o.owner ? `Owner: ${esc(o.owner.name)} · ${esc(o.owner.email)}${o.owner.since ? "" : " · invite pending"}` : "No owner yet"}</small><div class="ou-actions">${o.status === "invited" ? pill("Resend invite", `data-resend="${o.id}"`) : ""}${["active", "invited"].includes(o.status) ? pill("Suspend", `data-suspend="${o.id}"`, "red") : ""}${o.status === "suspended" ? pill("Reactivate", `data-reactivate="${o.id}"`, "green") : ""}${o.owner ? pill("Transfer", `data-transfer="${o.id}"`) + pill("Revoke", `data-revoke="${o.id}"`, "red") : ""}</div>${ui.transfer === o.id ? `<div class="ou-transfer"><input class="rvf-select ou-input" data-t="name" placeholder="New owner's name"><input class="rvf-select ou-input" data-t="title" placeholder="Title (e.g. Registrar)"><input class="rvf-select ou-input" data-t="email" placeholder="registrar@${esc(o.domain)}"><div class="ou-actions">${pill("Cancel", 'data-act="transfer-cancel"')}${pill("Send invite", `data-transfer-ok="${o.id}"`, "dark")}</div></div>` : ""}</section>`).join("")}`;
    } else if (section === "invites") {
      const lab = { valid: ["Waiting", "blue"], used: ["Used", "green"], expired: ["Expired", "red"], revoked: ["Replaced", "zinc"] };
      body = `<p class="rvf-hint">Invite links work once and expire after ${S.INVITE_TTL_HOURS} hours. Admins never see or set passwords.</p>${d.invites.length ? d.invites.map((i) => { const s = S.inviteState(i.token, d).state; const o = S.getOrg(i.orgId, d); return `<section class="ou-card">${orgRow(o, badge(lab[s][0], lab[s][1]))}<small class="rvf-hint">${esc(i.email)} · sent ${ago(i.createdAt)}</small><div class="ou-actions">${s === "valid" ? pill("Open as owner", `data-go="invite/${i.token}"`, "dark") + pill("Expire now", `data-expire="${i.token}"`) : ""}${["valid", "expired"].includes(s) && o?.status === "invited" ? pill("Resend", `data-resend="${o.id}"`) : ""}</div></section>`; }).join("") : `<p class="rvf-hint">No invites yet. Approve a claim to send one.</p>`}`;
    } else if (section === "outbox") {
      body = d.outbox.length ? d.outbox.map((m) => `<section class="ou-card"><button type="button" class="ou-mail" data-mail="${m.id}"><strong>${esc(m.subject)}</strong><small>To ${esc(m.to)} · ${ago(m.at)}</small></button>${ui.mail === m.id ? `<p>${esc(m.body)}</p>${m.link?.startsWith("#/invite/") ? pill("Set your password →", `data-go="invite/${m.link.split("/").pop()}"`, "dark") : ""}` : ""}</section>`).join("") : `<p class="rvf-hint">No emails yet.</p>`;
    } else if (section === "audit") {
      body = `<section class="ou-card">${d.audit.map((a) => `<div class="ou-log"><strong>${esc(a.action)}</strong><small>${esc(a.actor)} · ${esc(S.getOrg(a.orgId, d)?.name || "")}${a.detail ? ` · ${esc(a.detail)}` : ""} · ${ago(a.at)}</small></div>`).join("")}</section>`;
    } else if (section === "simulator") body = viewSimulator(d);
    return `${top("Admin portal", "Verified organization ownership. Shared with the Chinstrap.com tab.")}${nav}<div class="ou-adminbody">${body}</div>`;
  }

  function viewSimulator(d) {
    const o = S.getOrg(ui.simOrg, d) || d.orgs[0];
    const claims = d.claims.filter((c) => c.orgId === o.id);
    const c = claims.find((x) => ["pending", "needs-letter"].includes(x.status)) || claims[0];
    const inv = d.invites.find((i) => i.orgId === o.id && !i.revokedAt);
    const invS = inv ? S.inviteState(inv.token, d).state : null;
    const office = o.listedEmails?.[0] || `admissions@${o.domain}`;
    const presets = [[office, "Office email listed on website"], [`registrar@${o.domain}`, "Office prefix, not listed"], [`j.smith@${o.domain}`, "Personal staff address"], ["coach.smith@gmail.com", "Gmail (rejected)"], [`2023045112@students.${o.domain}`, "Student address (rejected)"]];
    const approved = c?.status === "approved";
    const used = invS === "used";
    const step = (n, t, done, body) => `<li class="${done ? "is-done" : ""}"><span>${done ? OK : n}</span><div><strong>${t}</strong>${body}</div></li>`;
    return `<label class="rvf-label" for="ou-sim">Organization</label><select id="ou-sim" class="rvf-select ou-input" data-sim>${d.orgs.filter((x) => !x.pendingListing).map((x) => `<option value="${x.id}" ${x.id === o.id ? "selected" : ""}>${esc(x.name)} — ${S.STATUS_LABEL[x.status]}</option>`).join("")}</select><p class="rvf-hint">Status: ${["unclaimed", "invited", "active"].map((s) => (o.status === s ? `<b>${S.STATUS_LABEL[s]}</b>` : S.STATUS_LABEL[s])).join(" → ")} ${o.status === "suspended" ? "· <b>Suspended</b>" : ""}</p><ol class="ou-timeline ou-sim">
      ${step(1, "Contact submits a claim with official email and proof", !!c, c ? `<small>${esc(c.name)} · ${esc(c.email)} · ${S.CLAIM_LABEL[c.status]}</small>${pill("Claimant's status page", `data-go="claim?status=${c.id}"`)}` : o.status === "unclaimed" ? `<div class="ou-actions">${pill("Open claim form", `data-go="claim?org=${o.id}"`, "dark")}${presets.slice(0, 3).map(([e, l]) => pill(esc(l), `data-sample="${esc(e)}"`)).join("")}</div>` : `<small>Not unclaimed. Pick another organization or revoke ownership.</small>`)}
      ${step(2, "System checks the email's domain", !!c, `${c ? checkPanel(c.check) : ""}<div class="ou-actions">${presets.map(([e, l]) => pill(esc(l), `data-try="${esc(e)}"`)).join("")}</div>${ui.tryEmail ? `<small>${esc(ui.tryEmail)}</small>${checkPanel(S.checkOfficialEmail(ui.tryEmail, o))}` : ""}`)}
      ${step(3, "Admin approves or rejects the claim", approved || c?.status === "rejected", c && ["pending", "needs-letter"].includes(c.status) ? `<div class="ou-actions">${pill("Approve", `data-approve="${c.id}"`, "green")}${c.status === "pending" ? pill("Request letter", `data-letterreq="${c.id}"`) : ""}${pill("Reject", `data-reject-quick="${c.id}"`, "red")}</div>` : c ? `<small>${approved ? "Approved." : `Rejected: ${esc(c.reason || "")}`}</small>` : "")}
      ${step(4, "Single-use invite goes to the official email", approved && !!inv, inv ? `<small>To ${esc(inv.email)} · ${{ valid: "waiting", used: "used", expired: "expired", revoked: "replaced" }[invS]}${approved ? ` · office emailed at ${esc(office)}` : ""}</small><div class="ou-actions">${invS === "valid" ? pill("Open invite as the owner →", `data-go="invite/${inv.token}"`, "dark") + pill("Expire link", `data-expire="${inv.token}"`) : ""}${["expired", "used"].includes(invS) ? pill(`Try the ${invS} link`, `data-go="invite/${inv.token}"`) : ""}${o.status === "invited" && !used ? pill("Resend invite", `data-resend="${o.id}"`) : ""}</div>` : "")}
      ${step(5, "Owner sets their own password", used, used ? `<small>Set ${ago(inv.usedAt)}. Never stored or shown to admins.</small>` : "")}
      ${step(6, "Owner completes onboarding", o.status === "active", used && o.status === "invited" ? `<div class="ou-actions">${host.user()?.email === o.owner?.email ? pill("Open owner onboarding →", 'data-go="owner-setup"', "dark") : ""}${pill("Auto-complete onboarding", `data-auto="${o.id}"`)}</div>` : "")}
      ${step(7, "Organization becomes active", o.status === "active", ["active", "suspended"].includes(o.status) ? `<div class="ou-actions">${o.status === "active" ? pill("Suspend", `data-suspend="${o.id}"`, "red") : pill("Reactivate", `data-reactivate="${o.id}"`, "green")}${pill("Revoke ownership", `data-revoke="${o.id}"`, "red")}</div>` : "")}
    </ol>${pill("Reset demo data", "data-reset", "red")}`;
  }

  // ================================================================ draw + events
  function draw(keep) {
    const scroller = host.scroller || container;
    const y = scroller.scrollTop;
    let html;
    if (path === "invite") html = viewInvite(host.token || q.get("token"));
    else if (path.startsWith("invite/")) html = viewInvite(path.split("/")[1]);
    else if (path === "owner-setup") html = viewOwnerSetup();
    else if (path === "owner") html = viewOwner();
    else if (path === "admin" || path.startsWith("admin/")) html = viewAdmin(path.split("/")[1] || "");
    else html = ui.mode === "find" ? viewFind() : ui.mode === "status" ? viewStatus() : viewClaimStep();
    container.innerHTML = html;
    scroller.scrollTop = keep ? y : 0;
  }
  const route = (r) => { host.go(r); };
  const setPath = (r) => { ({ path, q } = parse(r)); };

  function onClick(ev) {
    const b = ev.target.closest("button");
    if (!b || !container.contains(b)) return;
    const dd = b.dataset;
    const act = dd.act || "";
    if (dd.go) return route(dd.go);
    if (dd.admin !== undefined) return route(dd.admin ? `admin/${dd.admin}` : "admin");
    if (act === "exit") return host.exit();
    if (act === "find") { Object.assign(ui, { mode: "find", step: 0, errors: {} }); return path === "claim" ? draw() : route("claim"); }
    if (act === "create") { Object.assign(ui, { mode: "create", step: 0, orgId: null, errors: {}, email: "", files: [], confirm: false }); ui.d.name ||= ui.search.trim(); return draw(); }
    if (dd.claim) { Object.assign(ui, { mode: "claim", step: 0, orgId: dd.claim, errors: {}, email: "", files: [], staffUrl: "", note: "", confirm: false }); return draw(); }
    if (dd.status) return route(`claim?status=${dd.status}`);
    if (dd.withdraw) { S.withdrawClaim(dd.withdraw); host.toast("Claim withdrawn."); return draw(true); }
    if (act === "reclaim") { const c = S.load().claims.find((x) => x.id === ui.claimId); return route(`claim?org=${c.orgId}`); }
    if (dd.osport) { const sp = dd.osport; ui.d.sports = ui.d.sports.includes(sp) ? ui.d.sports.filter((x) => x !== sp) : [...ui.d.sports, sp]; return draw(true); }
    if (dd.loc) { ui.d.location = dd.loc; ui.d.locQuery = ""; delete ui.errors.location; return draw(true); }
    if (act === "claim-back") { ui.step -= 1; ui.errors = {}; return draw(); }
    if (act === "claim-next") {
      ui.errors = validateClaim(claimKey());
      if (Object.keys(ui.errors).length) { draw(true); container.querySelector(".rvf-error")?.scrollIntoView({ block: "center" }); return; }
      if (ui.step < claimSteps().length - 1) { ui.step += 1; return draw(); }
      const claim = S.submitClaim({ orgId: ui.mode === "claim" ? ui.orgId : null, newOrg: ui.mode === "create" ? { name: ui.d.name.trim(), type: ui.d.type, city: ui.d.location, domain: domainOf(ui.d.website), website: ui.d.website, sports: ui.d.sports } : null, name: ui.name.trim(), title: ui.title, email: ui.email, phone: ui.phone, proofs: ui.files, staffUrl: ui.staffUrl, note: ui.note });
      addMyClaim(claim.id);
      host.toast("Claim submitted. We'll email you once it's reviewed.");
      return route(`claim?status=${claim.id}`);
    }
    if (act === "send-letter") {
      const inp = container.querySelector("[data-letter]");
      const files = [...(inp?.files || [])].map((f) => ({ name: f.name, size: f.size, type: f.type }));
      if (!files.length) { ui.errors = { letter: "Choose your letter to upload." }; return draw(true); }
      ui.errors = {}; S.addClaimLetter(ui.claimId, files); host.toast("Letter sent. We'll review your claim shortly."); return draw(true);
    }
    if (act === "to-owner-setup") { ui.step = 0; return route("owner-setup"); }
    if (act === "to-owner") return route("owner");
    if (act.startsWith("accept:")) {
      const token = act.slice(7);
      const e = {};
      const missing = passwordRules.filter((r) => !r.test(ui.pw));
      if (String(ui.owner).trim().length < 2) e.owner = "Enter your full name.";
      if (!ui.pw) e.pw = "Create a password."; else if (missing.length) e.pw = `Password needs ${missing.map((r) => r.label.replace(/ \(.*\)$/, "").toLowerCase()).join(", ")}.`;
      if (!ui.pw2) e.pw2 = "Confirm your password."; else if (ui.pw && ui.pw !== ui.pw2) e.pw2 = "Passwords don't match.";
      ui.errors = e;
      if (Object.keys(e).length) return draw(true);
      const s = S.acceptInvite(token);
      ui.pw = ui.pw2 = ""; // never stored
      if (!s) { host.toast("This invite is no longer valid."); return draw(); }
      host.signInOwner({ name: String(ui.owner).trim(), email: s.inv.email, orgId: s.org.id });
      host.toast("Password set. Let's finish your organization's profile.");
      ui.step = 0;
      return route("owner-setup");
    }
    if (dd.vsport) { const v = ui.v; v.sports = v.sports.includes(dd.vsport) ? v.sports.filter((x) => x !== dd.vsport) : [...v.sports, dd.vsport]; delete ui.errors.sports; return draw(true); }
    if (act === "add-team") { const v = ui.v; const t = v.teamDraft.trim(); if (t && !v.teams.includes(t)) v.teams = [...v.teams, t]; v.teamDraft = ""; return draw(true); }
    if (dd.rmteam !== undefined) { ui.v.teams = ui.v.teams.filter((_, i) => i !== +dd.rmteam); return draw(true); }
    if (act === "owner-back") { ui.step -= 1; ui.errors = {}; return draw(); }
    if (act === "owner-next") {
      const v = ui.v; const e = {};
      if (ui.step === 0) { if (v.displayName.trim().length < 3) e.displayName = "Enter the organization's name."; if (!v.type) e.type = "Choose an option."; if (!v.location) e.location = "Choose a city."; if (v.phone.replace(/\D/g, "").length < 10) e.phone = "Enter the main office phone number."; }
      if (ui.step === 1 && !v.sports.length) e.sports = "Choose at least one sport.";
      if (ui.step === 2 && v.about.trim().length < 40) e.about = "Write at least 40 characters.";
      ui.errors = e;
      if (Object.keys(e).length) return draw(true);
      const { id, teamDraft, ...profile } = v;
      const org = ownerOrg();
      if (ui.step < OWNER_STEPS.length - 1) { S.saveOrgProfile(org.id, profile, false); ui.step += 1; return draw(); }
      const editing = org.status === "active";
      S.saveOrgProfile(org.id, profile, true);
      host.toast(editing ? "Profile updated." : `${v.displayName} is now active on Chinstrap.`);
      host.onOwnerActive?.();
      return route("owner");
    }
    // admin
    if (dd.ctab) { ui.tab = dd.ctab; return draw(true); }
    if (dd.filter) { ui.filter = dd.filter; return draw(true); }
    if (dd.approve) { S.approveClaim(dd.approve); host.toast("Approved. Invite sent to the official email; the office was notified."); return draw(true); }
    if (dd.letterreq) { S.requestLetter(dd.letterreq); host.toast("Authorization letter requested."); return draw(true); }
    if (dd.call) { S.noteCall(dd.call, "Office confirmed the claimant"); return draw(true); }
    if (dd.reject) { ui.rejecting = dd.reject; return draw(true); }
    if (act === "reject-cancel") { ui.rejecting = null; return draw(true); }
    if (dd.rejectOk) { const i = +(container.querySelector(`[name="rr-${dd.rejectOk}"]:checked`)?.value || 0); ui.rejecting = null; S.rejectClaim(dd.rejectOk, REJECT_REASONS[i]); host.toast("Claim rejected. The claimant was emailed."); return draw(true); }
    if (dd.rejectQuick) { S.rejectClaim(dd.rejectQuick, REJECT_REASONS[1]); return draw(true); }
    if (dd.resend) { S.resendInvite(dd.resend); host.toast("New invite sent. The old link no longer works."); return draw(true); }
    if (dd.expire) { S.expireInvite(dd.expire); return draw(true); }
    if (dd.suspend) { S.setSuspended(dd.suspend, true, "Suspended from admin portal"); return draw(true); }
    if (dd.reactivate) { S.setSuspended(dd.reactivate, false); return draw(true); }
    if (dd.revoke) { if (!confirm("Revoke ownership? The owner loses access and the organization becomes unclaimed.")) return; S.revokeOwnership(dd.revoke, "Revoked from admin portal"); return draw(true); }
    if (dd.transfer) { ui.transfer = dd.transfer; return draw(true); }
    if (act === "transfer-cancel") { ui.transfer = null; return draw(true); }
    if (dd.transferOk) {
      const val = (n) => container.querySelector(`[data-t="${n}"]`).value.trim();
      if (!val("name") || !val("title") || !val("email")) return host.toast("Enter the new owner's name, title and official email.");
      const r = S.transferOwnership(dd.transferOk, { name: val("name"), title: val("title"), email: val("email") });
      if (r?.error) return host.toast(r.error);
      ui.transfer = null; host.toast("Ownership transferred. Invite sent to the new owner."); return draw(true);
    }
    if (dd.mail) { ui.mail = ui.mail === dd.mail ? null : dd.mail; return draw(true); }
    if (dd.try) { ui.tryEmail = dd.try; return draw(true); }
    if (dd.sample) { const e = dd.sample; S.submitClaim({ orgId: ui.simOrg, name: "Jordan Avery", title: e.startsWith("registrar") ? "Registrar" : e.startsWith("j.") ? "Head Coach" : "Admissions Office", email: e, proofs: e.startsWith("j.") ? [{ name: "authorization-letter.pdf", size: 120000, type: "application/pdf" }] : [] }); host.toast("Sample claim submitted."); return draw(true); }
    if (dd.auto) { const o = S.getOrg(dd.auto); S.saveOrgProfile(dd.auto, { displayName: o.name, type: o.type, location: o.city, phone: o.phone, sports: ["Basketball", "Soccer"], about: `${o.name} competes across varsity and junior varsity programs with a focus on student-athlete development.` }, true); return draw(true); }
    if (b.hasAttribute("data-reset")) { if (!confirm("Reset all organizations, claims, invites, emails and the audit log?")) return; S.resetStore(); try { localStorage.removeItem(MY_CLAIMS); } catch {} host.toast("Demo data reset."); return draw(true); }
  }

  function setField(key, value) {
    const [a, b] = key.split(".");
    if (b) ui[a][b] = value; else ui[a] = value;
  }
  function onInput(ev) {
    const t = ev.target;
    if (t.id === "ou-q") { ui.search = t.value; const tmp = document.createElement("div"); tmp.innerHTML = viewFind(); container.querySelector("[data-results]").replaceWith(tmp.querySelector("[data-results]")); return; }
    if (t.matches("[data-loc-input]")) { ui.d.locQuery = t.value; ui.d.location = ""; draw(true); const again = container.querySelector("[data-loc-input]"); again.focus(); again.setSelectionRange(again.value.length, again.value.length); return; }
    if (t.matches("[data-oq]")) { ui.oq = t.value; draw(true); const again = container.querySelector("[data-oq]"); again.focus(); again.setSelectionRange(again.value.length, again.value.length); return; }
    if (t.dataset.f && t.type !== "checkbox" && t.tagName !== "SELECT") {
      setField(t.dataset.f, t.value);
      if (t.dataset.f === "email") { delete ui.errors.email; container.querySelector("[data-check-slot]").innerHTML = ui.email.includes("@") ? checkPanel(check()) : ""; }
      if (t.dataset.f === "pw") { const tmp = document.createElement("div"); tmp.innerHTML = `<ul class="ou-rules" data-rules>${passwordRules.map((r) => `<li class="${r.test(ui.pw) ? "is-ok" : ""}">${r.test(ui.pw) ? OK : "<span></span>"}${esc(r.label)}</li>`).join("")}</ul>`; container.querySelector("[data-rules]").replaceWith(tmp.firstElementChild); }
    }
  }
  function onChange(ev) {
    const t = ev.target;
    if (t.matches("[data-sim]")) { ui.simOrg = t.value; ui.tryEmail = ""; return draw(true); }
    if (t.matches("[data-files]")) { ui.files = [...t.files].map((f) => ({ name: f.name, size: f.size, type: f.type })); delete ui.errors.docs; return draw(true); }
    if (t.dataset.f) { setField(t.dataset.f, t.type === "checkbox" ? t.checked : t.value); if (t.tagName === "SELECT" || t.type === "checkbox" || t.dataset.f === "d.name") draw(true); }
  }
  const onStore = () => { if (path.startsWith("admin") || ui.mode === "status" || path === "owner") draw(true); };
  container.addEventListener("click", onClick);
  container.addEventListener("input", onInput);
  container.addEventListener("change", onChange);
  window.addEventListener("orgstore:change", onStore);
  draw();
  return {
    update(r) { setPath(r); ui.errors = {}; const nq = q; if (path === "claim") { ui.claimId = nq.get("status"); ui.orgId = nq.get("org") || ui.orgId; ui.mode = ui.claimId ? "status" : nq.get("org") ? "claim" : "find"; ui.step = 0; } if (path === "owner-setup") ui.step = 0; draw(); },
    destroy() { container.removeEventListener("click", onClick); container.removeEventListener("input", onInput); container.removeEventListener("change", onChange); window.removeEventListener("orgstore:change", onStore); container.innerHTML = ""; container.classList.remove("rvf", "ou", `ou--${host.variant || "web"}`); },
  };
}
