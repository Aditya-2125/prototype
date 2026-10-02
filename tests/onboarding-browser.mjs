// Run against the local prototype and a Chrome debugging session on port 9333.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.env.PROTOTYPE_URL || 'http://127.0.0.1:8099/';
const shots = process.env.SCREENSHOT_DIR || tmpdir();
const tabs = await (await fetch('http://127.0.0.1:9333/json/list')).json();
const tab = tabs.find(t => t.type === 'page' && t.url.startsWith(base));
assert.ok(tab, `Open ${base} in the debugging browser first`);
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
let serial = 0;
const pending = new Map();
const exceptions = [];
ws.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails);
  if (pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
});
const call = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++serial;
  pending.set(id, message => message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result));
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => {
  const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  assert.ok(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
  return result.result.value;
};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const click = async selector => { await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`); await pause(50); };
let form = '#onboarding-form';
const fill = (name, value) => evaluate(`(() => { const e = document.querySelector('${form} [name="${name}"]'); e.value = ${JSON.stringify(value)}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
const pick = async (name, term) => {
  await evaluate(`(() => { const e = document.querySelector('${form} [name="${name}__label"]'); e.focus(); e.value = ${JSON.stringify(term)}; e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  const picked = await evaluate(`(() => { const li = document.querySelector('${form} [name="${name}__label"]').closest('[data-ob-search]').querySelector('[role="option"]'); if (!li) return null; li.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); return li.dataset.id; })()`);
  assert.ok(picked, `No option for ${name} matching ${term}`);
};
const radio = (name, value) => evaluate(`(() => { const e = document.querySelector('${form} [name="${name}"][value="${value}"]'); e.checked = true; e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
const next = () => form === '#onboarding-form' ? click('#step-next') : click('#profile-setup-form button[type="submit"]');
const heading = () => evaluate(`document.querySelector('${form} h1, ${form} h2').textContent`);
const errors = () => evaluate(`[...document.querySelectorAll('${form} .ob-error')].map(e => e.textContent).filter(Boolean)`);
const fieldNames = () => evaluate(`[...document.querySelectorAll('${form} input:not([type=hidden]), ${form} select')].map(e => e.name)`);
const attachFiles = count => evaluate(`(() => { const input = document.querySelector('${form} [name="documents"]'); const dt = new DataTransfer(); for (let i = 0; i < ${count}; i++) dt.items.add(new File(['proof'], 'doc-' + i + '.pdf', { type: 'application/pdf' })); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })); })()`);
const screenshot = async name => {
  const result = await call('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(shots, `chinstrap-web-${name}.png`), Buffer.from(result.data, 'base64'));
};
const questText = () => evaluate('document.getElementById("home-quest").innerText');

// A) Pre-app signup: role → email → code → password. Nothing persona-specific.
async function signup(role, shoot = false) {
  form = '#onboarding-form';
  await call('Page.navigate', { url: `${base}index.html?run=${Date.now()}#home` });
  await pause(600);
  await click('[data-screen="onboarding"]');
  assert.match(await heading(), /find your place/);
  assert.equal(await evaluate('document.querySelector("[data-ob-role=organization]").disabled'), true);
  await next();
  assert.deepEqual(await errors(), ['Choose your role to continue.']);
  await click(`[data-ob-role="${role}"]`);
  await next();
  assert.match(await heading(), /Create your account/);
  assert.deepEqual(await fieldNames(), ['name', 'email']);
  await fill('email', 'nope');
  await next();
  assert.deepEqual(await errors(), ['Enter your full name.', 'Enter a valid email address.']);
  await fill('name', `Test ${role}`);
  await fill('email', `${role}@example.com`);
  if (shoot) await screenshot('signup-email');
  await next();
  assert.match(await heading(), /Verify your email/);
  assert.deepEqual(await fieldNames(), ['code']);
  await fill('code', '482913');
  await next();
  assert.match(await heading(), /Create a password/);
  assert.deepEqual(await fieldNames(), ['password', 'confirmPassword']);
  await next();
  assert.deepEqual(await errors(), ['Create a password.', 'Confirm your password.']);
  await fill('password', 'short');
  assert.deepEqual(await evaluate('[...document.querySelectorAll("[data-rules-for=password] li.met")].map(li => li.dataset.rule)'), ['lower'], 'Live checklist');
  await next();
  assert.deepEqual(await errors(), ['Password needs at least 8 characters, one uppercase letter, one special character.', 'Confirm your password.']);
  await fill('password', 'Password123');
  await fill('confirmPassword', 'Password123');
  await next();
  assert.deepEqual(await errors(), ['Password needs one special character.']);
  await fill('password', 'Password123!');
  await fill('confirmPassword', 'Password123?');
  await next();
  assert.deepEqual(await errors(), ['Passwords don’t match.']);
  assert.equal(await evaluate('document.querySelectorAll("[data-rules-for=password] li.met").length'), 4);
  if (shoot) await screenshot('signup-password');
  await fill('confirmPassword', 'Password123!');
  assert.equal(await evaluate('document.getElementById("step-label").textContent'), 'Step 4 of 4');
  await next();
  assert.equal(await evaluate('location.hash'), '#dashboard', 'Signup lands directly in the app');
  assert.equal(await evaluate('document.querySelector(".nav-profile strong").textContent'), `Test ${role}`, 'Signup name shown in the app');
}

// B) In-app profile completion opens inside the app shell (sidebar visible).
async function openSetup() {
  await click('#home-quest [data-panel="profile-setup"]');
  form = '#profile-setup-form';
  assert.equal(await evaluate('location.hash'), '#profile-setup');
  assert.equal(await evaluate('[".sidebar.product-nav", ".mobile-nav"].some(sel => { const el = document.querySelector(sel); return el && getComputedStyle(el).display !== "none"; }) && document.getElementById("screen-app").classList.contains("active")'), true);
}

async function writeReview() {
  await click('#home-quest [data-review-open]');
  await evaluate('(() => { const s = document.getElementById("review-entity-select"); s.value = s.options[1].value; s.dispatchEvent(new Event("change", { bubbles: true })); })()');
  await click('#review-submit');
}

const timeout = setTimeout(() => { console.error('Browser test timed out'); process.exit(1); }, 120000);
try {
  await call('Runtime.enable');
  await call('Page.enable');

  for (const width of [1440, 390]) {
    const shoot = width === 1440;
    await call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 500 });

    // Athlete: quest banner → profile → review → credit unlocked
    await signup('athlete', shoot);
    assert.match(await questText(), /ROOKIE QUEST/);
    assert.match(await questText(), /Insight Athlete/);
    assert.match(await questText(), /unlock a free Insight Athlete credit/);
    assert.match(await questText(), /0\s*\/\s*2/);
    if (shoot) await screenshot('quest-new');
    await openSetup();
    assert.match(await heading(), /Introduce yourself/);
    assert.equal(await evaluate('document.querySelector("#profile-setup-form [name=fullName]").value'), 'Test athlete', 'Signup name pre-fills the profile');
    const young = new Date(); young.setFullYear(young.getFullYear() - 12);
    await fill('fullName', 'Avery Athlete');
    await fill('dob', young.toISOString().slice(0, 10));
    await evaluate('document.querySelector("#profile-setup-form [name=location__label]").value = "Somewhere I typed"');
    await next();
    const athleteErrors = await errors();
    assert.ok(athleteErrors.includes('You must be at least 13 to create an athlete account.'), athleteErrors.join());
    assert.ok(athleteErrors.includes('Choose a location from the list.'));
    await fill('dob', '2008-05-01');
    await pick('location', 'chic');
    if (shoot) await screenshot('setup-in-app');
    await next();
    await fill('sport', 'Soccer');
    await radio('athleteStatus', 'Current athlete');
    await next();
    assert.equal(await evaluate('document.querySelector("#profile-setup-form [name=team__label]").disabled'), true);
    await evaluate('document.querySelector("#profile-setup-form [name=organization__label]").value = "Made Up School"');
    await next();
    assert.ok((await errors()).includes('Choose a school / organization from the list.'));
    await pick('organization', 'Lincoln');
    await pick('team', 'Varsity Soccer');
    await next();
    assert.equal(await evaluate('location.hash'), '#dashboard');
    assert.match(await questText(), /1\s*\/\s*2/);
    assert.equal(await evaluate('document.querySelector(".nav-profile strong").textContent'), 'Avery Athlete');
    await writeReview();
    assert.match(await questText(), /credit is live/);
    if (shoot) await screenshot('quest-unlocked');

    // Parent: banner present, link step skippable
    await signup('parent');
    assert.match(await questText(), /FAMILY GAME PLAN/);
    await openSetup();
    await next();
    assert.equal((await errors()).length, 2);
    await fill('relationship', 'Legal guardian');
    await pick('location', 'Evanston');
    await next();
    assert.match(await heading(), /Link your athlete/);
    await pick('athlete', 'Jordan R');
    await click('#profile-setup-form [data-ob-link]');
    assert.match(await evaluate('document.querySelector("[data-link-status]").textContent'), /Jordan Reyes will be notified/);
    await click('[data-setup-skip]');
    assert.equal(await evaluate('location.hash'), '#dashboard');

    // Coach: no quest banner (TODO placeholder nudge only), verification in-app
    await signup('coach');
    assert.equal(await evaluate('!!document.querySelector("#home-quest .quest")'), false, 'Coach must not get the Insight quest');
    assert.match(await questText(), /Finish your coach/);
    await click('#home-quest [data-panel="profile-setup"]');
    form = '#profile-setup-form';
    await fill('fullName', 'Casey Coach');
    await pick('location', 'Chicago');
    await fill('orgType', 'College / university');
    await next();
    await pick('organization', '');
    await pick('team', 'Soccer');
    await next();
    assert.match(await heading(), /Verify your affiliation/);
    assert.equal(await evaluate('document.querySelector("[name=schoolAddress]").value'), '1501 Central St, Evanston, IL 60201');
    await fill('workEmail', 'coach@northwestern.edu');
    await fill('sport', 'Soccer');
    await attachFiles(1);
    await next();
    assert.ok((await errors()).includes('Upload 2–3 documents.'));
    await attachFiles(2);
    await next();
    assert.equal(await evaluate('location.hash'), '#dashboard');
    assert.equal(await questText(), '');

    // Agent: business verification
    await signup('agent');
    assert.equal(await evaluate('!!document.querySelector("#home-quest .quest")'), false);
    await click('#home-quest [data-panel="profile-setup"]');
    form = '#profile-setup-form';
    await fill('fullName', 'Ari Agent');
    await pick('location', 'Austin');
    await fill('orgType', 'School');
    await next();
    await pick('organization', 'Westlake');
    await next();
    await radio('businessMethod', 'Business listing');
    await pick('business', 'Create');
    await next();
    assert.deepEqual(await errors(), ['Enter your new business name.']);
    await fill('newBusiness', 'Test Advisory LLC');
    await next();
    assert.equal(await evaluate('location.hash'), '#dashboard');

    assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'), false, `No horizontal overflow at ${width}px`);
    console.log(`PASS web at ${width}px: 4-step signup, in-app profile setup, Athlete/Parent quest + credit unlock, Coach/Agent without quest`);
  }

  // Feedback widget: capture screen reference + note, list, export data
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await click('.fb-trigger');
  assert.equal(await evaluate('document.querySelector("#fb-root .fb-panel").hidden'), false);
  assert.match(await evaluate('document.querySelector("[data-fb-screen]").textContent'), /^web \/ dashboard/);
  await evaluate('document.getElementById("fb-note").value = "Automated test note"');
  await evaluate('document.querySelector("#fb-root .fb-new").requestSubmit()');
  for (let i = 0; i < 60 && !(await evaluate('/Saved/.test(document.querySelector("[data-fb-status]").textContent)')); i++) await pause(200);
  const saved = await (await fetch(`${base}__feedback`)).json();
  const mine = saved.find(n => n.note === 'Automated test note');
  assert.ok(mine, 'Note mirrored to feedback/notes.json');
  assert.equal(mine.screen.platform, 'web');
  assert.match(mine.screen.screenId, /dashboard/);
  assert.ok(mine.screenshot.startsWith('screens/'), 'Screenshot saved');
  await fetch(`${base}__feedback?id=${mine.id}`, { method: 'DELETE' });
  await evaluate(`indexedDB.open('chinstrap-feedback').onsuccess = e => e.target.result.transaction('notes', 'readwrite').objectStore('notes').delete('${mine.id}')`);
  console.log('PASS feedback widget: screen reference, screenshot, disk mirror');

  // Review access: guest (2 + join), member without a review (5 + write to unlock), reviewer (all).
  form = '#onboarding-form';
  await call('Page.navigate', { url: `${base}index.html?run=${Date.now()}#login` });
  await pause(700);
  await click('[data-guest]');
  assert.equal(await evaluate('location.hash'), '#dashboard', 'Guests start on Home');
  // Guest previews on Home / Discover / Community: real content, blurred remainder, one invitation.
  const guestPage = async (panel, invite, visibleSel, visibleCount) => {
    assert.equal(await evaluate(`!!document.querySelector('#panel-${panel} [data-guest-invite="${invite}"]')`), true, `${invite} invite`);
    assert.equal(await evaluate(`document.querySelectorAll('#panel-${panel} [data-guest-invite] [data-ra-join]').length`), 1, 'One clear next action');
    if (visibleSel) assert.equal(await evaluate(`[...document.querySelectorAll('${visibleSel}')].filter(e => !e.classList.contains('ra-ghost-item')).length`), visibleCount);
    assert.ok(await evaluate(`document.querySelectorAll('#panel-${panel} .ra-ghost-item').length`) > 0, 'Remaining content stays visible, blurred');
  };
  await guestPage('dashboard', 'home');
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".journey-strip")).display'), 'none', 'Personal shortcuts hidden for guests');
  await click('.sidebar-nav [data-panel="discover"]');
  await guestPage('discover', 'explore', '#panel-discover .results > .result', 2);
  assert.match(await evaluate('document.querySelector("[data-guest-invite=explore]").innerText'), /See 22 more programs/);
  await click('.sidebar-nav [data-panel="community"]');
  await guestPage('community', 'community', '#panel-community .community-feed > .feed-post', 1);
  assert.doesNotMatch(await evaluate('document.body.innerText'), /blocked|denied|restricted/i);
  await click('.sidebar-nav [data-panel="insight"]');
  assert.equal(await evaluate('document.getElementById("screen-login").classList.contains("active")'), true, 'Member feature invites sign-in');
  await click('[data-guest]');
  await click('.sidebar-nav [data-panel="reviews"]');
  await click('[data-review-view]');
  const visible = () => evaluate('document.querySelectorAll("#review-list-root .ra-list .ra-review").length');
  assert.equal(await visible(), 2);
  assert.equal(await evaluate('document.querySelectorAll("#review-list-root .ra-ghosts .ra-review").length'), 2, 'More reviews stay visible, blurred');
  assert.match(await evaluate('document.getElementById("review-list-root").innerText'), /See what 140 other families are saying/);
  assert.doesNotMatch(await evaluate('document.body.innerText'), /blocked|denied|restricted/i);
  await click('#review-list-root [data-ra-open]');
  assert.equal(await evaluate('document.getElementById("review-story-dialog").open'), true);
  assert.match(await evaluate('document.getElementById("review-story-body").innerText'), /Join free to read/);
  await click('#review-story-body [data-ra-join]');
  assert.equal(await evaluate('document.getElementById("screen-onboarding").classList.contains("active")'), true);
  await click('[data-ob-role="parent"]');
  await next();
  await fill('name', 'Riley Reviewer');
  await fill('email', 'riley@example.com');
  await next();
  await fill('code', '111222');
  await next();
  await fill('password', 'Password123!');
  await fill('confirmPassword', 'Password123!');
  await next();
  assert.equal(await evaluate('location.hash'), '#dashboard', 'A new account always lands on Home');
  assert.equal(await evaluate('document.querySelectorAll("[data-guest-invite], .ra-ghost-item").length'), 0, 'Members see full Home, Discover and Community');
  await click('.sidebar-nav [data-panel="reviews"]');
  await click('[data-review-view]');
  assert.equal(await visible(), 5);
  assert.match(await evaluate('document.getElementById("review-list-root").innerText'), /137 more reviews\. Write one to unlock them\./);
  await click('#review-list-root [data-ra-open]');
  assert.match(await evaluate('document.getElementById("review-story-body").innerText'), /Verified relationship/, 'Members read the full review');
  await click('[data-ra-close]');
  await click('#review-list-root .ra-invite [data-review-entity]');
  await evaluate('document.querySelector("#review-modal [data-rating=\'5\']").click()');
  await click('#review-submit');
  assert.equal(await evaluate('!!document.querySelector("#review-list-root .ra-locked")'), false);
  assert.equal(await visible(), 8);
  assert.match(await evaluate('document.getElementById("review-list-root").innerText'), /All 142 reviews unlocked/);
  console.log('PASS review access: guest Home/Discover/Community previews, 2 reviews + join invite, member 5 + give-to-get, unlock after writing');

  assert.equal(exceptions.length, 0, JSON.stringify(exceptions));
} finally {
  await call('Emulation.clearDeviceMetricsOverride');
  clearTimeout(timeout);
  ws.close();
}
