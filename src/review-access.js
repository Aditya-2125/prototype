/*
 * Review access shared by the web (index.html) and mobile (mobile.html) prototypes.
 * - Guest: 2 reviews, then an invitation to join (the rest stays visible but blurred).
 * - Signed in, no review written yet: 5 reviews, then a give-to-get offer to write one.
 * - Signed in and has written a review: every review.
 * Copy is always inviting ("join", "unlock", "be part of it"); never "blocked", "denied" or "restricted".
 */

export const VISIBLE = { guest: 2, member: 5 };

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* Sample review pool per entity type. Each listing draws a deterministic set from its pool. */
const pools = {
  school: [
    ['Strong support on and off the field', 'Academic expectations were clear, the staff communicated early, and the athlete support team followed through.', 'Parent', 5],
    ['A competitive program with useful structure', 'Training and college preparation felt organized. Families would benefit from earlier updates when travel plans change.', 'Athlete', 4],
    ['Coaches who know every athlete by name', 'Even on a big roster, the staff tracked progress individually and checked in on grades as much as game film.', 'Parent', 5],
    ['Great facilities, busy schedule', 'The weight room and turf are excellent. Balancing practice with AP classes took some planning in the first semester.', 'Athlete', 4],
    ['Honest about playing time', 'The coaches told us up front where our son stood on the depth chart and what he needed to improve.', 'Parent', 4],
    ['Recruiting help made the difference', 'The staff sent film to college coaches and helped us understand which programs were realistic.', 'Alumni', 5],
    ['Good culture, communication could be faster', 'Teammates were supportive and the program felt like a family. Schedule changes sometimes came the night before.', 'Athlete', 3],
    ['Worth the commute', 'We drive forty minutes each way and have never regretted it. The development is real.', 'Parent', 5],
  ],
  club: [
    ['Clear development plan and excellent feedback', 'The staff explained where my athlete was progressing and where more work was needed. Communication stayed consistent.', 'Parent', 5],
    ['Strong experience; communication can improve', 'The experience was challenging in a positive way and the people cared about growth. A few schedule changes arrived late.', 'Athlete', 4],
    ['Exposure that actually led somewhere', 'Two showcase weekends led to real conversations with college coaches. The club prepared us for both.', 'Parent', 5],
    ['Demanding, in a good way', 'Sessions are intense and the expectations are high, but every drill has a purpose.', 'Athlete', 5],
    ['Travel costs add up', 'The coaching is excellent. Budget for tournament travel; it was more than we expected.', 'Parent', 3],
    ['A coach who believed in me', 'My coach pushed me to try a new position and it changed my season.', 'Athlete', 5],
    ['Well run front office', 'Registration, payments and schedules were easy to manage from day one.', 'Parent', 4],
    ['Great for serious players', 'If your athlete wants to compete at the next level, this is the place. Casual players may feel the pressure.', 'Alumni', 4],
  ],
  professional: [
    ['Advice was specific and actionable', 'Sessions focused on real development priorities, with honest feedback and a clear plan for what to work on next.', 'Athlete / client', 5],
    ['Professional, responsive, and transparent', 'Expectations, pricing, and next steps were explained up front. Follow-up was reliable throughout the season.', 'Parent', 5],
    ['Helped us navigate recruiting', 'We finally understood timelines, contact rules, and which schools were a realistic fit.', 'Parent', 5],
    ['Worth every session', 'My first step improved noticeably within six weeks. The video breakdowns were the best part.', 'Athlete / client', 5],
    ['Good guidance, busy calendar', 'Very knowledgeable. Booking sessions during peak season took some patience.', 'Parent', 4],
    ['Honest when it mattered', 'They told us a program was not the right fit, even though it was the one we wanted to hear about.', 'Parent', 5],
    ['Clear contract, no surprises', 'Every term was explained before we signed. We always knew what we were paying for.', 'Athlete / client', 4],
    ['Great mentor', 'Beyond the technical side, the mindset coaching helped me handle pressure in big games.', 'Athlete / client', 5],
  ],
  event: [
    ['Well organized and worth the trip', 'Check-in, schedules, and field directions were easy to follow. The competition level matched what was advertised.', 'Parent', 5],
    ['Good exposure with a few timing delays', 'The event delivered useful competition and coach visibility. More real-time updates would make schedule changes easier.', 'Coach / team staff', 4],
    ['College coaches were actually there', 'We counted more than twenty programs on the sidelines. Bring printed player profiles.', 'Parent', 5],
    ['Fields were in great shape', 'Every game was on quality turf and the referees were consistent.', 'Athlete / participant', 4],
    ['Parking was a challenge', 'Arrive early on Saturday. Otherwise a smooth and competitive weekend.', 'Parent', 3],
    ['Strong competition level', 'Every game was close. Our team learned more in two days than in a month of league play.', 'Coach / team staff', 5],
    ['Helpful staff', 'The volunteers knew the schedule and solved problems quickly.', 'Athlete / participant', 4],
    ['Will be back next year', 'Well run from start to finish. Worth it for the exposure alone.', 'Parent', 5],
  ],
};
const months = ['Sep 18', 'Sep 12', 'Sep 3', 'Aug 29', 'Aug 21', 'Aug 14', 'Aug 2', 'Jul 26'];

/** Returns the sample reviews for a listing: { id, title, text, role, stars, date }. */
export function reviewFeed(entityId, type) {
  const pool = pools[type] || pools.club;
  const offset = [...String(entityId)].reduce((sum, c) => sum + c.charCodeAt(0), 0) % pool.length;
  return pool.map((_, i) => {
    const [title, text, role, stars] = pool[(i + offset) % pool.length];
    return { id: `${entityId}:${i}`, title, text, role, stars, date: months[i] };
  });
}

/** 'guest' | 'member' (signed in, no review yet) | 'full' (signed in and has written a review). */
export function accessLevel({ signedIn, hasReviewed }) {
  if (!signedIn) return 'guest';
  return hasReviewed ? 'full' : 'member';
}

const stars = (n) => `<span class="ra-stars" aria-label="${n} out of 5 stars">${'<i class="fa-solid fa-star" aria-hidden="true"></i>'.repeat(n)}${'<i class="fa-regular fa-star" aria-hidden="true"></i>'.repeat(5 - n)}</span>`;

function card(review, attrs = '') {
  return `<article class="ra-review"><button type="button" class="ra-review__open" ${attrs} aria-label="Read the full review: ${esc(review.title)}"><header><span class="ra-avatar"><i class="fa-regular fa-user" aria-hidden="true"></i></span><span><strong>${esc(review.role)}</strong><small>Verified relationship · ${esc(review.date)}</small></span>${stars(review.stars)}</header><h3>${esc(review.title)}</h3><p>${esc(review.text)}</p><span class="ra-review__more">Read full review <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></span></button></article>`;
}

/**
 * Renders a listing's reviews with the right access state.
 * entity: { id, name, type, count }. actions: attribute strings / factories wired by each app:
 *   { join, signIn, write, open: (review) => attrs }.
 * opts.limit caps the full list (e.g. a 1-review preview on a program page).
 */
export function renderReviewList(entity, reviews, level, actions, opts = {}) {
  const total = Math.max(entity.count || reviews.length, reviews.length);
  const cap = level === 'guest' ? VISIBLE.guest : level === 'member' ? VISIBLE.member : reviews.length;
  const shown = reviews.slice(0, Math.min(cap, opts.limit ?? cap));
  const hiddenPreview = reviews.slice(shown.length, shown.length + 2);
  const remaining = total - shown.length;
  const list = shown.map((r) => card(r, actions.open(r))).join('');
  if (level === 'full') {
    return `<div class="ra-list">${list}</div>${opts.limit ? '' : `<p class="ra-footnote"><i class="fa-solid fa-unlock" aria-hidden="true"></i> All ${total} reviews unlocked, most relevant first. Thanks for sharing yours.</p>`}`;
  }
  if (opts.compact) {
    return `<div class="ra-list">${list}</div>${level === 'guest' ? `<div class="ra-invite ra-invite--compact"><span class="ra-invite__icon"><i class="fa-solid fa-users" aria-hidden="true"></i></span><p><strong>${remaining} more families have reviewed ${esc(entity.name)}.</strong> Join free to read them all.</p><button type="button" class="ra-cta" ${actions.join}>Join free</button></div>` : ''}`;
  }
  const ghost = `<div class="ra-ghosts" aria-hidden="true" inert>${hiddenPreview.map((r) => card(r)).join('')}</div>`;
  const invite = level === 'guest'
    ? `<div class="ra-invite"><span class="ra-invite__icon"><i class="fa-solid fa-users" aria-hidden="true"></i></span><span class="ra-invite__eyebrow">JOIN THE CONVERSATION</span><h3>See what ${remaining} other families are saying</h3><p>Create a free account to read every review of ${esc(entity.name)}. It takes less than a minute.</p><button type="button" class="ra-cta" ${actions.join}>Join free to read all ${total} reviews <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button><button type="button" class="ra-link" ${actions.signIn}>Already a member? Sign in</button></div>`
    : `<div class="ra-invite ra-invite--give"><span class="ra-invite__count"><b>${remaining}</b><small>more reviews</small></span><span class="ra-invite__eyebrow">GIVE ONE, GET THEM ALL</span><h3>${remaining} more reviews. Write one to unlock them.</h3><p>Chinstrap works because families share what they know. Review any coach, club, school or event you’ve experienced, and every review opens up for you.</p><ul class="ra-trade" aria-label="How it works"><li><i class="fa-solid fa-pen" aria-hidden="true"></i> You share one experience <small>about 2 minutes</small></li><li><i class="fa-solid fa-unlock" aria-hidden="true"></i> You read every review <small>on every listing</small></li></ul><button type="button" class="ra-cta" ${actions.write}>Write a review to unlock <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div>`;
  return `<div class="ra-list">${list}</div><div class="ra-locked ra-locked--${level}">${ghost}${invite}</div>`;
}

/** Full single review (members). */
export function renderReviewStory(entity, review) {
  return `<article class="ra-story"><header><span class="ra-avatar"><i class="fa-regular fa-user" aria-hidden="true"></i></span><span><strong>${esc(review.role)}</strong><small>Verified relationship · ${esc(review.date)} · ${esc(entity.name)}</small></span>${stars(review.stars)}</header><h2>${esc(review.title)}</h2><p>${esc(review.text)}</p><p>Overall, ${review.stars >= 4 ? 'we would recommend it to other families who want a clear plan and honest communication' : 'a solid experience with a few things to plan around; ask about schedules and costs up front'}.</p><footer><span class="ra-badge"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i> Verified relationship</span><span class="ra-badge ra-badge--soft">Moderated for authenticity</span></footer></article>`;
}

/** Invitation shown when a guest opens a specific review. */
export function renderStoryInvite(entity, review, actions) {
  return `<div class="ra-story-invite"><span class="ra-invite__icon"><i class="fa-solid fa-envelope-open-text" aria-hidden="true"></i></span><span class="ra-invite__eyebrow">THIS REVIEW IS WAITING FOR YOU</span><h2>Join free to read “${esc(review.title)}”</h2><p>Chinstrap members read every review of ${esc(entity.name)}, written by families and athletes with a verified relationship.</p><button type="button" class="ra-cta" ${actions.join}>Join free <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button><button type="button" class="ra-link" ${actions.signIn}>Already a member? Sign in</button></div>`;
}

/* ---------- Guest previews beyond reviews: Home, Explore, Community ---------- */

/** How much a guest sees before the invitation. Members always see everything on these pages. */
export const GUEST_PREVIEW = { explore: 2, community: 1 };

const guestCopy = {
  home: {
    icon: 'fa-house-user',
    eyebrow: 'MAKE IT YOURS',
    title: () => 'Your home gets better when you join',
    copy: 'Join free for program picks matched to you, your community feed, saved programs and messages.',
    cta: 'Join free',
  },
  explore: {
    icon: 'fa-compass',
    eyebrow: 'MORE PROGRAMS NEAR YOU',
    title: (n) => `See ${n ? `${n} more programs` : 'every program'} that could fit`,
    copy: 'Join free to compare every verified program, save favorites and see how each one fits you.',
    cta: 'Join free to explore everything',
  },
  community: {
    icon: 'fa-user-group',
    eyebrow: 'JOIN THE COMMUNITY',
    title: () => 'There’s a lot more happening here',
    copy: 'Join free to follow athletes, coaches and families, react to highlights and share your own.',
    cta: 'Join free',
  },
};

/** Invitation card for a guest on Home / Explore / Community. actions: { join, signIn }. */
export function renderGuestInvite(page, actions, count = 0) {
  const c = guestCopy[page];
  return `<div class="ra-invite ra-invite--guest-page" data-guest-invite="${page}"><span class="ra-invite__icon"><i class="fa-solid ${c.icon}" aria-hidden="true"></i></span><span class="ra-invite__eyebrow">${c.eyebrow}</span><h3>${esc(c.title(count))}</h3><p>${esc(c.copy)}</p><button type="button" class="ra-cta" ${actions.join}>${esc(c.cta)} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button><button type="button" class="ra-link" ${actions.signIn}>Already a member? Sign in</button></div>`;
}

/** String helper (mobile): visible items, then the next items blurred beneath a guest invitation. */
export function renderGuestPreview(page, visibleHtml, ghostHtml, actions, count = 0) {
  return `${visibleHtml}<div class="ra-locked ra-locked--guest">${ghostHtml ? `<div class="ra-ghosts" aria-hidden="true" inert>${ghostHtml}</div>` : ''}${renderGuestInvite(page, actions, count)}</div>`;
}
