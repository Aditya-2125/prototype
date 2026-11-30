// Chinstrap admin portal (#/admin/...) for verified organization ownership,
// styled like the live site's /admin (AdminSidebar + VerificationCard) and
// shown under the live header. Simulated: no real auth, emails go to Outbox.
//
//   Overview · Organizations · Organization claims · Invites · Email outbox ·
//   Audit log · Workflow simulator
import "./site-onboarding.css";
import { renderPublic } from "./public.js";
import { getSession, setSession } from "./store.js";
import {
  load, getOrg, resetStore, submitClaim, approveClaim, rejectClaim, requestLetter, noteCall, inviteState,
  resendInvite, expireInvite, setSuspended, revokeOwnership, transferOwnership, saveOrgProfile, checkOfficialEmail,
  STATUS_LABEL, CLAIM_LABEL, INVITE_TTL_HOURS,
} from "../org-store.js";
import { badge, statusTone, claimTone, checkPanel, orgIcon } from "./org-claim.js";
import { esc, icons, toast } from "./ui.js";

const NAV = [
  ["Browse", [["", "Overview", "home"], ["organizations", "Organizations", "building"]]],
  ["Moderation", [["claims", "Organization claims", "badge"]]],
  ["Inbox", [["outbox", "Email outbox", "mail"]]],
  ["Tools", [["invites", "Invites", "link"], ["audit", "Audit log", "list"], ["simulator", "Workflow simulator", "play"]]],
];
const ICON = {
  home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  building: '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
  badge: '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  list: '<path d="M3 12h.01M3 18h.01M3 6h.01M8 12h13M8 18h13M8 6h13"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
};
const ic = (name, size = 16, cls = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${cls}" aria-hidden="true">${ICON[name]}</svg>`;
const ago = (iso) => { if (!iso) return ""; const m = Math.round((Date.now() - new Date(iso)) / 60000); if (m < 1) return "just now"; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 24) return `${h} h ago`; return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }); };
const card = (inner, cls = "") => `<div class="rounded-2xl border border-[#2626271A] bg-white p-4 ${cls}">${inner}</div>`;
const pillBtn = (label, attrs, tone = "neutral") => {
  const t = { approve: "text-white bg-[#10B772] hover:bg-[#0EA968]", reject: "text-[#DE0202] bg-[#DE02020F] hover:bg-[#DE02021A]", neutral: "text-[#262627] bg-[#F4F4F4] hover:bg-[#E8E8E8]", dark: "text-white bg-[#262627] hover:bg-black" }[tone];
  return `<button type="button" ${attrs} class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold ${t} disabled:opacity-50">${label}</button>`;
};
const pageHead = (title, sub) => `<div class="flex flex-col gap-1 mb-5"><h1 class="text-2xl font-bold text-[#262627]">${esc(title)}</h1>${sub ? `<div class="text-sm text-[#262627A3]">${sub}</div>` : ""}</div>`;
const empty = (msg) => `<div class="rounded-2xl border border-dashed border-[#2626271F] bg-white p-12 text-center text-sm text-[#262627A3]">${msg}</div>`;

export async function renderAdmin(root, ctx, section = "") {
  const cleanup = await renderPublic(root, "home", { ...ctx, path: "/admin" }, {
    main: `<div class="admin-wrap mx-auto px-4 sm:px-6 py-8 flex gap-8" style="max-width:1400px"><aside class="w-60 shrink-0 hidden md:block" data-admin-nav></aside><main class="flex-1 min-w-0" data-admin-main></main></div>`,
  });
  const nav = root.querySelector("[data-admin-nav]");
  const main = root.querySelector("[data-admin-main]");
  const ui = { filter: "all", q: "", claimTab: "open", openMail: null, transfer: ctx.query.get("transfer"), rejecting: null, simOrg: "temple-university" };

  const drawNav = () => {
    const d = load();
    const openClaims = d.claims.filter((c) => c.status === "pending" || c.status === "needs-letter").length;
    nav.innerHTML = `<div class="sticky top-24 flex flex-col gap-1 rounded-2xl border border-[#2626271A] bg-white p-2 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"><div class="flex items-center gap-2 px-3 pt-3 pb-2"><div class="w-8 h-8 rounded-xl bg-linear-to-br from-[#10B772] to-[#0EA968] flex items-center justify-center shadow-sm text-white">${ic("shield", 16)}</div><div class="flex flex-col leading-tight"><span class="text-[11px] uppercase tracking-wider font-bold text-[#262627A3]">Platform</span><span class="text-sm font-bold text-[#262627]">Admin Portal</span></div></div>${NAV.map(([group, items]) => `<div class="h-px bg-[#2626271A] mx-2 my-1"></div><div class="px-3 pt-2 pb-1 text-[10px] uppercase tracking-wider font-bold text-[#262627A3]">${group}</div>${items.map(([slug, label, icon]) => { const active = section === slug; return `<a href="#/admin${slug ? `/${slug}` : ""}" class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${active ? "bg-[#10B7721A] text-[#0E8C53]" : "text-[#262627] hover:bg-[#F4F4F4]"}">${ic(icon, 16)}<span class="flex-1">${label}</span>${slug === "claims" && openClaims ? `<span class="min-w-5 h-5 px-1.5 rounded-full bg-[#10B772] text-white text-[11px] font-bold flex items-center justify-center">${openClaims}</span>` : ""}</a>`; }).join("")}`).join("")}</div>`;
    // Small-screen section switcher (the sidebar is desktop-only, like the live portal)
    const mobile = `<div class="md:hidden mb-4 flex gap-2 overflow-x-auto pb-1">${NAV.flatMap(([, items]) => items).map(([slug, label]) => `<a href="#/admin${slug ? `/${slug}` : ""}" class="shrink-0 rounded-full px-3 py-1.5 text-sm ${section === slug ? "bg-[#10B772] text-white" : "bg-white border border-[#2626271A]"}">${label}</a>`).join("")}</div>`;
    return mobile;
  };

  // ---------------------------------------------------------------- sections
  const overview = (d) => {
    const count = (s) => d.orgs.filter((o) => o.status === s && !o.pendingListing).length;
    const open = d.claims.filter((c) => c.status === "pending" || c.status === "needs-letter");
    const stat = (label, n, href, tone) => `<a href="#/admin/${href}" class="rounded-2xl border border-[#2626271A] bg-white p-4 hover:shadow-md transition-shadow"><div class="text-xs uppercase tracking-wider font-bold text-[#262627A3]">${label}</div><div class="mt-1 text-3xl font-bold ${tone}">${n}</div></a>`;
    return `${pageHead("Overview", "Verified organization ownership: one owner per organization, linked to its official email.")}<div class="grid grid-cols-2 lg:grid-cols-5 gap-3">${stat("Claims to review", open.length, "claims", "text-[#B7791F]")}${stat("Unclaimed", count("unclaimed"), "organizations", "text-[#262627]")}${stat("Invited", count("invited"), "organizations", "text-blue-600")}${stat("Active", count("active"), "organizations", "text-[#0E8C53]")}${stat("Suspended", count("suspended"), "organizations", "text-[#DE0202]")}</div><div class="mt-5 grid gap-4 lg:grid-cols-2">${card(`<div class="flex items-center justify-between mb-3"><span class="font-bold">Claims waiting</span><a href="#/admin/claims" class="text-sm font-semibold text-[#10B772]">Open queue</a></div>${open.length ? open.slice(0, 4).map((c) => `<div class="flex items-center justify-between gap-3 py-2 border-t border-[#2626271A]"><div class="min-w-0"><div class="text-sm font-semibold truncate">${esc(getOrg(c.orgId, d)?.name)}</div><div class="text-xs text-[#262627A3] truncate">${esc(c.email)} · ${ago(c.submittedAt)}</div></div>${badge(CLAIM_LABEL[c.status], claimTone[c.status])}</div>`).join("") : `<div class="text-sm text-[#262627A3]">Nothing pending review. 🎉</div>`}`)}${card(`<div class="flex items-center justify-between mb-3"><span class="font-bold">Recent activity</span><a href="#/admin/audit" class="text-sm font-semibold text-[#10B772]">Audit log</a></div>${d.audit.slice(0, 6).map((a) => `<div class="py-2 border-t border-[#2626271A] text-sm"><span class="font-semibold">${esc(a.action)}</span> <span class="text-[#262627A3]">· ${esc(getOrg(a.orgId, d)?.name || "")} · ${ago(a.at)}</span></div>`).join("")}`)}</div>`;
  };

  const claimsView = (d) => {
    const open = d.claims.filter((c) => c.status === "pending" || c.status === "needs-letter");
    const decided = d.claims.filter((c) => !["pending", "needs-letter"].includes(c.status));
    const rows = ui.claimTab === "open" ? open : decided;
    const tabs = `<div class="flex gap-2 mb-4">${[["open", `To review (${open.length})`], ["decided", `Decided (${decided.length})`]].map(([k, l]) => `<button type="button" data-claimtab="${k}" class="px-4 py-2 rounded-full text-sm font-semibold ${ui.claimTab === k ? "bg-[#262627] text-white" : "bg-white border border-[#2626271A] text-[#262627]"}">${l}</button>`).join("")}</div>`;
    const reasons = ["The email isn't on the organization's official domain.", "We couldn't confirm the email belongs to an office or staff member.", "The authorization letter couldn't be verified.", "The organization's office didn't confirm this request.", "Another person already manages this organization."];
    const one = (c) => {
      const o = getOrg(c.orgId, d);
      const isOpen = c.status === "pending" || c.status === "needs-letter";
      const rejecting = ui.rejecting === c.id;
      return `<div class="rounded-2xl border border-[#2626271A] bg-white p-4 flex flex-col gap-3"><div class="flex items-start justify-between gap-4 max-md:flex-col"><div class="flex items-center gap-3 min-w-0">${orgIcon("w-11 h-11")}<div class="min-w-0"><div class="flex flex-wrap items-center gap-2"><span class="font-bold text-[#262627]">${esc(o?.name)}</span>${c.kind === "create" ? '<span class="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-600">New listing</span>' : ""}${badge(CLAIM_LABEL[c.status], claimTone[c.status])}</div><span class="text-sm text-[#262627A3]">${esc(c.name)} · ${esc(c.title)} · submitted ${ago(c.submittedAt)}</span></div></div>${isOpen ? `<div class="flex flex-wrap items-center gap-2 shrink-0">${pillBtn(`${icons.x(16)} Reject`, `data-reject="${c.id}"`, "reject")}${c.status === "pending" ? pillBtn("Request letter", `data-letter="${c.id}"`) : ""}${pillBtn(`${icons.check(16)} Approve`, `data-approve="${c.id}"`, "approve")}</div>` : ""}</div><div class="grid gap-3 lg:grid-cols-2">${checkPanel(c.check, { compact: true })}<div class="flex flex-col gap-2 text-sm"><span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F4F4F4] text-[#262627] w-fit">${ic("mail", 14)} ${esc(c.email)}</span><span class="text-[#262627A3]">Official domain: <strong class="text-[#262627]">${esc(o?.domain || "—")}</strong></span><span class="text-[#262627A3]">Emails on website: ${o?.listedEmails?.length ? o.listedEmails.map(esc).join(", ") : "none on file"}</span><span class="text-[#262627A3]">Office phone: <strong class="text-[#262627]">${esc(o?.phone || "—")}</strong>${c.called ? ` · called ${ago(c.called.at)}: ${esc(c.called.outcome)}` : isOpen && o?.phone ? ` · <button type="button" data-call="${c.id}" class="font-semibold text-[#10B772] hover:underline">Log call: confirmed</button> / <button type="button" data-call-no="${c.id}" class="font-semibold text-[#DE0202] hover:underline">not confirmed</button>` : ""}</span></div></div><div class="flex flex-wrap items-center gap-2 text-sm">${c.proofs.length ? c.proofs.map((f) => `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F4F4F4] text-[#262627]">📎 ${esc(f.name)}</span>`).join("") : '<span class="px-3 py-1 rounded-lg bg-[#F4F4F4] text-[#262627A3]">No documents</span>'}${c.staffUrl ? `<span class="px-3 py-1 rounded-lg bg-[#F4F4F4] text-[#262627A3]">Staff page: ${esc(c.staffUrl)}</span>` : ""}${c.phone ? `<span class="px-3 py-1 rounded-lg bg-[#F4F4F4] text-[#262627A3]">Claimant phone: ${esc(c.phone)}</span>` : ""}</div>${c.note ? `<div class="text-sm text-[#262627A3] bg-[#FAFAFA] rounded-lg px-3 py-2">${esc(c.note)}</div>` : ""}${c.reason ? `<div class="text-sm text-[#DE0202] bg-[#DE02020F] rounded-lg px-3 py-2">Rejected: ${esc(c.reason)}</div>` : ""}${rejecting ? `<div class="flex flex-col gap-2 rounded-xl border border-[#DE020233] bg-[#DE020208] p-3"><span class="text-sm font-semibold">Why are you rejecting this claim? The claimant sees this reason.</span>${reasons.map((r, i) => `<label class="flex items-start gap-2 text-sm"><input type="radio" name="reason-${c.id}" value="${i}" ${i === 0 ? "checked" : ""} style="accent-color:#DE0202;margin-top:3px"> ${esc(r)}</label>`).join("")}<div class="flex gap-2">${pillBtn("Cancel", 'data-reject-cancel="1"')}${pillBtn("Reject claim", `data-reject-confirm="${c.id}"`, "reject")}</div></div>` : ""}</div>`;
    };
    return `${pageHead("Organization claims", "Approving a claim sends a one-time invite to the claimant's official email and notifies the organization's office.")}${tabs}${rows.length ? `<div class="flex flex-col gap-3">${rows.map(one).join("")}</div>` : empty(ui.claimTab === "open" ? "Nothing pending review. 🎉" : "No decided claims yet.")}`;
  };

  const orgsView = (d) => {
    const q = ui.q.trim().toLowerCase();
    const list = d.orgs.filter((o) => !o.pendingListing && (ui.filter === "all" || o.status === ui.filter) && (!q || `${o.name} ${o.city} ${o.owner?.email || ""}`.toLowerCase().includes(q)));
    const chips = ["all", "unclaimed", "invited", "active", "suspended"].map((s) => `<button type="button" data-filter="${s}" class="px-3 py-1.5 rounded-full text-sm font-semibold ${ui.filter === s ? "bg-[#262627] text-white" : "bg-white border border-[#2626271A]"}">${s === "all" ? "All" : STATUS_LABEL[s]} <span class="opacity-60">${s === "all" ? d.orgs.filter((o) => !o.pendingListing).length : d.orgs.filter((o) => o.status === s && !o.pendingListing).length}</span></button>`).join("");
    const actions = (o) => {
      const a = [];
      if (o.status === "invited") a.push(pillBtn("Resend invite", `data-resend="${o.id}"`));
      if (o.status === "active" || o.status === "invited") a.push(pillBtn("Suspend", `data-suspend="${o.id}"`, "reject"));
      if (o.status === "suspended") a.push(pillBtn("Reactivate", `data-reactivate="${o.id}"`, "approve"));
      if (o.owner) a.push(pillBtn("Transfer", `data-transfer="${o.id}"`), pillBtn("Revoke", `data-revoke="${o.id}"`, "reject"));
      return a.join("");
    };
    const transferForm = (o) => `<div class="site-ob mt-3 grid gap-3 rounded-xl border border-[#2626271A] bg-[#FAFAFA] p-3 sm:grid-cols-3"><input type="text" name="t-name" placeholder="New owner's name"><input type="text" name="t-title" placeholder="Title (e.g. Registrar)"><input type="email" name="t-email" placeholder="registrar@${esc(o.domain)}"><div class="sm:col-span-3 flex flex-wrap items-center gap-2"><span class="text-xs text-[#262627A3] flex-1">The current owner loses access. A new one-time invite goes to the new official email.</span>${pillBtn("Cancel", 'data-transfer-cancel="1"')}${pillBtn("Send invite", `data-transfer-confirm="${o.id}"`, "dark")}</div></div>`;
    return `${pageHead("Organizations", "Every organization was uploaded by Chinstrap. Status shows whether it has a verified owner.")}<div class="site-ob mb-3"><input type="text" data-orgq placeholder="Search organizations or owner emails" value="${esc(ui.q)}"></div><div class="flex flex-wrap gap-2 mb-4">${chips}</div>${list.length ? `<div class="flex flex-col gap-3">${list.map((o) => `<div class="rounded-2xl border border-[#2626271A] bg-white p-4"><div class="flex items-start justify-between gap-4 max-md:flex-col"><div class="flex items-center gap-3 min-w-0">${orgIcon("w-11 h-11")}<div class="min-w-0"><div class="flex flex-wrap items-center gap-2"><span class="font-bold text-[#262627]">${esc(o.name)}</span>${badge(STATUS_LABEL[o.status], statusTone[o.status])}</div><div class="text-sm text-[#262627A3]">${esc(o.type)} · ${esc(o.city)} · ${esc(o.domain)}</div><div class="text-sm ${o.owner ? "text-[#262627]" : "text-[#262627A3]"}">${o.owner ? `Owner: ${esc(o.owner.name)} · ${esc(o.owner.title)} · ${esc(o.owner.email)}${o.owner.since ? ` · since ${new Date(o.owner.since).toLocaleDateString()}` : " · invite pending"}` : "No owner yet"}</div></div></div><div class="flex flex-wrap gap-2 shrink-0">${actions(o)}</div></div>${ui.transfer === o.id ? transferForm(o) : ""}</div>`).join("")}</div>` : empty("No organizations match.")}`;
  };

  const invitesView = (d) => {
    const label = { valid: ["Waiting", "blue"], used: ["Used", "green"], expired: ["Expired", "red"], revoked: ["Replaced", "zinc"] };
    return `${pageHead("Invites", `Invite links work once and expire after ${INVITE_TTL_HOURS} hours. The admin never sees or sets the owner's password.`)}${d.invites.length ? `<div class="flex flex-col gap-3">${d.invites.map((i) => { const s = inviteState(i.token, d).state; const o = getOrg(i.orgId, d); return card(`<div class="flex items-center justify-between gap-4 max-md:flex-col max-md:items-start"><div class="min-w-0"><div class="flex flex-wrap items-center gap-2"><span class="font-bold">${esc(o?.name)}</span>${badge(label[s][0], label[s][1])}</div><div class="text-sm text-[#262627A3]">${esc(i.email)} · sent ${ago(i.createdAt)} · ${s === "used" ? `used ${ago(i.usedAt)}` : s === "valid" ? `expires ${new Date(i.expiresAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : ""}</div></div><div class="flex flex-wrap gap-2">${s === "valid" ? pillBtn("Expire now", `data-expire="${i.token}"`) : ""}${(s === "expired" || s === "valid") && o?.status === "invited" ? pillBtn("Resend", `data-resend="${o.id}"`, "dark") : ""}</div></div>`); }).join("")}</div>` : empty("No invites sent yet. Approve a claim to send one.")}`;
  };

  const outboxView = (d) => `${pageHead("Email outbox", "Every email the system sends, in one place. Open an invite to continue the flow as the owner.")}${d.outbox.length ? `<div class="flex flex-col gap-2">${d.outbox.map((m) => { const open = ui.openMail === m.id; const kind = { invite: ["Invite", "blue"], "office-notice": ["Office notice", "green"], "claim-received": ["Claim received", "zinc"], rejection: ["Rejected", "red"], "letter-request": ["Letter request", "amber"], revoked: ["Access removed", "red"] }[m.kind] || ["Email", "zinc"]; return `<div class="rounded-2xl border border-[#2626271A] bg-white"><button type="button" data-mail="${m.id}" class="w-full flex items-center gap-3 p-4 text-left"><span class="text-[#262627A3]">${ic("mail", 18)}</span><span class="min-w-0 flex-1"><span class="block text-sm font-semibold truncate">${esc(m.subject)}</span><span class="block text-xs text-[#262627A3] truncate">To ${esc(m.to)} · ${ago(m.at)}</span></span>${badge(kind[0], kind[1])}</button>${open ? `<div class="border-t border-[#2626271A] p-4 flex flex-col gap-3"><div class="text-sm text-[#262627]">${esc(m.body)}</div>${m.link ? `<a href="${esc(m.link)}" class="w-fit inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold text-black bg-[image:var(--primary-gradient)]">${m.kind === "invite" ? "Set your password" : "Open claim"} →</a><span class="text-xs text-[#262627A3] break-all">Link: ${esc(location.origin + location.pathname + m.link)}</span>` : ""}</div>` : ""}</div>`; }).join("")}</div>` : empty("No emails yet.")}`;

  const auditView = (d) => `${pageHead("Audit log", "Who did what, and when. Kept for every claim, invite and ownership change.")}<div class="rounded-2xl border border-[#2626271A] bg-white overflow-hidden">${d.audit.length ? d.audit.map((a) => `<div class="grid gap-1 px-4 py-3 border-b border-[#2626271A] text-sm sm:grid-cols-[130px_120px_1fr]"><span class="text-[#262627A3]">${new Date(a.at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span><span class="font-semibold">${esc(a.actor)}</span><span><span class="font-semibold">${esc(a.action)}</span> <span class="text-[#262627A3]">· ${esc(getOrg(a.orgId, d)?.name || "")}${a.detail ? ` · ${esc(a.detail)}` : ""}</span></span></div>`).join("") : `<div class="p-6 text-sm text-[#262627A3]">No activity yet.</div>`}</div>`;

  // ---------------------------------------------------------------- simulator
  const simulatorView = (d) => {
    const o = getOrg(ui.simOrg, d) || d.orgs[0];
    const claims = d.claims.filter((c) => c.orgId === o.id);
    const c = claims.find((x) => ["pending", "needs-letter"].includes(x.status)) || claims[0];
    const inv = d.invites.find((i) => i.orgId === o.id && !i.revokedAt);
    const invS = inv ? inviteState(inv.token, d).state : null;
    const office = o.listedEmails?.[0] || `admissions@${o.domain}`;
    const presets = [
      [office, "Office email listed on website", "strong"],
      [`registrar@${o.domain}`, "Office prefix, not listed", "ok"],
      [`j.smith@${o.domain}`, "Personal staff address", "letter"],
      ["coach.smith@gmail.com", "Gmail (rejected)", "fail"],
      [`2023045112@students.${o.domain}`, "Student address (rejected)", "fail"],
    ];
    const step = (n, title, state, body) => { const tone = { done: "bg-[#10B772] text-white", current: "bg-[image:var(--primary-gradient)] text-black", todo: "bg-[#F4F4F4] text-[#262627A3]" }[state]; return `<li class="rounded-2xl border ${state === "current" ? "border-[#10B772]" : "border-[#2626271A]"} bg-white p-4 flex gap-4"><span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${tone}">${state === "done" ? icons.check(16) : n}</span><div class="min-w-0 flex-1 flex flex-col gap-2"><span class="font-bold text-[#262627]">${title}</span>${body}</div></li>`; };
    const s1 = c ? "done" : "current";
    const approved = c?.status === "approved";
    const s3 = !c ? "todo" : approved || c.status === "rejected" ? "done" : "current";
    const s4 = approved && inv ? "done" : approved ? "current" : "todo";
    const used = invS === "used";
    const s5 = used ? "done" : s4 === "done" ? "current" : "todo";
    const s6 = o.status === "active" ? "done" : used ? "current" : "todo";
    const tryEmail = ui.simEmail ? checkOfficialEmail(ui.simEmail, o) : null;
    return `${pageHead("Workflow simulator", "Walk one organization through the ownership plan. Each step uses the same screens and data as the real flow.")}<div class="site-ob flex flex-wrap items-end gap-3 mb-4"><div class="ob-field" style="min-width:280px;flex:1"><label for="sim-org">Organization</label><select id="sim-org" data-simorg>${d.orgs.filter((x) => !x.pendingListing).map((x) => `<option value="${x.id}" ${x.id === o.id ? "selected" : ""}>${esc(x.name)} — ${STATUS_LABEL[x.status]}</option>`).join("")}</select></div>${pillBtn("Reset demo data", "data-reset", "reject")}</div><div class="flex flex-wrap items-center gap-2 mb-4 text-sm"><span class="text-[#262627A3]">Status:</span>${["unclaimed", "invited", "active"].map((s, i) => `${i ? '<span class="text-[#262627A3]">→</span>' : ""}<span class="px-3 py-1 rounded-full ${o.status === s ? "bg-[#262627] text-white font-semibold" : "bg-white border border-[#2626271A] text-[#262627A3]"}">${STATUS_LABEL[s]}</span>`).join("")}<span class="text-[#262627A3]">(or</span><span class="px-3 py-1 rounded-full ${o.status === "suspended" ? "bg-[#DE0202] text-white font-semibold" : "bg-white border border-[#2626271A] text-[#262627A3]"}">Suspended</span><span class="text-[#262627A3]">)</span></div><ol class="flex flex-col gap-3">
      ${step(1, "Contact submits a claim with official email and proof", s1, c ? `<div class="text-sm text-[#262627A3]">${esc(c.name)} · ${esc(c.email)} · ${badge(CLAIM_LABEL[c.status], claimTone[c.status])}</div><div class="flex flex-wrap gap-2"><a href="#/organizations/claim?status=${c.id}" class="text-sm font-semibold text-[#10B772] hover:underline">Claimant's status page</a></div>` : `<div class="text-sm text-[#262627A3]">Use the real form, or submit a sample claim with one of these emails:</div><div class="flex flex-wrap gap-2">${o.status === "unclaimed" ? `<a href="#/organizations/claim?org=${o.id}" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold text-black bg-[image:var(--primary-gradient)]">Open claim form</a>${presets.filter((p) => p[2] !== "fail").map(([e, l]) => pillBtn(esc(l), `data-sample="${esc(e)}"`)).join("")}` : `<span class="text-sm text-[#262627A3]">This organization isn't unclaimed. Pick another, or revoke ownership in Organizations.</span>`}</div>`)}
      ${step(2, "System checks the email's domain", c ? "done" : "todo", `${c ? checkPanel(c.check, { compact: true }) : ""}<div class="flex flex-wrap gap-2 items-center"><span class="text-xs text-[#262627A3]">Try the checker:</span>${presets.map(([e, l]) => `<button type="button" data-try="${esc(e)}" class="px-3 py-1 rounded-full text-xs border border-[#2626271A] hover:bg-[#F4F4F4]">${esc(l)}</button>`).join("")}</div>${tryEmail ? `<div class="text-xs text-[#262627A3]">${esc(ui.simEmail)}</div>${checkPanel(tryEmail, { compact: true })}` : ""}`)}
      ${step(3, "Admin reviews the claim and approves or rejects it", s3, c && ["pending", "needs-letter"].includes(c.status) ? `<div class="flex flex-wrap gap-2">${pillBtn(`${icons.check(16)} Approve`, `data-approve="${c.id}"`, "approve")}${c.status === "pending" ? pillBtn("Request letter", `data-letter="${c.id}"`) : ""}${pillBtn(`${icons.x(16)} Reject`, `data-reject-quick="${c.id}"`, "reject")}<a href="#/admin/claims" class="self-center text-sm font-semibold text-[#10B772] hover:underline">Open in claims queue</a></div>` : c ? `<div class="text-sm text-[#262627A3]">${approved ? "Approved." : esc(`Rejected: ${c.reason || ""}`)}</div>` : "")}
      ${step(4, "Invite link goes to the official email (single use, expires)", s4, inv ? `<div class="text-sm text-[#262627A3]">To ${esc(inv.email)} · ${{ valid: "waiting", used: "used", expired: "expired", revoked: "replaced" }[invS]}</div><div class="flex flex-wrap gap-2">${invS === "valid" ? `<a href="#/invite/${inv.token}" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold text-black bg-[image:var(--primary-gradient)]">Open invite as the owner →</a>${pillBtn("Expire link", `data-expire="${inv.token}"`)}` : ""}${(invS === "expired" || invS === "used") ? `<a href="#/invite/${inv.token}" class="text-sm font-semibold text-[#10B772] hover:underline self-center">Try the ${invS} link</a>` : ""}${o.status === "invited" && invS !== "used" ? pillBtn("Resend invite", `data-resend="${o.id}"`, "dark") : ""}<a href="#/admin/outbox" class="self-center text-sm font-semibold text-[#10B772] hover:underline">Email outbox</a></div>${approved ? `<div class="text-xs text-[#262627A3]">The office at ${esc(office)} was emailed about the new owner.</div>` : ""}` : "")}
      ${step(5, "Owner sets their own password", s5, used ? `<div class="text-sm text-[#262627A3]">Password set ${ago(inv.usedAt)}. Not stored or visible to admins.</div>` : "")}
      ${step(6, "Owner completes onboarding and updates the organization's data", s6, used && o.status === "invited" ? `<div class="flex flex-wrap gap-2">${getSession().email === o.owner?.email ? `<a href="#/organizations/onboarding" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold text-black bg-[image:var(--primary-gradient)]">Open owner onboarding →</a>` : ""}${pillBtn("Auto-complete onboarding", `data-autocomplete="${o.id}"`)}</div>` : o.status === "active" ? `<div class="text-sm text-[#262627A3]">Profile updated by ${esc(o.owner?.name || "")}.</div>` : "")}
      ${step(7, "The organization becomes active", o.status === "active" ? "done" : s6 === "current" ? "todo" : "todo", o.status === "active" || o.status === "suspended" ? `<div class="flex flex-wrap gap-2">${o.status === "active" ? pillBtn("Suspend", `data-suspend="${o.id}"`, "reject") : pillBtn("Reactivate", `data-reactivate="${o.id}"`, "approve")}${pillBtn("Transfer", `data-transfer-go="${o.id}"`)}${pillBtn("Revoke ownership", `data-revoke="${o.id}"`, "reject")}${getSession().email === o.owner?.email ? `<a href="#/organizations/manage" class="self-center text-sm font-semibold text-[#10B772] hover:underline">Owner's view</a>` : ""}</div>` : "")}
    </ol>`;
  };

  // ---------------------------------------------------------------- draw + wire
  const draw = () => {
    const d = load();
    const mobile = drawNav();
    const view = { "": overview, organizations: orgsView, claims: claimsView, invites: invitesView, outbox: outboxView, audit: auditView, simulator: simulatorView }[section] || overview;
    main.innerHTML = mobile + view(d);
    wire();
  };

  const wire = () => {
    const on = (attr, fn) => main.querySelectorAll(`[${attr}]`).forEach((b) => b.addEventListener("click", (e) => fn(b.getAttribute(attr), b, e)));
    on("data-claimtab", (k) => { ui.claimTab = k; draw(); });
    on("data-approve", (id) => { approveClaim(id); toast.success("Approved. Invite sent to the official email and the office was notified."); });
    on("data-letter", (id) => { requestLetter(id); toast.info("Authorization letter requested."); });
    on("data-reject", (id) => { ui.rejecting = id; draw(); });
    on("data-reject-cancel", () => { ui.rejecting = null; draw(); });
    on("data-reject-confirm", (id) => {
      const i = +(main.querySelector(`[name="reason-${id}"]:checked`)?.value || 0);
      const reason = main.querySelectorAll(`[name="reason-${id}"]`)[i].parentElement.textContent.trim();
      ui.rejecting = null; rejectClaim(id, reason); toast.success("Claim rejected. The claimant was emailed.");
    });
    on("data-reject-quick", (id) => { rejectClaim(id, "We couldn't confirm the email belongs to an office or staff member."); toast.success("Claim rejected."); });
    on("data-call", (id) => { noteCall(id, "Office confirmed the claimant"); toast.success("Call logged."); });
    on("data-call-no", (id) => { noteCall(id, "Office could not confirm"); toast.info("Call logged."); });
    on("data-filter", (f) => { ui.filter = f; draw(); });
    on("data-resend", (id) => { resendInvite(id); toast.success("New invite sent. The old link no longer works."); });
    on("data-suspend", (id) => { setSuspended(id, true, "Suspended from admin portal"); toast.success("Organization suspended."); });
    on("data-reactivate", (id) => { setSuspended(id, false); toast.success("Organization reactivated."); });
    on("data-revoke", (id) => { if (!confirm("Revoke ownership? The owner loses access and the organization becomes unclaimed.")) return; revokeOwnership(id, "Revoked from admin portal"); toast.success("Ownership revoked."); });
    on("data-transfer", (id) => { ui.transfer = id; draw(); });
    on("data-transfer-go", (id) => ctx.navigate(`/admin/organizations?transfer=${id}`));
    on("data-transfer-cancel", () => { ui.transfer = null; draw(); });
    on("data-transfer-confirm", (id, b) => {
      const box = b.closest(".site-ob");
      const val = (n) => box.querySelector(`[name=${n}]`).value.trim();
      if (!val("t-name") || !val("t-title") || !val("t-email")) return toast.error("Enter the new owner's name, title and official email.");
      const r = transferOwnership(id, { name: val("t-name"), title: val("t-title"), email: val("t-email") });
      if (r?.error) return toast.error(r.error);
      ui.transfer = null; toast.success("Ownership transferred. Invite sent to the new owner.");
    });
    on("data-expire", (t) => { expireInvite(t); toast.info("Invite link expired."); });
    on("data-mail", (id) => { ui.openMail = ui.openMail === id ? null : id; draw(); });
    on("data-reset", () => { if (!confirm("Reset all organizations, claims, invites, emails and the audit log?")) return; resetStore(); setSession({ orgClaims: [] }); toast.success("Demo data reset."); });
    on("data-try", (e) => { ui.simEmail = e; draw(); });
    on("data-sample", (email) => {
      const o = getOrg(ui.simOrg);
      submitClaim({ orgId: o.id, name: "Jordan Avery", title: email.startsWith("registrar") ? "Registrar" : email.startsWith("j.") ? "Head Coach" : "Admissions Office", email, phone: "", proofs: email.startsWith("j.") ? [{ name: "authorization-letter.pdf", size: 120000, type: "application/pdf" }] : [], staffUrl: "", note: "" });
      toast.success("Sample claim submitted.");
    });
    on("data-autocomplete", (id) => { const o = getOrg(id); saveOrgProfile(id, { displayName: o.name, type: o.type, location: o.city, phone: o.phone, sports: ["Basketball", "Soccer"], about: `${o.name} competes across varsity and junior varsity programs with a focus on student-athlete development.` }, true); toast.success("Onboarding completed. Organization is active."); });
    main.querySelector("[data-simorg]")?.addEventListener("change", (e) => { ui.simOrg = e.target.value; ui.simEmail = ""; draw(); });
    const oq = main.querySelector("[data-orgq]");
    oq?.addEventListener("input", () => { ui.q = oq.value; draw(); const again = main.querySelector("[data-orgq]"); again.focus(); again.setSelectionRange(again.value.length, again.value.length); });
  };

  const onChange = () => draw();
  window.addEventListener("orgstore:change", onChange);
  draw();
  return () => { window.removeEventListener("orgstore:change", onChange); if (typeof cleanup === "function") cleanup(); };
}
