/*
 * Shared onboarding engine for the web (index.html) and mobile (mobile.html) prototypes.
 * A) Pre-app signup: role → full name + email → email code → password → enter the app. Account creation only.
 * B) In-app profile completion: the persona steps below, opened from a banner inside the app.
 * Every location, school, organization, team, athlete and business field is search-and-select only.
 */

export const sports = ['Soccer', 'Basketball', 'Track & field', 'American football', 'Volleyball', 'Baseball', 'Softball', 'Swimming', 'Lacrosse', 'Tennis'];

export const locations = [
  'Atlanta, GA', 'Austin, TX', 'Baltimore, MD', 'Boston, MA', 'Charlotte, NC', 'Chicago, IL', 'Cincinnati, OH', 'Cleveland, OH',
  'Columbus, OH', 'Dallas, TX', 'Denver, CO', 'Detroit, MI', 'Evanston, IL', 'Houston, TX', 'Indianapolis, IN', 'Kansas City, MO',
  'Las Vegas, NV', 'Los Angeles, CA', 'Miami, FL', 'Milwaukee, WI', 'Minneapolis, MN', 'Naperville, IL', 'Nashville, TN', 'New York, NY',
  'Oak Park, IL', 'Orlando, FL', 'Philadelphia, PA', 'Phoenix, AZ', 'Pittsburgh, PA', 'Portland, OR', 'Raleigh, NC', 'Sacramento, CA',
  'Salt Lake City, UT', 'San Antonio, TX', 'San Diego, CA', 'San Francisco, CA', 'San Jose, CA', 'Seattle, WA', 'St. Louis, MO', 'Tampa, FL',
  'Toronto, ON', 'Washington, DC',
].map((name) => ({ id: name, name }));

export const organizations = [
  { id: 'lincoln-park-hs', name: 'Lincoln Park High School', type: 'School', city: 'Chicago, IL', address: '2001 N Orchard St, Chicago, IL 60614', teams: ['Varsity Soccer', 'JV Soccer', 'Varsity Basketball', 'Track & Field'] },
  { id: 'oak-park-river-forest', name: 'Oak Park and River Forest High School', type: 'School', city: 'Oak Park, IL', address: '201 N Scoville Ave, Oak Park, IL 60302', teams: ['Varsity Volleyball', 'Varsity Soccer', 'Swim & Dive'] },
  { id: 'naperville-north', name: 'Naperville North High School', type: 'School', city: 'Naperville, IL', address: '899 N Mill St, Naperville, IL 60563', teams: ['Varsity Football', 'Varsity Baseball', 'Girls Lacrosse'] },
  { id: 'northstar-academy', name: 'Northstar Academy', type: 'Club / academy', city: 'Chicago, IL', address: '1450 W Fullerton Ave, Chicago, IL 60614', teams: ['U17 Elite', 'U15 Academy', 'U19 Premier'] },
  { id: 'lakeside-united', name: 'Lakeside United', type: 'Club / academy', city: 'Evanston, IL', address: '820 Sheridan Rd, Evanston, IL 60202', teams: ['U16 Girls Premier', 'U18 Boys ECNL', 'U14 Development'] },
  { id: 'chicago-city-sc', name: 'Chicago City SC', type: 'Club / academy', city: 'Chicago, IL', address: '3600 S Lake Park Ave, Chicago, IL 60653', teams: ['U17 Boys', 'U16 Girls', 'U15 Boys'] },
  { id: 'windy-city-hoops', name: 'Windy City Hoops', type: 'Club / academy', city: 'Chicago, IL', address: '2500 W Grand Ave, Chicago, IL 60612', teams: ['17U Gold', '16U Silver', '15U Select'] },
  { id: 'northwestern', name: 'Northwestern University', type: 'College / university', city: 'Evanston, IL', address: '1501 Central St, Evanston, IL 60201', teams: ["Men's Soccer", "Women's Soccer", "Women's Lacrosse", "Men's Basketball"] },
  { id: 'loyola-chicago', name: 'Loyola University Chicago', type: 'College / university', city: 'Chicago, IL', address: '6525 N Sheridan Rd, Chicago, IL 60626', teams: ["Men's Volleyball", "Women's Soccer", "Men's Basketball"] },
  { id: 'depaul', name: 'DePaul University', type: 'College / university', city: 'Chicago, IL', address: '2323 N Sheffield Ave, Chicago, IL 60614', teams: ['Softball', "Women's Basketball", 'Track & Field'] },
  { id: 'austin-fc-academy', name: 'Austin FC Academy', type: 'Club / academy', city: 'Austin, TX', address: '10414 McKalla Pl, Austin, TX 78758', teams: ['U17', 'U15', 'U13'] },
  { id: 'westlake-hs', name: 'Westlake High School', type: 'School', city: 'Austin, TX', address: '4100 Westbank Dr, Austin, TX 78746', teams: ['Varsity Football', 'Varsity Soccer', 'Varsity Baseball'] },
].map((org) => ({ ...org, teams: org.teams.map((name) => ({ id: `${org.id}:${name}`, name })) }));

export const organizationTypes = ['School', 'College / university', 'Club / academy'];

export const athletes = [
  { id: 'jordan-reyes', name: 'Jordan Reyes', detail: '@jordanreyes · Soccer · Chicago, IL' },
  { id: 'avery-smith', name: 'Avery Smith', detail: '@averyplays · Volleyball · Oak Park, IL' },
  { id: 'mia-chen', name: 'Mia Chen', detail: '@miachen · Track & field · Evanston, IL' },
  { id: 'eli-johnson', name: 'Eli Johnson', detail: '@elij · Basketball · Chicago, IL' },
  { id: 'sofia-garcia', name: 'Sofia Garcia', detail: '@sofiag · Soccer · Naperville, IL' },
  { id: 'noah-williams', name: 'Noah Williams', detail: '@noahw · Baseball · Austin, TX' },
  { id: 'jordan-ellis', name: 'Jordan Ellis', detail: '@jordanellis · Soccer · Chicago, IL' },
];

export const businesses = [
  { id: 'apex-sports', name: 'Apex Sports Management', detail: 'Chicago, IL' },
  { id: 'next-level', name: 'Next Level Athlete Advisors', detail: 'Evanston, IL' },
  { id: 'clearpath', name: 'ClearPath Recruiting', detail: 'Naperville, IL' },
  { id: 'summit-nil', name: 'Summit NIL Partners', detail: 'Austin, TX' },
  { id: 'priya-shah', name: 'Priya Shah Sports Advisory', detail: 'Chicago, IL' },
];

/* In-app (non-onboarding) role data used by the verification center, billing and profile labels. */
export const journeys = {
  athlete: {
    label: 'Athlete', article: 'an athlete',
    methods: [['School or team email', 'Use an address issued by your school or club.', 'email', 'School or team email'], ['Official roster link', 'Share your athlete page on an official team site.', 'url', 'Athlete roster URL'], ['Private participation proof', 'A registration or roster document can support eligibility.', 'file', 'Participation document']],
    plans: [['Community', 'Free', 'Discovery, community, saved programs and reviews'], ['Insight Plus', '$14.99 / month', '30 monthly AI credits and analysis history']],
  },
  parent: {
    label: 'Parent / guardian', article: 'a parent',
    methods: [['Confirm parent email', 'Verify the email attached to your own account.', 'email', 'Your email address'], ['Accepted athlete connection', 'An accepted link request can support a family relationship.', 'text', 'Athlete profile name'], ['Private relationship proof', 'Provide supporting evidence only when required for a review.', 'file', 'Relationship document']],
    plans: [['Community', 'Free', 'Reviews, discovery and family shortlists'], ['Insight Family', '$24.99 / month', '75 shared AI credits for linked athlete profiles']],
  },
  coach: {
    label: 'Coach / director', article: 'a coach',
    methods: [['School or organization email', 'Use your work address to confirm your affiliation.', 'email', 'School or organization email'], ['Official staff directory', 'Link your profile on the organization’s public website.', 'url', 'Staff directory URL'], ['Coaching credential', 'Upload a certification or affiliation document.', 'file', 'Credential document']],
    plans: [['Professional community', 'Free', 'Coaching profile, connections, community and review responses']],
  },
  agent: {
    label: 'Agent / advisor', article: 'an advisor',
    methods: [['Business email', 'Confirm your professional contact address.', 'email', 'Business email'], ['Business listing', 'Link your agency or business listing.', 'url', 'Business listing URL'], ['Private credential proof', 'Upload a license or business-affiliation document.', 'file', 'Credential document']],
    plans: [['Professional community', 'Free', 'Advisor profile, verified connections and conversations']],
  },
  organization: {
    label: 'Organization', article: 'an organization',
    methods: [['Official domain email', 'Verify an address on the organization’s domain.', 'email', 'Official organization email'], ['Public staff / ownership page', 'Link a public page showing your authorized role.', 'url', 'Authorization page URL'], ['Authorization document', 'Provide an organization-issued authorization letter.', 'file', 'Authorization document']],
    plans: [['Organization workspace', 'Free', 'Public listing, team invitations and review management after approval']],
  },
};

export const roleCards = [
  { id: 'athlete', icon: 'person-running', title: 'I’m an athlete', copy: 'Build your profile and find your next opportunity.' },
  { id: 'parent', icon: 'people-roof', title: 'I’m a parent or guardian', copy: 'Support your athlete’s next chapter.' },
  { id: 'coach', icon: 'clipboard-user', title: 'I’m a coach or director', copy: 'Connect your team and verify your affiliation.' },
  { id: 'agent', icon: 'user-tie', title: 'I’m an agent or advisor', copy: 'Verify your business and grow your network.' },
  // Organization accounts come from a verified claim: picking this card opens the claim flow (src/org-ui.js).
  { id: 'organization', icon: 'building', title: 'I represent an organization', copy: 'Claim your school, college or club with your official email.' },
];

/* ---------- Field and step definitions ---------- */

const text = (name, label, extra = {}) => ({ name, label, type: 'text', ...extra });
const select = (name, label, options, extra = {}) => ({ name, label, type: 'select', options, ...extra });
const search = (name, label, source, extra = {}) => ({ name, label, type: 'search', source, ...extra });
const location = () => search('location', 'Location', 'locations', { required: true, placeholder: 'Search for your city' });
const fullName = () => text('fullName', 'Full name', { required: true, placeholder: 'Your full name', autocomplete: 'name' });
const orgSearch = (label = 'School / organization') => search('organization', label, 'organizations', { placeholder: 'Search schools and organizations', filterFrom: 'orgType' });
const teamSearch = (label = 'Team') => search('team', label, 'teams', { placeholder: 'Search teams', dependsOn: 'organization' });
const orgTypeField = () => select('orgType', 'Which organization do you belong to?', organizationTypes, { required: true });
const sportField = (required = false) => select('sport', 'Sport', sports, { required });
const documentsField = () => ({ name: 'documents', label: 'Documents (certification proof, affiliation certificate)', type: 'file', min: 2, max: 3, required: true, hint: 'Upload 2–3 files · PDF or image' });

const coachBasics = (title, copy) => ({ key: 'basics', title: 'Basic details', heading: title, copy, fields: [fullName(), location(), orgTypeField()] });
const coachAffiliation = (copy) => ({ key: 'affiliation', title: 'Organization & team', heading: 'Find your organization and team.', copy, fields: [orgSearch(), teamSearch('Team / club')] });

export const personas = {
  athlete: {
    label: 'Athlete', article: 'an athlete',
    steps: [
      { key: 'about', title: 'About you', heading: 'Introduce yourself.', copy: 'Your date of birth stays private. Your profile name is what the community sees.', fields: [
        fullName(), text('profileName', 'Profile name', { placeholder: '@yourname' }),
        { name: 'dob', label: 'Date of birth', type: 'date', required: true, minAge: 13 },
        select('gender', 'Gender', ['Female', 'Male', 'Non-binary', 'Prefer not to say']), location(),
      ] },
      { key: 'sport', title: 'Your sport', heading: 'Tell us about your sport.', copy: 'This shapes the programs and people you see first.', fields: [
        select('sport', 'Primary sport', sports, { required: true }),
        select('level', 'Level of play', ['Recreational', 'Club / travel', 'High school', 'College', 'Professional']),
        { name: 'athleteStatus', label: 'Are you a current or former athlete?', type: 'segmented', options: ['Current athlete', 'Former athlete'] },
      ] },
      { key: 'school', title: 'School & team', heading: 'Add your school and team.', copy: 'Search for your school or organization, then your team. You can add these later from your profile.', fields: [
        orgSearch(), teamSearch(), select('gradYear', 'Graduation year', Array.from({ length: 16 }, (_, i) => String(2020 + i))),
        { name: 'verifyEmail', label: 'School or work email for verification', type: 'email', placeholder: 'you@school.edu' },
      ] },
    ],
  },
  parent: {
    label: 'Parent / guardian', article: 'a parent',
    steps: [
      { key: 'family', title: 'You & your family', heading: 'Tell us about you.', copy: 'Your relationship and location help personalize programs near your family.', fields: [
        select('relationship', 'Relationship to athlete', ['Parent', 'Legal guardian', 'Step-parent', 'Grandparent', 'Other family member'], { required: true }), location(),
      ] },
      { key: 'link', title: 'Link your athlete', heading: 'Link your athlete.', copy: 'Search for your athlete and we’ll send them a notification to confirm the link. You can do this later.', skippable: 'Skip for now', fields: [
        search('athlete', 'Search for your athlete', 'athletes', { placeholder: 'Search by name or @profile' }),
        { name: 'linkRequest', type: 'link-request' },
      ] },
    ],
  },
  coach: {
    label: 'Coach / director', article: 'a coach',
    steps: [
      coachBasics('Introduce yourself.', 'Start with the basics and the kind of organization you coach for.'),
      coachAffiliation('Search for your school or organization, then the specific team or club you coach.'),
      { key: 'verify', title: 'Verification', heading: 'Verify your affiliation.', copy: 'Documents stay private and are reviewed before a verified badge appears.', skippable: 'Verify later', fields: [
        { name: 'workEmail', label: 'School email', type: 'email', required: true, placeholder: 'you@school.edu' },
        text('schoolAddress', 'School address', { required: true, placeholder: 'Street, city, state', prefillFromOrg: 'address' }),
        sportField(true), documentsField(),
      ] },
    ],
  },
  agent: {
    label: 'Agent / advisor', article: 'an advisor',
    steps: [
      coachBasics('Introduce yourself.', 'Start with the basics and the kind of organization you work with.'),
      coachAffiliation('Search for the school or organization you work with, then the specific team or club.'),
      { key: 'business', title: 'Business verification', heading: 'Verify your business.', copy: 'Confirm with a business email, or find or create your business listing.', skippable: 'Verify later', fields: [
        { name: 'businessMethod', label: 'Verification method', type: 'segmented', options: ['Business email', 'Business listing'], required: true },
        { name: 'businessEmail', label: 'Business email', type: 'email', required: true, placeholder: 'you@agency.com', showWhen: ['businessMethod', 'Business email'] },
        search('business', 'Business listing', 'businesses', { required: true, placeholder: 'Search businesses', allowCreate: true, showWhen: ['businessMethod', 'Business listing'] }),
        text('newBusiness', 'New business name', { required: true, placeholder: 'Your business name', showWhen: ['business', '__new'] }),
      ] },
    ],
  },
};

/* ---------- Flow ---------- */

/** Pre-app signup. A social provider (Google/Apple) replaces the email, code and password steps. */
export function signupFlow({ social = false } = {}) {
  const steps = [{ key: 'role', kind: 'role', title: 'Your role' }];
  if (!social) steps.push({ key: 'email', kind: 'email', title: 'Name & email' }, { key: 'code', kind: 'code', title: 'Verify email' }, { key: 'password', kind: 'password', title: 'Password' });
  return steps;
}

/** In-app profile completion steps for a persona. */
export function profileFlow(role) {
  return (personas[role]?.steps || []).map((step, i) => ({ ...step, kind: 'persona', index: i }));
}

const emailFields = [
  text('name', 'Full name', { required: true, placeholder: 'Your full name', autocomplete: 'name' }),
  { name: 'email', label: 'Email address', type: 'email', required: true, placeholder: 'you@example.com', autocomplete: 'email' },
];
/* Password policy for new accounts. Each rule is shown as a live checklist under the field. */
export const passwordRules = [
  { key: 'length', label: 'At least 8 characters', test: (v) => v.length >= 8 },
  { key: 'upper', label: 'One uppercase letter', test: (v) => /[A-Z]/.test(v) },
  { key: 'lower', label: 'One lowercase letter', test: (v) => /[a-z]/.test(v) },
  { key: 'special', label: 'One special character (e.g. ! @ # $)', test: (v) => /[^A-Za-z0-9\s]/.test(v) },
];
const passwordFields = [
  { name: 'password', label: 'Create a password', type: 'password', required: true, requiredMessage: 'Create a password.', rules: true, placeholder: 'Create a strong password', autocomplete: 'new-password' },
  { name: 'confirmPassword', label: 'Confirm password', type: 'password', required: true, requiredMessage: 'Confirm your password.', matches: 'password', placeholder: 'Re-enter your password', autocomplete: 'new-password' },
];
const codeFields = [{ name: 'code', label: 'Verification code', type: 'code', required: true, placeholder: '000000' }];
const SECRET = new Set(['password', 'confirmPassword', 'code']);

/* ---------- Rendering ---------- */

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const errorSlot = (name) => `<small class="ob-error" data-error-for="${name}" aria-live="polite"></small>`;
const labelText = (f) => `${esc(f.label)}${f.required ? '' : ' <em class="ob-optional">(optional)</em>'}`;

function sourceItems(source, form, el) {
  if (source === 'locations') return locations.map((l) => ({ id: l.id, name: l.name }));
  if (source === 'athletes') return athletes;
  if (source === 'businesses') return businesses;
  if (source === 'organizations') {
    const type = el?.dataset.filter;
    return organizations.filter((o) => !type || o.type === type).map((o) => ({ id: o.id, name: o.name, detail: `${o.type} · ${o.city}` }));
  }
  if (source === 'teams') {
    const orgId = form?.querySelector(`input[type="hidden"][name="${el.dataset.depends}"]`)?.value;
    const org = organizations.find((o) => o.id === orgId);
    return org ? org.teams.map((t) => ({ id: t.id, name: t.name, detail: org.name })) : [];
  }
  return [];
}

export function lookupLabel(source, id) {
  if (!id) return '';
  if (id === '__new') return '';
  if (source === 'teams') return organizations.flatMap((o) => o.teams).find((t) => t.id === id)?.name || '';
  const list = { locations, athletes, businesses, organizations }[source] || [];
  return list.find((item) => item.id === id)?.name || '';
}

function renderField(f, values, ctx) {
  const v = values[f.name] ?? '';
  const id = `ob-${ctx.prefix}-${f.name}`;
  const show = f.showWhen ? `data-show-when="${f.showWhen[0]}" data-show-value="${esc(f.showWhen[1])}"` : '';
  const hidden = f.showWhen && values[f.showWhen[0]] !== f.showWhen[1] ? 'hidden' : '';
  const wrap = (inner, cls = '') => `<div class="ob-field ${cls}" data-field="${f.name}" ${show} ${hidden}>${inner}${errorSlot(f.name)}</div>`;
  const req = f.required ? 'aria-required="true"' : '';

  if (f.type === 'select') return wrap(`<label for="${id}">${labelText(f)}</label><select id="${id}" name="${f.name}" ${req}><option value="">Select an option</option>${f.options.map((o) => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`);

  if (f.type === 'segmented') return wrap(`<span class="ob-label" id="${id}-label">${labelText(f)}</span><div class="ob-segmented" role="radiogroup" aria-labelledby="${id}-label">${f.options.map((o) => `<label><input type="radio" name="${f.name}" value="${esc(o)}" ${o === v ? 'checked' : ''} /><span>${esc(o)}</span></label>`).join('')}</div>`, 'span-2');

  if (f.type === 'search') {
    const filter = f.filterFrom && values[f.filterFrom] ? `data-filter="${esc(values[f.filterFrom])}"` : '';
    const needsParent = f.dependsOn && !values[f.dependsOn];
    const shown = v === '__new' ? '＋ Create a new listing' : (values[`${f.name}__label`] || lookupLabel(f.source, v));
    return wrap(`<label for="${id}">${labelText(f)}</label><div class="ob-search" data-ob-search data-source="${f.source}" ${f.dependsOn ? `data-depends="${f.dependsOn}"` : ''} ${filter} ${f.allowCreate ? 'data-allow-create' : ''}><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input id="${id}" type="text" name="${f.name}__label" value="${esc(shown)}" placeholder="${esc(needsParent ? 'Select a school or organization first' : f.placeholder)}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-list" autocomplete="off" ${needsParent ? 'disabled' : ''} ${req} /><input type="hidden" name="${f.name}" value="${esc(v)}" /><ul class="ob-options" id="${id}-list" role="listbox" hidden></ul></div>`, f.source === 'locations' ? '' : 'span-2');
  }

  if (f.type === 'file') return wrap(`<label for="${id}">${labelText(f)}</label><input id="${id}" type="file" name="${f.name}" multiple accept=".pdf,image/*" data-min="${f.min}" data-max="${f.max}" ${req} /><small class="ob-hint" data-file-list>${esc(f.hint)}</small>`, 'span-2');

  if (f.type === 'link-request') {
    const sent = values.linkRequest;
    return `<div class="ob-field span-2 ob-link" data-field="linkRequest"><input type="hidden" name="linkRequest" value="${esc(sent)}" /><button type="button" class="ob-link-button" data-ob-link ${sent ? 'disabled' : ''}><i class="fa-solid fa-paper-plane" aria-hidden="true"></i> ${sent ? 'Link request sent' : 'Send link request'}</button><small class="ob-hint" data-link-status role="status">${sent ? `${esc(lookupLabel('athletes', sent))} will be notified to confirm the link.` : 'Your athlete approves before profiles are linked.'}</small></div>`;
  }

  if (f.type === 'code') return wrap(`<label for="${id}">${labelText(f)}</label><input id="${id}" class="ob-code" name="code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000" ${req} />`, 'span-2');

  const prefill = f.prefillFromOrg && !v ? organizations.find((o) => o.id === values.organization)?.[f.prefillFromOrg] || '' : v;
  const value = f.type === 'password' ? '' : prefill;
  const maxDate = f.type === 'date' ? `max="${new Date().toISOString().slice(0, 10)}"` : '';
  const passwordToggle = f.type === 'password' ? `<button type="button" class="ob-reveal" data-ob-reveal aria-label="Show password" aria-pressed="false"><i class="fa-regular fa-eye" aria-hidden="true"></i></button>` : '';
  const input = `<input id="${id}" type="${f.type}" name="${f.name}" value="${esc(value)}" placeholder="${esc(f.placeholder || '')}" ${f.autocomplete ? `autocomplete="${f.autocomplete}"` : ''} ${maxDate} ${req} />`;
  const rules = f.rules ? `<ul class="ob-rules" id="${id}-rules" data-rules-for="${f.name}" aria-label="Password requirements">${passwordRules.map((r) => `<li data-rule="${r.key}"><i class="fa-solid fa-circle-check" aria-hidden="true"></i><span>${esc(r.label)}</span></li>`).join('')}</ul>` : '';
  const describedInput = f.rules ? input.replace(' />', ` aria-describedby="${id}-rules" />`) : input;
  return wrap(`<label for="${id}">${labelText(f)}</label>${passwordToggle ? `<div class="ob-password">${describedInput}${passwordToggle}</div>` : describedInput}${rules}`, f.prefillFromOrg || f.type === 'password' ? 'span-2' : '');
}

function renderRoleCards(selected, ctx) {
  return `<div class="${ctx.roleClass}" role="radiogroup" aria-label="Choose your role">${roleCards.map((r) => {
    const active = r.id === selected;
    return `<button type="button" class="role-choice ${active ? 'selected active' : ''} ${r.unavailable ? 'ob-unavailable' : ''}" data-ob-role="${r.id}" role="radio" aria-checked="${active}" ${r.unavailable ? 'disabled aria-disabled="true"' : ''}><i class="fa-solid fa-${r.icon}" aria-hidden="true"></i><span class="ob-role-text"><strong>${esc(r.title)}</strong><small>${esc(r.copy)}</small>${r.unavailable ? '<em class="ob-soon">Coming soon</em>' : ''}</span><i class="fa-solid fa-circle-check selected-check role-selected" aria-hidden="true"></i></button>`;
  }).join('')}</div>${errorSlot('role')}`;
}

/** Returns the inner HTML of the active step. ctx: { prefix, headingTag, gridClass, roleClass, social } */
export function renderStep(step, role, values, ctx) {
  const h = ctx.headingTag || 'h1';
  const head = (title, copy) => `<${h} tabindex="-1">${esc(title)}</${h}><p class="${ctx.copyClass || ''}">${copy}</p>`;
  const grid = (fields) => `<div class="${ctx.gridClass} ob-grid">${fields.map((f) => renderField(f, values, ctx)).join('')}</div>`;
  if (step.kind === 'role') return head('Let’s find your place in the game.', 'Choose your role first. We’ll tailor your account and setup around it.') + renderRoleCards(role, ctx);
  if (step.kind === 'email') return head('Create your account.', `You’re joining as ${esc(personas[role]?.article || 'a member')}. We’ll send a code to confirm it’s you.`) + grid(emailFields) + (ctx.social || '');
  if (step.kind === 'password') return head('Create a password.', 'Make it strong, then you’re in.') + grid(passwordFields);
  if (step.kind === 'code') return head('Verify your email.', `Enter the 6-digit code we sent to <strong>${esc(values.email || 'your email')}</strong>.`) + grid(codeFields) + `<button type="button" class="ob-text-button" data-ob-resend>Send a new code</button>`;
  return head(step.heading, esc(step.copy)) + grid(step.fields);
}

/* ---------- Reading & validation ---------- */

/** Reads values that are safe to keep. Passwords, codes and files are never returned. */
export function readValues(form) {
  const out = {};
  for (const [key, value] of new FormData(form)) {
    if (SECRET.has(key) || value instanceof File) continue;
    out[key] = value;
  }
  return out;
}

const isVisible = (el) => !el.closest('[hidden]');
const ageOn = (dob) => {
  const birth = new Date(`${dob}T00:00:00`), now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  if (now < new Date(now.getFullYear(), birth.getMonth(), birth.getDate())) age -= 1;
  return age;
};

function fieldsFor(step) {
  if (step.kind === 'email') return emailFields;
  if (step.kind === 'code') return codeFields;
  if (step.kind === 'password') return passwordFields;
  return step.fields || [];
}

/** Validates the rendered step, writes inline errors, and focuses the first invalid control. */
export function validateStep(form, step, role) {
  form.querySelectorAll('[data-error-for]').forEach((el) => (el.textContent = ''));
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
  const errors = [];
  const fail = (name, message, el) => { errors.push({ name, message, el }); };
  if (step.kind === 'role') {
    if (!role || !personas[role]) fail('role', 'Choose your role to continue.', form.querySelector('[data-ob-role]'));
  }
  for (const f of fieldsFor(step)) {
    const wrapper = form.querySelector(`[data-field="${f.name}"]`);
    if (!wrapper || !isVisible(wrapper)) continue;
    if (f.type === 'search') {
      const visible = wrapper.querySelector('input[type="text"]');
      const id = wrapper.querySelector('input[type="hidden"]').value;
      if (!id && visible.value.trim()) fail(f.name, `Choose a ${f.label.toLowerCase()} from the list.`, visible);
      else if (!id && f.required && !visible.disabled) fail(f.name, `Search and select a ${f.label.toLowerCase()}.`, visible);
      continue;
    }
    if (f.type === 'segmented') {
      if (f.required && !wrapper.querySelector('input:checked')) fail(f.name, 'Choose an option.', wrapper.querySelector('input'));
      continue;
    }
    if (f.type === 'link-request') continue;
    const el = wrapper.querySelector(`[name="${f.name}"]`);
    if (f.type === 'file') {
      const count = el.files?.length || 0;
      if ((f.required || count) && (count < f.min || count > f.max)) fail(f.name, `Upload ${f.min}–${f.max} documents.`, el);
      continue;
    }
    const value = String(el.value || '').trim();
    if (f.required && !value) { fail(f.name, f.requiredMessage || (f.type === 'select' ? 'Choose an option.' : `Enter your ${f.label.toLowerCase()}.`), el); continue; }
    if (!value) continue;
    if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) fail(f.name, 'Enter a valid email address.', el);
    if (f.rules) {
      const missing = passwordRules.filter((r) => !r.test(el.value)).map((r) => r.label.replace(/ \(.*\)$/, '').toLowerCase());
      if (missing.length) fail(f.name, `Password needs ${missing.join(', ')}.`, el);
    }
    if (f.matches && el.value !== form.querySelector(`[name="${f.matches}"]`)?.value) fail(f.name, 'Passwords don’t match.', el);
    if (f.type === 'code' && !/^\d{6}$/.test(value)) fail(f.name, 'Enter the 6-digit code.', el);
    if (f.type === 'date' && f.minAge) {
      const age = ageOn(value);
      if (Number.isNaN(age) || age < 0) fail(f.name, 'Enter a valid date of birth.', el);
      else if (age < f.minAge) fail(f.name, `You must be at least ${f.minAge} to create an athlete account.`, el);
    }
  }
  errors.forEach(({ name, message, el }) => {
    const slot = form.querySelector(`[data-error-for="${name}"]`);
    if (slot) slot.textContent = message;
    el?.setAttribute('aria-invalid', 'true');
  });
  errors[0]?.el?.focus();
  return errors.length === 0;
}

/* ---------- Search-and-select behaviour (event delegation, shared by web and mobile) ---------- */

let activeIndex = -1;

function optionsFor(box, term) {
  const form = box.closest('form');
  const items = sourceItems(box.dataset.source, form, box);
  const q = term.trim().toLowerCase();
  const matches = items.filter((item) => !q || `${item.name} ${item.detail || ''}`.toLowerCase().includes(q)).slice(0, 6);
  if (box.hasAttribute('data-allow-create')) matches.push({ id: '__new', name: '＋ Create a new listing', detail: 'Add your business to Chinstrap' });
  return matches;
}

function openList(box) {
  const input = box.querySelector('input[type="text"]');
  const list = box.querySelector('.ob-options');
  const matches = optionsFor(box, input.value);
  activeIndex = -1;
  list.innerHTML = matches.length
    ? matches.map((m, i) => `<li role="option" id="${list.id}-${i}" data-id="${esc(m.id)}" data-name="${esc(m.name)}" aria-selected="false"><strong>${esc(m.name)}</strong>${m.detail ? `<small>${esc(m.detail)}</small>` : ''}</li>`).join('')
    : '<li class="ob-empty" role="presentation">No matches. Try another search.</li>';
  list.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

function closeList(box) {
  const list = box?.querySelector('.ob-options');
  if (!list) return;
  list.hidden = true;
  box.querySelector('input[type="text"]').setAttribute('aria-expanded', 'false');
  box.querySelector('input[type="text"]').removeAttribute('aria-activedescendant');
}

function updateDependents(form, name) {
  form.querySelectorAll(`[data-ob-search][data-depends="${name}"]`).forEach((child) => {
    const parentId = form.querySelector(`input[type="hidden"][name="${name}"]`).value;
    const input = child.querySelector('input[type="text"]');
    child.querySelector('input[type="hidden"]').value = '';
    input.value = '';
    input.disabled = !parentId;
    input.placeholder = parentId ? 'Search teams' : 'Select a school or organization first';
  });
  const org = organizations.find((o) => o.id === form.querySelector(`input[type="hidden"][name="${name}"]`)?.value);
  form.querySelectorAll('[data-field="schoolAddress"] input').forEach((el) => { if (org && !el.value) el.value = org.address; });
}

export function syncConditional(form) {
  form.querySelectorAll('[data-show-when]').forEach((el) => {
    const src = form.querySelector(`[name="${el.dataset.showWhen}"]:checked`) || form.querySelector(`input[type="hidden"][name="${el.dataset.showWhen}"]`) || form.querySelector(`[name="${el.dataset.showWhen}"]:not([type="radio"])`);
    el.hidden = (src?.value || '') !== el.dataset.showValue;
  });
}

function choose(box, li) {
  const form = box.closest('form');
  const hidden = box.querySelector('input[type="hidden"]');
  const input = box.querySelector('input[type="text"]');
  hidden.value = li.dataset.id;
  input.value = li.dataset.name;
  input.removeAttribute('aria-invalid');
  const slot = form.querySelector(`[data-error-for="${hidden.name}"]`);
  if (slot) slot.textContent = '';
  closeList(box);
  updateDependents(form, hidden.name);
  syncConditional(form);
  form.dispatchEvent(new Event('input', { bubbles: true }));
}

let installed = false;
/** Installs delegated listeners once. onLink(athleteId) is called when a parent sends a link request. */
export function installOnboardingControls({ onLink, onResend, notify } = {}) {
  if (installed) return;
  installed = true;
  const clearError = (event) => {
    const field = event.target.closest?.('.ob-field');
    if (!field || event.target.type === 'file' && event.type === 'input') return;
    field.querySelector('.ob-error').textContent = '';
    field.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
  };
  document.addEventListener('input', clearError);
  document.addEventListener('change', clearError);
  // Live password checklist.
  document.addEventListener('input', (event) => {
    const list = event.target.closest('.ob-field')?.querySelector('[data-rules-for]');
    if (!list || event.target.name !== list.dataset.rulesFor) return;
    passwordRules.forEach((r) => list.querySelector(`[data-rule="${r.key}"]`).classList.toggle('met', r.test(event.target.value)));
  });
  document.addEventListener('input', (event) => {
    const box = event.target.closest('[data-ob-search]');
    if (box && event.target.type === 'text') {
      const hidden = box.querySelector('input[type="hidden"]');
      if (hidden.value) {
        hidden.value = '';
        updateDependents(box.closest('form'), hidden.name);
        syncConditional(box.closest('form'));
      }
      openList(box);
    }
  });
  document.addEventListener('focusin', (event) => {
    const box = event.target.closest('[data-ob-search]');
    if (box && event.target.type === 'text') openList(box);
  });
  document.addEventListener('focusout', (event) => {
    const box = event.target.closest('[data-ob-search]');
    if (box) setTimeout(() => { if (!box.contains(document.activeElement)) closeList(box); }, 120);
  });
  document.addEventListener('mousedown', (event) => {
    const li = event.target.closest('.ob-options [role="option"]');
    if (li) { event.preventDefault(); choose(li.closest('[data-ob-search]'), li); }
  });
  document.addEventListener('keydown', (event) => {
    const box = event.target.closest('[data-ob-search]');
    if (!box || event.target.type !== 'text') return;
    const list = box.querySelector('.ob-options');
    const items = [...list.querySelectorAll('[role="option"]')];
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (list.hidden) openList(box);
      const fresh = [...list.querySelectorAll('[role="option"]')];
      if (!fresh.length) return;
      activeIndex = (activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + fresh.length) % fresh.length;
      fresh.forEach((li, i) => li.setAttribute('aria-selected', String(i === activeIndex)));
      event.target.setAttribute('aria-activedescendant', fresh[activeIndex].id);
      fresh[activeIndex].scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter') {
      if (!list.hidden && items.length) { event.preventDefault(); choose(box, items[Math.max(activeIndex, 0)]); }
    } else if (event.key === 'Escape') closeList(box);
  });
  document.addEventListener('change', (event) => {
    const form = event.target.closest('form');
    if (!form || !form.querySelector('.ob-grid')) return;
    if (event.target.type === 'radio') syncConditional(form);
    if (event.target.type === 'file') {
      const out = event.target.closest('.ob-field').querySelector('[data-file-list]');
      const files = [...event.target.files];
      out.textContent = files.length ? `${files.length} selected: ${files.map((f) => f.name).join(', ')}` : 'Upload 2–3 files · PDF or image';
    }
  });
  document.addEventListener('click', (event) => {
    const reveal = event.target.closest('[data-ob-reveal]');
    if (reveal) {
      const input = reveal.parentElement.querySelector('input');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      reveal.setAttribute('aria-pressed', String(show));
      reveal.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      reveal.innerHTML = `<i class="fa-regular fa-eye${show ? '-slash' : ''}" aria-hidden="true"></i>`;
    }
    if (event.target.closest('[data-ob-resend]')) (onResend || notify)?.('A new code is on its way.');
    const link = event.target.closest('[data-ob-link]');
    if (link) {
      const form = link.closest('form');
      const athleteId = form.querySelector('input[type="hidden"][name="athlete"]')?.value;
      const status = form.querySelector('[data-link-status]');
      if (!athleteId) {
        status.textContent = 'Search and select your athlete first.';
        form.querySelector('[name="athlete__label"]')?.focus();
        return;
      }
      sendLink(form, athleteId);
      onLink?.(athleteId);
    }
  });
}

/** Marks the parent's link request as sent and updates the UI. Returns the athlete's name. */
export function sendLink(form, athleteId) {
  const name = lookupLabel('athletes', athleteId);
  form.querySelector('input[name="linkRequest"]').value = athleteId;
  const button = form.querySelector('[data-ob-link]');
  button.disabled = true;
  button.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Link request sent';
  form.querySelector('[data-link-status]').textContent = `${name} will be notified to confirm the link.`;
  form.dispatchEvent(new Event('input', { bubbles: true }));
  return name;
}

/** Profile summary derived from collected values. */
export function profileFrom(role, values) {
  return {
    role,
    name: values.fullName || values.name || '',
    email: values.email || '',
    city: lookupLabel('locations', values.location) || '',
    sport: values.sport || '',
    organization: lookupLabel('organizations', values.organization) || '',
    team: lookupLabel('teams', values.team) || '',
  };
}

/* ---------- Insight quest banner (Athlete + Parent only) ---------- */

/* Coach, Agent and Organization need their own incentive. TODO: design a separate hook; do not reuse this banner. */
export const questRoles = new Set(['athlete', 'parent']);

export const questCopy = {
  athlete: {
    eyebrow: 'ROOKIE QUEST',
    headline: 'Find out where you’d actually make the roster.',
    pitch: 'Insight Athlete scores your fit with real programs across 18 signals (level, playing time, development, academics) and calls your next best move.',
    unlocked: 'Your first Insight Athlete report is ready to run. Find out where you fit.',
  },
  parent: {
    eyebrow: 'FAMILY GAME PLAN',
    headline: 'Know the right program before you pay the deposit.',
    pitch: 'Insight Athlete compares programs for your athlete across 18 fit signals (coaching, development, academics, cost), so you decide with evidence, not guesswork.',
    unlocked: 'Your family’s first Insight Athlete report is ready to run.',
  },
};

/**
 * Renders the gamified quest card. progress: { profileDone, reviewDone }.
 * actions: attribute strings for { profile, review, insight, dismiss } so each app wires its own navigation.
 */
export function renderQuestBanner(role, progress, actions, { variant = 'web' } = {}) {
  const copy = questCopy[role];
  if (!copy) return '';
  const done = Number(Boolean(progress.profileDone)) + Number(Boolean(progress.reviewDone));
  const unlocked = done === 2;
  const play = (n, isDone, title, meta, attrs) => `<li class="${isDone ? 'done' : ''}"><span class="quest-play__marker">${isDone ? '<i class="fa-solid fa-check" aria-hidden="true"></i>' : n}</span><span class="quest-play__copy"><strong>${title}</strong><small>${isDone ? 'Done' : meta}</small></span>${isDone ? '' : `<button type="button" class="quest-play__go" ${attrs}>${n === 1 ? 'Start' : 'Write'} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>`}</li>`;
  const status = unlocked ? 'Credit unlocked' : done === 1 ? '1 play from your free credit' : '2 plays to your free credit';
  return `<section class="quest quest--${variant} ${unlocked ? 'quest--unlocked' : ''}" aria-label="Insight Athlete quest">
    <button type="button" class="quest__close" ${actions.dismiss} aria-label="Hide quest"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
    <div class="quest__main">
      <span class="quest__eyebrow"><i class="fa-solid fa-bolt" aria-hidden="true"></i> ${copy.eyebrow} · ${status.toUpperCase()}</span>
      <h2>${unlocked ? 'You earned it. Your free Insight Athlete credit is live.' : copy.headline}</h2>
      <p>${unlocked ? copy.unlocked : `${copy.pitch} <strong>Complete your profile and leave one review to unlock a free Insight Athlete credit.</strong>`}</p>
      ${unlocked ? `<button type="button" class="quest__cta" ${actions.insight}><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> Run my free Insight report</button>` : `<ol class="quest-plays">${play(1, progress.profileDone, 'Complete your profile', '~2 min · sport, school, team', actions.profile)}${play(2, progress.reviewDone, 'Leave one review', '~1 min · a coach, club or event you know', actions.review)}</ol>`}
    </div>
    <div class="quest__reward" aria-label="${unlocked ? 'Reward unlocked' : `${done} of 2 complete`}">
      <span class="quest__score"><b>${done}</b><i>/</i>2</span>
      <span class="quest__ticket"><i class="fa-solid ${unlocked ? 'fa-unlock' : 'fa-lock'}" aria-hidden="true"></i><strong>1 FREE</strong><small>Insight Athlete credit</small></span>
      <span class="quest__track" aria-hidden="true"><em style="width:${done * 50}%"></em></span>
    </div>
  </section>`;
}
