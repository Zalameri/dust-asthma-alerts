import { CITIES, cityById } from './cities.js';
import { fetchForecast } from './forecast.js';
import { demoForecast } from './demo.js';
import { analyse, LEVELS, PROFILES, factorFor, pendingNotifications } from './risk.js';
import { advice, headline, CAUSES } from './advice.js';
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
  place: store.loadPlace(localStorage),
  profile: store.loadProfile(localStorage),
  forecast: null, source: null, fetchedAt: null, message: null,
  settingsOpen: !localStorage.getItem('daa.profile'), // open on the first visit so the person sets their condition
};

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
      state.message = 'تعذّر تحديث التوقعات (لا إنترنت أو الخدمة غير متاحة). هذه آخر توقعات محفوظة على جهازك.';
    } else {
      state.forecast = demoForecast(localNow(Date.now(), 10800)); state.source = 'demo'; state.fetchedAt = null;
      state.message = 'تعذّر جلب التوقعات الحقيقية. تعرض الصفحة بيانات تجريبية مؤقتاً.';
    }
  }
  render();
}

function sourceLine() {
  const labels = { live: ['بيانات Open-Meteo', ''], cache: ['من الذاكرة (بدون إنترنت)', 'cache'], demo: ['بيانات تجريبية وليست حقيقية', 'demo'] };
  const [text, cls] = labels[state.source];
  const when = state.fetchedAt ? new Date(state.fetchedAt).toLocaleString('ar-SA', { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' }) : null;
  return h('p', { class: 'source' }, h('span', { class: `badge ${cls}` }, text), when ? h('span', {}, `آخر تحديث: ${when}`) : null,
    h('button', { type: 'button', class: 'ghost', onclick: () => load(false) }, 'تحديث'),
    state.source === 'demo' ? null : h('button', { type: 'button', class: 'ghost', onclick: () => load(true) }, 'جرّب بيانات تجريبية'));
}

function endsText(al) {
  if (al.openEnded) return 'لا تتوفر توقعات أبعد من ذلك، وقد يستمر أكثر.';
  return al.endsIn === 1 ? 'ينتهي خلال ساعة تقريباً.' : `ينتهي بعد حوالي ${al.endsIn} ساعات.`;
}

const range = (a, now) => `${dayLabel(a.start, now)} من ${fmtHour(a.start)} إلى ${fmtHour(a.end)}`;

function chart(a, now) {
  const W = 480, H = 130, step = 10, bw = 7;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H + 24}`);
  svg.setAttribute('class', 'chart');
  svg.setAttribute('role', 'img');
  const bad = a.alerts.length ? `أسوأ فترة: ${range(a.alerts.reduce((m, x) => (x.peakLevel > m.peakLevel ? x : m)), now)}` : 'لا فترات مرتفعة';
  svg.setAttribute('aria-label', `مخطط لمستوى الخطر في الـ 48 ساعة القادمة. ${bad}.`);
  const heights = [26, 56, 92, H - 6];
  a.hours.forEach((hr, i) => {
    const x = W - (i + 1) * step;
    const level = hr.level;
    const bar = document.createElementNS(SVG, 'rect');
    const ht = level === null ? 8 : heights[level];
    bar.setAttribute('x', x); bar.setAttribute('width', bw); bar.setAttribute('y', H - ht); bar.setAttribute('height', ht); bar.setAttribute('rx', 2);
    bar.setAttribute('fill', level === null ? '#c9bfae' : COLORS[level]);
    const title = document.createElementNS(SVG, 'title');
    title.textContent = `${dayLabel(hr.time, now)} ${fmtHour(hr.time)}: ${level === null ? 'لا بيانات' : LEVELS[level].label}`;
    bar.append(title);
    svg.append(bar);
    if (+hr.time.slice(11, 13) % 6 === 0) {
      const t = document.createElementNS(SVG, 'text');
      t.setAttribute('x', x + bw / 2); t.setAttribute('y', H + 12); t.setAttribute('text-anchor', 'middle');
      t.textContent = +hr.time.slice(11, 13) === 0 ? dayLabel(hr.time, now) : fmtHour(hr.time);
      svg.append(t);
    }
  });
  return svg;
}

function render() {
  citySelect.replaceChildren(...CITIES.map((c) => h('option', { value: c.id, selected: c.id === state.place.id }, c.name)));
  if (state.place.id === 'gps') citySelect.prepend(h('option', { value: 'gps', selected: true }, 'موقعي'));
  const now = nowLocal();
  const a = analyse(state.forecast, state.profile, now);
  const children = [];
  if (state.message) children.push(h('p', { class: 'err', role: 'status' }, state.message));
  const stale = staleWarning(state.source, state.fetchedAt, Date.now());
  if (stale) children.push(h('p', { class: 'err', role: 'status', id: 'stale' }, stale));
  if (a.empty) {
    children.push(h('p', { class: 'err' }, 'لا توجد بيانات كافية لهذه الساعة.'), sourceLine(), settings());
    return app.replaceChildren(...children);
  }
  const c = a.current;
  children.push(h('section', { class: `card hero l${c.level}`, 'data-level': c.level, 'aria-label': 'الوضع الآن' },
    h('div', {}, 'الآن في ', state.place.name),
    h('div', { class: 'big', id: 'level' }, LEVELS[c.level].label),
    h('p', {}, headline(c.level)),
    c.level > 0 ? h('p', {}, `السبب الرئيسي: ${CAUSES[c.cause]}`) : null));
  for (const al of a.alerts.slice(0, 3)) {
    children.push(h('section', { class: `card alert l${al.peakLevel}`, 'data-alert': '' },
      h('strong', {}, `${al.ongoing ? 'مستمر الآن: ' : 'تنبيه: '}${CAUSES[al.cause]} ${LEVELS[al.peakLevel].label}`),
      h('span', {}, range(al, now)),
      al.ongoing ? h('span', { class: 'note', 'data-ends': '' }, endsText(al)) : null));
  }
  if (a.best) {
    children.push(h('section', { class: 'card', id: 'best' },
      h('h2', {}, a.best.allBad ? 'أقل الأوقات سوءاً للخروج' : 'أفضل وقت للخروج'),
      h('p', {}, a.best.allBad ? `لا يوجد وقت مريح في الـ 24 ساعة القادمة. الأقل سوءاً: ${range(a.best, now)}.` : `${range(a.best, now)} (${a.best.hours} ${a.best.hours === 1 ? 'ساعة' : 'ساعات'}).`)));
  }
  children.push(h('section', { class: 'card' },
    h('h2', {}, 'الـ 48 ساعة القادمة'), chart(a, now),
    h('ul', { class: 'legend' }, LEVELS.map((l) => h('li', {}, h('span', { class: 'sw', style: `background:${COLORS[l.id]}` }), l.label)))));
  const tips = advice(c.level, state.profile.condition, c.cause);
  children.push(h('section', { class: 'card' }, h('h2', {}, 'ماذا أفعل الآن؟'), h('ul', {}, tips.map((t) => h('li', {}, t)))));
  const ex = explainHour(c, a.factor);
  if (ex) children.push(h('details', { class: 'card why', id: 'why' }, h('summary', {}, 'لماذا هذا المستوى؟'), h('ul', {}, explainLines(ex).map((t) => h('li', {}, t)))));
  children.push(h('div', { class: 'row' }, h('button', { type: 'button', class: 'ghost', id: 'share', onclick: () => share(a) }, 'شارك التنبيه مع أهلك'),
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
    h('summary', {}, 'حالتي الصحية والتنبيهات'),
    h('fieldset', {}, h('legend', {}, 'حالتي'), Object.entries(PROFILES).map(([k, p]) => radio(k, p.label)),
      h('label', { class: 'opt' }, h('input', { type: 'checkbox', id: 'age', checked: state.profile.sensitiveAge, onchange: (e) => update({ sensitiveAge: e.target.checked }) }), 'طفل أو كبير في السن')),
    h('p', { class: 'note' }, `كلما كانت الحالة أكثر حساسية انخفضت حدود التنبيه (المعامل الحالي ${factorFor(state.profile).toFixed(2)}).`),
    h('div', { class: 'row' },
      notifState === 'unsupported' ? null : h('button', { type: 'button', class: 'ghost', id: 'notify', disabled: notifState === 'denied', onclick: enableNotifications },
        notifState === 'granted' ? 'التنبيهات مفعّلة' : 'فعّل تنبيهات الجهاز')),
    h('p', { class: 'note' }, 'التنبيه يظهر عند فتح التطبيق فقط؛ لا يوجد خادم يرسل إشعارات في الخلفية. حالتك وموقعك يبقيان على جهازك، ويُرسل خط العرض والطول فقط إلى Open-Meteo لجلب التوقعات.'));
}

async function share(a) {
  const text = buildShareText(state.place.name, a, nowLocal(), state.source);
  if (!text) return;
  try {
    if (navigator.share) { await navigator.share({ title: 'تنبيهات الغبار والربو', text }); state.shareNote = null; }
    else if (navigator.clipboard) { await navigator.clipboard.writeText(text); state.shareNote = 'تم نسخ الرسالة. الصقها في المحادثة.'; }
    else state.shareNote = 'المتصفح لا يدعم المشاركة.';
  } catch (e) {
    state.shareNote = e && e.name === 'AbortError' ? null : 'تعذّرت المشاركة.'; // closing the share sheet is not an error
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
  const body = `${CAUSES[al.cause]} ${LEVELS[al.peakLevel].label}: ${range(al, nowLocal())}`;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification('تنبيه غبار', { body, lang: 'ar', dir: 'rtl', icon: 'icons/icon-192.png' });
    else new Notification('تنبيه غبار', { body, lang: 'ar', dir: 'rtl' });
    store.saveNotified(localStorage, [...done, ...fresh.map((f) => f.start)]);
  } catch { /* notifications are optional */ }
}

citySelect.addEventListener('change', () => {
  state.place = cityById(citySelect.value);
  store.savePlace(localStorage, state.place);
  load(false);
});
document.getElementById('gps').addEventListener('click', () => {
  if (!navigator.geolocation) { state.message = 'المتصفح لا يدعم تحديد الموقع.'; return render(); }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      state.place = { id: 'gps', name: 'موقعي', lat: Math.round(pos.coords.latitude * 100) / 100, lon: Math.round(pos.coords.longitude * 100) / 100 };
      store.savePlace(localStorage, state.place);
      load(false);
    },
    () => { state.message = 'لم نتمكن من تحديد موقعك. اختر مدينتك من القائمة.'; if (state.forecast) render(); },
    { timeout: 10000, maximumAge: 600000 });
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
load(localStorage.getItem('daa.mode') === 'demo');
