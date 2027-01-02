import { CITIES, cityById, placeName } from './cities.js';
import { t, normLang, DIR } from './i18n.js';
import { fetchForecast } from './forecast.js';
import { demoForecast } from './demo.js';
import { analyse, LEVELS, PROFILES, factorFor, pendingNotifications, levelLabel, profileLabel } from './risk.js';
import { advice, headline, causeName } from './advice.js';
import { dayLabel, fmtHour, localNow } from './time.js';
import { buildShareText } from './share.js';
import { staleWarning } from './freshness.js';
import { explainHour, explainLines } from './explain.js';
import * as store from './storage.js';

const app = document.getElementById('app');
const citySelect = document.getElementById('city');
const COLORS = ['#2f7d4f', '#b8860b', '#c4561a', '#9b1c31'];
const SVG = 'http://www.w3.org/2000/svg';

const state = {
  lang: normLang(localStorage.getItem('daa.lang')),
  place: store.loadPlace(localStorage),
  profile: store.loadProfile(localStorage),
  forecast: null, source: null, fetchedAt: null, message: null,
  settingsOpen: !localStorage.getItem('daa.profile'), // open on the first visit so the person sets their condition
};

const L = (key, ...args) => t(state.lang, key, ...args);

/** Builds DOM nodes from text only (never parsed as markup), so forecast or saved data can never inject markup. */
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}

function nowLocal() {
  const offset = state.forecast && Number.isFinite(state.forecast.utcOffsetSeconds) ? state.forecast.utcOffsetSeconds : 10800;
  return localNow(Date.now(), offset);
}

async function load(useDemo = false) {
  state.messageKey = null;
  state.message = null;
  if (useDemo) {
    state.forecast = demoForecast(localNow(Date.now(), 10800));
    state.source = 'demo'; state.fetchedAt = null;
    localStorage.setItem('daa.mode', 'demo');
    return render();
  }
  localStorage.removeItem('daa.mode');
  try {
    state.forecast = await fetchForecast(state.place.lat, state.place.lon);
    state.source = 'live'; state.fetchedAt = new Date().toISOString();
    store.saveCache(localStorage, state.place, state.forecast, state.fetchedAt);
  } catch {
    const cached = store.loadCache(localStorage, state.place);
    if (cached) {
      state.forecast = cached.forecast; state.source = 'cache'; state.fetchedAt = cached.fetchedAt;
      state.messageKey = 'failCache';
    } else {
      state.forecast = demoForecast(localNow(Date.now(), 10800)); state.source = 'demo'; state.fetchedAt = null;
      state.messageKey = 'failDemo';
    }
  }
  render();
}

function sourceLine() {
  const labels = { live: [L('live'), ''], cache: [L('cacheBadge'), 'cache'], demo: [L('demoBadge'), 'demo'] };
  const [text, cls] = labels[state.source];
  const when = state.fetchedAt ? new Date(state.fetchedAt).toLocaleString(state.lang === 'en' ? 'en-GB' : 'ar-SA', { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' }) : null;
  return h('p', { class: 'source' }, h('span', { class: `badge ${cls}` }, text), when ? h('span', {}, `${L('updated')}: ${when}`) : null,
    h('button', { type: 'button', class: 'ghost', onclick: () => load(false) }, L('refresh')),
    state.source === 'demo' ? null : h('button', { type: 'button', class: 'ghost', onclick: () => load(true) }, L('tryDemo')));
}

function endsText(al) {
  if (al.openEnded) return L('ends.open');
  return al.endsIn === 1 ? L('ends.one') : L('ends.n', al.endsIn);
}

const range = (a, now) => L('range', dayLabel(a.start, now, state.lang), fmtHour(a.start, state.lang), fmtHour(a.end, state.lang));

function chart(a, now) {
  const W = 480, H = 130, step = 10, bw = 7;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H + 24}`);
  svg.setAttribute('class', 'chart');
  svg.setAttribute('role', 'img');
  const bad = a.alerts.length ? L('worst', range(a.alerts.reduce((m, x) => (x.peakLevel > m.peakLevel ? x : m)), now)) : L('noneHigh');
  svg.setAttribute('aria-label', L('chartLabel', bad));
  const heights = [26, 56, 92, H - 6];
  a.hours.forEach((hr, i) => {
    const x = state.lang === 'en' ? i * step : W - (i + 1) * step; // time runs with the reading direction
    const level = hr.level;
    const bar = document.createElementNS(SVG, 'rect');
    const ht = level === null ? 8 : heights[level];
    bar.setAttribute('x', x); bar.setAttribute('width', bw); bar.setAttribute('y', H - ht); bar.setAttribute('height', ht); bar.setAttribute('rx', 2);
    bar.setAttribute('fill', level === null ? '#c9bfae' : COLORS[level]);
    const title = document.createElementNS(SVG, 'title');
    title.textContent = `${dayLabel(hr.time, now, state.lang)} ${fmtHour(hr.time, state.lang)}: ${level === null ? L('noBars') : levelLabel(level, state.lang)}`;
    bar.append(title);
    svg.append(bar);
    if (+hr.time.slice(11, 13) % 6 === 0) {
      const t = document.createElementNS(SVG, 'text');
      t.setAttribute('x', x + bw / 2); t.setAttribute('y', H + 12); t.setAttribute('text-anchor', 'middle');
      t.textContent = +hr.time.slice(11, 13) === 0 ? dayLabel(hr.time, now, state.lang) : fmtHour(hr.time, state.lang);
      svg.append(t);
    }
  });
  return svg;
}

/** The fixed page parts (title, header, footer) live in index.html; this rewrites them for the chosen language. */
function applyLang() {
  const lang = state.lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = DIR[lang];
  document.title = L('appName');
  document.querySelector('meta[name="description"]').setAttribute('content', L('metaDesc'));
  document.querySelector('h1').textContent = L('appName');
  document.querySelector('label[for="city"]').textContent = L('city');
  document.getElementById('gps').textContent = L('myLocation');
  document.getElementById('lang').textContent = L('switchLang');
  document.getElementById('lang').setAttribute('lang', lang === 'ar' ? 'en' : 'ar');
  document.querySelector('footer p').replaceChildren(h('strong', {}, `${L('disclaimerLead')} `), L('disclaimer'));
  const loading = document.querySelector('.loading');
  if (loading) loading.textContent = L('loading');
}

function render() {
  applyLang();
  citySelect.replaceChildren(...CITIES.map((c) => h('option', { value: c.id, selected: c.id === state.place.id }, placeName(c, state.lang))));
  if (state.place.id === 'gps') citySelect.prepend(h('option', { value: 'gps', selected: true }, L('myLocation')));
  const now = nowLocal();
  const a = analyse(state.forecast, state.profile, now);
  const children = [];
  const message = state.messageKey ? L(state.messageKey) : state.message;
  if (message) children.push(h('p', { class: 'err', role: 'status' }, message));
  const stale = staleWarning(state.source, state.fetchedAt, Date.now(), state.lang);
  if (stale) children.push(h('p', { class: 'err', role: 'status', id: 'stale' }, stale));
  if (a.empty) {
    children.push(h('p', { class: 'err' }, L('noData')), sourceLine(), settings());
    return app.replaceChildren(...children);
  }
  const c = a.current;
  children.push(h('section', { class: `card hero l${c.level}`, 'data-level': c.level, 'aria-label': L('now') },
    h('div', {}, L('nowIn'), placeName(state.place, state.lang)),
    h('div', { class: 'big', id: 'level' }, levelLabel(c.level, state.lang)),
    h('p', {}, headline(c.level, state.lang)),
    c.level > 0 ? h('p', {}, L('mainCause', causeName(c.cause, state.lang))) : null));
  for (const al of a.alerts.slice(0, 3)) {
    children.push(h('section', { class: `card alert l${al.peakLevel}`, 'data-alert': '' },
      h('strong', {}, `${al.ongoing ? L('ongoing') : L('alertWord')}${causeName(al.cause, state.lang)} ${levelLabel(al.peakLevel, state.lang)}`),
      h('span', {}, range(al, now)),
      al.ongoing ? h('span', { class: 'note', 'data-ends': '' }, endsText(al)) : null));
  }
  if (a.best) {
    children.push(h('section', { class: 'card', id: 'best' },
      h('h2', {}, L(a.best.allBad ? 'leastBad' : 'bestTime')),
      h('p', {}, a.best.allBad ? L('noGood', range(a.best, now)) : L('bestLine', range(a.best, now), a.best.hours))));
  }
  children.push(h('section', { class: 'card' },
    h('h2', {}, L('next48')), chart(a, now),
    h('ul', { class: 'legend' }, LEVELS.map((l) => h('li', {}, h('span', { class: 'sw', style: `background:${COLORS[l.id]}` }), levelLabel(l.id, state.lang))))));
  const tips = advice(c.level, state.profile.condition, c.cause, state.lang);
  children.push(h('section', { class: 'card' }, h('h2', {}, L('whatNow')), h('ul', {}, tips.map((t) => h('li', {}, t)))));
  const ex = explainHour(c, a.factor);
  if (ex) children.push(h('details', { class: 'card why', id: 'why' }, h('summary', {}, L('whyTitle')), h('ul', {}, explainLines(ex, state.lang).map((t) => h('li', {}, t)))));
  children.push(h('div', { class: 'row' }, h('button', { type: 'button', class: 'ghost', id: 'share', onclick: () => share(a) }, L('shareBtn')),
    state.shareNote ? h('span', { class: 'note', role: 'status', id: 'share-note' }, state.shareNote) : null));
  children.push(sourceLine(), settings());
  app.replaceChildren(...children);
  maybeNotify(a);
}

function settings() {
  const radio = (key, label) => h('label', { class: 'opt' },
    h('input', { type: 'radio', name: 'cond', value: key, checked: state.profile.condition === key, onchange: () => update({ condition: key }) }), label);
  const notifState = 'Notification' in window ? Notification.permission : 'unsupported';
  return h('details', { open: state.settingsOpen, ontoggle: (e) => { state.settingsOpen = e.target.open; } },
    h('summary', {}, L('settings')),
    h('fieldset', {}, h('legend', {}, L('myCondition')), Object.entries(PROFILES).map(([k, p]) => radio(k, profileLabel(k, state.lang))),
      h('label', { class: 'opt' }, h('input', { type: 'checkbox', id: 'age', checked: state.profile.sensitiveAge, onchange: (e) => update({ sensitiveAge: e.target.checked }) }), L('ageOpt'))),
    h('p', { class: 'note' }, L('factor', factorFor(state.profile).toFixed(2))),
    h('div', { class: 'row' },
      notifState === 'unsupported' ? null : h('button', { type: 'button', class: 'ghost', id: 'notify', disabled: notifState === 'denied', onclick: enableNotifications },
        L(notifState === 'granted' ? 'notifOn' : 'notifEnable'))),
    h('p', { class: 'note' }, L('notifNote')));
}

async function share(a) {
  const text = buildShareText(placeName(state.place, state.lang), a, nowLocal(), state.source, state.lang);
  if (!text) return;
  try {
    if (navigator.share) { await navigator.share({ title: L('shareTitle'), text }); state.shareNote = null; }
    else if (navigator.clipboard) { await navigator.clipboard.writeText(text); state.shareNote = L('copied'); }
    else state.shareNote = L('noShare');
  } catch (e) {
    state.shareNote = e && e.name === 'AbortError' ? null : L('shareFail'); // closing the share sheet is not an error
  }
  render();
}

function update(patch) {
  state.profile = { ...state.profile, ...patch };
  store.saveProfile(localStorage, state.profile);
  render();
}

async function enableNotifications() {
  if ('Notification' in window) await Notification.requestPermission();
  render();
}

async function maybeNotify(a) {
  if (!('Notification' in window) || Notification.permission !== 'granted' || state.source === 'demo') return;
  const done = store.loadNotified(localStorage);
  const fresh = pendingNotifications(a.alerts, done);
  if (!fresh.length) return;
  const al = fresh[0];
  const body = `${causeName(al.cause, state.lang)} ${levelLabel(al.peakLevel, state.lang)}: ${range(al, nowLocal())}`;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(L('notifTitle'), { body, lang: state.lang, dir: DIR[state.lang], icon: 'icons/icon-192.png' });
    else new Notification(L('notifTitle'), { body, lang: state.lang, dir: DIR[state.lang] });
    store.saveNotified(localStorage, [...done, ...fresh.map((f) => f.start)]);
  } catch { /* notifications are optional */ }
}

document.getElementById('lang').addEventListener('click', () => {
  state.lang = state.lang === 'ar' ? 'en' : 'ar';
  localStorage.setItem('daa.lang', state.lang);
  if (state.forecast) render(); else applyLang();
});
citySelect.addEventListener('change', () => {
  state.place = cityById(citySelect.value);
  store.savePlace(localStorage, state.place);
  load(false);
});
document.getElementById('gps').addEventListener('click', () => {
  if (!navigator.geolocation) { state.messageKey = 'noGeo'; return render(); }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      state.place = { id: 'gps', name: L('myLocation'), lat: Math.round(pos.coords.latitude * 100) / 100, lon: Math.round(pos.coords.longitude * 100) / 100 };
      store.savePlace(localStorage, state.place);
      load(false);
    },
    () => { state.messageKey = 'geoFail'; if (state.forecast) render(); },
    { timeout: 10000, maximumAge: 600000 });
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
load(localStorage.getItem('daa.mode') === 'demo');
