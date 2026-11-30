// Verified organization ownership — shared, simulated backend for the
// chinstrap.com replica. Claimant pages, the owner invite/onboarding pages and
// the admin dashboard all read and write this one store (localStorage).
//
// Plan being prototyped:
//   1 contact submits claim (official email + proof)  2 system checks domain
//   3 admin approves/rejects  4 single-use, expiring invite to official email
//   5 owner sets own password  6 owner onboarding  7 organization Active
// Org statuses: unclaimed → invited → active (or suspended).
// Passwords are never stored or shown to anyone, including the admin.
import { organizations as protoOrgs } from "../onboarding.js";

const KEY = "chinstrap-site-orgs-v1";
export const INVITE_TTL_HOURS = 72;
const now = () => new Date().toISOString();
const uid = (p) => `${p}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
const slug = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "");

const SEED_ORGS = [
  { id: "roman-catholic-hs", name: "Roman Catholic High School", type: "High school", city: "Philadelphia, PA", domain: "romancatholichs.com", phone: "(215) 627-1270", listedEmails: ["admissions@romancatholichs.com", "athletics@romancatholichs.com"], reviews: 2 },
  { id: "bonner-prendie", name: "Monsignor Bonner & Archbishop Prendergast HS", type: "High school", city: "Drexel Hill, PA", domain: "bonner-prendie.org", phone: "(610) 259-0280", listedEmails: ["info@bonner-prendie.org", "athletics@bonner-prendie.org"], reviews: 1 },
  { id: "acfamf", name: "acfamf", type: "Club / academy", city: "Philadelphia, PA", domain: "acfamf.org", phone: "(267) 555-0142", listedEmails: ["info@acfamf.org"], reviews: 1 },
  { id: "la-salle-college-hs", name: "La Salle College High School", type: "High school", city: "Wyndmoor, PA", domain: "lschs.org", phone: "(215) 233-2911", listedEmails: ["athletics@lschs.org"], reviews: 4, status: "active", owner: { name: "Dana Whitfield", title: "Athletic Director", email: "athletics@lschs.org", since: "2026-09-12T15:00:00.000Z" } },
  { id: "temple-university", name: "Temple University", type: "College / university", city: "Philadelphia, PA", domain: "temple.edu", phone: "(215) 204-7000", listedEmails: ["admissions@temple.edu", "registrar@temple.edu", "athletics@temple.edu"], reviews: 6 },
  { id: "villanova-university", name: "Villanova University", type: "College / university", city: "Villanova, PA", domain: "villanova.edu", phone: "(610) 519-4500", listedEmails: ["admissions@villanova.edu", "registrar@villanova.edu"], reviews: 5, status: "suspended", owner: { name: "M. Carter", title: "Communications", email: "comms@villanova.edu", since: "2026-06-01T15:00:00.000Z" } },
  ...protoOrgs.map((o) => {
    const domain = o.type === "College / university" ? `${slug(o.name).replace(/university|chicago/g, "").slice(0, 14) || slug(o.name).slice(0, 12)}.edu` : `${slug(o.name).slice(0, 16)}.org`;
    return { id: o.id, name: o.name, type: o.type === "School" ? "High school" : o.type, city: o.city, domain, phone: "(312) 555-01" + String(o.name.length).padStart(2, "0"), listedEmails: [`admissions@${domain}`, `athletics@${domain}`], reviews: (o.name.length % 5) + 1, address: o.address };
  }),
];

const seed = () => ({
  orgs: SEED_ORGS.map((o) => ({ status: "unclaimed", owner: null, profile: {}, ...o })),
  claims: [],
  invites: [],
  outbox: [],
  audit: [{ id: uid("a"), at: "2026-09-12T15:00:00.000Z", actor: "Admin", action: "Ownership approved", orgId: "la-salle-college-hs", detail: "athletics@lschs.org" }, { id: uid("a"), at: "2026-10-04T15:00:00.000Z", actor: "Admin", action: "Organization suspended", orgId: "villanova-university", detail: "Ownership dispute reported by the college office" }],
});

export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.orgs)) return d;
  } catch {}
  const d = seed();
  save(d);
  return d;
}
function save(d) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {}
  window.dispatchEvent(new CustomEvent("orgstore:change"));
}
export function resetStore() { save(seed()); }
function mutate(fn) { const d = load(); const r = fn(d); save(d); return r; }

export const getOrg = (id, d = load()) => d.orgs.find((o) => o.id === id);
export const claimsFor = (orgId, d = load()) => d.claims.filter((c) => c.orgId === orgId);
export const openClaimFor = (orgId, d = load()) => d.claims.find((c) => c.orgId === orgId && (c.status === "pending" || c.status === "needs-letter"));
export const orgOwnedBy = (email, d = load()) => d.orgs.find((o) => o.owner && o.owner.email.toLowerCase() === String(email || "").toLowerCase() && o.status !== "unclaimed");

function log(d, actor, action, orgId, detail = "") { d.audit.unshift({ id: uid("a"), at: now(), actor, action, orgId, detail }); }
function mail(d, { to, subject, body, kind, link, orgId }) { d.outbox.unshift({ id: uid("m"), at: now(), to, subject, body, kind, link: link || "", orgId }); }

// ---------------------------------------------------------------- email check (step 2)
const GENERIC = ["gmail.com", "googlemail.com", "yahoo.com", "hotmail.com", "outlook.com", "live.com", "icloud.com", "aol.com", "proton.me", "protonmail.com", "msn.com"];
const OFFICE = ["registrar", "admissions", "admission", "athletics", "athletic", "sports", "info", "office", "admin", "principal", "registrations", "ad", "director"];

/**
 * Returns { verdict: "fail" | "letter" | "ok" | "strong", checks: [{ok, label}], message }.
 * fail   → cannot submit (personal or student email, wrong domain)
 * letter → domain matches but it's a personal staff address: authorization letter required
 * ok     → office-style address on the right domain
 * strong → address is also listed on the organization's website
 */
export function checkOfficialEmail(email, org) {
  const e = String(email || "").trim().toLowerCase();
  const checks = [];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { verdict: "fail", checks, message: "Enter a valid email address." };
  const [local, domain] = e.split("@");
  const orgDomain = (org?.domain || "").toLowerCase();
  const generic = GENERIC.includes(domain);
  const student = /(^|\.)(students?|alumni|stu|learners?)\./.test(domain) || /^\d{5,}$/.test(local) || /\d{6,}/.test(local) || /^(s|st|stu)\d{4,}/.test(local);
  const sameDomain = !!orgDomain && (domain === orgDomain || domain.endsWith(`.${orgDomain}`));
  checks.push({ ok: !generic, label: generic ? `${domain} is a personal email provider` : "Not a personal email provider" });
  checks.push({ ok: !student, label: student ? "Looks like a student address" : "Not a student address" });
  checks.push({ ok: sameDomain, label: orgDomain ? (sameDomain ? `Domain matches ${orgDomain}` : `Domain doesn't match ${orgDomain}`) : "No official domain on file" });
  if (generic) return { verdict: "fail", checks, message: "Use your official organization email. Personal addresses like Gmail can't be used to claim an organization." };
  if (student) return { verdict: "fail", checks, message: "Student addresses can't be used. Use a staff or office email." };
  if (!sameDomain) return { verdict: "fail", checks, message: `Use an email on ${orgDomain || "the organization's official domain"}.` };
  const office = OFFICE.includes(local.split(/[._+-]/)[0]);
  const listed = (org?.listedEmails || []).map((x) => x.toLowerCase()).includes(e);
  checks.push({ ok: office, label: office ? "Office address (preferred)" : "Personal staff address" });
  checks.push({ ok: listed, label: listed ? "Listed on the organization's website" : "Not found on the organization's website" });
  if (listed) return { verdict: "strong", checks, message: "This address is listed on the organization's website." };
  if (office) return { verdict: "ok", checks, message: "Office address on the official domain." };
  return { verdict: "letter", checks, message: "We couldn't confirm this address is official. Please add an authorization letter." };
}

// ---------------------------------------------------------------- claims (steps 1–3)
export function submitClaim({ orgId, newOrg, name, title, email, phone, proofs, staffUrl, note }) {
  return mutate((d) => {
    let org = orgId ? getOrg(orgId, d) : null;
    if (!org && newOrg) {
      org = { id: `new-${slug(newOrg.name)}-${Date.now().toString(36).slice(-4)}`, name: newOrg.name, type: newOrg.type, city: newOrg.city, domain: newOrg.domain, phone: "", listedEmails: [], reviews: 0, status: "unclaimed", owner: null, profile: { sports: newOrg.sports || [], website: newOrg.website || "" }, pendingListing: true };
      d.orgs.push(org);
      log(d, name, "New listing requested", org.id, org.name);
    }
    const check = checkOfficialEmail(email, org);
    const claim = { id: uid("c"), orgId: org.id, kind: newOrg ? "create" : "claim", name, title, email: email.trim().toLowerCase(), phone: phone || "", proofs: proofs || [], staffUrl: staffUrl || "", note: note || "", check, status: "pending", submittedAt: now(), history: [{ at: now(), status: "pending", by: name }] };
    d.claims.unshift(claim);
    log(d, name, "Claim submitted", org.id, `${claim.email} · check: ${check.verdict}`);
    mail(d, { to: claim.email, subject: `We received your claim for ${org.name}`, body: `Hi ${name.split(" ")[0]}, thanks for claiming ${org.name} on Chinstrap. Our team reviews claims within 1–2 business days. If approved, we'll send a secure invite link to this address so you can set your password.`, kind: "claim-received", orgId: org.id });
    return claim;
  });
}

export function withdrawClaim(claimId) {
  mutate((d) => {
    const c = d.claims.find((x) => x.id === claimId);
    if (!c) return;
    c.status = "withdrawn"; c.history.push({ at: now(), status: "withdrawn", by: c.name });
    log(d, c.name, "Claim withdrawn", c.orgId, c.email);
  });
}

export function addClaimLetter(claimId, files) {
  mutate((d) => {
    const c = d.claims.find((x) => x.id === claimId);
    if (!c) return;
    c.proofs = [...c.proofs, ...files]; c.status = "pending"; c.history.push({ at: now(), status: "pending", by: c.name, note: "Authorization letter added" });
    log(d, c.name, "Authorization letter added", c.orgId, files.map((f) => f.name).join(", "));
  });
}

function issueInvite(d, org, email, claimId, reason) {
  d.invites.filter((i) => i.orgId === org.id && !i.usedAt && !i.revokedAt).forEach((i) => (i.revokedAt = now()));
  const token = uid("inv").replace("_", "");
  const created = new Date();
  const inv = { token, orgId: org.id, claimId, email, createdAt: created.toISOString(), expiresAt: new Date(created.getTime() + INVITE_TTL_HOURS * 3600e3).toISOString(), usedAt: null, revokedAt: null };
  d.invites.unshift(inv);
  mail(d, { to: email, subject: `You're approved to manage ${org.name} on Chinstrap`, body: `Your claim for ${org.name} was approved. Use this secure link to set your password and finish setting up the profile. The link works once and expires in ${INVITE_TTL_HOURS} hours.`, kind: "invite", link: `#/invite/${token}`, orgId: org.id });
  log(d, "System", reason || "Invite sent", org.id, `${email} · expires in ${INVITE_TTL_HOURS}h`);
  return inv;
}

export function approveClaim(claimId) {
  return mutate((d) => {
    const c = d.claims.find((x) => x.id === claimId);
    const org = c && getOrg(c.orgId, d);
    if (!c || !org) return null;
    c.status = "approved"; c.decidedAt = now(); c.history.push({ at: now(), status: "approved", by: "Admin" });
    d.claims.filter((x) => x.orgId === org.id && x.id !== c.id && (x.status === "pending" || x.status === "needs-letter")).forEach((x) => { x.status = "rejected"; x.reason = "Another claim for this organization was approved."; x.history.push({ at: now(), status: "rejected", by: "Admin" }); });
    org.status = "invited";
    org.owner = { name: c.name, title: c.title, email: c.email, since: null };
    org.pendingListing = false;
    log(d, "Admin", "Claim approved", org.id, c.email);
    issueInvite(d, org, c.email, c.id);
    // Safety: the organization's office is told a new owner was approved.
    const office = (org.listedEmails || []).find((e) => e !== c.email) || `info@${org.domain}`;
    mail(d, { to: office, subject: `New Chinstrap owner approved for ${org.name}`, body: `${c.name} (${c.title}, ${c.email}) was approved to manage ${org.name} on Chinstrap. If this wasn't authorized, reply to this email or call us and we'll revoke access.`, kind: "office-notice", orgId: org.id });
    log(d, "System", "Office notified", org.id, office);
    return c;
  });
}

export function rejectClaim(claimId, reason) {
  mutate((d) => {
    const c = d.claims.find((x) => x.id === claimId);
    if (!c) return;
    const org = getOrg(c.orgId, d);
    c.status = "rejected"; c.reason = reason; c.decidedAt = now(); c.history.push({ at: now(), status: "rejected", by: "Admin" });
    if (org?.pendingListing && !d.claims.some((x) => x.orgId === org.id && x.status === "pending")) org.status = "unclaimed";
    log(d, "Admin", "Claim rejected", c.orgId, `${c.email} · ${reason}`);
    mail(d, { to: c.email, subject: `Update on your claim for ${org?.name}`, body: `We couldn't approve your claim: ${reason} You can submit a new claim with an official email or an authorization letter.`, kind: "rejection", orgId: c.orgId });
  });
}

export function requestLetter(claimId) {
  mutate((d) => {
    const c = d.claims.find((x) => x.id === claimId);
    if (!c) return;
    const org = getOrg(c.orgId, d);
    c.status = "needs-letter"; c.history.push({ at: now(), status: "needs-letter", by: "Admin" });
    log(d, "Admin", "Authorization letter requested", c.orgId, c.email);
    mail(d, { to: c.email, subject: `One more step for ${org?.name}`, body: `To finish reviewing your claim, please upload an authorization letter on ${org?.name} letterhead confirming your role. Open your claim status page to add it.`, kind: "letter-request", link: `#/organizations/claim?status=${c.id}`, orgId: c.orgId });
  });
}

export function noteCall(claimId, outcome) {
  mutate((d) => {
    const c = d.claims.find((x) => x.id === claimId);
    if (!c) return;
    c.called = { at: now(), outcome };
    log(d, "Admin", "Called the official number", c.orgId, outcome);
  });
}

// ---------------------------------------------------------------- invites (steps 4–5)
export function inviteState(token, d = load()) {
  const inv = d.invites.find((i) => i.token === token);
  if (!inv) return { state: "invalid" };
  if (inv.revokedAt) return { state: "revoked", inv };
  if (inv.usedAt) return { state: "used", inv };
  if (new Date(inv.expiresAt) < new Date()) return { state: "expired", inv };
  return { state: "valid", inv, org: getOrg(inv.orgId, d) };
}

/** Owner set their password (never stored). Invite is consumed. */
export function acceptInvite(token) {
  return mutate((d) => {
    const s = inviteState(token, d);
    if (s.state !== "valid") return null;
    s.inv.usedAt = now();
    log(d, s.org.owner?.name || s.inv.email, "Invite accepted · password set", s.org.id, s.inv.email);
    return s;
  });
}

export function resendInvite(orgId) {
  return mutate((d) => {
    const org = getOrg(orgId, d);
    if (!org?.owner || org.status !== "invited") return null;
    return issueInvite(d, org, org.owner.email, null, "Invite resent");
  });
}

export function expireInvite(token) {
  mutate((d) => {
    const inv = d.invites.find((i) => i.token === token);
    if (!inv) return;
    inv.expiresAt = new Date(Date.now() - 60e3).toISOString();
    log(d, "Simulator", "Invite expired", inv.orgId, inv.email);
  });
}

// ---------------------------------------------------------------- owner onboarding (steps 6–7)
export function saveOrgProfile(orgId, profile, activate) {
  mutate((d) => {
    const org = getOrg(orgId, d);
    if (!org) return;
    org.profile = { ...org.profile, ...profile };
    if (activate && org.status === "invited") {
      org.status = "active";
      org.owner.since = now();
      log(d, org.owner.name, "Onboarding completed · organization active", org.id, "");
    } else log(d, org.owner?.name || "Owner", "Profile updated", org.id, Object.keys(profile).join(", "));
  });
}

// ---------------------------------------------------------------- admin ownership tools
export function setSuspended(orgId, suspended, reason = "") {
  mutate((d) => {
    const org = getOrg(orgId, d);
    if (!org) return;
    org.status = suspended ? "suspended" : org.owner?.since ? "active" : org.owner ? "invited" : "unclaimed";
    log(d, "Admin", suspended ? "Organization suspended" : "Organization reactivated", orgId, reason);
  });
}

export function revokeOwnership(orgId, reason = "") {
  mutate((d) => {
    const org = getOrg(orgId, d);
    if (!org) return;
    const prev = org.owner?.email || "";
    d.invites.filter((i) => i.orgId === orgId && !i.usedAt && !i.revokedAt).forEach((i) => (i.revokedAt = now()));
    org.owner = null; org.status = "unclaimed";
    log(d, "Admin", "Ownership revoked", orgId, `${prev}${reason ? ` · ${reason}` : ""}`);
    if (prev) mail(d, { to: prev, subject: `Your access to ${org.name} was removed`, body: `Your owner access to ${org.name} on Chinstrap was removed by our team. Contact us if you think this is a mistake.`, kind: "revoked", orgId });
  });
}

export function transferOwnership(orgId, { name, title, email }) {
  return mutate((d) => {
    const org = getOrg(orgId, d);
    if (!org) return null;
    const check = checkOfficialEmail(email, org);
    if (check.verdict === "fail") return { error: check.message };
    const prev = org.owner?.email || "none";
    org.owner = { name, title, email: email.trim().toLowerCase(), since: null };
    org.status = "invited";
    log(d, "Admin", "Ownership transferred", orgId, `${prev} → ${org.owner.email}`);
    issueInvite(d, org, org.owner.email, null, "Invite sent (transfer)");
    return { ok: true };
  });
}

export const STATUS_LABEL = { unclaimed: "Unclaimed", invited: "Invited", active: "Active", suspended: "Suspended" };
export const CLAIM_LABEL = { pending: "Pending review", "needs-letter": "Letter requested", approved: "Approved", rejected: "Rejected", withdrawn: "Withdrawn" };
