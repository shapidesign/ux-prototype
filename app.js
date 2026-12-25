// ---------- עזרים ----------
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ic = (n, z = 22) => `<svg class="i" aria-hidden="true" width="${z}" height="${z}" viewBox="0 0 ${ICONS[n][0]} ${ICONS[n][0]}">${ICONS[n][1]}</svg>`;
const L = s => `<bdi dir="ltr">${s}</bdi>`;
const nis = n => L((n < 0 ? '−' : '') + '₪' + Math.abs(n).toLocaleString('en-US', Number.isInteger(n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const bags = n => n === 1 ? 'שקית אחת' : n + ' שקיות';
const things = n => n === 1 ? 'פריט אחד' : n + ' פריטים';

// Code 128-B אמיתי, כך שסורק באמת קורא DN-4821
const BARS = (() => {
  const P = { 104: '211214', 36: '112313', 46: '113321', 13: '122132', 20: '221231', 24: '311222', 18: '223211', 17: '123221', 80: '111242' };
  let x = 0, r = '';
  [104, 36, 46, 13, 20, 24, 18, 17, 80].map(v => P[v]).concat('2331112').join('').split('').forEach((w, i) => { if (i % 2 === 0) r += `<rect x="${x}" width="${w}" height="1"/>`; x += +w; });
  return `<svg class="bars" viewBox="0 0 ${x} 1" preserveAspectRatio="none" shape-rendering="crispEdges" role="img" aria-label="ברקוד ${CODE}">${r}</svg>`;
})();

// ---------- מצב ----------
let S, scn, depth = -1, dir = 'f', timers = [], lastRoute = '';
const later = (f, ms) => timers.push(setTimeout(f, ms));
function reset(id) {
  scn = SCENARIOS.find(x => x.id === id) || SCENARIOS[0];
  const s = scn.set;
  S = {
    friends: [], wait: ['sephora'], split: 'bags', filter: 'all', area: 'הכל', q: '', hotel: 0, slot: 0, desk: true, pay: 'apple', scans: 0,
    tog: { day: true, near: true, close: true, ship: true }, chat: null, notice: null, just: null, shop: 0, ...s,
    bags: typeof s.bags === 'function' ? s.bags() : [], friends: (s.friends || []).slice(),
  };
  S.open = S.bags.length > 0 || ['day', 'code'].includes(scn.at);
  if (S.paid) ship();
  if (S.nobody) S.until = Date.now() + 10 * 60e3;
}
const total = b => b.items.reduce((a, [, p, q = 1]) => a + p * q, 0);
const count = b => b.items.reduce((a, [, p, q = 1]) => a + (p > 0 ? q : 0), 0);
const sumAll = (a = S.bags) => a.reduce((t, b) => t + total(b), 0);
const people = () => [ME, ...S.friends];
const owner = b => !S.friends.length ? ME : S.friends.length === 1 ? (['uniqlo', 'levis'].includes(b.id) ? S.friends[0] : ME) : people()[S.bags.indexOf(b) % people().length];
const of = p => S.bags.filter(b => owner(b) === p);
function share(p) { // דנה סופגת את עיגול האגורות, כדי שהסכום תמיד יתחבר למחיר המלא
  const f = fee(S.bags.length), one = q => Math.round(100 * (S.split === 'bags' ? f * of(q).length / (S.bags.length || 1) : f / people().length)) / 100;
  return p === ME ? Math.round(100 * (f - S.friends.reduce((a, q) => a + one(q), 0))) / 100 : one(p);
}
const pay = () => S.pay === 'apple' ? 'Apple Pay' : 'כרטיס ' + L('4411');
const find = id => S.bags.find(b => b.id === id);
function ship() {
  S.paid = true;
  S.wait = S.wait.filter(find);
  S.eta = S.late ? '22:25' : '21:40';
}
const isWait = b => S.wait.includes(b.id);
const pickT = b => { const m = 14 + S.bags.indexOf(b) * 2; return `20:${String(m).padStart(2, '0')}`; };

// ---------- ניווט ----------
const PARENT = { hello2: 'hello1', hello3: 'hello2', day: 'home', cart: 'day', receipt: 'cart', map: 'day', join: 'day', code: 'day', sum: 'day', confirm: 'sum', photos: 'track', photo: 'track', done: 'track', profile: 'home', shared: 'profile', chat: 'profile' };
let keep = false;
const go = (p, replace) => { const h = `#/${scn.id}/${p}`; if (replace) { keep = true; location.replace(h); } else location.hash = h; };
const back = to => history.state?.d > 0 && !to ? history.back() : go(to || parentOf());
const parentOf = () => { const p = route()[1]; return p === 'profile' && S.open ? 'day' : PARENT[p] || 'home'; };
const route = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
const jump = id => { depth = -1; const x = SCENARIOS.find(s => s.id === id); const h = `#/${id}/${x.at}`; reset(id); if (location.hash === h) { history.replaceState({ d: 0 }, ''); depth = 0; onRoute(); } else location.hash = h; };

function onRoute() {
  timers.forEach(clearTimeout); timers = [];
  let [id, name, param] = route();
  if (!SCENARIOS.some(x => x.id === id) || !SCREENS[name]) { id = scn?.id || 'start'; reset(id); history.replaceState(null, '', `#/${id}/${scn.at}`); [id, name, param] = route(); }
  if (!S || scn.id !== id) reset(id);
  if (history.state?.d == null) { if (!keep) depth++; history.replaceState({ d: depth }, ''); dir = 'f'; }
  else { dir = history.state.d < depth ? 'b' : 'f'; depth = history.state.d; }
  keep = false;
  if (['receipt', 'photo'].includes(name) && !find(param)) return go('day', true);
  if (name === 'confirm' && !S.bags.length) return go('day', true);
  if (name === 'code' && S.closed) return go('day', true);
  if (['track', 'photos', 'photo', 'done'].includes(name) && !S.paid) { if (!S.bags.length) return go('day', true); ship(); }
  render(true); AFTER[name]?.();
}

const SHEETS = { join: 'day', confirm: 'sum', photos: 'track', photo: 'track' };
let lastName = '';
function render(fresh) {
  const [, name, param] = route(), same = !fresh;
  const f = $$('button,a,input,summary,[tabindex]', app), at = f.indexOf(document.activeElement);
  const tops = same ? $$('.body,.tr,.row-x,.seg', app).map(e => [e.scrollTop, e.scrollLeft]) : [];
  const opens = same ? $$('details', app).map(d => d.open) : [];
  const base = SHEETS[name];
  let h;
  if (base) {
    const still = same || SHEETS[lastName] === base;
    h = `<div class="scr" inert>${SCREENS[base]()}</div><button class="scrim" data-act="back" aria-label="סגירה" tabindex="-1"${still ? ' style="animation:none"' : ''}></button>
      <section class="sheet ${still ? '' : 'up'}" role="dialog" aria-modal="true"><div class="grab"></div>${SCREENS[name](param)}</section>`;
  } else h = `<div class="scr ${same || SHEETS[lastName] === name ? '' : 'in-' + dir}">${SCREENS[name](param)}</div>`;
  app.innerHTML = h;
  if (same) {
    $$('details', app).forEach((d, i) => d.open = !!opens[i]);
    $$('.body,.tr,.row-x,.seg', app).forEach((e, i) => { if (tops[i]) [e.scrollTop, e.scrollLeft] = tops[i]; });
    if (at >= 0) $$('button,a,input,summary,[tabindex]', app)[at]?.focus({ preventScroll: true });
  }
  lastName = name;
  $$('.slide', app).forEach(slider); $$('.sheet', app).forEach(dragSheet);
  chrome(); sizes();
}

// ---------- חלקים ----------
const roundBack = (cls = '') => `<button class="round ${cls}" data-act="back" aria-label="חזרה">${ic('back', 24)}</button>`;
const roundX = `<button class="round" data-act="back" aria-label="סגירה">${ic('x', 24)}</button>`;
const demo = (act, t) => `<button class="demo" data-act="${act}">${t}</button>`;
const row = (icon, t, s, end, attr = '') => `<button class="item" ${attr}>${ic(icon)}<span class="stack grow"><span class="clip">${t}</span>${s ? `<span class="sub sm">${s}</span>` : ''}</span>${end ?? `<span class="sub">${ic('chevL')}</span>`}</button>`;
const sw = (k, on, label) => `<button class="sw" role="switch" aria-checked="${on}" data-act="${k}" aria-label="${label}"></button>`;
const bagRow = b => `<button class="card item" data-go="receipt/${b.id}">${ic('bag', 24)}<span class="stack grow"><b><bdi>${b.s}</bdi></b><span class="sub sm">${b.t} · ${things(count(b))}${b.fragile ? ' · שביר' : ''}</span></span><b class="num">${nis(total(b))}</b></button>`;
const tile = b => { const w = isWait(b); return `<button class="tile" data-go="photo/${b.id}" aria-label="${esc(b.s)}, ${w ? 'עוד בחנות' : 'נאסף ' + pickT(b)}"><span class="${w ? 'hole' : 'photo'}" style="display:${w ? 'grid' : 'block'}">${w ? ic('bag') : ''}</span>${w ? '' : `<em>${ic('check', 14)}</em>`}<b dir="ltr">${b.s}</b>${w ? 'ממתין' : pickT(b)}</button>`; };
const notice = (icon, t, s, btns = '') => `<div class="notice"><h3>${ic(icon)}<span class="grow">${t}</span></h3>${s ? `<p class="sub">${s}</p>` : ''}${btns}</div>`;
const cardOf = b => { const h = +b.t.slice(0, 2); return h < 13 ? 'בוקר' : h < 17 ? 'צהריים' : 'ערב'; };
const nextTier = () => { const n = S.bags.length; return n && n % TIER === 0 ? `השקית הבאה תעלה את המשלוח ל־${nis(fee(n + 1))}.` : ''; };

const hello = (i, icon, t, mid, cta, alt) => `
  <div class="body"><div class="between" style="min-height:44px"><span style="width:52px"></span><span style="display:flex;gap:10px" aria-label="שלב ${i} מתוך 3" role="img">${[1, 2, 3].map(k => `<i style="width:${k === i ? 40 : 14}px;height:6px;border-radius:3px;background:var(--${k <= i ? 'ink' : 'line'})"></i>`).join('')}</span><button class="link g" data-go="home">דלגי</button></div>
  <span class="round" style="width:64px;height:64px;align-self:flex-end">${ic(icon, 26)}</span><h1 class="h0">${t}</h1>${mid}</div>
  <div class="foot"><button class="btn" ${cta[1]}>${cta[0]}</button>${alt ? `<button class="link" ${alt[1]}>${alt[0]}</button>` : ''}</div>`;

const togs = [['ship', 'bag', 'השליח אסף את השקיות'], ['near', 'map', 'חנות שותפה קרובה'], ['close', 'clock', 'לפני שהחנויות נסגרות'], ['day', 'bell', 'התראות במהלך היום']];
const togList = () => `<div class="card list">${togs.map(([k, i, t]) => `<div class="item">${ic(i)}<span class="grow">${t}</span>${sw('tog:' + k, S.tog[k], t)}</div>`).join('')}</div>`;

// ---------- מסכים ----------
const SCREENS = {
  hello1: () => hello(1, 'hotel', 'איפה ישנים?', `<div class="card k rc"><span class="sub sm" style="display:flex;gap:10px;align-items:center">${ic(S.hotel ? 'star' : 'mail')} ${S.hotel ? 'מלון שמור' : 'מצאנו במייל'}</span><b style="font-size:20px">${L(HOTELS[S.hotel].n)}</b></div>`, ['כן, זה המלון', 'data-go="hello2"'], ['מלון אחר', 'data-act="hotel"']),
  hello2: () => hello(2, 'card', 'איך משלמים?', '<p class="sub" style="font-size:17px">רק בסוף היום, על משלוח אחד.</p>', ['Apple Pay', 'data-act="setpay:apple"'], ['כרטיס אחר', 'data-act="setpay:card"']),
  hello3: () => hello(3, 'bell', 'מה לעדכן?', togList() + '<p class="sub sm">הכל דלוק כברירת מחדל. אפשר לשנות בכל רגע בפרופיל.</p>', ['המשך', 'data-go="home"']),

  home: () => `<div class="home"><button class="round" style="align-self:flex-end" data-go="profile" aria-label="פרופיל והגדרות">${ic('user', 24)}</button>
    <h1 class="h1" style="margin-top:10px">שלום ${ME},</h1><p style="font-size:22px">מה קונים היום בניו יורק?</p>
    <p class="sub" style="display:flex;gap:6px;align-items:center;margin-top:10px">${ic('pin', 18)} <bdi>Midtown</bdi><span style="width:8px"></span>${ic('sun', 18)} ${L('18°')} · שמשי עד הערב</p>
    <div class="hmap">${[[82, 10], [15, 38], [87, 55], [27, 88], [75, 92]].map(([x, y]) => `<button class="dot" style="left:${x}%;top:${y}%" data-go="map" aria-label="חנות שותפה, פתיחת המפה">${ic('bag', 15)}</button>`).join('')}
    <button class="go" data-act="start">${S.open ? 'חזרה<br>ליום הקניות' : 'התחלת<br>יום קניות'}</button></div>
    <div class="card how"><b>איך זה עובד?</b><span>${ic('qr', 24)}מראים קוד</span><span>${ic('bag', 24)}משאירים שקית</span><span>${ic('hotel', 24)}מקבלים במלון</span></div></div>`,

  day: () => {
    const n = S.bags.length, j = S.just;
    return `<div class="body"><div class="between"><div class="stack"><h1 class="h2">יום קניות · ניו יורק</h1><p class="sub sm">${S.closed ? 'האיסוף נסגר ב־20:00' : 'התחיל 11:20 · אפשר להוסיף עד 20:00'}</p></div><button class="round" data-go="profile" aria-label="פרופיל והגדרות">${ic('user', 24)}</button></div>
    ${S.closed ? notice('clock', `${bags(n)} מחכות לאישור שלך`, 'הן שמורות ואטומות בחנויות. אישור עד 23:00 שולח אותן הערב. אחרי זה הן יגיעו מחר ב־10:00, באותו מחיר.') : ''}
    <button class="code dark ${S.closed ? 'off' : ''}" ${S.closed ? 'disabled' : 'data-go="code"'}><span class="sm">הקוד שלך להיום</span><strong>${L(CODE)}</strong>${BARS}<span class="sm">${S.closed ? 'הקוד נעול עד יום הקניות הבא' : 'הקשה = הצגה בקופה'}</span></button>
    ${S.notice ? `<div class="notice"><h3>${ic('bag')}<span class="grow">${S.notice[0]}</span><button class="round" data-act="unnote" aria-label="סגירה">${ic('x', 18)}</button></h3><p class="sub">${S.notice[1]}</p></div>` : ''}
    ${S.closed ? '' : `<div style="display:flex;gap:12px"><button class="btn o s" data-go="map">${ic('map')}חנויות באזור</button><button class="btn o s" data-go="join">${ic('users')}קונים יחד</button></div>`}
    <button class="cart ${n > 1 ? 'pile' : ''} ${j ? 'hit' : ''}" data-go="cart"><span class="card ${n ? 'k' : 'dash'}"><span class="round">${ic('bags', 24)}</span><span class="stack grow"><b style="font-size:17px">הסל שלי</b>
      <span class="sub sm">${n ? `${bags(n)} · ${nis(sumAll())} בקניות` : 'השקית הראשונה תופיע כאן אחרי הסריקה בקופה'}</span>${j ? `<b class="sm">נוספה עכשיו: <bdi>${j.s}</bdi> · ${nis(total(j))}</b>` : ''}${S.pending ? `<b class="sm">ועוד ${bags(S.pending)} מחכה לקליטה</b>` : ''}</span><span class="sub">${ic('chevL')}</span></span></button>
    <div class="between"><span class="sub">הערכת משלוח</span>${n ? `<b class="num" style="font-size:17px">${nis(fee(n))}</b>` : `<span class="sub">${nis(BASE)} עד ${TIER} שקיות</span>`}</div>
    ${S.pending ? demo('online', 'הדגמה: הקליטה חזרה') : ''}</div>
    <div class="foot">${S.closed ? '<button class="btn" data-go="sum">לקבלה ולשליחה</button>' : `<div class="slide" aria-disabled="${!n}"><span>${n ? 'החליקי לסיום היום ושליחה' : 'אפשר לסיים אחרי השקית הראשונה'}</span><button role="slider" aria-label="סיום היום ושליחה. חץ ימינה כדי להחליק" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" ${n ? '' : 'disabled'}>${ic('back', 24)}</button></div>${n ? '<p class="sub sm c">החלקה ולא לחיצה, כדי שלא יקרה בטעות</p>' : ''}`}</div>`;
  },

  cart: () => {
    const n = S.bags.length, big = n > TIER;
    if (!n && !S.pending) return `<div class="body">${roundBack()}<h1 class="h1">הסל עוד ריק</h1><p class="sub">מראים את הקוד בקופה, משאירים את השקית בחנות, והיא מופיעה כאן.</p></div><div class="foot"><button class="btn" data-go="code">להצגת הקוד</button><button class="link" data-go="map">חנויות שותפות באזור</button></div>`;
    return `<div class="body">${roundBack()}<div class="stick"><h1 class="h1">כל הסל</h1><p class="sub">${bags(n)} · ${nis(sumAll())} בקניות</p>${n > 12 ? `<input class="field" style="margin-top:12px" type="search" id="q" placeholder="חיפוש חנות" aria-label="חיפוש חנות" value="${esc(S.q)}">` : ''}</div>
    ${S.pending ? `<div class="card dash item">${ic('bag', 24)}<span class="stack grow"><b>שקית מחכה לקליטה</b><span class="sub sm">נסרקה בקופה. הפרטים יופיעו לבד.</span></span></div>` : ''}
    <div class="col" id="list">${cartList(big)}</div>
    <div class="box col" style="gap:4px"><b style="font-size:17px">הערכת משלוח: ${nis(fee(n))}</b><p class="sub sm">${n < TIER ? `משלוח אחד לכל השקיות, לא לפי חנות. עד ${TIER} שקיות באותו מחיר.` : `${TIER} שקיות ראשונות ב־${nis(BASE)}, וכל ${TIER} נוספות ב־${nis(STEP)}. ${nextTier()}`}</p></div>
    <p class="sub sm c">שקית לא נכונה? פותחים אותה ומסירים, עד שהשליח אוסף.</p></div>`;
  },

  receipt: id => {
    const b = find(id), i = S.bags.indexOf(b), cut = b.items.length > 8, all = S.full === id, items = cut && !all ? b.items.slice(0, 5) : b.items;
    const sum = `<div class="line" style="font-size:18px;font-weight:700"><span>סה״כ</span><span class="num">${nis(total(b))}</span></div>`;
    return `<div class="body">${roundBack()}<div><h1 class="h1">קבלה · <bdi>${b.s}</bdi></h1><p class="sub">18.12 · ${b.t} · שקית ${i + 1} מתוך ${S.bags.length}</p></div>
    <div class="card k rc">${items.map(([t, p, q = 1]) => `<div class="line"><span>${t}${q > 1 ? ` <span class="tag num">${L('×' + q)}</span>` : ''}</span><span class="num">${nis(p * q)}</span></div>`).join('')}
      ${cut ? `<button class="more" data-act="full:${id}">${all ? 'להציג פחות' : `עוד ${b.items.length - 5} שורות`}</button>` : ''}
      <div class="dashline"></div>${cut ? `<div class="line"><span>${things(count(b))}</span></div>` : sum}
      <div class="line sm"><span class="sub">קוד היום</span><b>${L(CODE)}</b></div><div class="line sm"><span class="sub">מספר קבלה</span>${L(b.id.slice(0, 2).toUpperCase() + '-' + (77310 + i))}</div></div>
    <div class="col"><div class="photo" style="height:160px" role="img" aria-label="צילום הקבלה"></div><p class="sub sm c">הקבלה המקורית מהקופה</p></div>
    <div class="box" style="display:flex;gap:14px;align-items:center">${ic('lock')}<span class="stack">${!S.paid || isWait(b) ? `<span>השקית אטומה ומחכה לאיסוף</span><span class="sub sm">השליח אוסף מ־<bdi>${b.s}</bdi> בערב</span>` : `<span>השקית אטומה אצל השליח</span><span class="sub sm">נאספה ב־${pickT(b)}</span>`}</span></div>
    ${S.paid ? '' : `<button class="link g" data-act="remove:${id}">הסרת השקית מהמשלוח</button>`}</div>
    ${cut ? `<div class="foot edge">${sum}</div>` : ''}`;
  },

  map: () => { const s = SHOPS[S.shop]; return `<div class="map"><div class="in">${SHOPS.map((x, i) => `<button class="pin ${i === S.shop ? 'L' : 'p'}" style="left:${x[3]}%;top:${x[4]}%" data-act="shop:${i}" aria-label="${esc(x[0])}">${ic('bag', 17)}</button>`).join('')}
    <span class="pin" style="left:50%;top:92%"><i style="width:14px;height:14px;border-radius:50%;background:var(--ink);box-shadow:0 0 0 4px #fff"></i></span></div><button class="round w" style="position:absolute;right:20px;top:calc(env(safe-area-inset-top) + 50px)" data-act="back" aria-label="חזרה">${ic('back', 24)}</button></div>
    <div class="over"><h1 class="h2">חנויות שותפות באזור</h1><div class="col tr" style="max-height:204px">${SHOPS.map((x, i) => `<button class="card item ${i === S.shop ? 'k' : ''}" style="flex:none;${i === S.shop ? 'background:var(--fill)' : ''}" data-act="shop:${i}" aria-pressed="${i === S.shop}"><span class="stack grow"><b><bdi>${x[0]}</bdi></b><span class="sub sm">${x[1]} · פתוח עד ${x[2]}</span></span></button>`).join('')}</div>
    <a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s[0] + ' Midtown New York')}">${ic('nav')}<span>ניווט ל־<bdi>${s[0]}</bdi></span></a></div>`; },

  join: () => `<div class="body"><div class="between"><h1 class="h1">קונים יחד</h1>${roundX}</div><p class="sub">השקיות של כולן יגיעו במשלוח אחד, וכל אחת תראה מה שלה.</p>
    <img src="assets/qr-join.svg" width="160" height="160" alt="קוד QR להצטרפות" style="align-self:center;border:1.5px solid var(--line);border-radius:14px"><b class="c" style="font-size:18px">${L(CODE)}</b>
    ${S.friends.length ? `<p class="c">ביום הזה: ${people().join(', ')}</p>` : ''}
    <button class="btn" data-act="invite" ${S.inviting ? 'disabled' : ''}>${ic('chat')}${S.inviting ? 'ההזמנה נשלחה, מחכים לתשובה' : 'שליחת הזמנה בוואטסאפ'}</button>
    <label class="b" for="fcode">יש לך קוד של חברה?</label><form style="display:flex;gap:10px" data-form="join"><input class="field" id="fcode" autocomplete="off" autocapitalize="characters" placeholder="למשל MK-3307"><button class="btn o s" style="width:auto;min-height:52px">הצטרפות</button></form>
    ${S.joinErr ? `<p role="alert" class="sm b" style="display:flex;gap:8px">${ic('alert', 20)}${S.joinErr}</p>` : ''}</div>`,

  code: () => `<div style="display:flex;justify-content:space-between;padding:6px 24px 0;flex:none"><button class="round ${S.bright ? 'k' : 'on'} w" style="${S.bright ? 'background:var(--ink)' : ''}" data-act="bright" aria-pressed="${!!S.bright}" aria-label="בהירות מלאה">${ic('sun', 24)}</button>${roundX}</div>
    <div class="till ${S.noscan ? 'big' : ''}">${S.offline ? `<p class="box" style="display:flex;gap:12px;width:100%;padding:12px 16px">${ic('info')}<span>אין קליטה, והקוד עובד גם ככה.</span></p>` : ''}
    <span class="sub">${S.noscan ? 'אפשר להקליד את הקוד בקופה' : 'הקוד שלך להיום'}</span>${BARS}<strong>${L(CODE)}</strong>
    ${S.noscan ? `<p class="c sub">הסורק מתקשה? מעלים בהירות,<br>או מבקשים להקליד את האותיות והמספרים.</p>` : `<span class="wait">${S.offline ? 'אחרי הסריקה אפשר ללכת' : 'ממתין לסריקה'}</span>`}
    ${demo('scan', 'הדגמה: הקופאי ' + (S.noscan ? 'הקליד' : 'סרק'))}
    ${S.ok ? `<div class="ok" role="status"><i>${ic('check', 72)}</i><h2 class="h1">השקית נוספה</h2><p class="sub"><bdi>${S.ok.s}</bdi> · ${things(count(S.ok))} · ${nis(total(S.ok))}</p></div>` : ''}</div>
    <div class="foot" style="gap:0"><p class="sub c" style="display:flex;justify-content:center;gap:8px">${ic('info', 20)}החנות לא מכירה את השירות?</p><button class="link g" data-go="map">חנויות שותפות באזור</button></div>`,

  sum: () => {
    const n = S.bags.length, multi = S.friends.length > 0, fold = S.friends.length > 1 || n > 10;
    if (!n) return `<div class="body">${roundBack()}<h1 class="h1">עוד אין מה לשלוח</h1><p class="sub">הקבלה של היום תיווצר מהשקית הראשונה.</p></div>`;
    const f = S.filter, who = f === 'all' ? people() : [f];
    const lines = a => a.map(b => `<div class="line"><span><bdi>${b.s}</bdi></span><span class="num">${nis(total(b))}</span></div>`).join('');
    const part = p => { const a = of(p); if (!a.length) return ''; const t = multi ? `${p} · ${bags(a.length)}` : bags(a.length);
      if (fold && multi && f === 'all') return `<details><summary><b class="grow">${t}</b><span class="num">${nis(sumAll(a))}</span><span class="sub">${ic('chevL', 18)}</span></summary><div class="col" style="padding:4px 0 8px">${lines(a)}</div></details>`;
      return `<div class="col"><b>${t}</b>${fold && a.length > 8 ? `${lines(a.slice(0, 5))}<details><summary class="b" style="text-decoration:underline;text-underline-offset:4px">עוד ${a.length - 5} שקיות<span class="sub">${ic('chevL', 18)}</span></summary><div class="col">${lines(a.slice(5))}</div></details>` : lines(a)}</div>`; };
    return `<div class="body"><button class="btn o s" style="width:auto;align-self:flex-start;padding:0 20px 0 26px" data-act="${S.paid ? 'back' : 'today'}">${ic('back')}${S.paid ? 'חזרה' : 'חזרה לקניות'}</button>
    <div><h1 class="h1">הקבלה של היום</h1><p class="sub">${bags(n)} · 18.12 · ${L(CODE)}</p></div>
    ${multi ? `<div class="seg" role="group" aria-label="סינון לפי חברה">${['all', ...people()].map(p => `<button data-act="filter:${p}" aria-pressed="${p === f}">${p === 'all' ? 'הכל' : p}</button>`).join('')}</div>` : ''}
    <div class="card k rc">${who.map(part).filter(Boolean).join('<div class="dashline"></div>')}<div class="dashline"></div>
      <div class="line" style="font-size:17px;font-weight:700"><span>${f === 'all' ? 'משלוח אחד למלון' : `החלק של ${f} במשלוח`}</span><span class="num">${nis(f === 'all' ? fee(n) : share(f))}</span></div>
      <p class="sub sm">${f !== 'all' ? `${of(f).length} מתוך ${n} שקיות` : !multi ? 'הקניות כבר שולמו בחנויות. כאן משלמים רק על המשלוח.' : S.friends.length === 1 ? `חלוקה ${S.split === 'bags' ? 'לפי שקיות' : 'שווה'}: ${people().map(p => `${p} ${nis(share(p))}`).join(' · ')}` : `חלוקה ${S.split === 'bags' ? 'לפי שקיות' : 'שווה'}. הקשה על שם מראה את החלק שלה.`}</p></div></div>
    ${S.paid ? '' : `<div class="foot edge"><button class="btn" data-go="confirm"><span>אישור ותשלום · ${nis(fee(n))}</span></button></div>`}`;
  },

  confirm: () => {
    const f = nis(fee(S.bags.length)), fd = S.friendDecline;
    return `<div class="body"><h1 class="h1">רגע לפני ששולחים</h1>
    <div class="col"><span class="lbl">לאן?</span><div class="card k item">${ic('hotel')}<span class="stack grow"><b class="clip">${L(HOTELS[S.hotel].n)}</b><span class="sub sm">${S.hotel ? 'מלון שמור' : 'המלון שלך בטיול הזה'}</span></span><button class="link" style="padding:0 4px" data-act="hotel">שינוי</button></div>
      ${S.hotel ? notice('alert', 'המלון הזה במילאנו', 'השקיות נמצאות בניו יורק, ולכן אי אפשר לשלוח לשם. בחרי מלון בניו יורק.') : ''}</div>
    <div class="col"><span class="lbl">מתי?</span><div class="slots">${SLOTS.map((s, i) => `<button class="chip" data-act="slot:${i}" aria-pressed="${i === S.slot}">${L(s)}</button>`).join('')}</div></div>
    <div class="box fill" style="display:flex;align-items:center;gap:10px;padding:8px 18px"><span class="stack grow"><span>להשאיר בקבלה של המלון</span><span class="sub sm">${S.desk ? 'אין צורך להיות בחדר' : 'השליח יתקשר ויחכה 10 דקות בלובי'}</span></span>${sw('desk', S.desk, 'להשאיר בקבלה של המלון')}</div>
    ${fd ? notice('alert', `הכרטיס של ${fd} נדחה`, `המשלוח יוצא בכל מקרה. החלק שלה, ${nis(share(fd))}, יתווסף אלייך ונשלח לה בקשה להחזיר.`, `<button class="link start" data-act="remind">${S.reminded ? 'התזכורת נשלחה' : `לשלוח ל${fd} תזכורת עכשיו`}</button>`) : ''}
    ${S.failed ? `<div role="alert">${notice('alert', 'התשלום לא עבר', 'Apple Pay דחה את החיוב. לא חויבת, והשקיות שמורות עד 23:00.')}</div>`
      : `<div class="box col fill"><div class="between"><span style="display:flex;gap:10px">${ic('card')}${S.friends.length ? 'תשלום אחד לכולן' : 'תשלום'} · ${pay()}</span><b class="num" style="font-size:18px">${f}</b></div>${S.friends.length && !fd ? `<p class="sub sm">החלק של ${S.friends.length === 1 ? `${S.friends[0]} (${nis(share(S.friends[0]))})` : 'כל חברה'} יורד אוטומטית מהכרטיס שלה. אף אחת לא מחכה לשנייה.</p>` : ''}</div>`}</div>
    <div class="foot">${S.failed ? `<button class="btn" data-act="paycard"><span>לשלם ${f} בכרטיס ${L('4411')}</span></button><button class="link" data-act="pay">לנסות שוב ב־Apple Pay</button>`
      : `<button class="btn" data-act="pay" ${S.busy || S.hotel ? 'disabled' : ''}>${S.busy ? 'רגע, מאשרים' : 'תשלום ושליחה'}</button><button class="link" data-act="today">חזרה לקניות</button>`}</div>`;
  },

  track: () => {
    const n = S.bags.length, w = S.bags.filter(isWait), got = n - w.length, many = n > 5, order = many ? [...w, ...S.bags.filter(b => !isWait(b)).reverse()] : [...S.bags.filter(b => !isWait(b)), ...w];
    const t = S.moved ? 'נדחה למחר' : S.nobody ? 'השליח למטה' : S.late ? 'בדרך, קצת באיחור' : 'בדרך למלון';
    const eta = S.moved ? `מחר, ${L('10:00–12:00')}, בלי תוספת` : S.nobody ? 'הקבלה במלון סגורה כרגע' : S.late ? `הגעה משוערת <s>21:40</s> <b style="color:var(--ink)">22:25</b>` : `הגעה משוערת ${S.eta}`;
    const act = S.moved ? '<button class="btn o s" data-act="unmove">ביטול הדחייה</button>'
      : S.nobody ? notice('clock', `<bdi>ז׳ואאו</bdi> מחכה עוד <span class="num" id="cd">${left()}</span>`, 'לא תספיקי? השקיות חוזרות איתו ומגיעות מחר, בלי תוספת.', `<div class="two"><button class="btn s" data-act="down">אני יורדת</button><button class="btn o s" data-act="move">לדחות למחר</button></div>`)
      : S.late && !S.okLate ? notice('alert', 'פקק ב־<bdi>5th Ave</bdi>', 'השקיות אצל השליח ואטומות. מאוחר מדי? אפשר לקבל אותן מחר, בלי תוספת.', `<div class="two"><button class="btn s" data-act="oklate">אני מחכה</button><button class="btn o s" data-act="move">לדחות למחר</button></div>`) : '';
    return `${mapTrack(many, act)}<div class="over tr" style="max-height:${act ? 66 : 62}%"><div class="stack"><h1 class="h1">${t}</h1><p class="sub">${eta}</p></div>
    <ol class="steps"><li class="y">נאסף</li><li class="y">נאטם</li><li class="${S.nobody ? 'y' : 'n'}">בדרך</li><li class="${S.nobody && !S.moved ? 'n' : ''}">נמסר</li></ol>${act}
    <div><div class="between"><b class="sm" style="font-size:15px">${w.length ? `נאספו ${got} מתוך ${n}` : 'כל השקיות נאספו'}</b>${many ? `<button class="link" style="padding:0 2px;font-weight:700" data-act="photos:הכל">הכל</button>` : ''}</div>
      <div class="${many ? 'row-x' : 'row-5'}">${order.map(tile).join('')}</div></div>
    <div style="display:flex;gap:12px;align-items:center"><span class="av">${ic('user')}</span><span class="stack grow"><b class="sm" style="font-size:15px">ז׳ואאו · שליח מזוהה</b><span class="sub sm">קוד מסירה: ${L(CODE)}</span></span><button class="round w" data-act="call" aria-label="שיחה לז׳ואאו">${ic('phone')}</button></div>
    <button class="btn o s" data-go="sum">${ic('receipt')}צפייה בקבלה</button></div>`;
  },

  photos: () => { const areas = ['הכל', ...new Set(S.bags.map(b => b.area))], a = S.bags.filter(b => S.area === 'הכל' || b.area === S.area), w = a.filter(isWait), g = a.filter(b => !isWait(b));
    return `<div class="body"><div class="between"><h1 class="h2">תמונות מהאיסוף</h1>${roundX}</div>
    <div class="seg" role="group" aria-label="סינון לפי אזור">${areas.map(x => `<button data-act="area:${x}" aria-pressed="${x === S.area}"><bdi>${x}</bdi></button>`).join('')}</div>
    ${w.length ? `<h2 class="lbl">עוד בחנות · ${w.length}</h2><div class="grid">${w.map(tile).join('')}</div>` : ''}${g.length ? `<h2 class="lbl">נאספו · ${g.length}</h2><div class="grid">${g.map(tile).join('')}</div>` : ''}</div>`; },

  photo: id => { const b = find(id), i = S.bags.indexOf(b), n = S.bags.length, w = isWait(b), at = k => S.bags[(i + k + n) % n].id;
    return `<div class="body"><div class="between"><div class="stack"><h1 class="h2"><bdi>${b.s}</bdi></h1><p class="sub sm">${w ? 'עוד בחנות. השליח בדרך לשם.' : `נאסף ${pickT(b)} · אטום`}${b.fragile ? ' · שביר' : ''}</p></div>${roundX}</div>
    ${w ? `<div class="card dash c" style="height:240px;display:grid;place-content:center;justify-items:center;gap:10px;flex:none">${ic('bag', 40)}<span>התמונה תופיע כאן ברגע האיסוף</span></div>` : `<div class="photo" style="height:240px;flex:none" role="img" aria-label="השקית מ־${esc(b.s)} לפני האטימה"></div>`}
    <div class="between"><button class="round" data-act="ph:${at(-1)}" aria-label="השקית הקודמת">${ic('back', 24)}</button><span class="sub num">${i + 1} מתוך ${n}</span><button class="round" data-act="ph:${at(1)}" aria-label="השקית הבאה">${ic('chevL', 24)}</button></div>
    <button class="btn o s" data-go="receipt/${b.id}">${ic('receipt')}לקבלה מהחנות</button></div>`; },

  done: () => { const n = S.bags.length, m = S.missing && find(S.missing);
    return `<div class="map" style="min-height:150px;flex:0 1 230px"><div class="in"><span class="pin L" style="left:50%;top:55%">${ic('hotel')}</span></div></div>
    <div class="over tr" style="flex:1 1 auto;min-height:0"><div><h1 class="h1" style="display:flex;gap:12px;align-items:center"><span class="round k">${ic(m ? 'bags' : 'check', 24)}</span>${m ? `הגיעו ${n - 1} מתוך ${n}` : 'נמסר'}</h1><p class="sub" style="margin-top:6px">21:38 · ${S.desk ? 'בקבלה של המלון' : 'נמסר לידיים'}${m ? '' : ` · ${bags(n)}`}</p></div>
    ${m ? notice('bag', `השקית מ־<bdi>${m.s}</bdi> תגיע מחר ב־10:00`, 'החנות נסגרה לפני שהשליח הגיע. השקית שמורה שם, אטומה, והמשלוח שלה בלי תוספת.') : ''}
    <div class="col"><div class="photo" style="height:${m ? 120 : 180}px" role="img" aria-label="צילום המסירה"></div><p class="sub sm c">צילום במסירה · 21:38</p></div>
    <button class="btn" data-act="thanks">${m ? 'בסדר, נתראה מחר' : 'הכל הגיע, תודה'}</button>
    <div class="c"><p class="sub" style="display:flex;justify-content:center;gap:8px">${ic('alert', 20)}${m ? 'זה לא מסתדר לך?' : 'חסר משהו או נפגע?'}</p><button class="link" data-go="chat">${m ? 'לדבר איתנו' : 'דיווח על בעיה'}</button></div>
    <button class="btn o s" data-go="sum">${ic('receipt')}צפייה בקבלה</button></div>`; },

  profile: () => `<div class="body"><div class="between">${'<span></span>'}${roundX}</div><div style="display:flex;gap:14px;align-items:center"><span class="av" style="width:72px;height:72px;font-size:26px">ד</span><div><h1 class="h1">דנה כהן</h1><p class="sub">3 טיולים · 14 שקיות שלא סחבת</p></div></div>
    <div class="col"><h2 class="lbl">מלונות מועדפים</h2><div class="card list">${HOTELS.map((h, i) => row(i ? 'star' : 'hotel', L(h.n), h.s, i === S.hotel ? '<span class="sub sm">פעיל</span>' : '', `data-act="sethotel:${i}"`)).join('')}${row('plus', 'הוספת מלון', '', null, 'data-act="nope"')}</div></div>
    <div class="col"><h2 class="lbl">משלוח משותף</h2><div class="card list">${row('users', S.friends.length ? `${ME}, ${S.friends[0]}${S.friends.length > 1 ? ` ועוד ${S.friends.length - 1}` : ''}` : 'רק את, בינתיים', S.friends.length ? (S.split === 'bags' ? 'חלוקה לפי כמות שקיות' : 'חלוקה שווה') : 'אפשר להזמין חברות', null, 'data-go="shared"')}</div></div>
    <div class="col"><h2 class="lbl">אמצעי תשלום</h2><div class="card list">${row('card', 'Apple Pay', S.pay === 'apple' ? 'ראשי' : '', '', 'data-act="usepay:apple"')}${row('card', 'כרטיס אשראי', `מסתיים ב־4411${S.pay === 'card' ? ' · ראשי' : ''}`, '', 'data-act="usepay:card"')}</div></div>
    <div class="col"><h2 class="lbl">התראות</h2>${togList()}</div>
    <div class="col"><h2 class="lbl">עזרה</h2><div class="card list">${row('help', 'איך זה עובד', '3 צעדים קצרים', null, 'data-go="hello1"')}${row('chat', 'צ׳אט תמיכה', 'בוט + נציג אנושי', null, 'data-go="chat"')}</div></div>
    <button class="btn o s" data-act="nope">${ic('out')}התנתקות</button></div>`,

  shared: () => `<div class="body">${roundBack()}<div><h1 class="h1">משלוח משותף</h1><p class="sub">משלוח אחד, כל אחת משלמת על החלק שלה.</p></div>
    <div class="list">${people().map(p => `<div class="item" style="padding:10px 0"><span class="av">${p[0]}</span><span class="stack grow"><b>${p}${p === ME ? ' (את)' : ''}</b><span class="sub sm">${bags(of(p).length)}</span></span><b class="num">${nis(share(p))}</b></div>`).join('')}</div>
    ${S.friends.length ? `<div class="col"><span class="lbl">איך מחלקים את ${nis(fee(S.bags.length))}?</span><div class="seg">${[['bags', 'לפי כמות שקיות'], ['even', 'שווה בשווה']].map(([k, t]) => `<button data-act="split:${k}" aria-pressed="${S.split === k}">${t}</button>`).join('')}</div></div>` : ''}
    <button class="btn o" data-go="join">${ic('plus')}הזמנת חברה</button></div>`,

  chat: () => { S.chat ||= [['b', S.missing && find(S.missing) ? `היי דנה, אני רואה שהשקית מ־${find(S.missing).s} לא הגיעה. היא שמורה בחנות ותגיע מחר ב־10:00. מה יעזור?` : 'היי דנה, איך אפשר לעזור?']];
    const chips = S.missing ? ['לשנות את השעה', 'אני טסה לפני כן', 'משהו אחר'] : ['שקית חסרה', 'משהו נפגע', 'משהו אחר'];
    return `<div style="display:flex;gap:10px;align-items:center;padding:6px 16px 10px;border-bottom:1.5px solid var(--fill);flex:none">${roundBack()}<span class="round k">${ic('bot', 24)}</span><span class="stack grow"><b class="clip">עוזר משלוחים</b><span class="sub sm">עונה מיד</span></span><button class="chip k" data-act="human">לנציג אנושי</button></div>
    <div class="body" style="gap:10px;padding-top:16px" aria-live="polite">${S.chat.map(([w, t]) => t === '#' ? '<div class="msg me pic photo" role="img" aria-label="תמונה ששלחת"></div>' : `<p class="msg ${w === 'm' ? 'me' : ''}">${esc(t)}</p>`).join('')}${S.chat.length < 2 ? `<div class="chips">${chips.map(c => `<button class="chip k" data-act="say:${c}">${c}</button>`).join('')}</div>` : ''}</div>
    <form class="foot edge" style="flex-direction:row;align-items:center;padding-inline:16px" data-form="chat"><button type="button" class="round" data-act="pic" aria-label="צירוף תמונה">${ic('camera', 24)}</button><input class="field" style="border-radius:26px" id="msg" autocomplete="off" placeholder="כתבי מה קרה" aria-label="הודעה"><button class="round k" aria-label="שליחה">${ic('send', 22)}</button></form>`; },
};

function cartList(big) {
  const q = S.q.trim().toLowerCase(), a = S.bags.slice().reverse().filter(b => b.s.toLowerCase().includes(q));
  if (!a.length && q) return `<p class="sub c">אין בסל חנות בשם ״${esc(S.q)}״. הסריקה נרשמת לפי שם החנות באנגלית.</p>`;
  if (!big || q) return a.map(bagRow).join('');
  return ['ערב', 'צהריים', 'בוקר'].map(g => { const x = a.filter(b => cardOf(b) === g); return x.length ? `<h2 class="lbl between" style="margin-top:8px"><span>${g} · ${x.length}</span><span class="num">${nis(sumAll(x))}</span></h2>${x.map(bagRow).join('')}` : ''; }).join('');
}

function mapTrack(many, tight) {
  const hotel = [80, 90], truck = [62, 66];
  const at = S.nobody ? [71, 78] : truck;
  let pins, solid, dash = [];
  if (many) {
    const ar = { SoHo: [16, 82], '5th Ave': [38, 42], Midtown: [82, 34] };
    pins = Object.entries(ar).map(([k, [x, y]]) => { const a = S.bags.filter(b => b.area === k), w = a.filter(isWait).length; if (!a.length) return ''; if (w) dash.push([x, y]);
      return `<button class="pin cl ${w ? 'w' : ''}" style="left:${x}%;top:${y}%" data-act="photos:${k}" aria-label="${k}: נאספו ${a.length - w} מתוך ${a.length}">${w ? `<small dir="ltr">${a.length - w}/${a.length}</small>` : a.length}</button>`; }).join('');
    solid = [ar.SoHo, ar['5th Ave'], at, hotel];
  } else {
    const spots = [[43, 52], [27, 78], [18, 36], [80, 40], [46, 94]];
    const g = S.bags.map((b, i) => [b, spots[i]]);
    pins = g.map(([b, [x, y]]) => `<button class="pin ${isWait(b) ? 'w' : ''}" style="left:${x}%;top:${y}%" data-go="photo/${b.id}" aria-label="${esc(b.s)}, ${isWait(b) ? 'עוד בחנות' : 'נאסף'}">${ic(isWait(b) ? 'bag' : 'check', 18)}</button>`).join('');
    const pos = Object.fromEntries(g.map(([b, p]) => [b.id, p]));
    solid = [...['zara', 'levis', 'uniqlo', 'mango', 'sephora', ...S.bags.map(b => b.id)].filter((x, i, a) => a.indexOf(x) === i && pos[x] && !S.wait.includes(x)).map(x => pos[x]), at, hotel];
    dash = g.filter(([b]) => isWait(b)).map(([, p]) => p);
  }
  const ln = (p, d) => `<polyline points="${p.map(x => x.join()).join(' ')}" fill="none" stroke="#1c1c1c" stroke-width="3.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" ${d ? 'stroke-dasharray="5 6"' : ''}/>`;
  return `<div class="map"${tight ? ' style="min-height:236px"' : ''}><div class="in"><svg class="route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${ln(solid)}${dash.map(p => ln([at, p], 1)).join('')}</svg>
    <div class="legend"><span><i></i>נאסף</span>${S.wait.length ? '<span><i class="d"></i>עוד בחנות</span>' : ''}</div>${pins}
    <span class="pin L" style="left:${at[0]}%;top:${at[1]}%">${ic('truck')}</span><span class="pin L" style="left:${hotel[0]}%;top:${hotel[1]}%">${ic('hotel')}</span></div>
    ${S.moved ? '' : `<span style="position:absolute;right:16px;top:calc(env(safe-area-inset-top) + 46px)">${demo('tick', S.wait.length ? 'הדגמה: נאסף הכל' : 'הדגמה: נמסר')}</span>`}</div>`;
}
const left = () => { const s = Math.max(0, Math.round((S.until - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// ---------- אחרי הצגה ----------
const AFTER = {
  day() {
    if (!S.just) return;
    const b = S.just, from = $('.code', app), to = $('.cart', app);
    if (from && to && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      const o = app.getBoundingClientRect(), a = from.getBoundingClientRect(), z = to.getBoundingClientRect(), el = document.createElement('div');
      el.className = 'fly'; el.innerHTML = `${BARS}<bdi>${b.s}</bdi>`;
      Object.assign(el.style, { left: a.left - o.left + 'px', top: a.top - o.top + 'px', width: a.width + 'px', height: a.height + 'px' });
      app.append(el); from.style.visibility = 'hidden';
      el.animate([{ transform: 'none' }, { transform: 'scale(.5)', offset: .45 }, { transform: `translateY(${z.top + z.height / 2 - a.top - a.height / 2}px) scale(.18)`, opacity: .4 }], { duration: 620, easing: 'cubic-bezier(.5,0,.2,1)' })
        .finished.then(() => { el.remove(); from.style.visibility = ''; }).catch(() => {});
    }
    later(() => { S.just = null; render(); }, 2800);
  },
  code() { if (!S.noscan && !S.offline) later(() => { S.noscan = true; render(); }, 10000); },
  track() { if (S.nobody && !S.moved) { const t = () => { const e = $('#cd'); if (e) { e.textContent = left(); later(t, 1000); } }; later(t, 1000); } },
};

function addBag() {
  const b = { ...[...MAIN, ...EXTRA].find(x => !find(x.id)) };
  if (!b.id) return null;
  const last = S.bags.at(-1)?.t || '11:30';
  if (b.t <= last) { const m = +last.slice(0, 2) * 60 + +last.slice(3) + 6; b.t = m > 1195 ? '19:55' : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; }
  S.bags.push(b);
  const n = S.bags.length;
  S.notice = n === 4 ? ['שקית רביעית!', `חסכת כבר 2 חזרות למלון. המשלוח עדיין ${nis(fee(n))}.`] : n % TIER === 0 ? [`${n} שקיות במשלוח`, nextTier()] : null;
  return b;
}
let tt;
function toast(t, undo) {
  const e = $('#toast'); clearTimeout(tt); toast.undo = undo;
  e.innerHTML = `<span>${t}</span>${undo ? '<button data-act="undo">ביטול</button>' : ''}`; e.className = 'on dark';
  tt = setTimeout(() => e.className = '', undo ? 6000 : 3200);
}
function say(t) {
  S.chat.push(['m', t]); render(); bottom();
  const r = { 'שקית חסרה': 'מצטערים. בדקתי: כל שקית נסרקת באיסוף ובמסירה. מאיזו חנות היא?', 'משהו נפגע': 'אוי, מצטערים. צלמי לי את מה שנפגע. את התמונה מלפני האטימה כבר יש לי.', '#': 'קיבלתי. השקית מבוטחת עד ₪2,000. פתחתי בקשת פיצוי, תשובה תוך 24 שעות.', 'לשנות את השעה': 'אפשר מחר בין 10:00 ל־22:00. איזו שעה נוחה?', 'אני טסה לפני כן': 'מתי את יוצאת מהמלון? אם צריך, נביא את השקית לשדה התעופה, בלי תוספת.' }[t] || 'הבנתי. אני מעביר את זה לנציגה עם כל הפרטים, כדי שלא תצטרכי להסביר שוב.';
  later(() => { S.chat.push(['b', r]); render(); bottom(); }, 700);
}
const bottom = () => { const b = $('.scr .body', app); b.scrollTop = b.scrollHeight; };

// ---------- פעולות ----------
const ACT = {
  back: () => back(), today: () => go('day'),
  panel: () => { const o = $('#panel').classList.toggle('open'); $('#phone').inert = o; (o ? $('#panel-x') : $('#whatif')).focus(); },
  start: () => { if (!S.open) { S.open = true; S.bags = []; } go('day'); },
  hotel: () => { S.hotel ^= 1; render(); }, sethotel: i => { S.hotel = +i; render(); toast('המלון הפעיל עודכן'); },
  setpay: p => { S.pay = p; go('hello3'); }, usepay: p => { S.pay = p; render(); },
  tog: k => { S.tog[k] = !S.tog[k]; render(); }, desk: () => { S.desk = !S.desk; render(); }, slot: i => { S.slot = +i; render(); },
  unnote: () => { S.notice = null; render(); }, full: id => { S.full = S.full === id ? null : id; render(); },
  filter: p => { S.filter = p; render(); }, split: k => { S.split = k; render(); }, area: a => { S.area = a; render(); $('.sheet .body').scrollTop = 0; },
  photos: a => { S.area = a; go('photos'); }, ph: id => go('photo/' + id, true), shop: i => { S.shop = +i; render(); },
  bright: () => { S.bright = !S.bright; render(); },
  remove: id => { const i = S.bags.findIndex(b => b.id === id), b = S.bags[i]; S.bags.splice(i, 1); back('cart'); toast(`<bdi>${b.s}</bdi> הוסרה מהמשלוח`, () => { S.bags.splice(i, 0, b); render(); }); },
  undo: () => { $('#toast').className = ''; toast.undo?.(); },
  scan: () => {
    if (S.ok) return;
    if (S.offline) { S.pending = (S.pending || 0) + 1; back('day'); return toast('אפשר ללכת. השקית תופיע כשתחזור הקליטה.'); }
    const b = addBag(); if (!b) return toast('נגמרו החנויות לדוגמה');
    timers.forEach(clearTimeout); navigator.vibrate?.(60); S.ok = b; render();
    later(() => { S.ok = null; S.noscan = false; S.just = b; back(); }, 1000);
  },
  online: () => { S.offline = false; let b; while (S.pending) { b = addBag() || b; S.pending--; } S.just = b; render(); AFTER.day(); },
  invite: () => { S.inviting = true; render(); later(() => { S.inviting = false; const f = ['מיכל', 'רוני', 'נועה', 'אלמוג', 'יולי'].find(x => !S.friends.includes(x)); if (f) S.friends.push(f); render(); toast(f ? `${f} הצטרפה ליום הקניות` : 'כל החברות כבר כאן'); }, 1600); },
  remind: () => { S.reminded = true; render(); },
  pay: () => { S.failed = false; S.busy = true; render(); later(() => { S.busy = false; if (S.decline && S.pay === 'apple') { S.failed = true; render(); $('.sheet [role=alert]')?.scrollIntoView({ block: 'nearest' }); } else { ship(); go('track'); } }, 900); },
  paycard: () => { S.pay = 'card'; ACT.pay(); },
  oklate: () => { S.okLate = true; render(); }, move: () => { S.moved = true; render(); }, unmove: () => { S.moved = false; render(); AFTER.track(); },
  down: () => { S.desk = false; toast('אמרנו לז׳ואאו שאת בדרך'); go('done'); },
  tick: () => { if (S.wait.length) { S.wait = []; render(); } else go('done'); },
  thanks: () => { const n = S.bags.length; reset('start'); S.done = true; toast(`${bags(n)}, ואף אחת לא סחבת`); go('home'); },
  call: () => toast('הדגמה: כאן נפתחת שיחה לשליח'), nope: () => toast('עוד לא חלק מהפרוטוטייפ'),
  say, pic: () => say('#'), human: () => { S.chat.push(['b', 'מעבירה אותך לנציגה. זמן המתנה: בערך 2 דקות. השיחה הזו כבר אצלה.']); render(); bottom(); },
};
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'), a = e.target.closest('[data-act]'), s = e.target.closest('[data-sc]');
  if (s) { $('#panel').classList.remove('open'); $('#phone').inert = false; $('#toast').className = ''; return jump(s.dataset.sc); }
  if (g) return go(g.dataset.go);
  if (a) { const [k, ...v] = a.dataset.act.split(':'); ACT[k](v.join(':')); }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.dataset.form === 'chat') { const v = $('#msg').value.trim(); if (v) { say(v); $('#msg').focus(); } }
  else { const v = $('#fcode').value.trim().toUpperCase(); if (v === CODE) S.joinErr = 'זה הקוד שלך. צריך את הקוד של החברה.'; else if (!/^[A-Z]{2}-?\d{4}$/.test(v)) S.joinErr = 'קוד בנוי משתי אותיות וארבע ספרות, למשל MK-3307.'; else { S.joinErr = ''; if (!S.friends.length) S.friends.push('מיכל'); toast('הצטרפת ליום של מיכל'); return back(); } render(); }
});
document.addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; $('#list').innerHTML = cartList(S.bags.length > TIER); sizes(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#panel').classList.contains('open')) ACT.panel(); else if (SHEETS[route()[1]]) back(); } });

function slider(el) {
  const k = $('button', el); if (k.disabled) return;
  let x0 = null, x = 0; const max = () => el.clientWidth - k.offsetWidth - 6;
  const set = v => { x = Math.max(0, Math.min(max(), v)); k.style.transform = `translateX(${x}px)`; $('span', el).style.opacity = 1 - x / max(); k.setAttribute('aria-valuenow', Math.round(100 * x / max())); };
  const end = () => { if (x0 === null) return; x0 = null; if (x > max() * .85) { set(max()); navigator.vibrate?.(30); later(() => go('sum'), 120); } else { el.classList.add('back'); set(0); } };
  k.onpointerdown = e => { el.classList.remove('back'); x0 = e.clientX; k.setPointerCapture(e.pointerId); };
  k.onpointermove = e => { if (x0 !== null) set(e.clientX - x0); };
  k.onpointerup = end; k.onpointercancel = end;
  k.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); set(x + d * max() / 4); if (x >= max()) go('sum'); } };
}
function dragSheet(el) {
  const g = $('.grab', el); let y0 = null, y = 0;
  g.onpointerdown = e => { y0 = e.clientY; g.setPointerCapture(e.pointerId); };
  g.onpointermove = e => { if (y0 !== null) { y = Math.max(0, e.clientY - y0); el.style.transform = `translateY(${y}px)`; } };
  g.onpointerup = g.onpointercancel = () => { y0 = null; if (y > 90) back(); else el.style.transform = ''; y = 0; };
}

// ---------- שכבת ההצגה ----------
let shown;
function chrome() {
  if (shown === scn.id) return; shown = scn.id;
  let g; $('#scenarios').innerHTML = SCENARIOS.map(s => `${s.g !== g ? `<h2>${g = s.g}</h2>` : ''}<button class="sc" data-sc="${s.id}" aria-current="${s.id === scn.id}"><b>${s.t}</b></button>`).join('');
  $('#note').innerHTML = `<h2>${scn.q}</h2><ul>${scn.a.map(x => `<li>${x}</li>`).join('')}</ul>`;
}
function sizes() {
  const on = $('#hits').checked; document.body.classList.toggle('hits', on);
  $$('button,a,summary', app).forEach(e => on ? e.dataset.sz = `${e.offsetWidth}×${e.offsetHeight}` : delete e.dataset.sz);
}
$('#hits').onchange = sizes;
$('#panel-x').innerHTML = ic('x', 24);
addEventListener('hashchange', onRoute); addEventListener('resize', sizes);
onRoute();
