// Public chinstrap.com pages rendered from live DOM snapshots, plus the
// interactions the live site has on them (simulated where a backend is needed).
import { esc, asset, icons, toast } from "./ui.js";
import { getSession, setSession, firstName } from "./store.js";
import { openReviewModal } from "./inapp.js";
import { orgOwnedBy } from "../org-store.js";

const pages = import.meta.glob("./pages/*.html", { query: "?raw", import: "default" });
const cache = {};

const NAV_LINKS = [
  ["Home", "/"],
  ["Reviews", "/reviews"],
  ["Schools & Organizations", "/organizations"],
  ["Community", "/explore"],
  ["Pricing", "/pricing"],
  ["Contact Us", "/contact"],
];

/**
 * opts.main: replace the page's main content (keeps the live header + footer),
 *   used by in-app screens (profile setup, organization claim).
 * opts.afterRender(page): hook to inject in-app UI (e.g. the Home banner).
 */
export async function renderPublic(root, name, ctx, opts = {}) {
  if (!cache[name]) cache[name] = await pages[`./pages/${name}.html`]();
  root.innerHTML = `<div class="site-public">${cache[name]}</div>`;
  const page = root.firstElementChild;
  const offs = [];
  const on = (el, ev, fn, opts) => { el.addEventListener(ev, fn, opts); offs.push(() => el.removeEventListener(ev, fn, opts)); };
  if (opts.main != null) {
    const shell = page.firstElementChild;
    const main = shell.children[2];
    const fresh = document.createElement("div");
    fresh.className = "site-inapp";
    fresh.innerHTML = opts.main;
    main.replaceWith(fresh);
  }
  wireClaimLinks(page, ctx);

  markActiveNav(page, ctx.path);
  applySession(page, ctx);
  bindMobileMenu(page, ctx, on);
  bindGatedActions(page, ctx);
  bindAccordions(page);
  bindSearch(page, ctx);
  bindLikes(page, ctx);
  bindForms(page, ctx);
  bindDropdowns(page, on);
  bindReviewTabs(page, ctx);
  page.querySelectorAll("[aria-label='Scroll to top']").forEach((b) => (b.onclick = () => window.scrollTo({ top: 0, behavior: "smooth" })));
  page.querySelectorAll("a[href='#!']").forEach((a) => a.addEventListener("click", (e) => e.preventDefault()));
  // Section anchors such as "#/?reviewTab=x#reviews"
  const anchor = location.hash.split("#")[2];
  if (anchor) requestAnimationFrame(() => page.querySelector("#" + CSS.escape(anchor))?.scrollIntoView());
  const extra = opts.afterRender ? opts.afterRender(page) : null;
  return () => { offs.forEach((f) => f()); if (typeof extra === "function") extra(); };
}

// Live "claim your profile" CTAs open the organization claim / create flow.
function wireClaimLinks(page) {
  page.querySelectorAll("a").forEach((a) => {
    const t = a.textContent.trim();
    if (/^Claim (Your Program Profile|My Profile)/i.test(t) || a.getAttribute("href") === "#/contact?type=claim") {
      a.setAttribute("href", "#/organizations/claim");
    }
  });
}

// ---------------------------------------------------------------- header
const ACTIVE = "border-[#3EE19E] bg-white text-[#0F1217] shadow-[0_0_18px_rgba(62,225,158,0.28)]";
const IDLE = "border-transparent bg-white text-[#1D252F] hover:border-[#3EE19E]/50 hover:shadow-[0_0_18px_rgba(62,225,158,0.28)]";
function markActiveNav(page, path) {
  const header = page.querySelector(".hidden.lg\\:flex");
  if (!header) return;
  const base = "/" + (path.split("/")[1] || "");
  header.querySelectorAll("a.h-\\[42px\\]").forEach((a) => {
    const href = a.getAttribute("href").slice(1);
    if (href === "/login") return;
    const active = href === base || (href === "/" && path === "/");
    a.className = a.className.replace(ACTIVE, "").replace(IDLE, "").replace(/\s+/g, " ").trim() + " " + (active ? ACTIVE : IDLE);
    const dot = a.querySelector("svg.lucide-dot");
    if (dot) dot.setAttribute("stroke", active ? "#3EE19E" : "#0F1217");
  });
}

function menuLinks(s) {
  const link = (href, label, dot = "#94a3b8") => `<a href="#${href}" class="flex items-center justify-between px-4 py-3 text-sm text-[#1D252F] hover:bg-gray-50">${esc(label)}${icons.dot(24, dot)}</a>`;
  const owned = orgOwnedBy(s.email);
  if (owned) return owned.status === "invited" ? link("/organizations/onboarding", `Finish setting up ${owned.name}`, "#3EE19E") : link("/organizations/manage", `Manage ${owned.name}`);
  return (!s.profileDone ? link("/profile-setup", "Finish your profile", "#3EE19E") : "") + link("/organizations/claim", (s.orgClaims || []).length ? "Your organization claims" : "Claim your organization");
}

function applySession(page, ctx) {
  const s = getSession();
  if (!s.loggedIn) return;
  const initials = (s.fullName || s.email || "?").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  page.querySelectorAll("a[href='#/login']").forEach((a) => {
    if (!a.closest(".hidden.lg\\:flex, .lg\\:hidden.sticky")) return;
    const desktop = !!a.closest(".hidden.lg\\:flex");
    const wrap = document.createElement("div");
    wrap.className = "relative";
    wrap.innerHTML = `<button type="button" data-profile-btn aria-label="Profile menu" class="${desktop ? "h-[42px] flex items-center gap-2 rounded-full border border-transparent bg-white pl-1 pr-3 text-sm font-medium text-[#1D252F] hover:border-[#3EE19E]/50" : "block p-0.5 rounded-full bg-linear-to-br from-[#EAF16F] to-[#3EE19E]"}"><span class="${desktop ? "w-9 h-9" : "w-8 h-8"} rounded-full bg-[image:var(--primary-gradient)] flex items-center justify-center text-xs font-bold text-black">${esc(initials)}</span>${desktop ? `<span>${esc(firstName(s) || "Profile")}</span>` : ""}</button><div data-profile-menu hidden class="absolute right-0 top-12 z-50 w-72 rounded-xl bg-white overflow-hidden shadow-xl border border-gray-100"><div class="px-4 py-3 border-b border-gray-100"><p class="font-semibold text-sm text-[#0F1217]">${esc(s.fullName || "Chinstrap member")}</p><p class="text-xs text-zinc-500 break-all">${esc(s.email)}</p></div>${menuLinks(s)}<button type="button" data-logout class="w-full text-left px-4 py-3 text-sm text-red-600 hover:bg-red-50">Logout</button></div>`;
    a.replaceWith(wrap);
    const menu = wrap.querySelector("[data-profile-menu]");
    wrap.querySelector("[data-profile-btn]").onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; };
    document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) menu.hidden = true; });
    wrap.querySelector("[data-logout]").onclick = () => {
      setSession({ loggedIn: false });
      toast.success("You have been logged out.");
      ctx.navigate("/");
    };
  });
}

function bindMobileMenu(page, ctx, on) {
  const btn = page.querySelector("[aria-label='Open menu']");
  if (!btn) return;
  btn.onclick = () => {
    const s = getSession();
    const path = ctx.path;
    const d = document.createElement("div");
    d.className = "lg:hidden fixed inset-0 z-50 flex";
    d.style.top = "52px";
    d.style.zIndex = "120";
    d.innerHTML = `<div class="absolute inset-0 bg-black/40" data-close aria-hidden="true"></div><div class="relative bg-white h-full flex flex-col shadow-xl" style="width:18rem;max-width:80%"><div class="flex items-center justify-between px-4 py-3 border-b border-gray-100"><a href="#/"><img src="${asset("/logo.png")}" alt="logo" class="w-auto h-9"></a><button type="button" aria-label="Close menu" data-close class="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 active:bg-gray-200">${icons.x(22)}</button></div><nav class="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-1">${NAV_LINKS.map(([label, href]) => {
      const active = href === "/" ? path === "/" : path.startsWith(href);
      return `<a href="#${href}" class="flex items-center justify-between rounded-xl px-3 py-3 text-sm font-medium transition-colors ${active ? "bg-[#EAF16F]/30 text-[#0F1217]" : "text-[#1D252F] hover:bg-gray-100"}"><span>${esc(label)}</span>${icons.dot(28, active ? "#3EE19E" : "#94a3b8")}</a>`;
    }).join("")}</nav><div class="px-4 py-4 border-t border-gray-100">${s.loggedIn ? `<button type="button" data-logout class="w-full rounded-full border border-zinc-300 py-3 text-sm font-semibold">Logout</button>` : `<a href="#/login" class="flex items-center justify-center rounded-full px-4 py-3 text-sm font-bold bg-(image:--primary-gradient) text-black">Sign Up/Log In</a>`}</div></div>`;
    document.body.appendChild(d);
    const close = () => d.remove();
    d.querySelectorAll("[data-close], a").forEach((x) => x.addEventListener("click", close));
    d.querySelector("[data-logout]")?.addEventListener("click", () => { setSession({ loggedIn: false }); close(); ctx.navigate("/"); });
  };
  on(window, "hashchange", () => document.querySelectorAll(".lg\\:hidden.fixed.inset-0.z-50").forEach((x) => x.remove()));
}

// ---------------------------------------------------------------- actions
const GATED = /^(Share Your Experience|Write a Review|Buy pack|Subscribe|Choose |Claim|Try Insight Athlete|Post comment|View Profile Tiers|Get Started|Leave a Review)/i;
function requireLogin(ctx, msg = "Please log in to continue.") {
  const s = getSession();
  if (s.loggedIn) return true;
  toast.info(msg);
  ctx.navigate(`/login?redirect=${encodeURIComponent(ctx.path)}`);
  return false;
}
function bindGatedActions(page, ctx) {
  page.querySelectorAll("button").forEach((b) => {
    const t = b.textContent.trim();
    if (!GATED.test(t)) return;
    b.addEventListener("click", (e) => {
      e.preventDefault();
      if (!requireLogin(ctx)) return;
      if (/^Post comment/.test(t)) return postComment(page, b);
      if (/Insight/.test(t)) return toast.info("Insight Athlete® opens in the Chinstrap app.");
      if (/^(Share Your Experience|Write a Review|Leave a Review)/i.test(t)) return openReviewModal(ctx);
      toast.success(/Buy|Subscribe|Choose/.test(t) ? "Plan selected. Checkout is handled by Stripe on chinstrap.com." : "Thanks! Your review flow would open here.");
    });
  });
  // "Read More" opens the review detail
  page.querySelectorAll("button").forEach((b) => {
    if (b.textContent.trim() !== "Read More") return;
    b.addEventListener("click", () => {
      const card = b.closest("div.rounded-2xl, div.rounded-3xl, article") || b.parentElement;
      const link = card?.querySelector("a[href^='#/reviews/']");
      ctx.navigate(link ? link.getAttribute("href").slice(1) : "/reviews/6b03ce23362d993caa4fa126");
    });
  });
  page.querySelectorAll("button").forEach((b) => {
    if (b.textContent.trim() !== "Back") return;
    b.addEventListener("click", () => history.length > 1 ? history.back() : ctx.navigate("/"));
  });
  page.querySelectorAll("button").forEach((b) => {
    if (!/^(See Profile|View All Agents|Next Page)$/.test(b.textContent.trim())) return;
    b.addEventListener("click", () => {
      const t = b.textContent.trim();
      if (t === "View All Agents") return ctx.navigate("/explore/agent");
      if (t === "Next Page") return toast.info("Showing page 2 of results.");
      toast.info("Profiles open for members. Sign in to view full profiles.");
    });
  });
}

function postComment(page, btn) {
  const ta = page.querySelector("textarea");
  if (!ta || !ta.value.trim()) return toast.warning("Write a comment first.");
  const s = getSession();
  const list = ta.closest("div.bg-white, div.rounded-3xl, section") || ta.parentElement.parentElement;
  const empty = [...list.querySelectorAll("p")].find((p) => /No comments yet/.test(p.textContent));
  const item = document.createElement("div");
  item.className = "flex flex-col gap-1 border-t border-zinc-100 pt-4 mt-2";
  item.innerHTML = `<span class="text-sm font-semibold">${esc(s.fullName || "You")}</span><p class="text-sm text-zinc-600">${esc(ta.value.trim())}</p>`;
  (empty || btn.parentElement).insertAdjacentElement("afterend", item);
  empty?.remove();
  const h = [...list.querySelectorAll("h2,h3")].find((x) => /Comments/.test(x.textContent));
  if (h) h.textContent = h.textContent.replace(/\((\d+)\)/, (m, n) => `(${+n + 1})`);
  ta.value = "";
  toast.success("Comment posted.");
}

function bindLikes(page, ctx) {
  page.querySelectorAll("button").forEach((b) => {
    if (!/^Like\b/.test(b.textContent.trim())) return;
    b.addEventListener("click", () => {
      if (!requireLogin(ctx, "Log in to like reviews.")) return;
      const liked = b.dataset.liked === "1";
      b.dataset.liked = liked ? "0" : "1";
      const walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
      let n, found = false;
      while ((n = walk.nextNode())) {
        const m = n.nodeValue.match(/\((\d+)\)/);
        if (m) { n.nodeValue = n.nodeValue.replace(/\(\d+\)/, `(${Math.max(0, +m[1] + (liked ? -1 : 1))})`); found = true; }
      }
      if (!found && !liked) b.insertAdjacentHTML("beforeend", "<span data-like-count> (1)</span>");
      if (!found && liked) b.querySelector("[data-like-count]")?.remove();
      b.querySelectorAll("svg").forEach((s) => s.setAttribute("fill", liked ? "none" : "#3EE19E"));
    });
  });
}

// ---------------------------------------------------------------- accordions (FAQ)
function bindAccordions(page) {
  page.querySelectorAll("button").forEach((b) => {
    if (!/^\d+\.\s/.test(b.textContent.trim())) return;
    b.addEventListener("click", () => {
      const item = b.parentElement;
      let panel = item.querySelector("[data-faq-panel]") || b.nextElementSibling;
      if (!panel) {
        panel = document.createElement("div");
        panel.dataset.faqPanel = "";
        panel.className = "pt-3 text-[#292929CC] text-base";
        panel.textContent = FAQ[b.textContent.trim().replace(/^\d+\.\s*/, "")] || "Reach out at info@chinstrap.com and our team will help.";
        panel.hidden = true;
        item.appendChild(panel);
      }
      const open = panel.hidden || panel.style.display === "none" || panel.offsetHeight === 0;
      panel.hidden = !open;
      if (open) { panel.style.display = ""; panel.style.maxHeight = "none"; panel.style.opacity = "1"; }
      b.setAttribute("aria-expanded", String(open));
      b.querySelectorAll("svg").forEach((s) => (s.style.transform = open ? "rotate(45deg)" : ""));
    });
  });
}
const FAQ = {
  "How do I leave a review?": "Create a free account, search for the program, coach, agent or event, and tap Write a Review. Reviews are verified and can be posted anonymously.",
  "Can I delete or edit a review I posted?": "Yes. Open your profile, find the review under My Reviews, and choose Edit or Delete.",
  "I see something inaccurate in a review — what can I do?": "Use the Report option on the review. Our moderation team checks every report against our community guidelines.",
  "What types of programs can be reviewed?": "School and college athletic programs, travel teams and clubs, coaches, agents, agencies, tournaments and leagues.",
  "Is Chinstrap free to use?": "Reading and writing reviews is free. Insight Athlete® credits and organization tools are paid add-ons.",
  "How do I claim my school’s profile?": "Search for your school, open its profile and choose Claim This Profile. We verify your staff email before granting access.",
  "Can I remove a review I disagree with?": "Reviews can't be removed for being negative, but you can respond publicly and report reviews that break our guidelines.",
  "What’s the difference between a basic and verified profile?": "Verified profiles are claimed and confirmed by staff, unlock responses to reviews, analytics, and a verified badge.",
  "Do I need to pay to be listed?": "No. Every organization can be listed and reviewed for free. Paid tiers add tools for managing your presence.",
  "What kinds of organizations are eligible (e.g. private coaches, agents)?": "Schools, colleges, clubs, travel teams, private coaches and trainers, agents and agencies, and tournament operators.",
};

// ---------------------------------------------------------------- search
const SEARCH_INDEX = [
  ["Roman Catholic High School", "Organization · Philadelphia, PA", "/explore/organization"],
  ["Monsignor Bonner & Archbishop Prendergast HS", "Organization · Drexel Hill, PA", "/explore/organization"],
  ["acfamf", "Travel Team · PA", "/explore/organization"],
  ["Philadelphia Soccer Club", "Club · Philadelphia, PA", "/explore/organization"],
  ["Elite Sports Management", "Agency", "/explore/agent"],
  ["Keystone State Games", "Tournament · Harrisburg, PA", "/reviews"],
];
function bindSearch(page, ctx) {
  page.querySelectorAll("input[type=text][placeholder^='Search'], input[placeholder^='search']").forEach((inp) => {
    const box = inp.parentElement;
    let list;
    const close = () => list?.remove();
    const render = () => {
      close();
      const q = inp.value.trim().toLowerCase();
      if (!q) return;
      const hits = SEARCH_INDEX.filter(([n, m]) => (n + " " + m).toLowerCase().includes(q));
      list = document.createElement("div");
      list.className = "absolute left-0 right-0 top-full mt-2 z-40 rounded-2xl bg-white shadow-xl border border-gray-100 overflow-hidden text-left";
      list.innerHTML = hits.length
        ? hits.map(([n, m, href]) => `<a href="#${href}" class="flex flex-col px-4 py-3 hover:bg-gray-50"><span class="text-sm font-semibold text-[#0F1217]">${esc(n)}</span><span class="text-xs text-zinc-500">${esc(m)}</span></a>`).join("")
        : `<p class="px-4 py-3 text-sm text-zinc-500">No results for “${esc(inp.value.trim())}”.</p>`;
      if (getComputedStyle(box).position === "static") box.style.position = "relative";
      box.appendChild(list);
    };
    inp.addEventListener("input", render);
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); ctx.navigate("/explore"); } if (e.key === "Escape") close(); });
    inp.addEventListener("blur", () => setTimeout(close, 200));
    const go = box.querySelector("button.bg-\\[image\\:var\\(--primary-gradient\\)\\]");
    if (go) go.onclick = () => ctx.navigate("/explore");
  });
}

// ---------------------------------------------------------------- dropdowns (All / filters / sort)
const MENUS = {
  All: ["All", "Organizations", "Agents", "Agencies", "Tournaments"],
  Sports: ["Football", "Basketball", "Baseball", "Soccer", "Lacrosse", "Volleyball", "Track & Field", "Wrestling"],
  Role: ["Athlete", "Parent", "Coach", "Agent"],
  State: ["Pennsylvania", "New Jersey", "New York", "Delaware", "Maryland", "Ohio"],
  "Star Rating": ["5 stars", "4 stars & up", "3 stars & up", "2 stars & up"],
  "Most Relevant": ["Most Relevant", "Newest", "Highest Rated", "Lowest Rated"],
  "What's this about?": ["General question", "Report a review", "Claim a profile", "Partnerships", "Press", "Something else"],
};
function bindDropdowns(page, on) {
  page.querySelectorAll("button").forEach((b) => {
    const label = b.textContent.trim();
    if (!MENUS[label] || b.dataset.menuBound) return;
    b.dataset.menuBound = "1";
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      document.querySelectorAll("[data-site-menu]").forEach((m) => m.remove());
      const m = document.createElement("div");
      m.dataset.siteMenu = "";
      m.className = "absolute z-50 mt-2 rounded-xl bg-white shadow-xl border border-gray-100 py-1 text-left";
      m.style.minWidth = "180px";
      const span = b.querySelector("span") || b;
      const current = span.textContent.trim();
      m.innerHTML = MENUS[label].map((o) => `<button type="button" class="block w-full text-left px-4 py-2 text-sm text-[#1D252F] hover:bg-gray-50 ${o === current ? "font-semibold" : ""}">${esc(o)}</button>`).join("");
      const host = b.parentElement;
      if (getComputedStyle(host).position === "static") host.style.position = "relative";
      m.style.top = b.offsetTop + b.offsetHeight + "px";
      m.style.left = Math.max(0, b.offsetLeft) + "px";
      host.appendChild(m);
      m.querySelectorAll("button").forEach((o) => (o.onclick = (ev) => {
        ev.stopPropagation();
        const v = o.textContent;
        const textNode = [...span.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim());
        if (textNode) textNode.nodeValue = v; else span.prepend(v);
        m.remove();
      }));
    });
  });
  on(document, "click", () => document.querySelectorAll("[data-site-menu]").forEach((m) => m.remove()));
}

// Home review tabs (?reviewTab=...)
function bindReviewTabs(page, ctx) {
  const tab = ctx.query.get("reviewTab");
  page.querySelectorAll("a[href^='#/?reviewTab=']").forEach((a) => {
    const t = new URLSearchParams(a.getAttribute("href").split("?")[1]).get("reviewTab");
    const active = t === tab;
    a.classList.toggle("border-[#3EE19E]", active);
    a.classList.toggle("shadow-[0_0_18px_rgba(62,225,158,0.28)]", active);
    a.addEventListener("click", (e) => {
      e.preventDefault();
      history.replaceState(null, "", "#/?reviewTab=" + t);
      page.querySelectorAll("a[href^='#/?reviewTab=']").forEach((x) => {
        const on = x === a;
        x.classList.toggle("border-[#3EE19E]", on);
        x.classList.toggle("shadow-[0_0_18px_rgba(62,225,158,0.28)]", on);
      });
    });
  });
}

// ---------------------------------------------------------------- forms
function bindForms(page) {
  const send = [...page.querySelectorAll("button")].find((b) => b.textContent.trim() === "Send Message");
  if (send) {
    send.addEventListener("click", (e) => {
      e.preventDefault();
      const form = send.closest("form") || page;
      const req = ["firstName", "email", "message"].map((n) => form.querySelector(`[name=${n}]`)).filter(Boolean);
      const missing = req.filter((x) => !x.value.trim());
      req.forEach((x) => x.classList.toggle("border-red-500", !x.value.trim()));
      if (missing.length) return toast.error("Please fill in your name, email and message.");
      form.querySelectorAll("input:not([type=checkbox]), textarea").forEach((x) => (x.value = ""));
      toast.success("Thanks! Your message has been sent. We'll get back to you soon.");
    });
    send.closest("form")?.addEventListener("submit", (e) => e.preventDefault());
  }
  page.querySelectorAll("form").forEach((f) => f.addEventListener("submit", (e) => e.preventDefault()));
}
