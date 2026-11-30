// chinstrap.com replica — hash router.
// Public pages are rendered from DOM snapshots of the live site (./pages);
// auth + onboarding screens are rebuilt as interactive, simulated flows.
import { renderLogin, renderForgot, renderSignup } from "./auth.js";
import { renderProfileSetup } from "./profile-setup.js";
import { renderOrgClaim } from "./org-claim.js";
import { renderInvite, renderOwnerOnboarding, renderOwnerManage } from "./owner.js";
import { renderAdmin } from "./admin.js";
import { renderReviewFlow } from "./review-flow.js";
import { renderPublic } from "./public.js";
import { mountHomeBanner } from "./inapp.js";
import { getSession } from "./store.js";

const root = document.getElementById("site-root");
let cleanup = null;

export function currentPath() {
  const h = location.hash.replace(/^#!?/, "") || "/";
  return h.startsWith("/") ? h : "/" + h;
}

export function navigate(path, { replace = false } = {}) {
  const url = "#" + path;
  if (replace) history.replaceState(null, "", url);
  else history.pushState(null, "", url);
  route();
}

const PUBLIC = {
  "/": "home",
  "/reviews": "reviews",
  "/organizations": "organizations",
  "/explore": "explore",
  "/explore/organization": "explore-organization",
  "/explore/agent": "explore-agent",
  "/pricing": "pricing",
  "/contact": "contact",
  "/terms": "terms",
  "/privacy": "privacy",
  "/cookies": "cookies",
  "/account-deletion": "account-deletion",
};
const ROLES = ["athlete", "coach", "parent", "agent", "organization"];
const roleModules = import.meta.glob("./roles/{athlete,coach,parent,agent,organization}.js");

async function route() {
  if (typeof cleanup === "function") cleanup();
  cleanup = null;
  const full = currentPath();
  const [path, query = ""] = full.split("?");
  const ctx = { navigate, query: new URLSearchParams(query), path };
  document.body.dataset.route = path;
  window.scrollTo(0, 0);

  if (path === "/login") return (cleanup = renderLogin(root, ctx));
  if (path === "/forgot" || path === "/forgot-password") return (cleanup = renderForgot(root, ctx));
  if (path === "/signup") return (cleanup = renderSignup(root, ctx));
  if (path === "/signup/role") return navigate("/signup", { replace: true });
  if (path === "/profile-setup") return (cleanup = await renderProfileSetup(root, ctx));
  if (path === "/organizations/claim") return (cleanup = await renderOrgClaim(root, ctx));
  if (path === "/organizations/onboarding") return (cleanup = await renderOwnerOnboarding(root, ctx));
  if (path === "/organizations/manage") return (cleanup = await renderOwnerManage(root, ctx));
  const invite = path.match(/^\/invite\/([A-Za-z0-9_]+)$/);
  if (invite) return (cleanup = renderInvite(root, ctx, invite[1]));
  const admin = path.match(/^\/admin(?:\/([a-z]+))?$/);
  if (admin) return (cleanup = await renderAdmin(root, ctx, admin[1] || ""));
  const roleMatch = path.match(/^\/signup\/role\/([a-z]+)$/);
  if (roleMatch && ROLES.includes(roleMatch[1])) {
    const s = getSession();
    // Mirrors the live middleware: onboarding needs a verified session.
    if (!s.verified) return navigate(`/login?redirect=${encodeURIComponent(path)}`, { replace: true });
    const load = roleModules[`./roles/${roleMatch[1]}.js`];
    if (!load) return (root.innerHTML = `<p class="p-10">Role flow not built yet.</p>`);
    const mod = await load();
    return (cleanup = mod.render(root, ctx));
  }
  if (path === "/reviews/write") return (cleanup = await renderReviewFlow(root, ctx));
  if (/^\/reviews\/[^/]+$/.test(path)) return (cleanup = await renderPublic(root, "review-detail", ctx));
  if (/^\/explore\/organization/.test(path)) return (cleanup = await renderPublic(root, "explore-organization", ctx));
  const page = PUBLIC[path] || "home";
  cleanup = await renderPublic(root, page, ctx, page === "home" ? { afterRender: (el) => mountHomeBanner(el, ctx) } : {});
}

window.addEventListener("popstate", route);
// Make "#/x" links behave like client-side navigation everywhere.
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href^='#/']");
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || a.target === "_blank") return;
  e.preventDefault();
  navigate(a.getAttribute("href").slice(1));
});
route();
