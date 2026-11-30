# Prototype Instructions

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

Publishing is automatic and needs no extra approval: once a change is verified locally (running in the browser, no console errors), commit it and run `npm run ship`. It builds, runs `test:sites`, refuses uncommitted changes, then pushes to `origin` `main` (fast-forward only) and the current branch. Vercel (`chinstrap-prototype`) is connected to `origin` and deploys `main` to https://chinstrap-prototype.vercel.app. No pull requests. Never force-push.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.

## Durable prototype direction

- Treat the landing page as the primary presentation moment: cinematic, realistic, high-energy, and visually dimensional rather than a conventional SaaS split hero.
- Use an original full-bleed sports-community photograph, deep overlays, floating evidence layers, and strong editorial typography.
- The hero should have a centered white notch/tab that holds the official Chinstrap logo, echoing the approved reference composition without cloning it.
- Bring the mobile product's social layer into the web prototype: a personalized highlights feed, posts and media, reactions, comments, creator profiles, notifications, network discovery, and post creation.
- Preserve the evidence-first discovery, comparisons, verified reviews, messages, profile, and role-aware onboarding already established in the web prototype.
- Keep authenticated navigation in a left sidebar. Keep the public landing header separate.
- Use the original project's light cream app-download banner and sports imagery as the reference for that section.
- Keep the athlete-story image a transparent athlete cutout over the CSS halo; do not bake a rectangular green background into the image, because its edge cuts across the face visually.
- Keep the hero, athlete story, community preview, discovery playground, signal wall, and Insight AI sections compact enough to scan on a laptop: moderate headline sizes, smaller imagery, and restrained vertical spacing. Retain readable copy and usable controls on mobile.
- User authorized Firebase Hosting deployment to `prototype-7b5bd` and Vercel production deploys of the `chinstrap-prototype` project. Original Chinstrap projects are read-only references.
- GitHub destination is the user's own fork, `https://github.com/hemantdf975-lgtm/prototype.git` (remote `origin`). Push directly to it; no pull requests needed. `upstream` (`Aditya-2125/prototype`) is fetch-only: its `main` commit `cb89dfe` contains hidden obfuscated code in `init` and `vite.config.mjs` that runs on `npm run dev`/`build`. Never merge, check out or run anything from it until Aditya has cleaned it.
- Onboarding is two different experiences (web and mobile share `src/onboarding.js`):
  - A) Pre-app signup is account creation only: select role → full name + email → 6-digit email code → create + confirm password (min 8 chars, one uppercase, one lowercase, one special character; live checklist; must match) → enter the app. The signup name is shown in the app immediately and pre-fills the profile's full name. No sport, school, location, or other persona data here.
  - B) Profile completion happens inside the app, in the normal app chrome (web sidebar / bottom nav, mobile tab bar visible), at `#profile-setup`. It is opened from the Home banner, never forced. The persona steps below live here. Do not add fields, steps, or preference data:
  - Athlete (3): full name, profile name, date of birth (13+), gender, location · primary sport, level of play, current/former athlete · school/organization, team, graduation year, school/work email.
  - Parent (2): relationship to athlete, location · search an athlete and send a link request (skippable).
  - Coach (3): name, location, organization type · school/organization then team/club · school email, school address, sport, 2–3 documents ("Verify later" allowed).
  - Agent (3): same as Coach, but step 3 verifies a business: business email, or search/create a business listing.
  - Organization: no onboarding flow; the role card stays disabled ("Coming soon").
- Location is required and search-and-select. School, organization, team, athlete, and business fields are search-and-select only, never free text (the only free text is naming a newly created business listing). No goals, budget, travel, priority, specialty, or plan fields in onboarding.
- Home banner (Athlete and Parent only): the gamified "Insight quest" card (`renderQuestBanner`) sells Insight Athlete with specific copy. Two plays (complete profile, leave one review) together unlock a free Insight Athlete credit, and the copy states that reward. Coach, Agent and Organization must not reuse it: they get a plain "Finish your profile" nudge plus a TODO for their own incentive.
- Review access (shared `src/review-access.js`, web + mobile): guests ("Continue as guest", also on web sign-in/sign-up) browse public screens and see 2 reviews per listing, then a blurred preview with a "Join free" invitation; opening a single review as a guest shows a join invitation. Signed-in members who haven't written a review see 5, then "N more reviews. Write one to unlock them." with a CTA into the review flow. Writing any review unlocks all. Guests get the same preview treatment on Home, Explore/Discover and Community: Home shows the hero and program picks (personal shortcuts hidden) with the rest blurred, Explore shows 2 programs, Community shows 1 post, each followed by a single "Join free" invitation. Signed-in members always see these pages in full; give-to-get applies to reviews only. Tone is inviting: never "blocked", "denied" or "restricted"; locked content stays visible (blurred/counted) and every lock has one clear next action.
- Prototype feedback widget: the "Feedback" button in the prototype header (`src/feedback.js`) captures a note, the screen reference, and a screenshot. On the dev server, notes are written to `feedback/` (`FEEDBACK.md`, `notes.json`, `screens/*.jpg`, git-ignored); always read `feedback/FEEDBACK.md` when asked to work through feedback. Notes also stay in the browser (IndexedDB) with Copy all / Export JSON for hosted builds.

- Keep a separate mobile app prototype at `mobile.html`, with implementation in `src/mobile/`. It must use dedicated mobile screens, bottom tabs, profile navigation, and app-style flows, rather than reuse the responsive web layout. Both entry points must expose a Web / Mobile switch and be included in production builds.

- Make Insight AI the prominent labeled center tab in the mobile prototype. The accepted bottom navigation is Home, Explore, Insight AI, Reviews, Community. Community opens directly to its feed, with Messages opened from the top-right chat icon. Do not show a Feed / Messages segmented bar. Profile is accessed from the top-left avatar/name on Home. Home has Notifications and Settings in the top-right corner. Keep global navigation visible within profile and community flows.
- Include welcome, prefilled sign-in, the 4-step pre-app signup, password recovery, and in-app profile completion. Signup verifies email with a simulated 6-digit code (any 6 digits are accepted). Google/Apple sign-up skips the email, code and password steps. Keep authentication explicitly simulated, and never persist passwords. Show athlete results and recommendations before billing controls.
- Preserve the earlier visual Home: sports-photo hero, quick actions, Insight banner, program cards, and a community preview. The user explicitly rejected the later statistics/task dashboard and asked to restore this version.

- The web prototype is the source of truth for all mobile features, review entities, eligibility, content, and flows. Do not copy the original native app’s restrictions or information architecture. In particular, support reviews of coaches and agents, schools and universities, clubs, and events exactly as the web prototype does. The native reference only informs the prominent center Insight entry.

- Community’s top-right action is a chat/messages icon opening its Messages screen. Put post creation in a floating plus button at the bottom-right of the Feed, above the bottom tabs; keep the button fixed while the feed scrolls and hide it in Messages.
- Reviews uses the same five category chips as the web prototype, with horizontal scrolling on phones; do not replace these chips with a dropdown.
- Community post actions use an evenly aligned Like / Comment / Share / Save toolbar with consistent icon sizes, visible counts, and at least 44 px tap targets.

- Present the mobile UI as a finished app: no visible demo/prototype/sample/preview disclaimers in app screens. Settings uses Account, Preferences, Support, and Log out; guests see Sign in / Create account. Use standard switches for privacy and notifications. Continue as guest is available from welcome/auth. Keep the implementation local and simulated; explain backend limitations in the handoff instead of product copy.
- Profile’s header Back button always returns directly to Home from every profile tab (Overview, Posts, Network), independent of navigation history. Share and Save in community post footers are icon-only; retain accessible labels and Like/Comment counts.
- Sign-in and account creation inherit the web app’s green gradient, white form card, lock/user icon, typography, field layout, and social buttons. Signup uses the shared role-first flow with visible role cards and persistent Back/Continue controls.
- Guests may browse public Home, programs, events, reviews, and feed. Gate personalized Insight results, saved lists, messages, posts, review writing, profile changes, follows, likes, reservations, and account/billing features behind a clear Sign in / Create account screen. Return to the requested feature after sign-in.
- Keep the authenticated web Home hero compact: roughly 350–430 px tall on desktop, smaller headline/spacing, and an absolutely positioned visual so the image's intrinsic height cannot expand the grid. Preserve the existing image and two-column composition; show the journey strip below it sooner.

- Mobile authentication follows the web prototype’s easy access: prefill `demo@chinstrap.com` / `chinstrap`, accept any non-empty email text and password, and let Google/Apple sign in immediately. Create account opens role selection, then full name + email, code and password; “Enter Chinstrap” always opens Home; returning to a requested member feature applies to sign-in only, never to a new account. Persona details are completed later from the Home banner. Never store passwords.

- Match the mobile welcome hero to the web landing page: center the official logo in the white cutout at the top of the photo, using the existing header-notch asset. Keep the combined branding/photo height restrained so welcome actions stay close by.

- Mobile Create post uses a real photo/file picker with image preview, change, and remove controls instead of preset photo choices. Posted photos appear in the feed and remain available after reload; keep this within the local prototype’s existing storage model.

- Keep a third prototype version, "Chinstrap.com", at `site.html` with implementation in `src/site/`: a faithful replica of the live chinstrap.com UI and interactions, used as the baseline for subtle onboarding modifications without changing the rest of the site's appearance. All three entry points (Web / Mobile / Chinstrap.com) expose the switch and are included in production builds.
  - Public pages are DOM snapshots of the live site (`src/site/pages/*.html`) styled by the live site's compiled CSS copied verbatim into `src/site/vendor/`. Do not restyle them; refresh them from the live site when it changes.
  - Keep the live chinstrap.com UI intact after login (live header, pages and footer); only onboarding changes. Login and forgot password mirror the live site. Signup is the prototype's pre-app flow (role → name + email → 6-digit code → password → Enter Chinstrap) drawn with the live auth card, role cards and fields; Google/Apple skip email, code and password. Never store passwords; any 6-digit code is accepted.
  - Profile completion is in-app at `#/profile-setup`, uses the shared `src/onboarding.js` persona steps restyled by `src/site/site-onboarding.css`, and is opened from the Home banner placed under the live hero (Insight quest for Athlete/Parent, plain nudge for Coach/Agent) or the profile menu. Never forced.
  - Organization ownership follows the "Verified Organization Ownership" plan (shared store `src/site/org-store.js`): one verified owner per organization, linked to its official email. Org statuses: Unclaimed → Invited → Active (or Suspended).
    1. Claim at `#/organizations/claim` (`org-claim.js`). No account is needed. The claimant gives an official email and proof; a new listing can be requested if missing.
    2. The system checks the email: domain must match, no Gmail/personal or student addresses, office addresses (registrar@, admissions@, athletics@) preferred, website-listed addresses strongest. Otherwise an authorization letter is required.
    3. An admin approves or rejects every claim (never instant). The admin can also request a letter or log a call to the office number.
    4. Approval sends a single-use invite expiring in 72 h to the official email (`#/invite/<token>`, `owner.js`) and emails the organization's office.
    5. The owner sets their own password; it is never stored or shown to admins.
    6. Owner onboarding at `#/organizations/onboarding`.
    7. The organization becomes Active; owners manage it at `#/organizations/manage`.
    - The Organization signup card routes to the claim flow. The live "Claim Your Program Profile" / "Claim My Profile" buttons and the profile menu open it.
  - Admin portal at `#/admin/...` (`admin.js`, styled like the live /admin): Overview, Organizations (resend invite, suspend/reactivate, transfer, revoke), Organization claims, Invites, Email outbox (all simulated emails), Audit log, and a Workflow simulator that walks one organization through the 7 steps. The prototype bar on `site.html` links to it.
  - The ports of the old live role steppers (`src/site/roles/`, `#/signup/role/<role>`) are reference only and not linked from the flow. New in-app UI may use utilities from `src/site/site-inapp.css`; avoid `<p>` there because the live CSS has an unlayered `p` rule that overrides Tailwind colors and sizes.
  - Images live in `assets/site/` (same paths as the live `public/` folder) and are copied into the build by the `copy-site-assets` plugin in `vite.config.mjs`.
