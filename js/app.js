/* 京阪神自駕六日:畫面、路線圖、待決定、預約資料、待辦、記帳。行程內容在 data.js。 */
{
const T = window.TRIP, GEO = window.GEO || {}, P = T.places;
const VER = ((document.currentScript && document.currentScript.src.match(/v=(\w+)/)) || [])[1] || 'dev';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const enc = encodeURIComponent;
const now = () => Date.now();
const uid = () => Math.random().toString(36).slice(2, 9) + now().toString(36).slice(-4);
const pad = n => String(n).padStart(2, '0');
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
const md = s => { const d = parseDay(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
const toMin = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
const fmtMin = m => { const h = Math.floor(m / 60), r = m % 60; return h ? h + ' 小時' + (r ? ' ' + r + ' 分' : '') : r + ' 分'; };
const textW = (s, fs) => { let w = 0; for (let i = 0; i < s.length; i++) w += (s.charCodeAt(i) < 256 ? .58 : 1) * fs; return w; };
const toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2200); };
const DCOL = { d1: '#b5452c', d2: '#1f6f8b', d3: '#8f6a12', d4: '#7b3f7a', d5: '#ad3442', d6: '#3d6ea8' };
const THEME_META = { ov: '#253a5e', d1: '#a63d27', d2: '#1b5f78', d3: '#8a6614', d4: '#6e3770', d5: '#a12f3d', d6: '#33608f' };
const ICON = { flight: '✈️', food: '🍽️', car: '🚗', move: '🚗', sight: '📍', shop: '🛍️', stay: '🏨', onsen: '♨️', berry: '🍓', subway: '🚇', tax: '🧾' };
const MODE_IC = { drive: '🚗', walk: '🚶', subway: '🚇' }, MODE_TX = { drive: '開車', walk: '步行', subway: '地鐵' };
const METHODS = ['現金', '信用卡', 'IC 卡(ICOCA/Suica)', 'PayPay', '其他'];
const CATS = ['餐飲', '購物', '交通/停車/油錢', '住宿', '門票/體驗', '藥妝', '其他'];
const mapUrl = k => 'https://www.google.com/maps/search/?api=1&query=' + enc(P[k].q);
const navUrl = k => 'https://www.google.com/maps/dir/?api=1&destination=' + enc(P[k].q) + '&travelmode=driving';
const routeUrl = (keys, transit) => { const q = keys.map(k => P[k].q), w = q.slice(1, -1); return 'https://www.google.com/maps/dir/?api=1&origin=' + enc(q[0]) + '&destination=' + enc(q[q.length - 1]) + '&travelmode=' + (transit ? 'transit' : 'driving') + (w.length ? '&waypoints=' + w.map(enc).join('%7C') : ''); };
const imgsHtml = list => list && list.length ? `<div class="shots">${list.map(u => `<figure><img src="${esc(u)}" alt="停車指引圖" loading="lazy" data-zoom="${esc(u)}"></figure>`).join('')}</div>` : '';
const ext = (href, label, cls) => `<a class="btn ${cls || ''}" href="${esc(href)}" target="_blank" rel="noopener">${label}</a>`;

/* ================= 儲存 ================= */
const KEY = 'kbk-trip-v2', PKEY = 'kbk-priv-v1';
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
let S = ls.get(KEY) || {};
S.members ||= T.members.map(m => ({ ...m, u: 1 }));
S.expenses ||= [];
S.todos ||= T.todos.map(t => ({ done: false, ...t, u: 1 }));
S.answers ||= {};
S.settled ||= {};
S.rate ||= { v: T.defaultRate, u: 1 };
S.base ||= 'TWD';
S.syncUrl ??= '';
T.todos.forEach(t => { if (!S.todos.some(x => x.id === t.id)) S.todos.push({ done: false, ...t, u: 1 }); });
// data.js 裡改過的待辦(有 u)套用到舊紀錄;之後有人在網頁上改過的(u 比較新)就不動。不改紀錄的 u,別人的勾選才不會被蓋掉
const applyDefaults = () => S.todos.forEach(x => { const t = T.todos.find(d => d.id === x.id); if (t && t.u && (x.u || 0) < t.u) { x.title = t.title; x.due = t.due; x.note = t.note || ''; if (t.del) x.del = true; } });
applyDefaults();
const fixOwners = () => S.todos.forEach(t => { if (!t.owners) { t.owners = t.owner ? [t.owner] : []; delete t.owner; } });
fixOwners();
const P2 = ls.get(PKEY) || { notes: {}, custom: [] };
const save = (sync = true) => { ls.set(KEY, S); if (sync) schedulePush(); };
const saveP = () => ls.set(PKEY, P2);
const live = a => a.filter(x => !x.del);
const mem = () => live(S.members);
const mname = id => (S.members.find(m => m.id === id) || {}).name || '?';
const names = ids => (ids || []).map(mname).join('、');

/* ================= 共用同步(Firebase Realtime Database,選用) ================= */
const mergeArr = (a = [], b = []) => { const m = new Map(); [...a, ...b].forEach(x => { const o = m.get(x.id); if (!o || (x.u || 0) > (o.u || 0)) m.set(x.id, x); }); return [...m.values()]; };
const mergeObj = (a = {}, b = {}) => { const o = { ...a }; Object.entries(b).forEach(([k, v]) => { if (!o[k] || (v.u || 0) > (o[k].u || 0)) o[k] = v; }); return o; };
const shared = () => ({ members: S.members, expenses: S.expenses, todos: S.todos, answers: S.answers, settled: S.settled, rate: S.rate });
function mergeIn(r) {
  if (!r) return;
  S.members = mergeArr(S.members, r.members); S.expenses = mergeArr(S.expenses, r.expenses); S.todos = mergeArr(S.todos, r.todos); fixOwners(); applyDefaults();
  S.answers = mergeObj(S.answers, r.answers); S.settled = mergeObj(S.settled, r.settled);
  if (r.rate && (r.rate.u || 0) > (S.rate.u || 0)) S.rate = r.rate;
}
const syncPath = () => S.syncUrl.replace(/\/+$/, '') + '/kbk-trip.json';
let syncState = '';
async function pull(rerender = true) {
  if (!S.syncUrl) return;
  try { const r = await fetch(syncPath()); if (!r.ok) throw 0; mergeIn(await r.json()); save(false); syncState = '已同步 ' + new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }); if (rerender) render(); }
  catch (e) { syncState = '同步失敗,資料先存在這支手機'; }
}
let pushT;
function schedulePush() {
  if (!S.syncUrl) return;
  clearTimeout(pushT);
  pushT = setTimeout(async () => {
    try { await pull(false); const r = await fetch(syncPath(), { method: 'PUT', body: JSON.stringify(shared()) }); if (!r.ok) throw 0; syncState = '已同步'; }
    catch (e) { syncState = '同步失敗,資料先存在這支手機'; toast(syncState); }
  }, 700);
}
setInterval(() => { if (S.syncUrl && document.visibilityState === 'visible' && !document.activeElement?.matches('input,textarea,select')) pull(); }, 30000);

/* ================= 截圖(只存在這台裝置的 IndexedDB) ================= */
const idb = (() => {
  let dbp;
  const open = () => dbp ||= new Promise((res, rej) => { try { const r = indexedDB.open('kbk-shots', 1); r.onupgradeneeded = () => r.result.createObjectStore('s', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('s', mode); const out = fn(t.objectStore('s')); t.oncomplete = () => res(out.result ?? out); t.onerror = () => rej(t.error); }); };
  return { add: (bid, blob) => tx('readwrite', st => st.put({ id: uid(), bid, blob, u: now() })), del: id => tx('readwrite', st => st.delete(id)), all: () => tx('readonly', st => st.getAll()) };
})();

/* ================= 金額 ================= */
const rate = () => Number(S.rate.v) || T.defaultRate;
const conv = (amt, from, to) => from === to ? amt : (from === 'JPY' ? amt * rate() : amt / rate());
const fmt = (n, cur) => (cur === 'JPY' ? '¥' : 'NT$') + Math.round(n).toLocaleString('en-US');
function sharesOf(e) {
  const out = {};
  if (e.mode === 'custom' && e.shares) { Object.entries(e.shares).forEach(([k, v]) => { if (+v) out[k] = +v; }); return out; }
  const ids = (e.among || []).filter(Boolean); if (!ids.length) return out;
  ids.forEach(id => out[id] = e.amt / ids.length); return out;
}
function balances(cur) {
  const b = {}; mem().forEach(m => b[m.id] = { paid: 0, owe: 0 });
  live(S.expenses).forEach(e => {
    (b[e.payer] ||= { paid: 0, owe: 0 }).paid += conv(+e.amt || 0, e.cur, cur);
    Object.entries(sharesOf(e)).forEach(([k, v]) => { (b[k] ||= { paid: 0, owe: 0 }).owe += conv(v, e.cur, cur); });
  });
  return b;
}
function transfers(cur) {
  const b = balances(cur), eps = cur === 'JPY' ? 1 : .5, cr = [], db = [];
  Object.entries(b).forEach(([id, x]) => { const n = x.paid - x.owe; if (n > eps) cr.push([id, n]); else if (n < -eps) db.push([id, -n]); });
  cr.sort((a, c) => c[1] - a[1]); db.sort((a, c) => c[1] - a[1]);
  const out = []; let i = 0, j = 0;
  while (i < db.length && j < cr.length) {
    const x = Math.min(db[i][1], cr[j][1]); out.push({ from: db[i][0], to: cr[j][0], amt: x });
    db[i][1] -= x; cr[j][1] -= x; if (db[i][1] <= eps) i++; if (cr[j][1] <= eps) j++;
  }
  return out;
}

/* ================= 路線圖(靜態 SVG,真實海岸線) ================= */
function xy(g, la, lo) { const t = g.t; return [(lo - t[0]) * t[2] * t[3], (t[1] - la) * t[3]]; }
function routeSVG(day) {
  const g = GEO[day.id], r = day.route; if (!g) return '';
  const I = r.inset, inIn = n => !!I && I.ps.includes(n.p); // inset:把擠在一起的點放大畫在旁邊的框裡
  const N = r.nodes.map(n => { const p = P[n.p], [x, y] = inIn(n) ? xy(I, p.la, p.lo) : xy(g, p.la, p.lo); return { ...n, x: Math.round((x + (n.dx || 0)) * 10) / 10, y: Math.round((y + (n.dy || 0)) * 10) / 10, label: n.label || p.n }; });
  let s = `<svg class="route-svg" viewBox="0 0 360 240" role="img" aria-label="${esc(day.title)} 路線圖"><rect class="sea" width="360" height="240"/><path class="land" d="${g.p}"/>`;
  if (r.zoom) { const p = P[r.zoom.p], [zx, zy] = xy(g, p.la, p.lo); s += `<circle class="zoom" cx="${zx.toFixed(1)}" cy="${zy.toFixed(1)}" r="${r.zoom.r}"/><text class="zoomlbl" x="${zx.toFixed(1)}" y="${(zy + r.zoom.r + 12).toFixed(1)}">${esc(r.zoom.label)}</text>`; }
  (r.labels || []).forEach(l => { const [x, y] = xy(g, l[1], l[0]); if (x > 10 && x < 350 && y > 10 && y < 232) s += `<text class="geo-lbl" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${esc(l[2])}</text>`; });
  s += '<text class="compass" x="14" y="18">N ↑</text>';
  let hub;
  if (I) {
    const [hx, hy] = xy(g, I.at[1], I.at[0]), [bx, by, bw, bh] = I.box; hub = { x: hx, y: hy };
    s += `<path class="inset-link" d="M${hx.toFixed(1)} ${hy.toFixed(1)}L${bx} ${hy.toFixed(1)}"/><rect class="zoom" x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="10"/><text class="zoomlbl" x="${bx + bw / 2}" y="${by + bh - 8}">${esc(I.label)}</text>`;
  }
  let pills = '', nodes = '';
  r.legs.forEach((l, i) => {
    let a = N[i], b = N[(i + 1) % N.length];
    if (I && inIn(a) !== inIn(b)) { if (inIn(a)) a = hub; else b = hub; } // 進出放大區的路線,畫到大圖上的真實位置
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, bend = (l.bend ?? .18) * len;
    const cx = (a.x + b.x) / 2 - dy / len * bend, cy = (a.y + b.y) / 2 + dx / len * bend;
    s += `<path class="leg m-${l.m}" d="M${a.x} ${a.y}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x} ${b.y}"/>`;
    if (!l.np && len >= 60) { const px = .25 * a.x + .5 * cx + .25 * b.x, py = .25 * a.y + .5 * cy + .25 * b.y, w = textW(l.t, 10.5) + 12;
      pills += `<rect class="pill" x="${(px - w / 2).toFixed(1)}" y="${(py - 9).toFixed(1)}" width="${w.toFixed(1)}" height="18" rx="9"/><text class="pt" x="${px.toFixed(1)}" y="${(py + 3.8).toFixed(1)}">${esc(l.t)}</text>`; }
  });
  if (hub) nodes += `<circle class="node" cx="${hub.x.toFixed(1)}" cy="${hub.y.toFixed(1)}" r="5"/><text class="lbl" x="${hub.x.toFixed(1)}" y="${(hub.y - 11).toFixed(1)}" text-anchor="middle">${esc(I.name)}</text>`;
  const seen = {}; let num = 0;
  N.forEach(n => {
    if (seen[n.p]) return; seen[n.p] = 1; num++;
    nodes += `<circle class="node" cx="${n.x}" cy="${n.y}" r="9"/><text class="num" x="${n.x}" y="${n.y + 3.5}">${num}</text>`;
    let lx = n.x, ly, anc = 'middle', sy;
    if (n.lp === 'n') { ly = n.sub ? n.y - 27 : n.y - 15; sy = n.y - 15; }
    else if (n.lp === 'e') { lx = n.x + 13; anc = 'start'; ly = n.sub ? n.y - 1 : n.y + 4; sy = n.y + 11; }
    else if (n.lp === 'w') { lx = n.x - 13; anc = 'end'; ly = n.sub ? n.y - 1 : n.y + 4; sy = n.y + 11; }
    else { ly = n.y + 23; sy = n.y + 35; }
    nodes += `<text class="lbl" x="${lx}" y="${ly}" text-anchor="${anc}">${esc(n.label)}</text>`;
    if (n.sub) nodes += `<text class="lbl-sub" x="${lx}" y="${sy}" text-anchor="${anc}">${esc(n.sub)}</text>`;
  });
  return s + pills + nodes + '</svg>';
}
function overviewSVG() {
  const g = GEO.ov; if (!g) return '';
  let s = `<svg class="route-svg" viewBox="0 0 360 240" role="img" aria-label="六天路線總覽"><rect class="sea" width="360" height="240"/><path class="land" d="${g.p}"/>`;
  [[135.3, 35.75, '若 狹 灣'], [135.33, 34.55, '大 阪 灣'], [135.77, 35.05, '京 都'], [135.52, 34.66, '大 阪'], [135.19, 34.73, '神 戶']].forEach(l => { const [x, y] = xy(g, l[1], l[0]); s += `<text class="geo-lbl" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${l[2]}</text>`; });
  T.days.forEach(d => { const pts = d.route.nodes.map(n => xy(g, P[n.p].la, P[n.p].lo)); s += `<polyline points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${DCOL[d.id]}" stroke-width="2.4" stroke-linejoin="round" opacity=".85"/>`; });
  [['kix', 'e', '關西機場'], ['byo', 'e', '宇治'], ['inn', 'w', '嵯峨(住)'], ['vl', 'w', '天橋立'], ['kin', 'e', '金閣寺'], ['apt', 'e', '大阪(住)'], ['inaoka', 'w', '草莓'], ['sanno', 'w', '三宮'], ['rinku', 'w', '臨空']].forEach(([k, lp, n]) => {
    const [x, y] = xy(g, P[k].la, P[k].lo); s += `<circle class="node" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/><text class="lbl" x="${(lp === 'e' ? x + 8 : x - 8).toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${lp === 'e' ? 'start' : 'end'}">${n}</text>`; });
  return s + '</svg>';
}
function routeCard(day) {
  const r = day.route; let drive = 0, legs = ''; const modes = {};
  r.legs.forEach((l, i) => {
    modes[l.m] = 1; if (l.m === 'drive' && l.min) drive += l.min;
    const a = r.nodes[i], b = r.nodes[(i + 1) % r.nodes.length];
    legs += `<li><span class="li-ic">${MODE_IC[l.m]}</span><span class="li-tx">${esc(a.label || P[a.p].n)} → ${esc(b.label || P[b.p].n)}</span><span class="lt">${MODE_TX[l.m]} 約 ${esc(l.t)}</span></li>`;
  });
  const legend = ['drive', 'walk', 'subway'].filter(m => modes[m]).map(m => `<span><i class="${m}"></i>${MODE_TX[m]}</span>`).join('');
  const stops = new Set(day.items.filter(it => it.p && it.k !== 'move').map(it => it.p)).size;
  return `<section class="card"><h2>🗺️ 今日路線與交通時間<span class="sub">預估・依路況調整</span></h2>${routeSVG(day)}<div class="legend">${legend}</div>
  <div class="stats"><div class="stat"><b>${drive ? fmtMin(drive) : '—'}</b><span>開車合計(預估)</span></div><div class="stat"><b>${stops} 站</b><span>今日地點</span></div><div class="stat"><b>${esc(day.items[0].s)}</b><span>第一個行程</span></div></div>
  <ul class="legs">${legs}</ul><div class="row-btns">${day.transit ? day.transit.map(([a, b, label]) => ext(routeUrl([a, b], 1), '🚇 ' + label, 'pri')).join('') : ext(routeUrl(day.gmaps), '🧭 在 Google 地圖開整天路線', 'pri')}${day.stay ? ext(mapUrl(day.stay), '🏨 今晚住宿') : ''}</div>
  <p class="small muted" style="margin:8px 0 0">底圖是真實海岸線(Natural Earth),地點位置約略,相鄰地點略為錯開。</p></section>`;
}

/* ================= 標題區小插圖(靜態 SVG) ================= */
const ART = {
  ov: '<svg class="art" viewBox="0 0 120 90"><circle cx="80" cy="34" r="16" fill="#f2c46b"/><path d="M0 70l26-26 18 16 22-28 30 30 24-14v42H0z" fill="rgba(255,255,255,.22)"/><path d="M0 80c15-6 30 6 45 0s30 6 45 0 30 6 30 0" stroke="#fff" stroke-width="2" fill="none" opacity=".5"/></svg>',
  d1: '<svg class="art" viewBox="0 0 120 90"><path d="M20 46h80l-8-8H28z" fill="#f6d9c8"/><rect x="34" y="46" width="52" height="16" fill="rgba(255,255,255,.28)"/><path d="M14 64h92l-6-6H20z" fill="#f6d9c8"/><path d="M50 38l10-10 10 10z" fill="#f6d9c8"/><path d="M60 28v-6" stroke="#f2c46b" stroke-width="2"/><path d="M0 76h120" stroke="rgba(255,255,255,.4)" stroke-width="2"/><path d="M96 20c-3 4 3 6 0 10M104 18c-3 4 3 6 0 10" stroke="#fff" stroke-width="1.6" fill="none" opacity=".6"/></svg>',
  d2: '<svg class="art" viewBox="0 0 120 90"><path d="M0 40h120v50H0z" fill="rgba(255,255,255,.16)"/><path d="M8 72C40 60 74 50 116 34" stroke="#f1ead8" stroke-width="4" fill="none" stroke-linecap="round"/><g fill="#cfe3c0"><circle cx="22" cy="64" r="4"/><circle cx="36" cy="59" r="4.5"/><circle cx="52" cy="53" r="4"/><circle cx="68" cy="48" r="4.5"/><circle cx="84" cy="43" r="4"/><circle cx="100" cy="38" r="4"/></g><path d="M0 80c15-5 30 5 45 0s30 5 45 0 30 5 30 0" stroke="#fff" stroke-width="1.6" fill="none" opacity=".55"/></svg>',
  d3: '<svg class="art" viewBox="0 0 120 90"><g fill="#f2d28c"><path d="M38 30h44l-6-7H44z"/><rect x="46" y="30" width="28" height="10"/><path d="M34 44h52l-6-5H40z"/><rect x="42" y="44" width="36" height="12"/><path d="M30 60h60l-6-5H36z"/></g><path d="M60 23v-7" stroke="#f2d28c" stroke-width="2"/><rect x="38" y="60" width="44" height="10" fill="rgba(255,255,255,.3)"/><path d="M10 76h100" stroke="rgba(255,255,255,.35)" stroke-width="2"/><path d="M30 82h60" stroke="rgba(242,210,140,.5)" stroke-width="2"/></svg>',
  d4: '<svg class="art" viewBox="0 0 120 90"><circle cx="78" cy="38" r="24" fill="none" stroke="#f3c6d6" stroke-width="2.5"/><g stroke="#f3c6d6" stroke-width="1.2" opacity=".8"><path d="M78 14v48M54 38h48M61 21l34 34M95 21L61 55"/></g><path d="M70 62l8-24 8 24" stroke="#f3c6d6" stroke-width="2" fill="none"/><g fill="rgba(255,255,255,.28)"><rect x="8" y="40" width="16" height="36"/><rect x="26" y="30" width="14" height="46"/><rect x="42" y="50" width="12" height="26"/><rect x="100" y="48" width="14" height="28"/></g><path d="M0 76h120" stroke="rgba(255,255,255,.4)" stroke-width="2"/></svg>',
  d5: '<svg class="art" viewBox="0 0 120 90"><path d="M70 74c2-20 4-36 8-52 4 16 6 32 8 52z" fill="none" stroke="#f6c9cf" stroke-width="2.4"/><path d="M73 50h10M71 62h14M75 38h6" stroke="#f6c9cf" stroke-width="1.6"/><path d="M0 76c15-5 30 5 45 0s30 5 45 0 30 5 30 0v14H0z" fill="rgba(255,255,255,.2)"/><path d="M30 40c-6 0-10 5-9 11 1 7 6 12 9 14 3-2 8-7 9-14 1-6-3-11-9-11z" fill="#f6c9cf"/><path d="M26 39c2-3 6-3 8 0" stroke="#cfe3a0" stroke-width="2.4" fill="none"/></svg>',
  d6: '<svg class="art" viewBox="0 0 120 90"><g transform="translate(56 16) rotate(-18) scale(1.4)"><path d="M2 10L30 9C37 9 38 12 30 12L2 11Z M13 10L21 1H25L19 10Z M13 11L21 20H25L19 11Z M3 10L5 5H8L7 10Z" fill="#fff"/></g><rect x="14" y="58" width="44" height="9" rx="4" fill="#e3ecf7"/><rect x="18" y="49" width="40" height="9" rx="4" fill="#fff"/><rect x="14" y="67" width="48" height="10" rx="4" fill="#c9d9ec"/><path d="M0 84h120" stroke="rgba(255,255,255,.4)" stroke-width="2"/></svg>'
};

/* ================= 頂部:時鐘、日期列、工具列 ================= */
const DAYIDS = T.days.map(d => d.id);
const TOOLS = [['decide', '💬 待決定'], ['booking', '🎫 預約資料'], ['tax', '🧾 退稅'], ['coupon', '🎟️ 優惠券'], ['todo', '✅ 待辦'], ['money', '💴 記帳'], ['settings', '⚙️ 設定']];
const openQs = () => T.decisions.filter(d => !S.answers[d.id]?.v).length;
function buildNav(cur) {
  let h = `<button class="stop home" data-go="ov" style="--dc:#253a5e" ${cur === 'ov' ? 'aria-current="page"' : ''}><span class="st-d">總覽</span><i></i><span class="st-l">全部行程</span></button>`;
  T.days.forEach(d => { h += `<button class="stop" data-go="${d.id}" style="--dc:${DCOL[d.id]}" ${cur === d.id ? 'aria-current="page"' : ''}><span class="st-d">${d.md}<em class="wd${d.wd === '六' || d.wd === '日' || d.hol ? ' we' : ''}">(${d.wd})</em></span><i></i><span class="st-l">${esc(d.short)}</span></button>`; });
  $('#nav').innerHTML = h;
  $('#tools').innerHTML = TOOLS.map(([k, n]) => `<button class="tool" data-go="${k}" ${cur === k ? 'aria-current="page"' : ''}>${n}${k === 'decide' && openQs() ? `<span class="dot">${openQs()}</span>` : ''}</button>`).join('');
  const on = $('#tools [aria-current]'), bar = $('#tools'); if (on) bar.scrollLeft = on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
}
function tick() {
  const t = now(), inJp = t >= T.arr && t < T.leave, z = new Date(t + (inJp ? 9 : 8) * 36e5);
  const c = $('#clock');
  if (c) { const h = `<span class="cl1">${inJp ? '日本時間' : '台灣時間'} ${z.getUTCFullYear()}/${pad(z.getUTCMonth() + 1)}/${pad(z.getUTCDate())}(${'日一二三四五六'[z.getUTCDay()]})</span><span class="tiles"><b>${pad(z.getUTCHours())}</b><em>:</em><b>${pad(z.getUTCMinutes())}</b><em>:</em><b>${pad(z.getUTCSeconds())}</b></span>`; if (c.innerHTML !== h) c.innerHTML = h; }
  const cd = $('#cd'); if (!cd) return;
  let h;
  if (t < T.dep) { const ms = T.dep - t; h = `<div class="cd-l">距離出發・2/8(一)台灣 07:00 起飛</div><div class="cd-n"><span><b>${Math.floor(ms / 864e5)}</b><small>天</small></span><span><b>${pad(Math.floor(ms % 864e5 / 36e5))}</b><small>時</small></span><span><b>${pad(Math.floor(ms % 36e5 / 6e4))}</b><small>分</small></span><span><b>${pad(Math.floor(ms % 6e4 / 1e3))}</b><small>秒</small></span></div>`; }
  else if (t < T.ret) { const j = new Date(t + 9 * 36e5), date = j.toISOString().slice(0, 10), min = j.getUTCHours() * 60 + j.getUTCMinutes(); const i = T.days.findIndex(d => d.date === date), d = T.days[i]; const nx = d && d.items.find(it => it.k !== 'move' && toMin(it.s) >= min); h = `<div class="cd-next">${d ? `旅行第 ${i + 1} 天・${d.md}` : '旅行中'}${nx ? `<b>下一站 ${esc(nx.s)} ${esc(nx.ti)}</b>` : '<b>今天行程都走完了,好好休息</b>'}</div>`; }
  else h = '<div class="cd-next"><b>旅程結束,記得到「記帳」結算</b></div>';
  if (cd.innerHTML !== h) cd.innerHTML = h;
}
let tickT = null;
const startTick = () => { tick(); tickT ||= setInterval(tick, 1000); };
const stopTick = () => { clearInterval(tickT); tickT = null; };
addEventListener('pageshow', startTick);
document.addEventListener('visibilitychange', () => document.hidden ? stopTick() : startTick());

/* ================= 總覽 ================= */
function viewOv() {
  const up = live(S.todos).filter(t => !t.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')).slice(0, 5);
  let h = `<div class="hero">${ART.ov}<div class="kicker">KYOTO・OSAKA・KOBE DRIVE</div><h1>京阪神自駕六日</h1><p class="mood">2027.2.8(一)– 2.13(六)<br>宇治・嵯峨・天橋立・金閣寺・心齋橋・梅田・神戶</p><div class="cd" id="cd"></div><div class="chips"><span class="chip">🚗 Toyota Alphard 自駕</span><span class="chip">👥 ${esc(names(mem().map(m => m.id)))}</span></div></div>`;
  h += '<div class="grid" style="margin-top:14px">' + T.days.map((d, i) => `<button class="dcard dc-${d.id}" data-go="${d.id}"><div><small>DAY ${i + 1} · ${d.md}(${d.wd})</small><b>${esc(d.title)}</b></div><span>🏨 ${esc(d.stayLabel)}</span></button>`).join('') + '</div>';
  h += '<div class="ogrid"><div>';
  h += `<section class="card"><h2>🗺️ 六天路線</h2>${overviewSVG()}<div class="legend">${T.days.map(d => `<span><i style="border-top-color:${DCOL[d.id]}"></i>${d.md}</span>`).join('')}</div></section>`;
  h += `<section class="card"><h2>✈️ 航班<span class="sub">台灣虎航</span></h2><dl class="kv"><dt>去程 2/8</dt><dd><b>IT210</b> 桃園 T1 → 關西 T1<br>台灣 07:00 起飛・日本 10:25 抵達</dd><dt>回程 2/13</dt><dd><b>IT213</b> 關西 T1 → 桃園<br>日本 19:55 起飛・<b>台灣 22:30 抵達</b></dd></dl></section>`;
  h += `<section class="card"><h2>🏨 住宿</h2><dl class="kv"><dt>2/8–2/9</dt><dd><a href="${mapUrl('inn')}" target="_blank" rel="noopener">MR.T MACHIYA 談山</a>(嵯峨町家,2/10 退房)</dd><dt>2/10–2/12</dt><dd><a href="${mapUrl('apt')}" target="_blank" rel="noopener">Reikyo Hanazono</a>(大阪西成,沒有停車場,2/13 退房)</dd></dl></section>`;
  h += '<section class="card"><h2>🧾 退稅怎麼退</h2><p class="small muted">2026/11 起改成先付含稅價、回國那天在機場辦。一定要在托運行李之前辦完。</p><div class="row-btns"><button class="btn pri" data-go="tax">看流程、算能退多少</button></div></section>';
  h += `<section class="card"><h2>🎟️ 優惠券</h2><p class="small muted">藥妝、百貨、服飾和電器共 ${T.coupons.list.length} 張,結帳時打開給店員掃,沒網路也能看。</p><div class="row-btns"><button class="btn pri" data-go="coupon">打開優惠券</button></div></section>`;
  h += '</div><div>';
  h += `<section class="card"><h2>✅ 接下來要做的事<span class="sub"><a href="#todo" data-go="todo">全部待辦</a></span></h2>${up.map(t => todoRow(t, true)).join('') || '<p class="muted">都做完了。</p>'}</section>`;
  if (openQs()) h += `<section class="card"><h2>💬 還有 ${openQs()} 件事要決定</h2><p class="small muted">回答完按「傳給 Claude」,我就照答案改行程。</p><div class="row-btns"><button class="btn pri" data-go="decide">去回答</button></div></section>`;
  h += `<div class="tips"><h3>📌 閱讀提醒</h3><ul><li>時間一律為日本時間(比台灣快 1 小時);航班另列台灣時間。</li><li>這是規劃行程,標「要預約」的都還沒訂;車程是一般路況預估,實際以 Google 地圖導航為準。</li><li>營業時間和價錢在 2026 年 12 月查過,出發前請再看一次官網。</li></ul></div>`;
  h += '</div></div>';
  return h;
}

/* ================= 每日頁 ================= */
function eventHtml(it) {
  if (it.k === 'move') return `<li class="ev move" data-s="${esc(it.s)}"><div class="ev-time">${esc(it.s)}</div><div class="ev-dot">🚗</div><div class="ev-body"><div class="ev-title">${esc(it.ti)}</div></div></li>`;
  let h = `<li class="ev" data-s="${esc(it.s)}" data-e="${esc(it.e || '')}"><div class="ev-time">${esc(it.s)}${it.e ? `<span>${esc(it.e)}</span>` : ''}</div><div class="ev-dot">${ICON[it.k] || '•'}</div><div class="ev-body"><div class="ev-title">${esc(it.ti)}</div>`;
  if (it.p) h += `<div class="ev-place">${esc(P[it.p].n)}</div>`;
  if (it.n) h += `<p class="ev-note">${esc(it.n)}</p>`;
  if (it.imgs) h += imgsHtml(it.imgs);
  if (it.tags) h += `<div class="ev-tags">${it.tags.map(([c, t]) => `<span class="tag ${c}">${esc(t)}</span>`).join('')}</div>`;
  if (it.p) h += `<div class="ev-btns">${ext(mapUrl(it.p), '📍 地圖')}${it.go ? `<button class="btn pri" data-go="${it.go[0]}">${esc(it.go[1])}</button>` : ext(navUrl(it.p), '🧭 開車導航')}</div>`;
  return h + '</div></li>';
}
function viewDay(i) {
  const d = T.days[i], prev = T.days[i - 1], next = T.days[i + 1];
  let h = `<div class="hero">${ART[d.id]}<div class="kicker">DAY ${i + 1} · ${d.md}(${d.wd})${d.hol ? '・日本假日' : ''}</div><h1>${esc(d.title)}</h1><p class="mood">${esc(d.mood)}</p><div class="chips"><span class="chip">🏨 ${esc(d.stayLabel)}</span>${d.stay ? `<a class="chip" href="${mapUrl(d.stay)}" target="_blank" rel="noopener">📍 住宿地圖</a>` : ''}</div></div>`;
  h += `<div class="dgrid"><div class="col-a">${routeCard(d)}</div><div class="col-b">`;
  h += `<section class="card"><h2>🕘 行程表<span class="sub">日本時間</span></h2><ol class="tl">${d.items.map(eventHtml).join('')}</ol></section>`;
  h += `<div class="tips"><h3>⚠️ 當日提醒</h3><ul>${d.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
  const spent = live(S.expenses).filter(e => e.date === d.date).reduce((s, e) => s + conv(+e.amt, e.cur, 'JPY'), 0);
  h += `<section class="card"><h2>💴 這天的花費<span class="sub"><a href="#money" data-go="money">去記帳</a></span></h2><p class="small" style="margin:0">${spent ? `${fmt(spent, 'JPY')}(約 ${fmt(conv(spent, 'JPY', 'TWD'), 'TWD')})` : '還沒有記帳。'}</p></section>`;
  h += '</div></div>';
  h += `<div class="pager">${prev ? `<button class="btn" data-go="${prev.id}">← ${prev.md} ${esc(prev.short)}</button>` : '<button class="btn" data-go="ov">← 總覽</button>'}${next ? `<button class="btn pri" data-go="${next.id}">${next.md} ${esc(next.short)} →</button>` : '<button class="btn pri" data-go="ov">回總覽</button>'}</div>`;
  return h;
}
function markNow() {
  const j = new Date(now() + 9 * 36e5), date = j.toISOString().slice(0, 10), min = j.getUTCHours() * 60 + j.getUTCMinutes();
  const d = T.days.find(x => x.id === current && x.date === date); if (!d) return;
  $$('#app .ev').forEach(e => { const s = toMin(e.dataset.s); if (s == null) return; const en = toMin(e.dataset.e) ?? s + 30; e.classList.toggle('past', min >= en); e.classList.toggle('now', min >= s && min < en); });
}

/* ================= 待決定 ================= */
const optT = o => typeof o === 'string' ? o : o.t;
function viewDecide() {
  let h = `<div class="hero tool-hero">${ART.ov}<div class="kicker">DECISIONS</div><h1>待決定</h1><p class="mood">每題選一個答案或寫下想法,最後按「傳給 Claude」,或複製後貼到聊天裡,我就照答案改行程。</p></div>`;
  h += T.decisions.map((d, n) => { const a = S.answers[d.id] || {};
    return `<section class="card q"><h2>${n + 1}. ${esc(d.q)}</h2><p class="why">${esc(d.why)}</p>
    ${d.type === 'choice' ? d.options.map((o, k) => `<label class="opt"><span class="o1"><input type="radio" name="${d.id}" id="${d.id}-${k}" value="${esc(optT(o))}" ${a.v === optT(o) ? 'checked' : ''}>${esc(optT(o))}</span>${o.d ? `<span class="o2" style="display:block">${esc(o.d)}</span>` : ''}${o.link ? `<span class="o3" style="display:block"><a class="btn sm" href="${esc(o.link[0])}" target="_blank" rel="noopener">📷 ${esc(o.link[1])}</a></span>` : ''}</label>`).join('') : `<input type="text" id="${d.id}-t" data-q="${d.id}" value="${esc(a.v || '')}" placeholder="${esc(d.ph || '')}">`}
    <label class="f" for="${d.id}-n">補充(可不填)</label><input type="text" id="${d.id}-n" data-note="${d.id}" value="${esc(a.note || '')}"></section>`; }).join('');
  h += `<section class="card"><h2>📨 送出回覆</h2><div class="row-btns" style="margin-top:0"><button class="btn pri" id="send-claude" hidden>傳給 Claude</button><button class="btn" id="copy-ans">複製回覆</button></div><p class="small muted" id="send-note">按「複製回覆」後貼到聊天裡給我也可以。</p><pre class="copy" id="ans-text"></pre></section>`;
  h += `<div class="tips"><h3>✔️ 已經決定的事</h3><ul>${T.decided.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  return h;
}
function answersText() {
  return '京阪神行程 待決定回覆:\n' + T.decisions.map((d, n) => { const a = S.answers[d.id] || {}; return `${n + 1}. ${d.q}\n→ ${a.v || '(還沒回答)'}${a.note ? '(' + a.note + ')' : ''}`; }).join('\n');
}
function bindDecide() {
  const upd = () => { $('#ans-text').textContent = answersText(); buildNav('decide'); };
  $$('#app input[type=radio]').forEach(r => r.onchange = () => { S.answers[r.name] = { ...(S.answers[r.name] || {}), v: r.value, u: now() }; save(); upd(); });
  $$('#app [data-q]').forEach(t => t.oninput = () => { const id = t.dataset.q; S.answers[id] = { ...(S.answers[id] || {}), v: t.value.trim(), u: now() }; save(); upd(); });
  $$('#app [data-note]').forEach(t => t.oninput = () => { const id = t.dataset.note; S.answers[id] = { ...(S.answers[id] || {}), note: t.value.trim(), u: now() }; save(); upd(); });
  $('#ans-text').textContent = answersText();
  $('#copy-ans').onclick = () => copy(answersText());
  const btn = $('#send-claude'), note = $('#send-note');
  if (window.claude?.use) claude.use('room').then(async room => {
    const can = await room?.canSendToClaudeSession?.().catch(() => 'off');
    btn.hidden = can !== 'available';
    const deliver = 'userActivation' in MessageEvent.prototype ? 'send' : 'stage';
    btn.onclick = () => {
      note.textContent = '';
      room.sendToClaudeSession({ answers: answersText() }, { deliver })
        .then(() => { note.textContent = 'Check the channel.'; })
        .catch(() => { note.textContent = '這則回覆可能沒有送到,請按「複製回覆」貼到聊天裡。'; });
    };
  }).catch(() => {});
}
function copy(text) {
  try { navigator.clipboard.writeText(text).then(() => toast('已複製'), () => toast('沒辦法自動複製,請長按下面的文字複製')); }
  catch (e) { toast('沒辦法自動複製,請長按下面的文字複製'); }
}

/* ================= 預約資料 ================= */
function bookingCard(b, custom) {
  return `<section class="card"><h2>${esc(b.ic || '📄')} ${esc(b.title)}<span class="sub">${esc(b.cat)}</span></h2>
   ${(b.lines || []).map(l => `<p class="bk-line">${esc(l)}</p>`).join('')}
   ${imgsHtml(b.imgs)}
   ${b.maps ? `<div class="row-btns">${b.maps.map(([n, q]) => ext('https://www.google.com/maps/search/?api=1&query=' + enc(q), '📍 ' + esc(n))).join('')}</div>` : ''}
   ${b.link ? `<div class="row-btns">${ext(b.link[1], esc(b.link[0]))}</div>` : ''}
   <label class="f" for="pn-${esc(b.id)}">私人備註(訂位代號、電話、保單號碼)</label><textarea id="pn-${esc(b.id)}" data-pn="${esc(b.id)}">${esc(P2.notes[b.id] || '')}</textarea>
   <div class="shots" id="sh-${esc(b.id)}"></div>
   <div class="row-btns"><label class="btn sm">📎 加截圖或 PDF<input type="file" accept="image/*,application/pdf,.pdf" multiple hidden data-up="${esc(b.id)}"></label>${custom ? `<button class="btn sm del" data-delc="${esc(b.id)}">刪除這張卡</button>` : ''}</div>
   <p class="lock">🔒 備註、截圖和 PDF 只存在這支手機,沒網路也能看,不會上傳到網站或 GitHub。</p></section>`;
}
function viewBooking() {
  let h = `<div class="hero tool-hero">${ART.ov}<div class="kicker">BOOKINGS</div><h1>預約資料</h1><p class="mood">機票、住宿、租車、Visit Japan Web 和各種預約。訂位代號和截圖只存在自己的手機。</p></div><div class="ogrid"><div>`;
  const list = [...T.bookings, ...P2.custom.map(b => ({ ...b, custom: 1 }))], half = Math.ceil(list.length / 2);
  list.forEach((b, i) => { if (i === half) h += '</div><div>'; h += bookingCard(b, b.custom); });
  h += `<section class="card"><h2>➕ 新增一張預約卡</h2><label class="f" for="nc-cat">類別</label><input type="text" id="nc-cat" placeholder="例如:門票"><label class="f" for="nc-title">名稱</label><input type="text" id="nc-title" placeholder="例如:USJ 門票"><label class="f" for="nc-line">內容(一行一項)</label><textarea id="nc-line"></textarea><div class="row-btns"><button class="btn pri" id="nc-add">新增</button></div></section></div></div>`;
  return h;
}
const urls = [];
async function drawShots() {
  urls.forEach(u => URL.revokeObjectURL(u)); urls.length = 0;
  let all = []; try { all = await idb.all(); } catch (e) { $$('.shots').forEach(s => s.innerHTML = '<span class="small muted">這個瀏覽器不能存截圖。</span>'); return; }
  $$('.shots[id^="sh-"]').forEach(box => { const bid = box.id.slice(3);
    box.innerHTML = all.filter(x => x.bid === bid).map(x => { const u = URL.createObjectURL(x.blob); urls.push(u); const nm = x.blob.name || 'PDF', pdf = /pdf/i.test(x.blob.type) || /\.pdf$/i.test(nm);
      return pdf ? `<figure><button class="pdf" data-pdf="${u}" data-name="${esc(nm)}">📄<span>${esc(nm)}</span></button><button aria-label="刪除檔案" data-dels="${x.id}">×</button></figure>`
        : `<figure><img src="${u}" alt="預約截圖" data-zoom="${u}"><button aria-label="刪除截圖" data-dels="${x.id}">×</button></figure>`; }).join(''); });
}
function bindBooking() {
  $$('[data-pn]').forEach(t => t.oninput = () => { P2.notes[t.dataset.pn] = t.value; saveP(); });
  $('#nc-add').onclick = () => { const title = $('#nc-title').value.trim(); if (!title) { toast('請填名稱'); return; }
    P2.custom.push({ id: 'c-' + uid(), cat: $('#nc-cat').value.trim() || '其他', title, lines: $('#nc-line').value.split('\n').filter(Boolean) }); saveP(); render(); };
  bindUploads();
}
function confirmBox(btn, msg) { if (btn.dataset.armed) return true; btn.dataset.armed = 1; const o = btn.textContent; btn.textContent = msg; setTimeout(() => { delete btn.dataset.armed; btn.textContent = o; }, 3000); return false; }
function dialog(html) {
  const d = document.createElement('div'); d.className = 'dialog'; d.innerHTML = html; document.body.append(d);
  d.onclick = e => { if (e.target === d || e.target.closest('[data-close]')) d.remove(); };
  return d;
}

/* ================= 待辦(可多位負責人) ================= */
let todoFilter = 'all';
function dueText(t) {
  if (!t.due) return '沒有期限'; const n = daysBetween(todayStr(), t.due);
  if (t.done) return `${md(t.due)} 前`;
  if (n < 0) return `<span class="late">${md(t.due)} 前(已過 ${-n} 天)</span>`;
  if (n === 0) return '<span class="late">今天到期</span>';
  if (n <= 7) return `<span class="soon">${md(t.due)} 前(剩 ${n} 天)</span>`;
  return `${md(t.due)} 前`;
}
function todoRow(t, mini) {
  return `<div class="td ${t.done ? 'done' : ''}"><input type="checkbox" data-tdone="${t.id}" ${t.done ? 'checked' : ''} aria-label="完成 ${esc(t.title)}">
   <div><div class="tt">${esc(t.title)}</div><div class="meta">${(t.owners || []).map(o => `<span class="who">${esc(mname(o))}</span>`).join('') || '<span class="who">未指定</span>'} ${dueText(t)}${t.note ? '・' + esc(t.note) : ''}</div></div>
   ${mini ? '<span></span>' : `<div class="pills"><button class="btn sm" data-tics="${t.id}" aria-label="加到行事曆">📅</button><button class="btn sm" data-tedit="${t.id}">修改</button></div>`}</div>`;
}
const ownerPicks = (pre, sel) => `<div class="pills">${mem().map(m => `<label class="pick"><input type="checkbox" data-own="${pre}" value="${m.id}" ${sel.includes(m.id) ? 'checked' : ''}>${esc(m.name)}</label>`).join('')}</div>`;
function viewTodo() {
  const list = live(S.todos).filter(t => todoFilter === 'all' || (t.owners || []).includes(todoFilter)).sort((a, b) => (a.done - b.done) || (a.due || '9').localeCompare(b.due || '9'));
  const left = live(S.todos).filter(t => !t.done).length;
  let h = `<div class="hero tool-hero">${ART.ov}<div class="kicker">TO-DO</div><h1>出發前待辦</h1><p class="mood">還剩 ${left} 項。每件事可以有多位負責人,按 📅 把提醒加到手機行事曆,期限前一天和當天早上 9 點會通知。</p></div>`;
  h += `<section class="card"><div class="pills">${[['all', '全部'], ...mem().map(m => [m.id, m.name])].map(([k, n]) => `<button class="btn sm ${todoFilter === k ? 'on' : ''}" data-tf="${k}">${esc(n)}</button>`).join('')}</div></section>`;
  h += `<section class="card">${list.map(t => todoRow(t)).join('') || '<p class="muted">沒有待辦。</p>'}</section>`;
  h += `<section class="card"><h2>➕ 新增待辦</h2><label class="f" for="td-title">要做什麼</label><input type="text" id="td-title" placeholder="例如:買網卡">
   <label class="f">負責人(可以選多位)</label>${ownerPicks('new', ['kiwi'])}
   <div class="fgrid"><div><label class="f" for="td-due">期限</label><input type="date" id="td-due"></div><div><label class="f" for="td-note">備註</label><input type="text" id="td-note"></div></div>
   <div class="row-btns"><button class="btn pri" id="td-add">新增</button></div></section>`;
  h += `<section class="card"><h2>📣 提醒大家</h2><p class="small muted" style="margin:0">複製訊息貼到 LINE 或 iMessage 群組;或把某個人負責的事一次加到他的行事曆。</p>
   <div class="row-btns"><button class="btn pri" id="td-copy">複製提醒訊息</button>${mem().map(m => `<button class="btn sm" data-icsall="${m.id}">📅 ${esc(m.name)} 的全部</button>`).join('')}</div><pre class="copy" id="td-msg">${esc(remindText())}</pre></section>`;
  return h;
}
function remindText() {
  const open = live(S.todos).filter(t => !t.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const left = daysBetween(todayStr(), T.start);
  return `【京阪神自駕】${left > 0 ? `出發倒數 ${left} 天,` : ''}還沒做的事:\n` + open.map(t => `・${t.title}${t.due ? `(${md(t.due)} 前)` : ''}— ${names(t.owners) || '未指定'}`).join('\n');
}
function ics(ts) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = ts.filter(t => t.due).map(t => { const nx = parseDay(t.due); nx.setDate(nx.getDate() + 1);
    return ['BEGIN:VEVENT', `UID:${t.id}@kbk-trip`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${t.due.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${nx.getFullYear()}${pad(nx.getMonth() + 1)}${pad(nx.getDate())}`,
      `SUMMARY:【京阪神】${t.title}(${names(t.owners)})`, `DESCRIPTION:${(t.note || '').replace(/[\n,;]/g, ' ')}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:明天到期', 'TRIGGER:-PT15H', 'END:VALARM', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:今天到期', 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT'].join('\r\n'); });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//kbk-trip//TW', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
}
function download(name, text, type) {
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); toast('已下載,打開檔案就能加到行事曆'); }
  catch (e) { toast('這裡不能下載,上架到 GitHub 後就可以'); }
}
const pickedOwners = pre => $$(`[data-own="${pre}"]`).filter(i => i.checked).map(i => i.value);
function todoForm(t) {
  const d = dialog(`<div class="panel"><h2 style="margin:0 0 6px;font-size:16px">修改待辦</h2><label class="f" for="te-title">要做什麼</label><input type="text" id="te-title" value="${esc(t.title)}">
   <label class="f">負責人(可以選多位)</label>${ownerPicks('edit', t.owners || [])}
   <div class="fgrid"><div><label class="f" for="te-due">期限</label><input type="date" id="te-due" value="${esc(t.due || '')}"></div><div><label class="f" for="te-note">備註</label><input type="text" id="te-note" value="${esc(t.note || '')}"></div></div>
   <div class="row-btns"><button class="btn pri" id="te-save">儲存</button><button class="btn" data-close>取消</button><button class="btn del" id="te-del">刪除</button></div></div>`);
  $('#te-save', d).onclick = () => { Object.assign(t, { title: $('#te-title', d).value.trim() || t.title, owners: pickedOwners('edit'), due: $('#te-due', d).value, note: $('#te-note', d).value.trim(), u: now() }); save(); d.remove(); render(); };
  $('#te-del', d).onclick = e => { if (!confirmBox(e.target, '再按一次刪除')) return; t.del = 1; t.u = now(); save(); d.remove(); render(); };
}
function bindTodo() {
  $('#td-add').onclick = () => { const title = $('#td-title').value.trim(); if (!title) { toast('請填要做什麼'); return; }
    S.todos.push({ id: 't-' + uid(), title, owners: pickedOwners('new'), due: $('#td-due').value, note: $('#td-note').value.trim(), done: false, u: now() }); save(); render(); };
  $('#td-copy').onclick = () => copy(remindText());
}

/* ================= 記帳 ================= */
let moneyFilter = 'all', editing = null;
const defDate = () => { const t = todayStr(); return t >= T.start && t <= T.end ? t : T.start; };
function expenseForm(e) {
  const v = e || { date: defDate(), cur: 'JPY', payer: mem()[0]?.id, method: '現金', cat: '餐飲', among: mem().map(m => m.id), mode: 'equal' };
  return `<section class="card" id="exp-form"><h2>${e ? '✏️ 修改這筆' : '➕ 記一筆'}</h2><div class="fgrid">
   <div><label class="f" for="ex-date">日期</label><input type="date" id="ex-date" value="${esc(v.date)}"></div>
   <div><label class="f" for="ex-place">地點</label><input type="text" id="ex-place" value="${esc(v.place || '')}" placeholder="例如:LUCUA"></div>
   <div><label class="f" for="ex-item">項目</label><input type="text" id="ex-item" value="${esc(v.item || '')}" placeholder="例如:午餐"></div>
   <div><label class="f" for="ex-amt">金額</label><input type="number" inputmode="decimal" min="0" step="any" id="ex-amt" value="${esc(v.amt ?? '')}"></div>
   <div><label class="f" for="ex-cur">幣別</label><select id="ex-cur"><option value="JPY" ${v.cur === 'JPY' ? 'selected' : ''}>日幣 ¥</option><option value="TWD" ${v.cur === 'TWD' ? 'selected' : ''}>台幣 NT$</option></select></div>
   <div><label class="f" for="ex-payer">誰付的</label><select id="ex-payer">${mem().map(m => `<option value="${m.id}" ${m.id === v.payer ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></div>
   <div><label class="f" for="ex-method">付款方式</label><select id="ex-method">${METHODS.map(x => `<option ${x === v.method ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
   <div><label class="f" for="ex-cat">類別</label><select id="ex-cat">${CATS.map(x => `<option ${x === v.cat ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div>
   <label class="f">要分給誰</label><div class="pills"><label class="pick"><input type="radio" name="ex-mode" id="ex-mode-eq" value="equal" ${v.mode !== 'custom' ? 'checked' : ''}>平均分</label><label class="pick"><input type="radio" name="ex-mode" id="ex-mode-cu" value="custom" ${v.mode === 'custom' ? 'checked' : ''}>各付各的金額</label></div>
   <div id="ex-eq" style="margin-top:8px" ${v.mode === 'custom' ? 'hidden' : ''}><div class="pills">${mem().map(m => `<label class="pick"><input type="checkbox" data-among="${m.id}" ${(v.among || []).includes(m.id) ? 'checked' : ''}>${esc(m.name)}</label>`).join('')}</div>
    <p class="small muted">只勾一個人,就代表這筆全部是他的(例如你先幫 Lica 結帳,就只勾 Lica)。</p></div>
   <div id="ex-cu" ${v.mode === 'custom' ? '' : 'hidden'}><div class="fgrid">${mem().map(m => `<div><label class="f" for="ex-sh-${m.id}">${esc(m.name)}</label><input type="number" inputmode="decimal" step="any" min="0" id="ex-sh-${m.id}" data-share="${m.id}" value="${esc(v.shares?.[m.id] ?? '')}"></div>`).join('')}</div><p class="small" id="ex-left"></p></div>
   <label class="f" for="ex-note">備註</label><input type="text" id="ex-note" value="${esc(v.note || '')}">
   <div class="row-btns"><button class="btn pri" id="ex-save">${e ? '儲存修改' : '記下來'}</button>${e ? '<button class="btn" id="ex-cancel">取消</button><button class="btn del" id="ex-del">刪除這筆</button>' : ''}</div></section>`;
}
function viewMoney() {
  const base = S.base, all = live(S.expenses);
  const list = all.filter(e => moneyFilter === 'all' || e.payer === moneyFilter || sharesOf(e)[moneyFilter]).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.t || 0) - (a.t || 0));
  const total = all.reduce((s, e) => s + conv(+e.amt, e.cur, base), 0), bal = balances(base), xs = transfers(base);
  const byCat = {}; all.forEach(e => byCat[e.cat || '其他'] = (byCat[e.cat || '其他'] || 0) + conv(+e.amt, e.cur, base));
  const maxCat = Math.max(1, ...Object.values(byCat)); let lastDay = '';
  let h = `<div class="hero tool-hero">${ART.ov}<div class="kicker">EXPENSES</div><h1>記帳・分帳</h1><p class="mood">每筆記下誰付的、要分給誰。旅行結束後看「結算」,就知道誰要給誰多少錢。</p></div>`;
  if (!S.syncUrl) h += `<div class="card" style="margin-bottom:12px"><p class="small" style="margin:0">⚠️ 記帳目前只存在<b>這支手機的這個瀏覽器、這個網址</b>。換手機、換瀏覽器,或從 Claude 預覽和 GitHub 網址分別打開,看到的都是不同的記帳。要搬過去用「設定 → 複製備份 / 匯入」,要 4 個人共用就設定同步。</p><div class="row-btns"><button class="btn sm" data-go="settings">去設定</button></div></div>`;
  h += `<section class="card"><div class="sum"><div class="stat"><b>${fmt(total, base)}</b><span>總花費・${all.length} 筆</span></div><div class="stat"><span>匯率(1 日圓 = ? 台幣)</span><input type="number" step="0.0001" id="rate" value="${esc(rate())}"></div><div class="stat"><span>結算幣別</span><select id="base"><option value="TWD" ${base === 'TWD' ? 'selected' : ''}>台幣</option><option value="JPY" ${base === 'JPY' ? 'selected' : ''}>日幣</option></select></div></div></section>`;
  h += '<div class="ogrid"><div>' + expenseForm(editing ? S.expenses.find(x => x.id === editing) : null);
  h += `<section class="card"><h2>👛 每人</h2>${mem().map(m => { const b = bal[m.id] || { paid: 0, owe: 0 }, n = b.paid - b.owe; return `<p class="small" style="margin:6px 0"><b>${esc(m.name)}</b>:付了 ${fmt(b.paid, base)},該付 ${fmt(b.owe, base)},<span class="${n < 0 ? 'late' : ''}">${n >= 0 ? '多付' : '少付'} ${fmt(Math.abs(n), base)}</span></p>`; }).join('')}</section>`;
  h += `<section class="card"><h2>📊 花在哪</h2>${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<p class="small" style="margin:8px 0 3px">${esc(c)} ${fmt(v, base)}</p><div class="bar"><i style="width:${v / maxCat * 100}%"></i></div>`).join('') || '<p class="muted small">還沒有資料。</p>'}</section></div><div>`;
  h += `<section class="card"><h2>🤝 結算:誰要給誰</h2>${xs.length ? xs.map(x => { const k = `${x.from}>${x.to}>${Math.round(x.amt)}`, paid = S.settled[k]?.v, o = base === 'TWD' ? 'JPY' : 'TWD'; return `<div class="xfer ${paid ? 'paid' : ''}"><span>${esc(mname(x.from))} → ${esc(mname(x.to))}</span><span class="amt">${fmt(x.amt, base)}</span><span class="muted small">(約 ${fmt(conv(x.amt, base, o), o)})</span><label class="pick" style="margin-left:auto"><input type="checkbox" data-settle="${esc(k)}" ${paid ? 'checked' : ''}>已給</label></div>`; }).join('') : '<p class="muted small">目前大家都不用互相給錢。</p>'}
   <p class="small muted">用最少次轉帳算出來的。換算用上面的匯率,結算前改成實際換匯的匯率。</p><div class="row-btns"><button class="btn pri" id="settle-copy">複製結算結果</button></div></section>`;
  h += `<section class="card"><h2>🧾 明細</h2><div class="pills">${[['all', '全部'], ...mem().map(m => [m.id, m.name])].map(([k, n]) => `<button class="btn sm ${moneyFilter === k ? 'on' : ''}" data-mf="${k}">${esc(n)}</button>`).join('')}</div>
   ${list.map(e => { const head = e.date !== lastDay ? `<p class="dgrp">${md(e.date)}</p>` : ''; lastDay = e.date;
     return `${head}<div class="exp"><div><b>${esc(e.item || e.cat)}</b>${e.place ? `・${esc(e.place)}` : ''}<div class="meta">${esc(mname(e.payer))} 付・${esc(e.method)}・分給 ${esc(Object.keys(sharesOf(e)).map(mname).join('、'))}${e.note ? '・' + esc(e.note) : ''}</div></div><div class="amt">${fmt(+e.amt, e.cur)}<br><button class="btn sm" data-eedit="${e.id}">修改</button></div></div>`; }).join('') || '<p class="muted small">還沒有記帳。</p>'}</section></div></div>`;
  return h;
}
function settleText() {
  const base = S.base, xs = transfers(base);
  return `【京阪神記帳結算】總花費 ${fmt(live(S.expenses).reduce((s, e) => s + conv(+e.amt, e.cur, base), 0), base)}(匯率 1 日圓 = ${rate()} 台幣)\n` + (xs.map(x => `${mname(x.from)} → ${mname(x.to)}:${fmt(x.amt, base)}`).join('\n') || '大家都不用互相給錢');
}
function readExpense() {
  const mode = $('#ex-mode-cu').checked ? 'custom' : 'equal';
  const e = { date: $('#ex-date').value, place: $('#ex-place').value.trim(), item: $('#ex-item').value.trim(), amt: +$('#ex-amt').value, cur: $('#ex-cur').value, payer: $('#ex-payer').value, method: $('#ex-method').value, cat: $('#ex-cat').value, note: $('#ex-note').value.trim(), mode };
  if (mode === 'custom') { e.shares = {}; $$('[data-share]').forEach(i => { if (+i.value) e.shares[i.dataset.share] = +i.value; }); }
  else e.among = $$('[data-among]').filter(i => i.checked).map(i => i.dataset.among);
  return e;
}
function updLeft() {
  const amt = +$('#ex-amt').value || 0, sum = $$('[data-share]').reduce((s, i) => s + (+i.value || 0), 0), el = $('#ex-left');
  if (el) el.innerHTML = Math.abs(amt - sum) < .01 ? '<span class="ans">金額剛好分完</span>' : `<span class="late">還差 ${fmt(amt - sum, $('#ex-cur').value)} 沒分</span>`;
}
function bindMoney() {
  $$('[name=ex-mode]').forEach(r => r.onchange = () => { $('#ex-eq').hidden = $('#ex-mode-cu').checked; $('#ex-cu').hidden = !$('#ex-mode-cu').checked; updLeft(); });
  $$('[data-share]').forEach(i => i.oninput = updLeft); $('#ex-amt').oninput = updLeft; updLeft();
  $('#ex-save').onclick = () => {
    const e = readExpense();
    if (!(e.amt > 0)) { toast('請填金額'); return; }
    if (e.mode === 'equal' && !e.among.length) { toast('至少勾一個人'); return; }
    if (e.mode === 'custom' && Math.abs(Object.values(e.shares).reduce((s, v) => s + v, 0) - e.amt) > .01) { toast('每人金額加起來要等於總金額'); return; }
    if (editing) { const o = S.expenses.find(x => x.id === editing); Object.keys(o).forEach(k => { if (!['id', 't'].includes(k)) delete o[k]; }); Object.assign(o, e, { u: now() }); editing = null; toast('已修改'); }
    else { S.expenses.push({ id: 'e-' + uid(), t: now(), u: now(), ...e }); toast('記好了'); }
    save(); render();
  };
  $('#ex-cancel') && ($('#ex-cancel').onclick = () => { editing = null; render(); });
  $('#ex-del') && ($('#ex-del').onclick = e => { if (!confirmBox(e.target, '再按一次刪除')) return; const o = S.expenses.find(x => x.id === editing); o.del = 1; o.u = now(); editing = null; save(); render(); });
  $('#rate').onchange = e => { const v = +e.target.value; if (v > 0) { S.rate = { v, u: now() }; save(); render(); } };
  $('#base').onchange = e => { S.base = e.target.value; save(false); render(); };
  $('#settle-copy').onclick = () => copy(settleText());
  $$('[data-settle]').forEach(c => c.onchange = () => { S.settled[c.dataset.settle] = { v: c.checked, u: now() }; save(); render(); });
}

/* ================= 退稅 ================= */
/* 試算:填含稅價。稅 = 含稅價 ÷ 1.1 × 10%(食品飲料 ÷ 1.08 × 8%);門檻看未稅價合計,一般商品和食品可以一起算 */
let taxIn = { g: '11000', f: '', way: 'dept', pct: '1.5' };
const TAX_MIN = 5000;
function taxCalc({ g, f, way, pct }) {
  const G = Math.max(0, +g || 0), F = Math.max(0, +f || 0), net = Math.floor(G / 1.1 + F / 1.08 + 1e-6), tax = G + F - G / 1.1 - F / 1.08;
  const fee = way === 'free' ? 0 : way === 'cash' ? tax * .1 : net * (way === 'dept' ? 2.3 : Math.max(0, +pct || 0)) / 100;
  return { paid: G + F, net, tax: Math.floor(tax + 1e-6), fee: Math.round(fee), get: Math.max(0, Math.floor(tax - fee + 1e-6)), ok: net >= TAX_MIN };
}
function taxOut() {
  const r = taxCalc(taxIn);
  if (!r.paid) return '<p class="muted small">填入金額就會算出來。</p>';
  if (!r.ok) return `<div class="tax-res no"><b>還不能退</b><p>未稅價合計 ${fmt(r.net, 'JPY')},還差 ${fmt(TAX_MIN - r.net, 'JPY')} 才到 ¥5,000。</p></div>`;
  return `<div class="tax-res"><span>大約退回</span><b>${fmt(r.get, 'JPY')}</b><span>約 ${fmt(conv(r.get, 'JPY', 'TWD'), 'TWD')}</span></div>
  <dl class="kv tax-kv"><dt>結帳付的含稅價</dt><dd>${fmt(r.paid, 'JPY')}</dd><dt>未稅價</dt><dd>${fmt(r.net, 'JPY')}(有到 ¥5,000)</dd><dt>裡面的消費稅</dt><dd>${fmt(r.tax, 'JPY')}</dd><dt>手續費</dt><dd>− ${fmt(r.fee, 'JPY')}</dd></dl>`;
}
function viewTax() {
  const X = T.tax, row = (p, r) => { const t = p - p / (1 + r), fee = p / (1 + r) * .023; return `<tr><td>${fmt(p, 'JPY')}</td><td>${fmt(t, 'JPY')}</td><td>${fmt(t - fee, 'JPY')}</td></tr>`; };
  const step = (n, when, ti, li) => `<li><span class="ts-n">${n}</span><div><small>${when}</small><b>${ti}</b><ul>${li.map(x => `<li>${x}</li>`).join('')}</ul></div></li>`;
  const faq = (q, a) => `<details class="howto"><summary>${q}</summary><p class="small">${a}</p></details>`;
  let h = `<div class="hero tool-hero">${ART.ov}<div class="kicker">TAX REFUND</div><h1>退稅教學</h1><p class="mood">買的時候先付含稅價,回國那天在機場給海關確認,稅金之後才退給你。</p></div>`;
  h += `<section class="card"><h2>⭐ 先記住這 4 件事</h2><ol class="tax-key">
    <li><b>同一人、同一家店、同一天,未稅滿 ¥5,000</b><span>含稅大約是一般商品 ¥5,500、食品 ¥5,400。</span></li>
    <li><b>結帳時就要拿護照辦</b><span>要護照正本。說「免稅(めんぜい)」,並選好怎麼收退款。</span></li>
    <li><b>食品、藥妝在日本不能吃、不能用</b><span>用掉一樣,同一張收據的東西就全部不能退。</span></li>
    <li><b>2/13 先退稅,再托運行李</b><span>行李交出去就不能補辦了。</span></li></ol></section>`;
  h += '<div class="ogrid"><div>';
  h += `<section class="card"><h2>🧭 退稅流程</h2><ol class="tax-steps">
    ${step(1, '在店裡', '付含稅價,同時登記退稅', ['拿自己的護照正本,說要免稅', '問清楚手續費和退款方式,再選信用卡或其他方式', '百貨公司通常要拿當天的收據到免稅櫃台辦', '收據留著,護照和商品要是同一個人的'])}
    ${step(2, '旅行中', '東西收好,盒子不要丟', ['食品、藥品、化妝品:不要拆來吃或用', '盒子、袋子、包裝都先留著,跟商品放一起,到機場海關確認完再處理', '衣服、鞋包、電器:在日本用過還是能退,但包裝要留著,最後要帶出境', '想在日本就用掉的,分開結帳、不要辦退稅'])}
    ${step(3, '2/13 約 17:00・關西機場 T1 4 樓', '托運行李前,刷護照', ['機台在國際線出發大廳,B 和 E 報到櫃台附近', '所有退稅商品連同盒子和包裝都要在身邊,每個人刷自己的護照'])}
    </ol><div class="tax-gr"><div class="g"><b>🟢 綠色</b><span>完成了,可以去報到、托運</span></div><div class="r"><b>🔴 紅色</b><span>帶著行李到旁邊的海關檢查區,給人員看商品</span></div></div><ol class="tax-steps">
    ${step(4, '海關確認後', '報到、托運、安檢、出境', ['商品這時候就可以放進托運行李', '液體類要在這時候托運,不能帶過安檢'])}
    ${step(5, '出境後或回台灣', '收退款', ['選信用卡或其他電子方式:之後才會入帳,時間看店家', '選機場領現金:出境審查後 3 樓的 Cash Japan。只有合作的店能領,扣退稅額的 10%'])}
    </ol></section>`;
  h += '</div><div>';
  h += `<section class="card"><h2>🧮 我能退多少</h2><p class="small muted" style="margin:0">填同一家店、同一天、同一個人買的含稅總價。</p>
    <div class="fgrid"><div><label class="f" for="tx-g">一般商品(稅 10%)円</label><input type="number" inputmode="numeric" min="0" id="tx-g" value="${esc(taxIn.g)}" placeholder="衣服、藥妝、電器、酒"></div><div><label class="f" for="tx-f">食品飲料(稅 8%)円</label><input type="number" inputmode="numeric" min="0" id="tx-f" value="${esc(taxIn.f)}" placeholder="零食、伴手禮"></div></div>
    <label class="f" for="tx-way">手續費</label><select id="tx-way">${[['dept', '百貨公司:未稅價的 2.3%(大丸上限)'], ['free', '免手續費(唐吉訶德)'], ['cash', '機場領現金:退稅額的 10%'], ['own', '自己填 %']].map(([k, n]) => `<option value="${k}" ${taxIn.way === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <div id="tx-pw" ${taxIn.way === 'own' ? '' : 'hidden'}><label class="f" for="tx-pct">店家說的手續費(未稅價的 %)</label><input type="number" inputmode="decimal" step="0.01" min="0" id="tx-pct" value="${esc(taxIn.pct)}"></div>
    <div id="tx-out" aria-live="polite">${taxOut()}</div>
    <p class="small muted" style="margin:10px 0 0">這是估算。有些店手續費會再加一筆,領現金可能調整到 50 円為單位,退到信用卡會照當天匯率。台幣用「記帳」頁的匯率換算。</p></section>`;
  h += `<section class="card"><h2>📊 快速對照</h2><div class="tax-tw"><table class="tax-t"><thead><tr><th>含稅價</th><th>免手續費</th><th>扣 2.3%</th></tr></thead><tbody><tr class="sec"><td colspan="3">一般商品 10%(約退付款金額的 9%)</td></tr>${[5500, 11000, 33000, 55000].map(p => row(p, .1)).join('')}<tr class="sec"><td colspan="3">食品飲料 8%(約退付款金額的 7.4%)</td></tr>${[5400, 10800, 21600].map(p => row(p, .08)).join('')}</tbody></table></div></section>`;
  h += '</div></div><div class="ogrid"><div>';
  h += `<section class="card"><h2>🙆 能退和不能退</h2><div class="tax-yn"><div><h3>可以退</h3><ul><li>衣服、鞋包、電器、玩具</li><li>藥妝、保養品(沒用過)</li><li>零食、伴手禮、酒(沒開過)</li><li>一般商品和食品可以合併算 ¥5,000</li></ul></div><div><h3>不能退</h3><ul><li>餐廳、住宿、門票、停車、租車</li><li>在日本吃掉或用掉的消耗品</li><li>沒有免稅資格的店買的東西</li><li>沒有帶出境、寄回台灣的東西</li></ul></div></div></section>`;
  h += `<section class="card"><h2>🏬 我們會去的店</h2>${X.shops.map(s => `<div class="tax-shop"><div><b>${esc(s.n)}</b><small>${esc(s.d)}</small></div><span class="tag price">${esc(s.fee)}</span><p>${esc(s.t)}</p></div>`).join('')}</section>`;
  h += '</div><div>';
  h += `<section class="card"><h2>❓ 遇到這些狀況</h2>
    ${faq('我用掉了其中一樣怎麼辦?', '食品、藥妝只要用掉一部分,就<b>不要刷機台</b>,直接去旁邊的海關櫃台跟人員說。那張收據不能退,其他張收據不受影響。')}
    ${faq('電器的盒子可以丟掉嗎?', '<b>海關確認完之前不要丟。</b>日本國稅廳寫明,出境前不要把商品和盒子、袋子分開,也不要丟掉包裝,保持買來的樣子。印有型號的包裝丟了,海關可能認不出是哪一件,就可能不能退。箱子太大的話,請先留到機場,確認完成後再拆盒子、整理行李。')}
    ${faq('衣服、鞋包可以先穿嗎?可以剪吊牌、下水洗嗎?', '日本國稅廳寫明,不是消耗品的東西在日本用過也能退,只要最後帶出境。但吊牌和洗衣<b>官方沒有寫</b>。最保險的做法是吊牌、鞋盒都留著,確認完之前不要洗。真的要先穿,就把剪下來的吊牌和包裝跟衣服放一起。')}
    ${faq('4 個人可以合起來湊 ¥5,000 嗎?', '不行。要同一個人用自己的護照買。想湊金額,就由一個人買、用同一個人的護照辦,回國時商品也要在這個人身邊。')}
    ${faq('已經把行李托運了,還能退嗎?', '不能。機台要在托運之前刷,行李交出去後也不能為了退稅拿回來。')}
    ${faq('機台大排長龍怎麼辦?', '可以用自己的手機辦。在 T1 出發大廳連上海關的 Wi-Fi(<code>Customs_WiFi_For_TaxRefund</code>),打開 Visit Japan Web 的免稅手續頁確認。每個人要用自己的帳號,過安檢後就不能用。')}
    ${faq('買了以後多久內要出境?', '90 天內。我們 2/13 就回台灣,不用擔心。')}
    ${faq('機場出境後的免稅店也要辦嗎?', '不用。那裡的價格本來就沒有含稅。')}
    ${faq('網路上說買的東西要用袋子封起來?', '那是舊制。2026/11/1 起不用封袋,也沒有每天 50 萬円的上限。但原本的盒子和包裝要留著,食品和藥妝也不能在日本用掉。')}
    ${faq('聽說日本食品稅要降到 1%?', '預定 2027/4/1 才開始,我們 2 月去還是 8%。')}</section>`;
  h += `<div class="tips"><h3>🔎 資料來源</h3><ul>${X.links.map(([n, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('')}<li>${esc(X.checked)} 查的。新制剛上路,手續費和機台位置可能會變,以現場為準。</li></ul></div>`;
  return h + '</div></div>';
}
function bindTax() {
  const upd = () => { taxIn = { g: $('#tx-g').value, f: $('#tx-f').value, way: $('#tx-way').value, pct: $('#tx-pct').value }; $('#tx-pw').hidden = taxIn.way !== 'own'; $('#tx-out').innerHTML = taxOut(); tidy($('#tx-out')); };
  ['g', 'f', 'way', 'pct'].forEach(k => $('#tx-' + k).oninput = upd);
}

/* ================= 優惠券 =================
   券的原圖留在發券單位那邊,這裡只放網址。每支手機打開網站時自己下載一份到 CP_CACHE,
   之後由 sw.js 從裡面拿,沒網路也能出示。 */
const CP_CACHE = 'kbk-coupon', cpList = T.coupons.list, cpSaved = new Set();
let cpCat = 'all', cpJob = null;
const cpEnd = c => c.until ? Date.parse(c.until + 'T23:59:59+09:00') : Infinity;
const cpDate = c => c.until ? c.until.replace(/-/g, '/').replace(/\/0/g, '/') + ' 前' : '沒有寫期限';
const cpImg = (c, attr = '') => `<img src="${esc(c.img)}" referrerpolicy="no-referrer" ${attr}>`;
const cpLoads = c => new Promise((res, rej) => { const i = new Image(); i.referrerPolicy = 'no-referrer'; i.onload = res; i.onerror = rej; i.src = c.img + '#' + now(); }); // 加 # 才會真的重讀一次
async function cpScan() {
  const box = await caches.open(CP_CACHE); cpSaved.clear();
  for (const c of cpList) if (await box.match(c.img, { ignoreVary: true })) cpSaved.add(c.id);
  return box;
}
function saveCoupons(force) {
  return cpJob ||= (async () => {
    const box = await cpScan(); cpStatus();
    for (const c of cpList) {
      if (cpSaved.has(c.id) && !force) continue;
      try { // 存完馬上打開一次,打不開就換回舊的那份
        const old = await box.match(c.img, { ignoreVary: true });
        const res = await fetch(c.img, { mode: 'no-cors', referrerPolicy: 'no-referrer', cache: force ? 'reload' : 'default' });
        if (res.type !== 'opaque' && !res.ok) throw 0;
        await box.put(c.img, res);
        try { await cpLoads(c); cpSaved.add(c.id); } catch (e) { old ? await box.put(c.img, old) : await box.delete(c.img); }
      } catch (e) {}
      cpStatus();
    }
    navigator.storage?.persist?.().catch(() => {});
  })().catch(() => {}).finally(() => { cpJob = null; cpStatus(); });
}
function cpStatus() {
  const el = $('#cp-st'); if (!el) return;
  const n = cpSaved.size, all = cpList.length, ok = n === all;
  el.className = 'cp-st' + (ok ? ' ok' : '');
  el.innerHTML = !self.caches ? '<b>這個瀏覽器不能離線存圖</b><span>請用手機的 Safari 或 Chrome 打開網站。</span>'
    : ok ? `<b>✓ ${all} 張都存在這支手機了</b><span>沒有網路也能打開給店員掃。</span>`
    : cpJob ? `<b>正在存到這支手機… ${n} / ${all}</b><span>請先不要關掉這一頁。</span>`
    : `<b>已存 ${n} / ${all} 張</b><span>還沒存完,請連上網路後按「重新下載」。</span>`;
  $$('[data-cps]').forEach(x => { x.textContent = cpSaved.has(x.dataset.cps) ? '✓ 已離線' : '還沒存'; });
}
function cpCard(c) {
  const dead = now() > cpEnd(c);
  return `<article class="cp${dead ? ' dead' : ''}"><div class="cp-top"><div class="cp-off">${esc(c.off)}<small>${c.off.endsWith('%') ? '折扣' : ''}</small></div><div><b>${esc(c.n)}</b><small lang="ja">${esc(c.j)}</small></div></div>
    <dl><dt>低消</dt><dd>${esc(c.min)}</dd><dt>期限</dt><dd>${dead ? '<b class="late">已經過期</b>' : esc(cpDate(c))}</dd><dt>哪裡用</dt><dd>${esc(c.at)}</dd></dl>
    <div class="cp-btns"><button class="btn pri" data-cp="${c.id}">📱 給店員掃</button><span class="small muted" data-cps="${c.id}"></span></div>
    <details class="howto"><summary>不能用的東西和來源</summary><p class="small">${esc(c.no)}</p><p class="small"><a href="${esc(c.src)}" target="_blank" rel="noopener">看發券頁</a></p></details></article>`;
}
function viewCoupon() {
  const X = T.coupons, cats = [['all', '全部'], ...X.cats];
  let h = `<div class="hero tool-hero">${ART.ov}<div class="kicker">COUPONS</div><h1>優惠券</h1><p class="mood">結帳前打開給店員掃,再拿出護照。存好之後,沒有網路也能用。</p></div>`;
  h += `<section class="card cp-bar"><div id="cp-st" class="cp-st"></div><button class="btn sm" id="cp-re">重新下載</button></section>`;
  h += `<section class="card"><h2>⭐ 結帳時這樣做</h2><ol class="tax-key">
    <li><b>付錢之前就出示</b><span>結完帳才拿出來,就不能折了。</span></li>
    <li><b>護照正本一起拿出來</b><span>多數券只給辦免稅的旅客用,說「免稅とクーポン」就可以。</span></li>
    <li><b>券上寫的 10% 免稅,現在是回國才退</b><span>2026/11 起先付含稅價。結帳當下只會折優惠券的 3–10%。</span></li>
    <li><b>一次只能用一張</b><span>不能和其他優惠券合用,特價品多半不能折。</span></li></ol></section>`;
  h += `<div class="pills cp-cats">${cats.map(([k, n]) => `<button class="btn ${cpCat === k ? 'on' : ''}" aria-pressed="${cpCat === k}" data-cpf="${k}">${n}</button>`).join('')}</div>`;
  h += X.cats.filter(([k]) => cpCat === 'all' || cpCat === k).map(([k, n]) => `<h2 class="cp-h">${n}</h2><div class="cp-grid">${cpList.filter(c => c.cat === k).map(cpCard).join('')}</div>`).join('');
  h += `<section class="card"><h2>🌐 要連網或到店領的</h2><p class="small muted" style="margin:0">這些券綁帳號、限當天,或只收即時畫面,所以沒辦法先存起來。</p>${X.more.map(m => `<div class="tax-shop"><div><b>${esc(m.n)}</b></div><span class="tag price">${esc(m.off)}</span><p>${m.d}</p><p>${ext(m.a[1], esc(m.a[0]))}</p></div>`).join('')}</section>`;
  h += `<section class="card"><h2>📎 自己的優惠券</h2><p class="small muted" style="margin:0">會員券或別的地方拿到的券,截圖後加在這裡。點圖可以放大。</p><div class="shots" id="sh-cp-own"></div><div class="row-btns"><label class="btn">加截圖或 PDF<input type="file" accept="image/*,application/pdf,.pdf" multiple hidden data-up="cp-own"></label></div><p class="lock">🔒 只存在這支手機,不會上傳到網站。</p></section>`;
  h += `<div class="tips"><h3>📌 要知道的事</h3><ul><li>條碼和期限在 ${esc(X.checked)} 逐張核對過原圖或發券頁,但沒有在店裡實際刷過。店家可能提早結束,以現場為準。</li><li>SUNDRUG 的券沒有印期限,出發前按一次「重新下載」換成最新的圖。</li><li>大國藥妝、UNIQLO、GU、心齋橋 PARCO 沒有查到現在能用、來源也可靠的旅客券。</li><li>分店位置來自地圖資料,去之前先用 Google 地圖看一下。</li></ul></div>`;
  return h;
}
function bindUploads() {
  $$('[data-up]').forEach(inp => inp.onchange = async () => { try { for (const f of inp.files) await idb.add(inp.dataset.up, f); toast('已存在這支手機,沒網路也能看'); } catch (e) { toast('存不了截圖'); } drawShots(); });
  drawShots();
}
function bindCoupon() {
  $('#cp-re').onclick = () => { if (!navigator.onLine) { toast('現在沒有網路'); return; } saveCoupons(true); cpStatus(); };
  bindUploads(); cpStatus(); saveCoupons();
}
/* 出示畫面:白底、條碼放大。圖的大小和當初量的不一樣(發券單位換圖)時,只顯示整張原圖 */
function openCoupon(id) {
  const c = cpList.find(x => x.id === id), d = document.createElement('div'), back = document.activeElement; let k = 0, lock = null;
  d.className = 'cpv'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', c.n + ' 優惠券');
  const close = () => { d.remove(); document.body.classList.remove('noscroll'); removeEventListener('keydown', key); removeEventListener('hashchange', close); lock?.release?.().catch(() => {}); back?.focus?.({ preventScroll: true }); };
  const key = e => { if (e.key === 'Escape') close(); };
  const crop = ([t, x, y, w, h]) => `<figure>${t ? `<figcaption>${esc(t)}</figcaption>` : ''}<div class="cpv-crop${w / h < 1.3 ? ' sq' : ''}" style="aspect-ratio:${w}/${h}">${cpImg(c, `alt="${esc(c.n)} 條碼" style="width:${c.w / w * 100}%;left:${-x / w * 100}%;top:${-y / h * 100}%"`)}</div></figure>`;
  const draw = () => {
    d.innerHTML = `<div class="cpv-in"><header><div><b>${esc(c.n)}</b><small lang="ja">${esc(c.j)}</small></div><button class="btn" data-x>關閉</button></header>
      ${c.tiers.length > 1 ? `<div class="cpv-tabs" role="group" aria-label="選金額">${c.tiers.map((t, i) => `<button data-k="${i}" aria-pressed="${i === k}"><b>${esc(t.v)}</b><span>${esc(t.l)}</span></button>`).join('')}</div>` : `<p class="cpv-one"><b>${esc(c.tiers[0].v)}</b> ${esc(c.tiers[0].l)}</p>`}
      <div class="cpv-codes">${c.tiers[k].c.map(crop).join('')}</div>
      <p class="cpv-ja" lang="ja">免税とクーポンをお願いします。</p><p class="cpv-meta">${esc(c.min)}・${esc(cpDate(c))}<br>掃不到時,把螢幕亮度調到最亮</p>
      <h3>原始優惠券</h3><div class="cpv-full">${cpImg(c, `alt="${esc(c.n)} 完整優惠券"`)}</div></div>`;
    $('.cpv-full img', d).onload = e => { if (e.target.naturalWidth !== c.w || e.target.naturalHeight !== c.h) d.classList.add('changed'); };
    $('.cpv-full img', d).onerror = () => { d.classList.add('changed'); $('.cpv-full', d).innerHTML = '<p>這張還沒存到手機。請連上網路再打開一次。</p>'; };
  };
  d.onclick = e => { const t = e.target.closest('[data-k]'); if (t) { k = +t.dataset.k; draw(); $(`[data-k="${k}"]`, d).focus({ preventScroll: true }); } else if (e.target.closest('[data-x]')) close(); };
  draw(); document.body.append(d); document.body.classList.add('noscroll'); addEventListener('keydown', key); addEventListener('hashchange', close); $('[data-x]', d).focus();
  navigator.wakeLock?.request('screen').then(l => { if (d.isConnected) lock = l; else l.release(); }).catch(() => {});
}

/* ================= 設定 ================= */
function viewSettings() {
  return `<div class="hero tool-hero">${ART.ov}<div class="kicker">SETTINGS</div><h1>設定</h1><p class="mood">旅伴名字、大家共用同一份資料、備份。</p></div><div class="ogrid"><div>
  <section class="card"><h2>👥 旅伴</h2>${mem().map(m => `<div class="pills" style="margin-bottom:6px;flex-wrap:nowrap"><input type="text" id="mn-${m.id}" data-mname="${m.id}" value="${esc(m.name)}" aria-label="名字"><button class="btn sm del" data-mdel="${m.id}">移除</button></div>`).join('')}
   <div class="pills" style="flex-wrap:nowrap"><input type="text" id="mn-new" placeholder="新增旅伴名字"><button class="btn" id="mn-add">新增</button></div><p class="small muted">已經有記帳或待辦的人不能移除,改名字不影響舊資料。</p></section>
  <section class="card"><h2>💾 備份</h2><p class="small muted" style="margin:0">換手機或想傳給別人時,把記帳和待辦複製成一段文字,在另一支手機貼上匯入。</p>
   <div class="row-btns"><button class="btn" id="bk-copy">複製備份</button><button class="btn" id="bk-dl">下載備份檔</button></div>
   <label class="f" for="bk-in">貼上備份來匯入(會和現有資料合併)</label><textarea id="bk-in"></textarea><div class="row-btns"><button class="btn" id="bk-imp">匯入</button></div></section></div><div>
  <section class="card"><h2>🔄 大家一起看同一份(選用)</h2><p class="small muted" style="margin:0">沒設定時,記帳和待辦只存在這支手機。想讓 4 個人在各自的手機上記帳、看到同一份,就貼上 Firebase Realtime Database 的網址(設定方法在 README)。每個人都要貼一樣的網址。</p>
   <label class="f" for="sync-url">資料庫網址</label><input type="url" id="sync-url" value="${esc(S.syncUrl)}" placeholder="https://xxxx-default-rtdb.asia-southeast1.firebasedatabase.app">
   <div class="row-btns"><button class="btn pri" id="sync-save">儲存並同步</button><button class="btn" id="sync-now">現在同步</button></div>
   <p class="small muted">${esc(syncState || (S.syncUrl ? '' : '目前只存在這支手機'))}</p><p class="lock">知道這個網址的人都能讀寫,不要公開分享。預約備註和截圖不會同步。</p></section></div></div>`;
}
function bindSettings() {
  $$('[data-mname]').forEach(i => i.onchange = () => { const m = S.members.find(x => x.id === i.dataset.mname); m.name = i.value.trim() || m.name; m.u = now(); save(); });
  $('#mn-add').onclick = () => { const n = $('#mn-new').value.trim(); if (!n) return; S.members.push({ id: 'm-' + uid(), name: n, u: now() }); save(); render(); };
  $('#sync-save').onclick = async () => { const v = $('#sync-url').value.trim(); if (v && !/^https:\/\/[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)(\/[A-Za-z0-9_-]+){0,3}\/?$/i.test(v)) { toast('網址看起來不是 Firebase 資料庫網址'); return; } S.syncUrl = v; save(false); await pull(false); schedulePush(); render(); toast(v ? '已設定同步' : '已關閉同步'); };
  $('#sync-now').onclick = async () => { await pull(); schedulePush(); };
  $('#bk-copy').onclick = () => copy(JSON.stringify(shared()));
  $('#bk-dl').onclick = () => download('京阪神記帳備份.json', JSON.stringify(shared(), null, 1), 'application/json');
  $('#bk-imp').onclick = () => { try { mergeIn(JSON.parse($('#bk-in').value)); save(); toast('匯入完成'); render(); } catch (e) { toast('這段文字不是備份格式'); } };
}

/* ================= 點擊、路由 ================= */
const app = $('#app');
app.addEventListener('click', async e => {
  const q = s => e.target.closest(s); let el;
  if ((el = q('[data-zoom]'))) { dialog(`<img src="${esc(el.dataset.zoom)}" alt="放大圖">`); return; }
  if ((el = q('[data-cp]'))) { openCoupon(el.dataset.cp); return; }
  if ((el = q('[data-cpf]'))) { cpCat = el.dataset.cpf; render(); return; }
  if ((el = q('[data-pdf]'))) { dialog(`<div class="panel pdfview"><div class="pills" style="justify-content:space-between"><b>${esc(el.dataset.name)}</b><span class="pills"><a class="btn sm" href="${el.dataset.pdf}" target="_blank" rel="noopener">全螢幕打開</a><button class="btn sm" data-close>關閉</button></span></div><iframe src="${el.dataset.pdf}" title="PDF"></iframe></div>`); return; }
  if ((el = q('[data-dels]'))) { await idb.del(el.dataset.dels); drawShots(); return; }
  if ((el = q('[data-delc]'))) { if (confirmBox(el, '再按一次刪除')) { P2.custom = P2.custom.filter(x => x.id !== el.dataset.delc); saveP(); render(); } return; }
  if ((el = q('[data-tf]'))) { todoFilter = el.dataset.tf; render(); return; }
  if ((el = q('[data-tics]'))) { const td = S.todos.find(x => x.id === el.dataset.tics); if (!td.due) { toast('先設定期限'); return; } download(`${td.title}.ics`, ics([td]), 'text/calendar'); return; }
  if ((el = q('[data-icsall]'))) { const ts = live(S.todos).filter(x => !x.done && (x.owners || []).includes(el.dataset.icsall)); if (!ts.length) { toast('沒有待辦'); return; } download(`京阪神待辦-${mname(el.dataset.icsall)}.ics`, ics(ts), 'text/calendar'); return; }
  if ((el = q('[data-tedit]'))) { todoForm(S.todos.find(x => x.id === el.dataset.tedit)); return; }
  if ((el = q('[data-mf]'))) { moneyFilter = el.dataset.mf; render(); return; }
  if ((el = q('[data-eedit]'))) { editing = el.dataset.eedit; render(); $('#exp-form').scrollIntoView({ behavior: 'smooth' }); return; }
  if ((el = q('[data-mdel]'))) { const id = el.dataset.mdel;
    if (live(S.expenses).some(x => x.payer === id || sharesOf(x)[id]) || live(S.todos).some(x => (x.owners || []).includes(id))) { toast('這個人已經有記帳或待辦'); return; }
    if (!confirmBox(el, '再按一次')) return; const m = S.members.find(x => x.id === id); m.del = 1; m.u = now(); save(); render(); }
});
document.addEventListener('change', e => { const c = e.target.closest?.('[data-tdone]'); if (!c) return; const t = S.todos.find(x => x.id === c.dataset.tdone); t.done = c.checked; t.u = now(); save(); render(); });
document.addEventListener('click', e => { const t = e.target.closest?.('[data-go]'); if (!t) return; e.preventDefault(); go(t.dataset.go); });

const VIEWS = { ov: [viewOv], decide: [viewDecide, bindDecide], booking: [viewBooking, bindBooking], todo: [viewTodo, bindTodo], money: [viewMoney, bindMoney], tax: [viewTax, bindTax], coupon: [viewCoupon, bindCoupon], settings: [viewSettings, bindSettings] };
let current = null;
/* 排版:最後一行不要只剩一兩個字。每段最後 5 個字綁在一起換行;工具頁標題下的說明以一句為單位換行 */
const TAIL = 5;
function tidy(root = app) {
  $$('.tool-hero .mood', root).forEach(m => { if (!m.children.length) m.innerHTML = m.textContent.split(/([^,。]*[,。])/).filter(Boolean).map(t => `<span class="cl">${esc(t)}</span>`).join(''); });
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), last = new Map(); let n;
  while ((n = w.nextNode())) {
    if (!n.data.trim() || n.parentElement.closest('svg,select,textarea,pre,.btn,#cd,.cl,.nb')) continue;
    let b = n.parentElement; while (b !== root && getComputedStyle(b).display === 'inline') b = b.parentElement;
    last.set(b, n);
  }
  last.forEach((t, b) => {
    if (b.textContent.trim().length <= TAIL + 2) return;
    const chars = [...t.data.trimEnd()], tail = chars.splice(-TAIL - (chars.slice(-TAIL).join('').match(/\s/g) || []).length).join(''), box = document.createElement('span'), nb = document.createElement('span');
    nb.className = 'nb'; nb.textContent = tail; box.append(chars.join(''), nb); t.replaceWith(box);
  });
}
function render() {
  const id = current, y = scrollY, di = DAYIDS.indexOf(id);
  app.innerHTML = di >= 0 ? viewDay(di) : VIEWS[id][0]();
  if (di < 0) VIEWS[id][1]?.();
  tidy();
  document.body.dataset.theme = di >= 0 ? id : 'ov';
  const meta = $('meta[name="theme-color"]'); if (meta) meta.content = THEME_META[di >= 0 ? id : 'ov'];
  buildNav(id); markNow(); tick(); scrollTo(0, y);
}
function go(id) {
  if (!(DAYIDS.includes(id) || VIEWS[id])) id = 'ov';
  const changed = id !== current; current = id; if (changed) editing = null;
  try { if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id); } catch (e) {}
  render(); if (changed) scrollTo(0, 0);
}
addEventListener('hashchange', () => go(location.hash.slice(1)));
addEventListener('claude:export', e => { const rows = []; T.days.forEach(d => d.items.forEach(it => rows.push({ 日期: d.md + '(' + d.wd + ')', 時間: it.s, 內容: it.ti, 說明: it.n || '' }))); e.detail.setRows('#app', rows); });

let init = location.hash.slice(1);
if (!(DAYIDS.includes(init) || VIEWS[init])) { const j = new Date(now() + 9 * 36e5).toISOString().slice(0, 10); init = (T.days.find(d => d.date === j) || {}).id || 'ov'; }
go(init); startTick(); pull();
/* 離線:上架到 GitHub Pages 後,打開過一次就會把整個網站存起來,沒網路也能看 */
try { if ('serviceWorker' in navigator && location.protocol === 'https:' && /github\.io$/.test(location.hostname)) navigator.serviceWorker.register('sw.js?v=' + VER).catch(() => {}); } catch (e) {}
/* 不管停在哪一頁,都先把優惠券存好,到日本才不用再下載 */
if (self.caches && location.protocol === 'https:') setTimeout(() => saveCoupons(), 2500);
}
