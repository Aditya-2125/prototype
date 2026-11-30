// Owner side of verified organization ownership (steps 4–7):
//   #/invite/<token>            single-use, expiring invite → owner sets password
//   #/organizations/onboarding  owner completes the organization's data → Active
//   #/organizations/manage      owner's view of their organization
import "./site-onboarding.css";
import { locations, sports } from "../onboarding.js";
import { renderPublic } from "./public.js";
import { getSession, setSession, resetSession } from "./store.js";
import { load, getOrg, inviteState, acceptInvite, saveOrgProfile, orgOwnedBy, STATUS_LABEL } from "../org-store.js";
import { orgIcon, badge, statusTone } from "./org-claim.js";
import { PASSWORD_RULES } from "./auth.js";
import { esc, icons, input, primaryButton, outlineButton, toast, sleep, authShell, cardBody, bindReveal, asset } from "./ui.js";

// ---------------------------------------------------------------- invite
export function renderInvite(root, ctx, token) {
  const s = inviteState(token);
  root.innerHTML = authShell("");
  const card = root.querySelector("#auth-card");
  if (s.state !== "valid") {
    const copy = {
      used: ["This invite link was already used", "Each invite works once. If you already set your password, log in with your official email."],
      expired: ["This invite link has expired", "Invite links expire after 72 hours for security. Ask the Chinstrap team to send a new one."],
      revoked: ["This invite link is no longer valid", "A newer invite was sent, or access was changed by the Chinstrap team."],
      invalid: ["This invite link isn't valid", "Check that you opened the full link from your email."],
    }[s.state];
    card.innerHTML = cardBody(`<div class="flex flex-col items-center gap-4 text-center"><img src="${asset("/auth/lock.png")}" alt="" width="200" class="h-auto max-w-[150px]"><h2 class="text-xl sm:text-2xl font-bold">${copy[0]}</h2><div class="text-sm text-zinc-500">${copy[1]}</div>${primaryButton(s.state === "used" ? "Go to login" : "Contact Chinstrap", { type: "button", action: "go" })}</div>`);
    card.querySelector("[data-action=go]").onclick = () => ctx.navigate(s.state === "used" ? "/login" : "/contact");
    return;
  }
  const org = s.org;
  const st = { name: org.owner?.name || "", password: "", confirm: "", errors: {}, loading: false };
  const rules = () => `<ul class="flex flex-col gap-1" data-rules aria-label="Password requirements">${PASSWORD_RULES.map((r) => { const met = r.test(st.password); return `<li class="flex items-center gap-2 text-xs ${met ? "text-[#10B772]" : "text-zinc-400"}">${met ? icons.checkCircle(14, "") : '<span class="inline-block w-3.5 h-3.5 rounded-full border border-zinc-300"></span>'}<span>${esc(r.label)}</span></li>`; }).join("")}</ul>`;
  const hoursLeft = Math.max(1, Math.round((new Date(s.inv.expiresAt) - new Date()) / 3600e3));
  const draw = () => {
    card.innerHTML = cardBody(`<form class="flex flex-col gap-3 sm:gap-4 xl:gap-6" novalidate><div class="flex items-center gap-3">${orgIcon("h-12 w-12")}<div class="flex flex-col"><span class="text-xs font-bold uppercase tracking-wider text-[#10B772]">You're approved</span><span class="font-semibold">${esc(org.name)}</span></div></div><h2 class="text-xl sm:text-2xl font-bold">Set up your owner account</h2><div class="text-sm text-zinc-500">Create a password for your official email. Only you will know it. This link works once and expires in ${hoursLeft} hour${hoursLeft === 1 ? "" : "s"}.</div>${input({ name: "email", label: "Official email", value: s.inv.email, disabled: true })}${input({ name: "name", label: "Full name", value: st.name, required: true, error: st.errors.name })}<div class="flex flex-col gap-2">${input({ name: "password", type: "password", label: "Create a password", placeholder: "Enter a strong password", value: st.password, required: true, error: st.errors.password })}${rules()}</div>${input({ name: "confirm", type: "password", label: "Confirm password", placeholder: "Re-enter your password", value: st.confirm, required: true, error: st.errors.confirm })}${primaryButton("Set password", { loading: st.loading })}</form>`);
    bindReveal(card);
    const f = card.querySelector("form");
    f.elements.name.addEventListener("input", (e) => (st.name = e.target.value));
    f.elements.password.addEventListener("input", (e) => { st.password = e.target.value; card.querySelector("[data-rules]").outerHTML = rules(); });
    f.elements.confirm.addEventListener("input", (e) => (st.confirm = e.target.value));
    f.onsubmit = async (e) => {
      e.preventDefault();
      const er = {};
      const missing = PASSWORD_RULES.filter((r) => !r.test(st.password));
      if (st.name.trim().length < 2) er.name = "Enter your full name.";
      if (!st.password) er.password = "Password is required";
      else if (missing.length) er.password = `Password needs ${missing.map((r) => r.label.replace(/ \(.*\)$/, "").toLowerCase()).join(", ")}.`;
      if (!st.confirm) er.confirm = "Please confirm your password";
      else if (st.password && st.password !== st.confirm) er.confirm = "Passwords do not match";
      st.errors = er;
      if (Object.keys(er).length) return draw();
      st.loading = true; draw(); await sleep(700);
      st.password = st.confirm = ""; // never stored, never shown to anyone
      if (!acceptInvite(token)) { toast.error("This invite is no longer valid."); return renderInvite(root, ctx, token); }
      setSession({ ...resetSession(), role: "organization", fullName: st.name.trim(), email: s.inv.email, verified: true, passwordSet: true, signupCompleted: true, loggedIn: true, ownerOrgId: org.id });
      toast.success("Password set. Let's finish your organization's profile.");
      ctx.navigate("/organizations/onboarding", { replace: true });
    };
  };
  draw();
}

// ---------------------------------------------------------------- shared
function ownerOrg(ctx) {
  const s = getSession();
  const org = s.loggedIn ? orgOwnedBy(s.email) : null;
  if (!org) {
    toast.info(s.loggedIn ? "Your account doesn't manage an organization yet." : "Log in with your official email to manage your organization.");
    ctx.navigate(s.loggedIn ? "/organizations/claim" : "/login?redirect=%2Forganizations%2Fmanage", { replace: true });
    return null;
  }
  return org;
}
const shell = (root, ctx) => renderPublic(root, "organizations", { ...ctx, path: "/organizations" }, {
  main: `<div class="w-full px-4 sm:px-8 py-8 lg:py-12" style="background:#F4F4F4"><div class="mx-auto flex flex-col gap-5" style="max-width:860px" data-owner></div></div>`,
});

// ---------------------------------------------------------------- onboarding
const STEPS = ["Profile", "Sports & teams", "About", "Review & activate"];

export async function renderOwnerOnboarding(root, ctx) {
  const org0 = ownerOrg(ctx);
  if (!org0) return;
  if (org0.status === "suspended") return ctx.navigate("/organizations/manage", { replace: true });
  const editing = org0.status === "active";
  const p0 = org0.profile || {};
  const st = {
    step: 0,
    v: {
      displayName: p0.displayName || org0.name, type: p0.type || org0.type || "", location: p0.location || org0.city || "", locationQuery: "",
      address: p0.address || org0.address || "", phone: p0.phone || org0.phone || "", website: p0.website || (org0.domain ? `https://${org0.domain}` : ""),
      sports: p0.sports || [], teams: p0.teams || [], teamDraft: "", about: p0.about || "", mascot: p0.mascot || "", logo: p0.logo || null,
    },
    errors: {}, loading: false,
  };
  const cleanup = await shell(root, ctx);
  const host = root.querySelector("[data-owner]");
  const v = st.v;
  const field = (label, control, name, required, wide, hint) => `<div class="ob-field ${wide ? "span-2" : ""}" data-field="${name}"><label>${esc(label)}${required ? "" : ' <em class="ob-optional">(optional)</em>'}</label>${control}${hint ? `<small class="ob-hint">${hint}</small>` : ""}${st.errors[name] ? `<small class="ob-error">${esc(st.errors[name])}</small>` : ""}</div>`;
  const inv = (n) => (st.errors[n] ? 'aria-invalid="true"' : "");
  const stepper = () => `<ol class="flex flex-wrap items-center gap-2">${STEPS.map((t, i) => { const s = i < st.step ? "done" : i === st.step ? "current" : "todo"; const cls = s === "current" ? "bg-[image:var(--primary-gradient)] text-black" : s === "done" ? "bg-white text-[#10B772] border border-[#10B772]" : "bg-white text-zinc-500 border border-zinc-200"; return `<li class="flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ${cls}" ${s === "current" ? 'aria-current="step"' : ""}><span class="flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold">${s === "done" ? icons.check(14) : i + 1}</span>${t}</li>`; }).join("")}</ol>`;

  const body = () => {
    if (st.step === 0) {
      const hits = v.locationQuery ? locations.filter((l) => l.name.toLowerCase().includes(v.locationQuery.toLowerCase())).slice(0, 6) : [];
      return `<h2 class="text-2xl font-bold">Your organization's profile</h2><div class="mt-1 text-sm text-zinc-500">This is what athletes and families see. Update anything that's out of date.</div><div class="site-ob-grid">${field("Display name", `<input type="text" name="displayName" value="${esc(v.displayName)}" ${inv("displayName")}>`, "displayName", true, true)}${field("Type", `<select name="type" ${inv("type")}><option value="">Select an option</option>${["High school", "College / university", "Club / academy", "Travel team", "Training facility", "Tournament / league"].map((t) => `<option ${t === v.type ? "selected" : ""}>${t}</option>`).join("")}</select>`, "type", true)}${field("City", `<div class="ob-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="text" name="locationQuery" autocomplete="off" placeholder="Search for your city" value="${esc(v.locationQuery || v.location)}" ${inv("location")}>${hits.length ? `<ul class="ob-options">${hits.map((l) => `<li role="option" data-loc="${esc(l.name)}">${esc(l.name)}</li>`).join("")}</ul>` : ""}</div>`, "location", true)}${field("Street address", `<input type="text" name="address" placeholder="Street, city, state" value="${esc(v.address)}">`, "address", false, true)}${field("Main office phone", `<input type="text" name="phone" placeholder="000-000-0000" value="${esc(v.phone)}" ${inv("phone")}>`, "phone", true)}${field("Website", `<input type="text" name="website" value="${esc(v.website)}">`, "website", false)}</div>`;
    }
    if (st.step === 1) {
      return `<h2 class="text-2xl font-bold">Sports & teams</h2><div class="mt-1 text-sm text-zinc-500">Reviews and search use these to connect athletes with the right program.</div><div class="site-ob-grid">${field("Sports offered", `<div class="flex flex-wrap gap-2">${sports.map((sp) => { const on = v.sports.includes(sp); return `<button type="button" data-sport="${esc(sp)}" aria-pressed="${on}" class="rounded-full border px-3 py-1.5 text-sm ${on ? "border-[#10B772] bg-green-50 text-[#0F1217]" : "border-zinc-300 text-zinc-600 hover:border-zinc-400"}">${on ? "✓ " : ""}${esc(sp)}</button>`; }).join("")}</div>`, "sports", true, true)}${field("Teams", `<div class="flex gap-2"><input type="text" name="teamDraft" placeholder="e.g. Varsity Soccer" value="${esc(v.teamDraft)}"><button type="button" data-action="add-team" class="shrink-0 rounded-lg border border-zinc-300 px-4 text-sm font-semibold hover:border-zinc-400">Add</button></div>${v.teams.length ? `<div class="mt-2 flex flex-wrap gap-2">${v.teams.map((t, i) => `<span class="inline-flex items-center gap-1 rounded-full bg-[#F4F4F4] px-3 py-1 text-sm">${esc(t)}<button type="button" data-rm-team="${i}" aria-label="Remove ${esc(t)}" class="text-zinc-400 hover:text-zinc-700">${icons.x(14)}</button></span>`).join("")}</div>` : ""}`, "teams", false, true)}</div>`;
    }
    if (st.step === 2) {
      return `<h2 class="text-2xl font-bold">About ${esc(v.displayName)}</h2><div class="mt-1 text-sm text-zinc-500">A short introduction and your logo.</div><div class="site-ob-grid">${field("About", `<textarea name="about" rows="5" placeholder="Programs, facilities, coaching philosophy, achievements…" class="w-full rounded-lg border border-zinc-300 px-4 py-2 text-base" ${inv("about")}>${esc(v.about)}</textarea>`, "about", true, true, "At least 40 characters.")}${field("Mascot", `<input type="text" name="mascot" placeholder="e.g. Cahillites" value="${esc(v.mascot)}">`, "mascot", false)}${field("Logo", `<input type="file" name="logo" accept="image/*">`, "logo", false, false, v.logo ? `Selected: ${esc(v.logo.name)}` : "PNG or JPG, square works best")}</div>`;
    }
    const rows = [["Display name", v.displayName], ["Type", v.type], ["City", v.location], ["Address", v.address || "—"], ["Phone", v.phone], ["Website", v.website || "—"], ["Sports", v.sports.join(", ")], ["Teams", v.teams.join(", ") || "—"], ["Mascot", v.mascot || "—"], ["About", v.about]];
    return `<h2 class="text-2xl font-bold">${editing ? "Review your changes" : "Review and activate"}</h2><div class="mt-1 text-sm text-zinc-500">${editing ? "Changes appear on your public profile right away." : "Activating publishes your updated profile and marks the organization as verified."}</div><dl class="mt-5 divide-y divide-zinc-100 rounded-2xl border border-zinc-200">${rows.map(([k, val]) => `<div class="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:gap-6"><dt class="text-sm text-zinc-500 sm:w-40 shrink-0">${esc(k)}</dt><dd class="text-sm font-semibold text-[#0F1217] break-words">${esc(val)}</dd></div>`).join("")}</dl>`;
  };

  const draw = () => {
    const last = st.step === STEPS.length - 1;
    host.innerHTML = `<div class="flex flex-col gap-2"><span class="text-xs font-bold uppercase tracking-widest text-[#10B772]">${editing ? "Edit profile" : "Owner onboarding"}</span><h1 class="text-3xl lg:text-4xl font-bold text-[#0F1217]">${editing ? `Update ${esc(org0.name)}` : `Set up ${esc(org0.name)}`}</h1><div class="text-zinc-500">${editing ? "Keep your organization's information current." : `Welcome, ${esc(getSession().fullName.split(" ")[0] || "")}. Finish these steps to make your organization active on Chinstrap.`}</div></div>${stepper()}<form class="site-ob w-full rounded-2xl bg-white p-5 sm:p-8 shadow-md" novalidate>${body()}<div class="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-6"><div>${st.step > 0 ? outlineButton("Back", { action: "back" }) : editing ? outlineButton("Cancel", { action: "cancel" }) : ""}</div>${primaryButton(last ? (editing ? "Save changes" : "Activate organization") : "Continue", { loading: st.loading, className: "" })}</div></form>`;
    wire();
  };

  const wire = () => {
    const f = host.querySelector("form");
    const el = f.elements;
    const on = (sel, fn) => host.querySelectorAll(sel).forEach((x) => x.addEventListener("click", fn));
    on("[data-action=back]", () => { st.step -= 1; st.errors = {}; draw(); });
    on("[data-action=cancel]", () => ctx.navigate("/organizations/manage"));
    ["displayName", "address", "phone", "website", "mascot", "teamDraft", "about"].forEach((n) => el[n]?.addEventListener("input", (e) => (v[n] = e.target.value)));
    el.type && (el.type.onchange = (e) => (v.type = e.target.value));
    el.locationQuery?.addEventListener("input", (e) => {
      v.locationQuery = e.target.value; v.location = "";
      draw();
      const again = host.querySelector("[name=locationQuery]");
      again.focus(); again.setSelectionRange(again.value.length, again.value.length);
    });
    host.querySelectorAll("[data-loc]").forEach((li) => li.addEventListener("mousedown", (e) => { e.preventDefault(); v.location = li.dataset.loc; v.locationQuery = ""; delete st.errors.location; draw(); }));
    host.querySelectorAll("[data-sport]").forEach((b) => (b.onclick = () => { const sp = b.dataset.sport; v.sports = v.sports.includes(sp) ? v.sports.filter((x) => x !== sp) : [...v.sports, sp]; delete st.errors.sports; draw(); }));
    const addTeam = () => { const t = v.teamDraft.trim(); if (!t) return; if (!v.teams.includes(t)) v.teams = [...v.teams, t]; v.teamDraft = ""; draw(); host.querySelector("[name=teamDraft]").focus(); };
    on("[data-action=add-team]", addTeam);
    el.teamDraft?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addTeam(); } });
    host.querySelectorAll("[data-rm-team]").forEach((b) => (b.onclick = () => { v.teams = v.teams.filter((_, i) => i !== +b.dataset.rmTeam); draw(); }));
    el.logo?.addEventListener("change", () => { const file = el.logo.files[0]; v.logo = file ? { name: file.name, size: file.size, type: file.type } : null; draw(); });
    f.onsubmit = async (e) => {
      e.preventDefault();
      const er = {};
      if (st.step === 0) {
        if (v.displayName.trim().length < 3) er.displayName = "Enter the organization's name.";
        if (!v.type) er.type = "Choose an option.";
        if (!v.location) er.location = "Search and select a city.";
        if (v.phone.replace(/\D/g, "").length < 10) er.phone = "Enter the main office phone number.";
      }
      if (st.step === 1 && !v.sports.length) er.sports = "Choose at least one sport.";
      if (st.step === 2 && v.about.trim().length < 40) er.about = "Write at least 40 characters.";
      st.errors = er;
      if (Object.keys(er).length) return draw();
      const { locationQuery, teamDraft, ...profile } = v;
      if (st.step < STEPS.length - 1) { saveOrgProfile(org0.id, profile, false); st.step += 1; draw(); window.scrollTo(0, 0); return; }
      st.loading = true; draw(); await sleep(800);
      saveOrgProfile(org0.id, profile, true);
      setSession({ profileDone: true });
      toast.success(editing ? "Profile updated." : `${v.displayName} is now active on Chinstrap.`);
      ctx.navigate("/organizations/manage");
    };
  };
  draw();
  return cleanup;
}

// ---------------------------------------------------------------- manage
export async function renderOwnerManage(root, ctx) {
  const org0 = ownerOrg(ctx);
  if (!org0) return;
  const cleanup = await shell(root, ctx);
  const host = root.querySelector("[data-owner]");
  const org = getOrg(org0.id);
  const p = org.profile || {};
  const audit = load().audit.filter((a) => a.orgId === org.id).slice(0, 6);
  const notice = org.status === "suspended"
    ? `<div class="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">This organization is temporarily suspended by the Chinstrap team, so its profile can't be edited. Contact info@chinstrap.com for help.</div>`
    : org.status === "invited" ? `<div class="flex flex-col gap-3 rounded-2xl border border-[#F6D58E] bg-[#FFF7E6] p-4 text-sm sm:flex-row sm:items-center sm:justify-between"><span>Finish onboarding to make ${esc(org.name)} active.</span><a href="#/organizations/onboarding" class="font-semibold text-[#0F1217] underline">Continue setup</a></div>` : "";
  const rows = [["Type", p.type || org.type], ["City", p.location || org.city], ["Address", p.address || "—"], ["Phone", p.phone || org.phone || "—"], ["Website", p.website || org.domain || "—"], ["Sports", (p.sports || []).join(", ") || "—"], ["Teams", (p.teams || []).join(", ") || "—"], ["Mascot", p.mascot || "—"]];
  host.innerHTML = `<div class="flex flex-col gap-2"><span class="text-xs font-bold uppercase tracking-widest text-[#10B772]">Your organization</span><div class="flex flex-wrap items-center gap-3"><h1 class="text-3xl lg:text-4xl font-bold text-[#0F1217]">${esc(p.displayName || org.name)}</h1>${badge(STATUS_LABEL[org.status], statusTone[org.status])}${org.status === "active" ? `<span class="inline-flex items-center gap-1 text-sm text-[#10B772]">${icons.checkCircle(16, "")} Verified owner</span>` : ""}</div></div>${notice}<section class="grid gap-5 lg:grid-cols-[1fr_auto]"><div class="flex flex-col gap-4 rounded-2xl bg-white p-5 sm:p-8 shadow-md"><div class="flex items-center gap-4">${orgIcon("h-14 w-14")}<div class="flex flex-col"><span class="font-semibold">${esc(p.displayName || org.name)}</span><span class="text-sm text-zinc-500">${org.reviews} review${org.reviews === 1 ? "" : "s"} · ${esc(org.domain || "")}</span></div></div>${p.about ? `<div class="text-sm text-zinc-600">${esc(p.about)}</div>` : ""}<dl class="divide-y divide-zinc-100 rounded-2xl border border-zinc-200">${rows.map(([k, val]) => `<div class="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:gap-6"><dt class="text-sm text-zinc-500 sm:w-32 shrink-0">${esc(k)}</dt><dd class="text-sm font-semibold text-[#0F1217] break-words">${esc(val)}</dd></div>`).join("")}</dl>${org.status === "active" ? `<div>${primaryButton("Edit profile", { type: "button", action: "edit", className: "" })}</div>` : ""}</div><aside class="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-md" style="min-width:260px"><span class="text-sm font-bold">Owner</span><div class="text-sm"><div class="font-semibold">${esc(org.owner?.name || "")}</div><div class="text-zinc-500">${esc(org.owner?.title || "")}</div><div class="text-zinc-500 break-all">${esc(org.owner?.email || "")}</div></div><span class="mt-2 text-sm font-bold">Recent activity</span><ul class="flex flex-col gap-2">${audit.map((a) => `<li class="text-xs text-zinc-500"><span class="font-semibold text-zinc-700">${esc(a.action)}</span><br>${new Date(a.at).toLocaleDateString()}</li>`).join("")}</ul></aside></section>`;
  host.querySelector("[data-action=edit]")?.addEventListener("click", () => ctx.navigate("/organizations/onboarding"));
  return cleanup;
}
