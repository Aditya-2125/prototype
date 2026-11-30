import { reviewFeed, accessLevel, renderReviewList, renderReviewStory, renderStoryInvite, renderGuestInvite, GUEST_PREVIEW } from "./src/review-access.js";
import { renderInsightWeb } from "./src/insight-web.js";
import { mountReviewFlow } from "./src/review-ui.js";
import { mountOrg } from "./src/org-ui.js";
import { orgOwnedBy } from "./src/org-store.js";
import { APP_TARGETS } from "./src/review-data.js";
import { sports as allSports } from "./src/onboarding.js";
import { personas, signupFlow, profileFlow, renderStep, readValues, validateStep, syncConditional, installOnboardingControls, lookupLabel, profileFrom, questRoles, renderQuestBanner } from "./src/onboarding.js";

const state = {
  screen: "landing",
  panel: "dashboard",
  onboarding: { role: "", index: 0, values: {}, social: false },
  // Signed-up member: role from signup; profile completion and the quest happen inside the app.
  member: null,
  // "Continue as guest": browse public panels without an account.
  isGuest: false,
  // Writing any review unlocks every review (give-to-get).
  hasReviewed: false,
  reviewEntity: { id: "northstar-academy", name: "Northstar Academy", type: "club", kind: "Club program", count: 142 },
  isAuthenticated: false,
  pendingPanel: "dashboard",
  comparison: new Set(["Northstar Academy", "Lakeside United"]),
  reviewCategory: "all",
  reviewTarget: "",
  reviewKind: "",
};

const screens = document.querySelectorAll(".screen");
const panels = document.querySelectorAll(".app-panel");
const toast = document.getElementById("toast");
const toastMessage = document.getElementById("toast-message");
const reviewModal = document.getElementById("review-modal");
let reviewFlow = null;
const siteHeader = document.querySelector(".site-header");
let toastTimer;

/* Review writer: the shared multi-step flow (src/review-ui.js + review-engine.js). */
function openReviewModal(name = "") {
  const target = APP_TARGETS.find((t) => t.name === name);
  state.reviewTarget = target?.name || "";
  document.getElementById("review-title").textContent = target ? `Review ${target.name}` : "Write a verified review";
  reviewFlow?.destroy();
  reviewFlow = mountReviewFlow(document.getElementById("review-flow-host"), {
    targets: APP_TARGETS,
    targetId: target?.id,
    profileSport: state.member?.profile?.sport || "",
    allSports,
    authorName: state.member?.name || "",
    variant: "web",
    scroller: reviewModal.querySelector(".modal"),
    onCancel: closeReviewModal,
    onSubmit: submitReview,
  });
  reviewModal.classList.add("open");
  document.body.classList.add("modal-open");
}

function closeReviewModal() {
  reviewFlow?.destroy();
  reviewFlow = null;
  reviewModal.classList.remove("open");
  document.body.classList.remove("modal-open");
}

function filterReviewEntities() {
  const query = document.getElementById("review-entity-search").value.trim().toLowerCase();
  let visible = 0;
  document.querySelectorAll("[data-review-card]").forEach((card) => {
    const matchesCategory = state.reviewCategory === "all" || card.dataset.reviewType === state.reviewCategory;
    const matchesQuery = !query || card.textContent.toLowerCase().includes(query);
    card.hidden = !(matchesCategory && matchesQuery);
    if (!card.hidden) visible += 1;
  });
  document.getElementById("review-empty").classList.toggle("show", visible === 0);
}

function showReviewDetail(card) {
  const name = card.dataset.reviewName;
  const kind = card.querySelector(".tag")?.textContent.replace("Verified ", "") || "Verified entity";
  document.getElementById("review-detail-name").textContent = name;
  document.getElementById("review-detail-kind").textContent = `${kind} · ${card.querySelector("p")?.textContent || "Verified on Chinstrap"}`;
  document.getElementById("review-confidence").textContent = card.dataset.reviewConfidence;
  document.getElementById("review-rating").textContent = card.dataset.reviewRating;
  document.getElementById("review-count").textContent = card.dataset.reviewCount;
  const reviewButton = document.querySelector("#review-detail [data-review-entity]");
  reviewButton.dataset.reviewEntity = name;
  reviewButton.dataset.reviewKind = card.querySelector("[data-review-entity]").dataset.reviewKind;
  reviewButton.textContent = `Review ${name}`;
  state.reviewEntity = {
    id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    name,
    type: card.dataset.reviewType,
    kind: reviewButton.dataset.reviewKind,
    count: Number(card.dataset.reviewCount),
  };
  renderReviews();
  document.getElementById("review-detail").scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------- Review access: guest (2 + join), member without a review (5 + write to unlock), reviewer (all) ---------- */

const guestPanels = new Set(["dashboard", "discover", "program", "reviews", "community", "tournaments", "network"]);

function reviewLevel() {
  return accessLevel({ signedIn: state.isAuthenticated, hasReviewed: state.hasReviewed || Boolean(state.member?.reviewDone) });
}

function renderReviews() {
  const root = document.getElementById("review-list-root");
  if (!root) return;
  const e = state.reviewEntity;
  root.innerHTML = renderReviewList(e, reviewFeed(e.id, e.type), reviewLevel(), {
    join: "data-ra-join",
    signIn: "data-ra-signin",
    write: `data-review-entity="${e.name}" data-review-kind="${e.kind}"`,
    open: (r) => `data-ra-open="${r.id}"`,
  });
}

function openReviewStory(reviewId) {
  const e = state.reviewEntity;
  const review = reviewFeed(e.id, e.type).find((r) => r.id === reviewId);
  if (!review) return;
  document.getElementById("review-story-body").innerHTML = reviewLevel() === "guest"
    ? renderStoryInvite(e, review, { join: "data-ra-join", signIn: "data-ra-signin" })
    : renderReviewStory(e, review);
  document.getElementById("review-story-dialog").showModal();
}

function closeReviewStory() {
  const dialog = document.getElementById("review-story-dialog");
  if (dialog.open) dialog.close();
}

/* Guest previews: some real content, the next items blurred in place, then one "Join free" invitation. */
const guestInviteActions = { join: "data-ra-join", signIn: "data-ra-signin" };
const memberKicker = document.querySelector("#panel-dashboard .member-hero .panel-kicker")?.innerHTML;

/** Total programs in the current search (the page header says e.g. "24 programs in Chicago"). */
function discoverTotal(fallback) {
  const match = /(\d+)\s+programs/i.exec(document.querySelector("#panel-discover .results")?.innerText || "");
  return match ? Number(match[1]) : fallback;
}

function guestPreviewTargets() {
  const results = [...document.querySelectorAll("#panel-discover .results > .result")];
  const posts = [...document.querySelectorAll("#panel-community .community-feed > .feed-post")];
  return [
    { page: "explore", items: results.slice(GUEST_PREVIEW.explore), count: discoverTotal(results.length) - GUEST_PREVIEW.explore },
    { page: "community", items: [...posts.slice(GUEST_PREVIEW.community), document.querySelector("#panel-community .community-rail")].filter(Boolean) },
    { page: "home", items: [document.querySelector("#panel-dashboard .home-lower")].filter(Boolean) },
  ];
}

function syncGuestPreviews() {
  const guest = state.isGuest && !state.isAuthenticated;
  document.body.classList.toggle("is-guest", guest);
  document.querySelectorAll("[data-guest-invite]").forEach((el) => el.remove());
  document.querySelectorAll(".ra-ghost-item").forEach((el) => {
    el.classList.remove("ra-ghost-item", "ra-ghost-last");
    el.removeAttribute("inert");
    el.removeAttribute("aria-hidden");
  });
  const kicker = document.querySelector("#panel-dashboard .member-hero .panel-kicker");
  if (kicker && memberKicker) kicker.innerHTML = guest ? '<i class="fa-solid fa-sparkles"></i> Welcome to Chinstrap' : memberKicker;
  const picks = document.querySelector("#panel-dashboard .home-discovery .panel-kicker");
  if (picks) picks.textContent = guest ? "Popular near Chicago" : "Matched to your priorities";
  if (!guest) return;
  guestPreviewTargets().forEach(({ page, items, count }) => {
    if (!items.length) return;
    // The community rail sits beside the feed; blur it, but anchor the invitation under the feed.
    const feedItems = items.filter((el) => !el.matches(".community-rail"));
    items.forEach((el) => {
      el.classList.add("ra-ghost-item");
      el.setAttribute("inert", "");
      el.setAttribute("aria-hidden", "true");
    });
    const anchor = (feedItems.length ? feedItems : items).at(-1);
    anchor.classList.add("ra-ghost-last");
    anchor.insertAdjacentHTML("afterend", renderGuestInvite(page, guestInviteActions, count).replace("ra-invite ", "ra-invite ra-invite--overlay "));
  });
}

function enterGuest() {
  state.isGuest = true;
  document.querySelector(".nav-profile strong").textContent = "Browsing as guest";
  document.querySelector(".nav-profile .avatar").innerHTML = '<i class="fa-regular fa-user" aria-hidden="true"></i>';
  document.querySelector(".nav-profile small").textContent = "Join free to unlock everything";
  const destination = guestPanels.has(state.pendingPanel) ? state.pendingPanel : "dashboard";
  state.pendingPanel = "dashboard";
  syncGuestPreviews();
  showPanel(destination);
  showToast("You’re browsing as a guest. Join free anytime to see everything.");
}

/** Guests who reach for a member feature are invited to join, then brought back here. */
function inviteToJoin(message, returnPanel = state.panel) {
  state.pendingPanel = returnPanel;
  startOnboarding();
  showScreen("onboarding");
  showToast(message);
}

function updateStickyHeader() {
  siteHeader?.classList.toggle("is-scrolled", state.screen === "landing" && window.scrollY > 40);
}

window.addEventListener("scroll", updateStickyHeader, { passive: true });

function showToast(message) {
  toastMessage.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2600);
}

function showScreen(name, updateHash = true) {
  if (name === "app" && !state.isAuthenticated && !state.isGuest) {
    name = "login";
    showToast("Sign in to enter your private Chinstrap workspace.");
  }
  state.screen = name;
  screens.forEach((screen) => {
    screen.classList.toggle("active", screen.id === `screen-${name}`);
  });
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  updateStickyHeader();
  if (updateHash) history.pushState(null, "", name === "landing" ? "#home" : `#${name}`);
}

/* ---------- Organizations: verified ownership (shared with Mobile and Chinstrap.com) ---------- */
let orgView = null;
function openOrg(route = "claim", push = true) {
  showScreen("org", false);
  if (push) history.pushState(null, "", `#org/${route}`);
  const host = document.getElementById("org-host");
  if (orgView) orgView.update(route);
  else orgView = mountOrg(host, {
    route,
    variant: "web",
    scroller: document.scrollingElement,
    go: (r) => openOrg(r),
    exit: () => (state.isAuthenticated ? showPanel("dashboard") : showScreen("landing")),
    user: () => ({ loggedIn: state.isAuthenticated, email: state.member?.email || "", name: state.member?.name || "" }),
    signInOwner: ({ name, email }) => {
      state.member = { role: "organization", email, name, profile: { fullName: name }, setupIndex: 0, profileDone: false, reviewDone: false, questDismissed: false, creditGranted: false };
      state.isAuthenticated = true;
      state.isGuest = false;
      syncGuestPreviews();
      updateMemberChrome();
      renderHomeQuest();
    },
    onOwnerActive: () => { if (state.member) state.member.profileDone = true; renderHomeQuest(); },
    toast: showToast,
  });
  window.scrollTo(0, 0);
}

function showPanel(name, updateHash = true) {
  if (!state.isAuthenticated && !(state.isGuest && guestPanels.has(name))) {
    state.pendingPanel = name;
    showScreen("login", updateHash);
    if (state.isGuest) showToast("That’s part of your free account. Join or sign in to open it.");
    return;
  }
  state.panel = name;
  showScreen("app", false);
  panels.forEach((panel) => {
    panel.classList.toggle("active", panel.id === `panel-${name}`);
  });
  document.querySelectorAll(".sidebar-nav [data-panel], .mobile-nav [data-panel]").forEach((button) => {
    button.classList.toggle("active", button.dataset.panel === name);
  });
  if (name === "profile-setup") renderProfileSetup();
  if (name === "dashboard") renderHomeQuest();
  if (name === "reviews") renderReviews();
  if (name === "insight") renderInsight();
  window.scrollTo({ top: 0, behavior: "instant" });
  if (updateHash) history.pushState(null, "", `#${name}`);
}

function renderInsight() {
  const badge = document.querySelector('.sidebar-nav [data-panel="insight"] b');
  renderInsightWeb(document.getElementById("insight-web-root"), {
    name: state.member?.profile?.fullName || state.member?.name || "Jamie Smith",
    credits: Number(badge?.textContent) || 0,
    onCredits: (n) => {
      if (badge) badge.textContent = String(n);
    },
    toast: showToast,
  });
}

/* ---------- A) Pre-app signup: role → email → code → password → app ---------- */

const onboardingForm = document.getElementById("onboarding-form");
const asideCopy = {
  role: ["Start with your role.", "Pick how you’ll use Chinstrap. Everything else happens inside the app."],
  email: ["Four quick steps.", "Role, name and email, code, password. Then you’re in."],
  code: ["One quick check.", "Confirming your email keeps your account secure."],
  password: ["Last step.", "Your password is never stored in this browser."],
};
const stepHints = { role: "Choose your experience", email: "Who you are", code: "Confirm it’s you", password: "Secure your account" };

function onboardingFlow() {
  return signupFlow({ social: state.onboarding.social });
}

function captureOnboarding() {
  if (!onboardingForm.querySelector(".ob-grid")) return;
  Object.assign(state.onboarding.values, readValues(onboardingForm));
}

function setOnboardingStep(index) {
  const flow = onboardingFlow();
  const ob = state.onboarding;
  ob.index = Math.max(0, Math.min(flow.length - 1, index));
  const step = flow[ob.index];
  const persona = personas[ob.role];
  const social = '<div class="auth-divider ob-social-divider"><span>or continue with</span></div><div class="social-login"><button type="button" data-ob-social="google"><i class="fa-brands fa-google"></i> Google</button><button type="button" data-ob-social="apple"><i class="fa-brands fa-apple"></i> Apple</button></div>';
  onboardingForm.dataset.step = String(ob.index + 1);
  onboardingForm.innerHTML = renderStep(step, ob.role, ob.values, { prefix: "web", headingTag: "h1", gridClass: "form-grid", roleClass: "choice-grid choice-grid--roles", social });
  syncConditional(onboardingForm);
  document.getElementById("step-label").textContent = `Step ${ob.index + 1} of ${flow.length}`;
  document.getElementById("progress-fill").style.width = `${((ob.index + 1) / flow.length) * 100}%`;
  const selection = document.getElementById("onboarding-selection");
  selection.hidden = step.kind !== "role";
  selection.textContent = persona ? `Joining as ${persona.article}` : "Choose a role to continue";
  document.getElementById("step-back").style.visibility = ob.index === 0 ? "hidden" : "visible";
  const nextLabel = { role: "Continue", email: "Send code", code: "Verify email", password: "Enter Chinstrap" }[step.kind];
  document.getElementById("step-next").innerHTML = `${nextLabel} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>`;
  const [title, copy] = asideCopy[step.kind];
  document.getElementById("onboarding-aside-title").textContent = title;
  document.getElementById("onboarding-aside-copy").textContent = copy;
  document.getElementById("onboarding-step-map").innerHTML = flow
    .map((s, i) => `<button type="button" class="${i === ob.index ? "active" : i < ob.index ? "complete" : ""}" data-onboarding-jump="${i}" ${i === ob.index ? 'aria-current="step"' : ""} ${i > ob.index ? "disabled" : ""}><i>${i + 1}</i><span><strong>${s.title}</strong><small>${stepHints[s.kind]}</small></span></button>`)
    .join("");
  document.querySelector(".onboarding__main")?.scrollTo({ top: 0, behavior: "smooth" });
  if (state.screen === "onboarding") {
    window.scrollTo({ top: 0, behavior: "instant" });
    onboardingForm.querySelector("h1")?.focus({ preventScroll: true });
  }
}

function startOnboarding(role = "") {
  state.onboarding = { role: personas[role] ? role : "", index: 0, values: {}, social: false };
  setOnboardingStep(0);
}

function selectRole(role) {
  if (!personas[role]) return;
  state.onboarding.role = role;
  setOnboardingStep(0);
  onboardingForm.querySelector(`[data-ob-role="${role}"]`)?.focus({ preventScroll: true });
}

function completeSignup(provider = "email") {
  captureOnboarding();
  const { role, values } = state.onboarding;
  const email = provider === "email" ? values.email : "jamie.smith@example.com";
  state.member = {
    role,
    email,
    name: provider === "email" ? values.name.trim() : "Jamie Smith",
    profile: {},
    setupIndex: 0,
    profileDone: false,
    reviewDone: false,
    questDismissed: false,
    creditGranted: false,
  };
  state.member.profile.fullName = state.member.name;
  state.isAuthenticated = true;
  state.isGuest = false;
  syncGuestPreviews();
  // A new account always starts on Home; returning to a saved panel only applies to sign-in.
  state.pendingPanel = "dashboard";
  updateMemberChrome();
  showPanel("dashboard");
  showToast(`You’re in. Welcome to Chinstrap.`);
}

function updateMemberChrome() {
  const m = state.member;
  if (!m) return;
  const name = m.profile.fullName || m.name;
  document.querySelector(".nav-profile strong").textContent = name;
  document.querySelector(".nav-profile .avatar").textContent = name.split(/[\s._-]+/).map((part) => part[0] || "").join("").slice(0, 2).toUpperCase();
  document.querySelector(".nav-profile small").textContent = `${personas[m.role]?.label || "Organization owner"} · Free`;
}

/* ---------- B) In-app profile completion (inside the app shell, sidebar visible) ---------- */

const profileRoot = document.getElementById("profile-setup-root");

function renderProfileSetup() {
  const m = state.member;
  if (m?.role === "organization") { openOrg("owner-setup"); return; }
  if (!m) {
    profileRoot.innerHTML = '<p class="profile-setup__empty">Create an account to set up your profile.</p>';
    return;
  }
  const flow = profileFlow(m.role);
  m.setupIndex = Math.max(0, Math.min(flow.length - 1, m.setupIndex));
  const step = flow[m.setupIndex];
  const last = m.setupIndex === flow.length - 1;
  const quest = questRoles.has(m.role);
  profileRoot.innerHTML = `<header class="profile-setup__head"><div><span class="panel-kicker"><i class="fa-solid fa-id-card" aria-hidden="true"></i> Profile setup · ${personas[m.role].label}</span><p class="profile-setup__lede">${quest ? "Play 1 of your Insight quest. Finish this and leave one review to unlock a free Insight Athlete credit." : "Help people find and trust you. You can come back to this anytime."}</p></div><button class="button button--text" type="button" data-panel="dashboard">Save &amp; exit</button></header>
    <ol class="profile-setup__steps">${flow.map((s, i) => `<li class="${i === m.setupIndex ? "current" : i < m.setupIndex ? "complete" : ""}"><span>${i < m.setupIndex ? '<i class="fa-solid fa-check" aria-hidden="true"></i>' : i + 1}</span>${s.title}</li>`).join("")}</ol>
    <form class="surface profile-setup__card" id="profile-setup-form" novalidate>${renderStep(step, m.role, m.profile, { prefix: "setup", headingTag: "h2", gridClass: "form-grid", roleClass: "" })}
      <footer class="profile-setup__actions"><button class="button button--secondary" type="button" data-setup-back ${m.setupIndex === 0 ? "hidden" : ""}>Back</button>${step.skippable ? `<button class="skip-link" type="button" data-setup-skip>${step.skippable} →</button>` : ""}<button class="button button--primary" type="submit">${last ? "Finish profile" : "Continue"} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></footer>
    </form>`;
  syncConditional(document.getElementById("profile-setup-form"));
}

function captureProfileSetup() {
  const form = document.getElementById("profile-setup-form");
  if (form && state.member) Object.assign(state.member.profile, readValues(form));
}

function advanceProfileSetup(skipped = false) {
  const m = state.member;
  const form = document.getElementById("profile-setup-form");
  const flow = profileFlow(m.role);
  const step = flow[m.setupIndex];
  if (!skipped && !validateStep(form, step, m.role)) return;
  captureProfileSetup();
  if (m.setupIndex < flow.length - 1) {
    m.setupIndex += 1;
    renderProfileSetup();
    document.querySelector("#profile-setup-form h2")?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  if (step.key === "link") {
    if (!skipped && m.profile.athlete && !m.profile.linkRequest) m.profile.linkRequest = m.profile.athlete;
    if (skipped && !m.profile.linkRequest) m.profile.athlete = "";
  }
  m.profileDone = true;
  updateMemberChrome();
  showPanel("dashboard");
  const linked = m.profile.linkRequest ? `Link request sent to ${lookupLabel("athletes", m.profile.linkRequest)}. ` : "";
  showToast(questRoles.has(m.role) && !m.reviewDone ? `${linked}Profile complete. One play left: leave a review.` : `${linked}Profile complete.`);
  checkQuestReward();
}

/* ---------- C) Home quest banner (Athlete + Parent only) ---------- */

function renderHomeQuest() {
  const root = document.getElementById("home-quest");
  const m = state.member;
  if (!root) return;
  if (!m) {
    root.innerHTML = "";
    return;
  }
  if (questRoles.has(m.role)) {
    root.innerHTML = m.questDismissed ? "" : renderQuestBanner(m.role, m, {
      profile: 'data-panel="profile-setup"',
      review: 'data-review-open',
      insight: 'data-panel="insight"',
      dismiss: "data-quest-dismiss",
    });
    return;
  }
  if (m.role === "organization") {
    const owned = orgOwnedBy(m.email);
    root.innerHTML = owned?.status === "invited" ? `<button type="button" class="profile-nudge" data-org="owner-setup"><i class="fa-solid fa-building" aria-hidden="true"></i><span><strong>Finish setting up ${owned.name}</strong><small>Update its profile, sports and teams to make it active.</small></span><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>` : "";
    return;
  }
  // TODO(incentive): Coach / Agent / Organization need their own incentive. Do not reuse the Insight quest banner.
  root.innerHTML = m.profileDone ? "" : `<button type="button" class="profile-nudge" data-panel="profile-setup"><i class="fa-solid fa-id-card" aria-hidden="true"></i><span><strong>Finish your ${personas[m.role].label.toLowerCase()} profile</strong><small>Add your organization, team and verification.</small></span><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>`;
}

function checkQuestReward() {
  const m = state.member;
  if (!m || !questRoles.has(m.role) || m.creditGranted || !m.profileDone || !m.reviewDone) return;
  m.creditGranted = true;
  m.questDismissed = false;
  const badge = document.querySelector('.sidebar-nav [data-panel="insight"] b');
  if (badge) badge.textContent = String(Number(badge.textContent) + 1);
  renderHomeQuest();
  showToast("Quest complete. Your free Insight Athlete credit is unlocked.");
}

function updateComparison() {
  document.querySelectorAll(".compare-count").forEach((counter) => {
    counter.textContent = state.comparison.size;
  });
  document.querySelectorAll(".check[data-compare]").forEach((button) => {
    const selected = state.comparison.has(button.dataset.compare);
    button.classList.toggle("selected", selected);
    button.innerHTML = selected ? '<i class="fa-solid fa-check" aria-hidden="true"></i>' : "";
    button.setAttribute(
      "aria-label",
      `${selected ? "Remove" : "Add"} ${button.dataset.compare} ${selected ? "from" : "to"} comparison`,
    );
  });
}

function authenticatePrototype() {
  state.isAuthenticated = true;
  state.isGuest = false;
  syncGuestPreviews();
  const destination = state.pendingPanel || "dashboard";
  state.pendingPanel = "dashboard";
  showPanel(destination);
  showToast("Signed in securely. Welcome back, Jamie.");
}

document.addEventListener("click", (event) => {
  const screenButton = event.target.closest("[data-screen]");
  if (screenButton) {
    if (screenButton.dataset.screen === "onboarding") startOnboarding(screenButton.dataset.role || state.onboarding.role);
    showScreen(screenButton.dataset.screen);
  }

  const panelButton = event.target.closest("[data-panel]");
  if (panelButton) showPanel(panelButton.dataset.panel);

  const scrollButton = event.target.closest("[data-scroll]");
  if (scrollButton) {
    showScreen("landing", false);
    document.querySelectorAll(".site-nav .nav-pill").forEach((item) => {
      item.classList.toggle("active", item === scrollButton);
    });
    requestAnimationFrame(() => document.getElementById(scrollButton.dataset.scroll)?.scrollIntoView({ behavior: "smooth" }));
  }

  if (event.target.closest("[data-logout]")) {
    state.isAuthenticated = false;
    state.isGuest = false;
    syncGuestPreviews();
    state.pendingPanel = "dashboard";
    showScreen("landing");
    showToast("You’re signed out. Your private workspace is locked.");
  }

  const demoLogin = event.target.closest("[data-demo-login]");
  if (demoLogin) authenticatePrototype();

  const roleChoice = event.target.closest("[data-ob-role]");
  if (roleChoice && roleChoice.dataset.obRole === "organization") { openOrg("claim"); return; }
  if (roleChoice && !roleChoice.disabled) selectRole(roleChoice.dataset.obRole);

  const onboardingJump = event.target.closest("[data-onboarding-jump]");
  if (onboardingJump && Number(onboardingJump.dataset.onboardingJump) < state.onboarding.index) {
    captureOnboarding();
    setOnboardingStep(Number(onboardingJump.dataset.onboardingJump));
  }

  const social = event.target.closest("[data-ob-social]");
  if (social) {
    state.onboarding.social = true;
    completeSignup(social.dataset.obSocial);
  }

  if (event.target.closest("[data-quest-dismiss]") && state.member) {
    state.member.questDismissed = true;
    renderHomeQuest();
  }

  if (event.target.closest("[data-setup-skip]")) advanceProfileSetup(true);

  if (event.target.closest("[data-setup-back]") && state.member) {
    captureProfileSetup();
    state.member.setupIndex -= 1;
    renderProfileSetup();
  }

  const interest = event.target.closest(".interest-grid button");
  if (interest) interest.classList.toggle("selected");

  const switchButton = event.target.closest(".switch");
  if (switchButton) switchButton.classList.toggle("on");

  const verificationMethod = event.target.closest("[data-verification-method]");
  if (verificationMethod) {
    document.querySelectorAll("[data-verification-method]").forEach((button) => button.classList.toggle("active", button === verificationMethod));
    document.querySelectorAll("[data-verification-content]").forEach((content) => content.classList.toggle("active", content.dataset.verificationContent === verificationMethod.dataset.verificationMethod));
  }

  const compareButton = event.target.closest("[data-compare]");
  if (compareButton) {
    const name = compareButton.dataset.compare;
    if (state.comparison.has(name)) state.comparison.delete(name);
    else state.comparison.add(name);
    updateComparison();
    showToast(`${name} ${state.comparison.has(name) ? "added to" : "removed from"} comparison.`);
  }

  const saveButton = event.target.closest("[data-save]");
  if (saveButton) {
    saveButton.classList.toggle("saved");
    const saved = saveButton.classList.contains("saved");
    const icon = saveButton.querySelector("i");
    if (icon) icon.className = saved ? "fa-solid fa-bookmark" : "fa-regular fa-bookmark";
    showToast(`${saveButton.dataset.save} ${saved ? "saved" : "removed from saved programs"}.`);
  }

  const toastButton = event.target.closest("[data-toast]");
  if (toastButton) showToast(toastButton.dataset.toast);

  const reviewCategory = event.target.closest("[data-review-category]");
  if (reviewCategory) {
    state.reviewCategory = reviewCategory.dataset.reviewCategory;
    document.querySelectorAll("[data-review-category]").forEach((button) => button.classList.toggle("active", button === reviewCategory));
    filterReviewEntities();
  }

  const reviewView = event.target.closest("[data-review-view]");
  if (reviewView) showReviewDetail(reviewView.closest("[data-review-card]"));

  if (event.target.closest("[data-guest]")) enterGuest();

  if (event.target.closest("[data-ra-join]")) {
    closeReviewStory();
    inviteToJoin(state.panel === "reviews" ? "Join free to read every review." : "Join free to see everything on Chinstrap.", state.panel);
    return;
  }
  if (event.target.closest("[data-ra-signin]")) {
    closeReviewStory();
    state.pendingPanel = state.panel;
    showScreen("login");
    return;
  }
  const storyButton = event.target.closest("[data-ra-open]");
  if (storyButton) openReviewStory(storyButton.dataset.raOpen);
  if (event.target.closest("[data-ra-close]")) closeReviewStory();

  // Writing a review needs an account: invite guests to join first.
  if (!state.isAuthenticated && event.target.closest("[data-review-entity], [data-review-open], [data-modal]")) {
    inviteToJoin("Join free to share your experience. It only takes a minute.");
    return;
  }

  const orgLink = event.target.closest("[data-org]");
  if (orgLink) { openOrg(orgLink.dataset.org); return; }
  if (event.target.closest("[data-org-exit]")) { state.isAuthenticated ? showPanel("dashboard") : showScreen("landing"); return; }
  const reviewEntity = event.target.closest("[data-review-entity]");
  if (reviewEntity) openReviewModal(reviewEntity.dataset.reviewEntity, reviewEntity.dataset.reviewKind);

  if (event.target.closest("[data-review-open]")) openReviewModal();

  const modalButton = event.target.closest("[data-modal]");
  if (modalButton) openReviewModal("Northstar Academy", "Club program");

  if (event.target.closest("[data-modal-close]")) closeReviewModal();

  const ratingButton = event.target.closest("[data-rating]");
  if (ratingButton) {
    const rating = Number(ratingButton.dataset.rating);
    document.querySelectorAll("[data-rating]").forEach((button) => {
      button.classList.toggle("selected", Number(button.dataset.rating) <= rating);
    });
  }

  const filter = event.target.closest(".filters .pill, .review-filters .pill");
  if (filter) {
    filter.parentElement.querySelectorAll(".pill").forEach((pill) => pill.classList.remove("active"));
    filter.classList.add("active");
    showToast(`Filter updated: ${filter.textContent.trim()}`);
  }

  const socialTab = event.target.closest("[data-social-tab]");
  if (socialTab) {
    socialTab.parentElement.querySelectorAll("[data-social-tab]").forEach((button) => button.classList.remove("active"));
    socialTab.classList.add("active");
    showToast(`${socialTab.textContent.trim()} feed selected.`);
  }

  const socialLike = event.target.closest("[data-social-like]");
  if (socialLike) {
    const liked = socialLike.classList.toggle("liked");
    const icon = socialLike.querySelector("i");
    const label = socialLike.querySelector("span");
    if (icon) icon.className = liked ? "fa-solid fa-heart" : "fa-regular fa-heart";
    if (label) label.textContent = liked ? "Liked" : "Like";
    showToast(liked ? "Added to your reactions." : "Reaction removed.");
  }

  const followButton = event.target.closest("[data-follow]");
  if (followButton) {
    const following = followButton.classList.toggle("following");
    followButton.textContent = following ? "Following" : "Follow";
    showToast(following ? "Added to your sports network." : "Removed from your sports network.");
  }

  if (event.target.closest("[data-composer-focus]")) {
    document.getElementById("community-post-input").focus();
  }
});

onboardingForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const flow = onboardingFlow();
  const step = flow[state.onboarding.index];
  if (!validateStep(onboardingForm, step, state.onboarding.role)) return;
  captureOnboarding();
  if (step.kind === "email") showToast(`We sent a 6-digit code to ${state.onboarding.values.email}.`);
  if (step.kind === "code") showToast("Email verified.");
  if (state.onboarding.index < flow.length - 1) setOnboardingStep(state.onboarding.index + 1);
  else completeSignup();
});

document.addEventListener("submit", (event) => {
  if (event.target.id !== "profile-setup-form") return;
  event.preventDefault();
  advanceProfileSetup();
});

document.getElementById("step-back").addEventListener("click", () => {
  captureOnboarding();
  setOnboardingStep(state.onboarding.index - 1);
});

installOnboardingControls({
  notify: showToast,
  onLink: (id) => showToast(`Link request sent to ${lookupLabel("athletes", id)}.`),
});

document.getElementById("login-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const email = document.getElementById("login-email");
  const password = document.getElementById("login-password");
  if (!email.value.trim() || !password.value.trim()) {
    showToast("Enter an email and password to continue.");
    return;
  }
  authenticatePrototype();
});

document.getElementById("toggle-password").addEventListener("click", (event) => {
  const input = document.getElementById("login-password");
  const showing = input.type === "text";
  input.type = showing ? "password" : "text";
  event.currentTarget.innerHTML = showing ? '<i class="fa-regular fa-eye"></i>' : '<i class="fa-regular fa-eye-slash"></i>';
  event.currentTarget.setAttribute("aria-label", showing ? "Show password" : "Hide password");
});

document.getElementById("landing-search").addEventListener("submit", (event) => {
  event.preventDefault();
  showPanel("discover");
});

document.getElementById("app-search").addEventListener("submit", (event) => {
  event.preventDefault();
  showToast("24 verified programs found near Chicago.");
});

document.getElementById("community-post-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.getElementById("community-post-input");
  if (!input.value.trim()) {
    input.focus();
    showToast("Write a short update first.");
    return;
  }
  input.value = "";
  showToast("Update shared with your community.");
});

document.getElementById("message-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = event.currentTarget.querySelector("input");
  if (!input.value.trim()) return;
  const message = document.createElement("p");
  message.className = "mine";
  message.textContent = input.value.trim();
  document.querySelector(".message-list").appendChild(message);
  input.value = "";
  showToast("Message sent to Northstar Admissions.");
});

function submitReview(review) {
  state.reviewTarget = review.targetName;
  closeReviewModal();
  const firstReview = !state.hasReviewed;
  state.hasReviewed = true;
  (state.myReviews ||= []).unshift(review);
  renderReviews();
  showToast(firstReview ? `Thanks for reviewing ${review.targetName}. Every review is now unlocked for you.` : `Review for ${review.targetName} saved. Verification is next.`);
  if (state.member && !state.member.reviewDone) {
    state.member.reviewDone = true;
    renderHomeQuest();
    checkQuestReward();
  }
}

document.getElementById("review-entity-search").addEventListener("input", filterReviewEntities);


document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeReviewModal();
});

window.addEventListener("popstate", () => {
  const route = location.hash.replace("#", "") || "home";
  if (route.startsWith("org/")) openOrg(route.slice(4), false);
  else if (route === "home") showScreen("landing", false);
  else if (route === "login") showScreen("login", false);
  else if (route === "onboarding") showScreen("onboarding", false);
  else showPanel(document.getElementById(`panel-${route}`) ? route : "dashboard", false);
});

const initialRoute = location.hash.replace("#", "") || "home";
if (initialRoute.startsWith("org/")) openOrg(initialRoute.slice(4), false);
else if (initialRoute === "home") showScreen("landing", false);
else if (initialRoute === "login") showScreen("login", false);
else if (initialRoute === "onboarding") showScreen("onboarding", false);
else showPanel(document.getElementById(`panel-${initialRoute}`) ? initialRoute : "dashboard", false);
startOnboarding();
renderHomeQuest();
renderReviews();
window.__feedbackContext = () => ({
  screen: state.screen,
  panel: state.screen === "app" ? state.panel : undefined,
  role: state.member?.role || (state.isAuthenticated ? "demo" : "guest"),
  step: state.screen === "onboarding" ? onboardingFlow()[state.onboarding.index]?.key : state.panel === "profile-setup" ? profileFlow(state.member?.role)[state.member?.setupIndex || 0]?.key : undefined,
});
updateComparison();
