/*
 * UX feedback capture for the prototype (web + mobile).
 * A "Feedback" button in the prototype header opens a note field. Each note is saved with a reference to the
 * exact screen (route, title, app context from window.__feedbackContext) and a screenshot.
 * Notes are kept in IndexedDB and, when running on the Vite dev server, mirrored to ./feedback/ on disk
 * (notes.json, FEEDBACK.md, screens/*.jpg) so they can be handed back in one go.
 */
const ENDPOINT = '/__feedback';
const DB_NAME = 'chinstrap-feedback';
// html-to-image renders through the browser's own engine (SVG foreignObject), so captures match the screen.
const HTML_TO_IMAGE = 'https://cdnjs.cloudflare.com/ajax/libs/html-to-image/1.11.11/html-to-image.min.js';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ---------- Storage ---------- */

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('notes', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function tx(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction('notes', mode);
    const result = fn(t.objectStore('notes'));
    t.oncomplete = () => resolve(result?.result ?? result);
    t.onerror = () => reject(t.error);
  });
}

const localList = async () => {
  try { return ((await tx('readonly', (store) => store.getAll())) || []).sort((a, b) => a.createdAt.localeCompare(b.createdAt)); } catch { return []; }
};
const localPut = (note) => tx('readwrite', (store) => store.put(note)).catch(() => {});
const localDelete = (id) => tx('readwrite', (store) => store.delete(id)).catch(() => {});

async function serverSave(note) {
  try {
    const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(note) });
    return res.ok ? (await res.json()).file || true : false;
  } catch { return false; }
}
const serverDelete = (id) => fetch(`${ENDPOINT}?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});

/* ---------- Screen reference + screenshot ---------- */

function screenContext() {
  const app = (() => { try { return window.__feedbackContext?.() || {}; } catch { return {}; } })();
  const platform = document.body.classList.contains('mobile-prototype') ? 'mobile' : 'web';
  const route = location.hash.replace('#', '') || (platform === 'mobile' ? 'welcome' : 'home');
  const heading = [...document.querySelectorAll('.screen.active h1, .app-panel.active h1, .app-panel.active h2, #app-content h2, #app-header h1')]
    .find((el) => el.offsetParent !== null)?.textContent.trim().replace(/\s+/g, ' ').slice(0, 120);
  const screenId = [platform, app.screen === 'app' ? app.panel : app.screen || route, app.step].filter(Boolean).join(' / ');
  return { platform, route, screenId, heading: heading || document.title, url: location.href, viewport: `${innerWidth}×${innerHeight}`, ...app };
}

let libraryPromise;
function loadLibrary() {
  if (window.htmlToImage) return Promise.resolve(window.htmlToImage);
  libraryPromise ||= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = HTML_TO_IMAGE;
    script.onload = () => resolve(window.htmlToImage);
    script.onerror = reject;
    document.head.appendChild(script);
  });
  return libraryPromise;
}

async function captureScreenshot() {
  try {
    const htmlToImage = await loadLibrary();
    const filter = (node) => node.id !== 'fb-root';
    const bg = getComputedStyle(document.body).backgroundColor;
    const backgroundColor = !bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent' ? '#ffffff' : bg;
    const phone = document.querySelector('.mobile-prototype .phone');
    if (phone && phone.offsetWidth < innerWidth) return await htmlToImage.toJpeg(phone, { quality: 0.72, pixelRatio: 1, backgroundColor, filter });
    // Web: capture exactly the visible viewport.
    return await htmlToImage.toJpeg(document.body, {
      quality: 0.72,
      backgroundColor,
      pixelRatio: Math.min(1, 1280 / innerWidth),
      width: innerWidth,
      height: innerHeight,
      style: { transform: `translate(${-scrollX}px, ${-scrollY}px)`, transformOrigin: 'top left' },
      filter,
    });
  } catch {
    return '';
  }
}

/* ---------- UI ---------- */

const root = document.createElement('div');
root.id = 'fb-root';
root.innerHTML = `
  <div class="fb-panel" role="dialog" aria-modal="false" aria-labelledby="fb-title" hidden>
    <header class="fb-head"><strong id="fb-title">Screen feedback</strong><div class="fb-tabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-fb-tab="new">New note</button><button type="button" role="tab" aria-selected="false" data-fb-tab="list">All notes <span data-fb-count>0</span></button></div><button type="button" class="fb-icon" data-fb-close aria-label="Close feedback"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></header>
    <form class="fb-new" data-fb-view="new">
      <div class="fb-screen"><span class="fb-thumb" data-fb-thumb><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i></span><span><small>THIS SCREEN</small><strong data-fb-screen></strong><em data-fb-heading></em></span></div>
      <label for="fb-note">What should change here?</label>
      <textarea id="fb-note" rows="4" placeholder="e.g. The banner copy is too long on phones" required></textarea>
      <div class="fb-row"><small data-fb-status role="status"></small><button type="submit" class="fb-primary">Save note</button></div>
    </form>
    <div class="fb-list" data-fb-view="list" hidden>
      <div class="fb-row fb-list__actions"><button type="button" data-fb-copy>Copy all</button><button type="button" data-fb-export>Export JSON</button></div>
      <ol data-fb-items></ol>
    </div>
  </div>`;

const trigger = document.createElement('button');
trigger.type = 'button';
trigger.className = 'fb-trigger';
trigger.setAttribute('aria-haspopup', 'dialog');
trigger.innerHTML = '<i class="fa-solid fa-comment-dots" aria-hidden="true"></i><span>Feedback</span><b data-fb-badge hidden></b>';

const header = document.querySelector('.prototype-switch');
if (header) header.appendChild(trigger);
else { trigger.classList.add('fb-trigger--floating'); root.appendChild(trigger); }
document.body.appendChild(root);

const panel = root.querySelector('.fb-panel');
const $ = (sel) => root.querySelector(sel);
let draft = null;

function setTab(name) {
  root.querySelectorAll('[data-fb-tab]').forEach((tab) => tab.setAttribute('aria-selected', String(tab.dataset.fbTab === name)));
  root.querySelectorAll('[data-fb-view]').forEach((view) => { view.hidden = view.dataset.fbView !== name; });
  if (name === 'list') renderList();
}

async function refreshCount() {
  const count = (await localList()).length;
  $('[data-fb-count]').textContent = count;
  const badge = trigger.querySelector('[data-fb-badge]');
  badge.hidden = !count;
  badge.textContent = count;
}

async function open() {
  const context = screenContext();
  draft = { context, screenshot: '', shot: captureScreenshot() };
  $('[data-fb-screen]').textContent = context.screenId;
  $('[data-fb-heading]').textContent = context.heading;
  $('[data-fb-thumb]').innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>';
  $('[data-fb-status]').textContent = '';
  panel.hidden = false;
  trigger.setAttribute('aria-expanded', 'true');
  setTab('new');
  $('#fb-note').focus();
  draft.screenshot = await draft.shot;
  $('[data-fb-thumb]').innerHTML = draft.screenshot ? `<img src="${draft.screenshot}" alt="Screenshot of this screen" />` : '<i class="fa-solid fa-display" aria-hidden="true"></i>';
}

function close() {
  panel.hidden = true;
  trigger.setAttribute('aria-expanded', 'false');
  trigger.focus();
}

async function renderList() {
  const notes = await localList();
  $('[data-fb-items]').innerHTML = notes.length
    ? notes.map((n, i) => `<li><span class="fb-thumb">${n.screenshot ? `<img src="${n.screenshot}" alt="" />` : '<i class="fa-solid fa-display" aria-hidden="true"></i>'}</span><span><small>#${i + 1} · ${esc(n.screen.screenId)} · ${new Date(n.createdAt).toLocaleString()}</small><p>${esc(n.note)}</p><a href="${esc(n.screen.url)}">Open screen</a></span><button type="button" class="fb-icon" data-fb-delete="${n.id}" aria-label="Delete note ${i + 1}"><i class="fa-solid fa-trash" aria-hidden="true"></i></button></li>`).join('')
    : '<li class="fb-empty">No notes yet. Open any screen and leave one.</li>';
}

function asText(notes) {
  return notes.map((n, i) => `${i + 1}. [${n.screen.screenId}] ${n.screen.heading}\n   URL: ${n.screen.url}\n   Role: ${n.screen.role || '-'} · Viewport: ${n.screen.viewport} · ${n.createdAt}\n   Note: ${n.note}`).join('\n\n');
}

trigger.addEventListener('click', () => (panel.hidden ? open() : close()));
root.addEventListener('click', async (event) => {
  if (event.target.closest('[data-fb-close]')) close();
  const tab = event.target.closest('[data-fb-tab]');
  if (tab) setTab(tab.dataset.fbTab);
  const del = event.target.closest('[data-fb-delete]');
  if (del) {
    await localDelete(del.dataset.fbDelete);
    serverDelete(del.dataset.fbDelete);
    renderList();
    refreshCount();
  }
  if (event.target.closest('[data-fb-copy]')) {
    const text = asText(await localList());
    try { await navigator.clipboard.writeText(text); event.target.textContent = 'Copied'; } catch { event.target.textContent = 'Copy failed'; }
    setTimeout(() => { event.target.textContent = 'Copy all'; }, 1600);
  }
  if (event.target.closest('[data-fb-export]')) {
    const notes = await localList();
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), notes }, null, 2)], { type: 'application/json' });
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `chinstrap-feedback-${new Date().toISOString().slice(0, 10)}.json` });
    link.click();
    URL.revokeObjectURL(link.href);
  }
});

$('.fb-new').addEventListener('submit', async (event) => {
  event.preventDefault();
  const textarea = $('#fb-note');
  const text = textarea.value.trim();
  if (!text) { textarea.focus(); return; }
  const status = $('[data-fb-status]');
  status.textContent = 'Saving…';
  const screenshot = draft.screenshot || (await draft.shot);
  const note = { id: `fb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, createdAt: new Date().toISOString(), note: text, screen: draft.context, screenshot };
  await localPut(note);
  const file = await serverSave(note);
  textarea.value = '';
  status.textContent = file ? 'Saved to feedback/ in the project.' : 'Saved in this browser.';
  refreshCount();
  setTimeout(() => { if (!panel.hidden) close(); }, 900);
});

document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !panel.hidden) close(); });
refreshCount();
