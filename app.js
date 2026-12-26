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
    card: { num: FAKE.num, exp: '', cvv: '' }, other: '', stars: 0, why: [], note: '', tip: 0, tipx: '', self: [], wallet: scn.id !== 'start', tog: { day: true, near: true, close: true, ship: true }, chat: null, notice: null, just: null, shop: 0, ...s,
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
const pickT = b => { if (S.picked?.[b.id]) return S.picked[b.id]; const m = 14 + S.bags.indexOf(b) * 2; return `20:${String(m).padStart(2, '0')}`; };

// ---------- ניווט ----------
const PARENT = { hello2: 'hello1', hello3: 'hello2', day: 'home', cart: 'day', receipt: 'cart', map: 'day', join: 'day', code: 'day', sum: 'day', confirm: 'sum', photos: 'track', photo: 'track', call: 'track', courier: 'track', done: 'track', rate: 'done', wallet: 'hello2', profile: 'home', shared: 'profile', chat: 'profile' };
let keep = false;
const go = (p, replace) => { const h = `#/${scn.id}/${p}`; if (replace) { keep = true; location.replace(h); } else location.hash = h; };
const back = () => history.state?.d > 0 ? history.back() : go(parentOf(), true); // אין לאן לחזור: מחליפים את המסך, כדי לא להיתקע בלולאה
const parentOf = () => { const [, p, x] = route(); return p === 'remove' ? 'receipt/' + x : p === 'profile' && S.open ? 'day' : PARENT[p] || 'home'; };
const route = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
const jump = id => { depth = -1; const x = SCENARIOS.find(s => s.id === id); const h = `#/${id}/${x.at}`; reset(id); if (location.hash === h) { history.replaceState({ d: 0 }, ''); depth = 0; onRoute(); } else location.hash = h; };

function onRoute() {
  timers.forEach(clearTimeout); timers = []; simId++;
  let [id, name, param] = route();
  if (!SCENARIOS.some(x => x.id === id) || !SCREENS[name]) { id = scn?.id || 'start'; reset(id); history.replaceState(null, '', `#/${id}/${scn.at}`); [id, name, param] = route(); }
  if (!S || scn.id !== id) reset(id);
  if (history.state?.d == null) { if (!keep) depth++; history.replaceState({ d: depth }, ''); dir = 'f'; }
  else { dir = history.state.d < depth ? 'b' : 'f'; depth = history.state.d; }
  keep = false;
  if (['receipt', 'photo', 'remove'].includes(name) && !find(param)) return go('day', true);
  if (name === 'confirm' && !S.bags.length) return go('day', true);
  if (name === 'code' && S.closed) return go('day', true);
  if (['track', 'photos', 'photo', 'call', 'courier', 'done', 'rate'].includes(name) && !S.paid) { if (!S.bags.length) return go('day', true); ship(); }
  if (name !== 'code' && S.bright) { S.bright = false; awake(false); }
  render(true); AFTER[name]?.(param);
}

const SHEETS = { join: 'day', confirm: 'sum', photos: 'track', photo: 'track', call: 'track', remove: 'receipt' };
let lastName = ''; const IMG = {};
function render(fresh) {
  const [, name, param] = route(), same = !fresh;
  const f = $$('button,a,input,summary,[tabindex]', app), at = f.indexOf(document.activeElement);
  const tops = same ? $$('.body,.tr,.row-x,.seg,.car', app).map(e => [e.scrollTop, e.scrollLeft]) : [];
  const opens = same ? $$('details', app).map(d => d.open) : [];
  const base = SHEETS[name];
  let h;
  if (base) {
    const still = same || SHEETS[lastName] === base;
    h = `<div class="scr" inert>${SCREENS[base](param)}</div><button class="scrim" data-act="back" aria-label="סגירה" tabindex="-1"${still ? ' style="animation:none"' : ''}></button>
      <section class="sheet ${still ? '' : 'up'}" role="dialog" aria-modal="true"><div class="grab"></div>${SCREENS[name](param)}</section>`;
  } else h = `<div class="scr ${same || SHEETS[lastName] === name ? '' : 'in-' + dir}">${SCREENS[name](param)}</div>`;
  app.innerHTML = h;
  $$('.geo>img', app).forEach(i => { const k = i.getAttribute('src'); IMG[k] ? i.replaceWith(IMG[k]) : IMG[k] = i; }); // אותה תמונה, בלי הבהוב
  if (same) {
    $$('details', app).forEach((d, i) => d.open = !!opens[i]);
    $$('.body,.tr,.row-x,.seg,.car', app).forEach((e, i) => { if (tops[i]) [e.scrollTop, e.scrollLeft] = tops[i]; });
    if (at >= 0) $$('button,a,input,summary,[tabindex]', app)[at]?.focus({ preventScroll: true });
  }
  lastName = name;
  $$('.slide', app).forEach(slider); $$('.sheet', app).forEach(dragSheet);
  const w = $('i.glow', app); if (w) { w.replaceWith(GLOW); GLOW.play().catch(() => {}); }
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
  <span class="deco">${ic(icon, 40)}</span><h1 class="h0">${t}</h1>${mid}</div>
  <div class="foot"><button class="btn" ${cta[1]}>${cta[0]}</button>${alt ? `<button class="link" ${alt[1]}>${alt[0]}</button>` : ''}</div>`;

const togs = [['ship', 'bag', 'השליח אסף את השקיות'], ['near', 'map', 'חנות שותפה קרובה'], ['close', 'clock', 'לפני שהחנויות נסגרות'], ['day', 'bell', 'התראות במהלך היום']];
const togList = () => `<div class="card list">${togs.map(([k, i, t]) => `<div class="item">${ic(i)}<span class="grow">${t}</span>${sw('tog:' + k, S.tog[k], t)}</div>`).join('')}</div>`;

const hname = i => i === OTHER ? `<bdi>${esc(S.other.trim())}</bdi>` : L(HOTELS[i].n);
const hotelOk = () => S.loc !== 'busy' && (S.hotel !== OTHER || S.other.trim().length > 2);
const hotels = saved => { // המלונות השמורים סגורים עד שלוחצים עליהם
  const opt = (i, icon, t, s, x = '') => `<button class="card item ${i === S.hotel ? 'k' : ''}" ${x} role="radio" aria-checked="${i === S.hotel}" data-act="hotel:${i}">${ic(icon)}<span class="stack grow"><b class="clip" style="font-size:17px">${t}</b><span class="sub sm">${s}</span></span><i class="rad"></i></button>`;
  const ask = S.loc !== true, mineS = saved.includes(S.hotel);
  return `<div class="col" role="radiogroup" aria-label="לאן לשלוח">${opt(0, 'mail', L(HOTELS[0].n), 'מצאנו במייל · Midtown')}${opt(LOC, 'pin', ask ? 'המיקום הנוכחי' : L(HOTELS[LOC].n), ask ? (S.loc === 'busy' ? 'מאתרים אותך' : 'נמצא את הכתובת לבד') : HOTELS[LOC].s)}
    <button class="card item ${mineS ? 'k' : ''}" data-act="saved" aria-expanded="${!!S.saved}">${ic('star')}<span class="stack grow"><b class="clip" style="font-size:17px">${mineS ? L(HOTELS[S.hotel].n) : 'מלונות שמורים'}</b><span class="sub sm">${mineS ? 'מלון שמור · הקשה להחלפה' : `${saved.length} מלונות`}</span></span><span class="sub exp">${ic('chevL')}</span></button>
    ${S.saved ? `<div class="col sub-l">${saved.map(i => opt(i, 'hotel', L(HOTELS[i].n), HOTELS[i].s)).join('')}</div>` : ''}
    ${opt(OTHER, 'plus', 'אחר', 'מלון או כתובת שלא ברשימה')}${S.hotel === OTHER ? `<input class="field" id="other" autocomplete="off" maxlength="60" placeholder="שם המלון או כתובת" aria-label="שם המלון או כתובת" value="${esc(S.other)}">` : ''}</div>`; };
let mine = null; // הביקורת שלך, מופיעה בפרופיל השליח
const starsOf = k => `<span class="st" role="img" aria-label="${k} מתוך 5">${[1, 2, 3, 4, 5].map(i => `<span class="${i <= k ? 'f' : ''}">${ic('star', 16)}</span>`).join('')}</span>`;
const driverRow = s => `<button class="drv" data-go="courier" aria-label="הפרופיל של ${DRIVER.n}, דירוג ${DRIVER.score}"><span class="av">${ic('user')}</span><span class="stack grow"><b style="font-size:15px;display:flex;align-items:center;gap:5px">${DRIVER.n} · ${DRIVER.score}<span class="st f">${ic('star', 15)}</span></b><span class="sub sm">${s}</span></span><span class="sub">${ic('chevL', 18)}</span></button>`;
const tipOf = () => S.tip === 'x' ? +S.tipx || 0 : S.tip || 0;
const rateCta = () => { const t = tipOf(); return `<span>${t ? `${S.stars ? 'שליחה עם' : 'לתת'} טיפ · ${nis(t)}` : S.stars ? 'שליחת הדירוג' : 'בוחרים דירוג או טיפ'}</span>`; };

// ---------- מסכים ----------
const SCREENS = {
  hello1: () => hello(1, 'hotel', 'איפה ישנים?', hotels([2, 3]), [S.hotel === LOC || S.hotel === OTHER ? 'כן, לכאן' : 'כן, זה המלון', `id="hok" data-go="hello2" ${hotelOk() ? '' : 'disabled'}`]),
  hello2: () => hello(2, 'card', 'איך משלמים?', '<p class="sub" style="font-size:17px">רק בסוף היום, על משלוח אחד.</p>', ['Apple Pay', 'data-act="setpay:apple"'], ['כרטיס אחר', 'data-act="setpay:card"']),
  hello3: () => hello(3, 'bell', 'מה לעדכן?', togList() + '<p class="sub sm">הכל דלוק כברירת מחדל. אפשר לשנות בכל רגע בפרופיל.</p>', ['המשך', 'data-go="home"']),

  home: () => `<div class="home"><button class="round" style="align-self:flex-end" data-go="profile" aria-label="פרופיל והגדרות">${ic('user', 24)}</button>
    <h1 class="h1" style="margin-top:10px">שלום ${ME},</h1><p style="font-size:22px">מה קונים היום בניו יורק?</p>
    <p class="sub" style="display:flex;gap:6px;align-items:center;margin-top:10px">${ic('pin', 18)} <bdi>Midtown</bdi><span style="width:8px"></span>${ic('sun', 18)} ${L('18°')} · שמשי עד הערב</p>
    <div class="hmap">${geo('mid', YOU, SHOPS.map((s, i) => s.d < 480 ? '' : `<button class="dot" style="${at('mid', s.at)}" data-act="toshop:${i}" aria-label="${esc(s.n)}, פתיחת המפה">${ic('bag', 15)}</button>`).join(''))}
    <button class="go" data-act="start">${S.open ? 'חזרה<br>ליום הקניות' : 'התחלת<br>יום קניות'}${ic('chevL', 26)}</button></div>
    <div class="how"><b>איך זה עובד?</b><span>${ic('qr', 20)}מראים קוד</span><span>${ic('bag', 20)}משאירים שקית</span><span>${ic('hotel', 20)}מקבלים במלון</span></div></div>`,

  day: () => {
    const n = S.bags.length, j = S.just;
    return `<div class="body"><div class="between"><button class="round" data-go="home" aria-label="למסך הראשי">${ic('back', 24)}</button><div class="stack grow"><h1 class="h2">יום קניות · ניו יורק</h1><p class="sub sm">${S.closed ? 'האיסוף נסגר ב־20:00' : 'התחיל 11:20 · אפשר להוסיף עד 20:00'}</p></div><button class="round" data-go="profile" aria-label="פרופיל והגדרות">${ic('user', 24)}</button></div>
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
    if (!n && !S.pending && !S.self.length) return `<div class="body">${roundBack()}<h1 class="h1">הסל עוד ריק</h1><p class="sub">מראים את הקוד בקופה, משאירים את השקית בחנות, והיא מופיעה כאן.</p></div><div class="foot"><button class="btn" data-go="code">להצגת הקוד</button><button class="link" data-go="map">חנויות שותפות באזור</button></div>`;
    return `<div class="body">${roundBack()}<div class="stick"><h1 class="h1">כל הסל</h1><p class="sub">${bags(n)} · ${nis(sumAll())} בקניות</p>${n > 12 ? `<input class="field" style="margin-top:12px" type="search" id="q" placeholder="חיפוש חנות" aria-label="חיפוש חנות" value="${esc(S.q)}">` : ''}</div>
    ${S.pending ? `<div class="card dash item">${ic('bag', 24)}<span class="stack grow"><b>שקית מחכה לקליטה</b><span class="sub sm">נסרקה בקופה. הפרטים יופיעו לבד.</span></span></div>` : ''}
    <div class="col" id="list">${cartList(big)}</div>
    ${S.self.length ? `<div class="col"><h2 class="lbl">לאיסוף עצמי מהחנות · ${S.self.length}</h2>${S.self.map(b => `<div class="card dash item">${ic('bag', 24)}<span class="stack grow"><b><bdi>${b.s}</bdi></b><span class="sub sm">לא במשלוח. מחכה לך בחנות.</span></span><button class="link" style="padding:0 4px" data-act="restore:${b.id}">החזרה למשלוח</button></div>`).join('')}</div>` : ''}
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
    ${S.paid ? '' : `<button class="link g" data-go="remove/${id}">הסרת השקית מהמשלוח</button>`}</div>
    ${cut ? `<div class="foot edge">${sum}</div>` : ''}`;
  },

  map: () => { const s = SHOPS[S.shop];
    return `<div class="map drag">${geo('mid', mid(s), `${SHOPS.map((x, i) => `<button class="pin ${i === S.shop ? 'L' : 'p'}" style="${at('mid', x.at)}" data-act="shop:${i}" aria-label="${esc(x.n)}, ${dist(x)}">${ic('bag', 17)}<bdi class="pl">${x.n}</bdi></button>`).join('')}<span class="you" style="${at('mid', YOU)}" role="img" aria-label="המיקום שלך"><i>${ME[0]}</i><b>את כאן</b></span>`)}
    <button class="round w" style="position:absolute;right:20px;top:calc(var(--top) + 2px)" data-act="back" aria-label="חזרה">${ic('back', 24)}</button></div>
    <div class="over"><div><h1 class="h2">חנויות שותפות באזור</h1><p class="sub sm">${SHOPS.length} חנויות, מהקרובה לרחוקה. מחליקים כדי לעבור ביניהן.</p></div>
    <div class="car" tabindex="-1">${SHOPS.map((x, i) => `<button class="card item ${i === S.shop ? 'k' : ''}" data-act="shop:${i}" aria-pressed="${i === S.shop}"><span class="round">${ic('bag', 22)}</span><span class="stack grow"><b style="font-size:18px"><bdi>${x.n}</bdi></b><span class="sm b">${dist(x)} · ${walk(x)} דק׳ הליכה</span><span class="sub sm">פתוח עד ${x.till}</span></span></button>`).join('')}</div>
    <a class="btn" id="nav" target="_blank" rel="noopener" href="${navUrl(s)}">${ic('nav')}<span>ניווט ל־<bdi>${s.n}</bdi></span></a></div>`; },

  join: () => `<div class="body"><div class="between"><h1 class="h1">קונים יחד</h1>${roundX}</div><p class="sub">השקיות של כולן יגיעו במשלוח אחד, וכל אחת תראה מה שלה.</p>
    <img src="assets/qr-join.svg" width="160" height="160" alt="קוד QR להצטרפות" style="align-self:center;border:1.5px solid var(--line);border-radius:14px"><b class="c" style="font-size:18px">${L(CODE)}</b>
    ${S.friends.length ? `<p class="c">ביום הזה: ${people().join(', ')}</p>` : ''}
    <button class="btn" data-act="invite" ${S.inviting ? 'disabled' : ''}>${ic('chat')}${S.inviting ? 'ההזמנה נשלחה, מחכים לתשובה' : 'שליחת הזמנה בוואטסאפ'}</button>
    <label class="b" for="fcode">יש לך קוד של חברה?</label><form style="display:flex;gap:10px" data-form="join"><input class="field" id="fcode" autocomplete="off" autocapitalize="characters" placeholder="למשל RN-3307"><button class="btn o s" style="width:auto;min-height:52px">הצטרפות</button></form>
    ${S.joinErr ? `<p role="alert" class="sm b" style="display:flex;gap:8px">${ic('alert', 20)}${S.joinErr}</p>` : ''}</div>`,

  code: () => `${S.bright ? '<i class="glow"></i>' : ''}<div style="display:flex;justify-content:space-between;padding:6px 24px 0;flex:none"><button class="round ${S.bright ? 'k' : 'on'} w" style="${S.bright ? 'background:var(--ink)' : ''}" data-act="bright" aria-pressed="${!!S.bright}" aria-label="בהירות מלאה">${ic('sun', 24)}</button>${roundX}</div>
    <div class="till ${S.noscan ? 'big' : ''}">${S.offline ? `<p class="box" style="display:flex;gap:12px;width:100%;padding:12px 16px">${ic('info')}<span>אין קליטה, והקוד עובד גם ככה.</span></p>` : ''}
    ${S.bright ? `<span class="sm b" role="status">${HDR ? 'בהירות מקסימלית' : 'המסך לא ייכבה. כדאי להגביר גם את הבהירות בטלפון.'}</span>` : ''}<span class="sub">${S.noscan ? 'אפשר להקליד את הקוד בקופה' : 'הקוד שלך להיום'}</span>${BARS}<strong>${L(CODE)}</strong>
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
    <div class="col"><span class="lbl">לאן?</span>${S.pick ? hotels([2, 3, ABROAD]) : `<div class="card k item">${ic(S.hotel === LOC ? 'pin' : 'hotel')}<span class="stack grow"><b class="clip">${hname(S.hotel)}</b><span class="sub sm">${HOTELS[S.hotel].s}</span></span><button class="link" style="padding:0 4px" data-act="pickhotel">שינוי</button></div>`}
      ${S.hotel === ABROAD ? notice('alert', 'המלון הזה במילאנו', 'השקיות נמצאות בניו יורק, ולכן אי אפשר לשלוח לשם. בחרי מלון בניו יורק.') : ''}</div>
    <div class="col"><span class="lbl">מתי?</span><div class="slots">${SLOTS.map((s, i) => `<button class="chip" data-act="slot:${i}" aria-pressed="${i === S.slot}">${L(s)}</button>`).join('')}</div></div>
    <div class="box fill" style="display:flex;align-items:center;gap:10px;padding:8px 18px"><span class="stack grow"><span>להשאיר בקבלה של המלון</span><span class="sub sm">${S.desk ? 'אין צורך להיות בחדר' : 'השליח יתקשר ויחכה 10 דקות בלובי'}</span></span>${sw('desk', S.desk, 'להשאיר בקבלה של המלון')}</div>
    ${fd ? notice('alert', `הכרטיס של ${fd} נדחה`, `המשלוח יוצא בכל מקרה. החלק שלה, ${nis(share(fd))}, יתווסף אלייך ונשלח לה בקשה להחזיר.`, `<button class="link start" data-act="remind">${S.reminded ? 'התזכורת נשלחה' : `לשלוח ל${fd} תזכורת עכשיו`}</button>`) : ''}
    ${S.failed ? `<div role="alert">${notice('alert', 'התשלום לא עבר', 'Apple Pay דחה את החיוב. לא חויבת, והשקיות שמורות עד 23:00.')}</div>`
      : `<div class="box col fill"><div class="between"><span style="display:flex;gap:10px">${ic('card')}${S.friends.length ? 'תשלום אחד לכולן' : 'תשלום'} · ${pay()}</span><b class="num" style="font-size:18px">${f}</b></div>${S.friends.length && !fd ? `<p class="sub sm">החלק של ${S.friends.length === 1 ? `${S.friends[0]} (${nis(share(S.friends[0]))})` : 'כל חברה'} יורד אוטומטית מהכרטיס שלה. אף אחת לא מחכה לשנייה.</p>` : ''}</div>`}</div>
    <div class="foot">${S.failed ? `<button class="btn" data-act="paycard"><span>לשלם ${f} בכרטיס ${L('4411')}</span></button><button class="link" data-act="pay">לנסות שוב ב־Apple Pay</button>`
      : `<button class="btn" id="hok" data-act="pay" ${S.busy || S.hotel === ABROAD || !hotelOk() ? 'disabled' : ''}>${S.busy ? 'רגע, מאשרים' : 'תשלום ושליחה'}</button><button class="link" data-act="today">חזרה לקניות</button>`}</div>`;
  },

  track: () => {
    const n = S.bags.length, w = S.bags.filter(isWait), got = n - w.length, many = n > 5, order = many ? [...w, ...S.bags.filter(b => !isWait(b)).reverse()] : [...S.bags.filter(b => !isWait(b)), ...w];
    const road = !w.length && (!S.sim || S.sealed);
    const t = S.moved ? 'נדחה למחר' : S.nobody ? 'השליח למטה' : S.arrived ? 'השליח במלון' : S.late ? 'בדרך, קצת באיחור' : w.length ? 'השליח אוסף' : S.sim && !S.sealed ? 'אוטמים הכל' : 'בדרך למלון';
    const eta = S.moved ? `מחר, ${L('10:00–12:00')}, בלי תוספת` : S.nobody ? 'הקבלה במלון סגורה כרגע' : S.late ? `הגעה משוערת <s>21:40</s> <b style="color:var(--ink)">22:25</b>` : `הגעה משוערת ${S.eta}`;
    const act = S.moved ? '<button class="btn o s" data-act="unmove">ביטול הדחייה</button>'
      : S.nobody ? notice('clock', `<bdi>ז׳ואאו</bdi> מחכה עוד <span class="num" id="cd">${left()}</span>`, 'לא תספיקי? השקיות חוזרות איתו ומגיעות מחר, בלי תוספת.', `<div class="two"><button class="btn s" data-act="down">אני יורדת</button><button class="btn o s" data-act="move">לדחות למחר</button></div>`)
      : S.late && !S.okLate ? notice('alert', 'פקק ב־<bdi>10th Ave</bdi>', 'השקיות אצל השליח ואטומות. מאוחר מדי? אפשר לקבל אותן מחר, בלי תוספת.', `<div class="two"><button class="btn s" data-act="oklate">אני מחכה</button><button class="btn o s" data-act="move">לדחות למחר</button></div>`) : '';
    const st = S.arrived || (S.nobody && !S.moved) ? 'yyyn' : road ? 'yyn-' : w.length ? 'n---' : 'yn--';
    return `${mapTrack(many)}<div class="over tr" style="max-height:${act ? 62 : 52}%"><div class="between"><div class="stack"><h1 class="h1">${t}</h1><p class="sub">${eta}<span id="clk">${clk()}</span></p></div><div class="cnt" role="img" aria-label="נאספו ${got} מתוך ${n}"><b dir="ltr">${got}/${n}</b><span>נאספו</span></div></div>
    <ol class="steps">${['נאסף', 'נאטם', 'בדרך', 'נמסר'].map((x, i) => `<li class="${st[i] === '-' ? '' : st[i]}">${x}</li>`).join('')}</ol>${act}
    <div><div class="between"><b class="sm" style="font-size:15px">${w.length ? `עוד ${bags(w.length)} בחנות` : 'כל השקיות נאספו'}</b>${many ? `<button class="link" style="padding:0 2px;font-weight:700" data-act="photos:הכל">הכל</button>` : ''}</div>
      <div class="${many ? 'row-x' : 'row-5'}">${order.map(tile).join('')}</div></div>
    <div style="display:flex;gap:12px;align-items:center">${driverRow(`קוד מסירה: ${L(CODE)}`)}<button class="round w" data-go="call" aria-label="שיחה לז׳ואאו">${ic('phone')}</button></div>
    <button class="btn o s" data-go="sum">${ic('receipt')}צפייה בקבלה</button></div>`;
  },

  call: () => { const d = PHONE.replace(/[^\d]/g, ''), o = (i, t, s, h, x = '') => `<a class="item" href="${h}" ${x}>${ic(i, 24)}<span class="stack grow"><b>${t}</b><span class="sub sm">${s}</span></span><span class="sub">${ic('chevL')}</span></a>`;
    return `<div class="body"><div class="between"><div class="stack"><h1 class="h2">איך לדבר עם ז׳ואאו?</h1><p class="sub num">${L(PHONE)}</p></div>${roundX}</div>
    <div class="card list">${o('phone', 'טלפון', 'שיחה רגילה', `tel:+${d}`)}${o('chat', L('WhatsApp'), 'הודעה או שיחה', `https://wa.me/${d}`, 'target="_blank" rel="noopener"')}${o('camera', L('FaceTime'), 'שיחת וידאו, באייפון ובמק', `facetime:+${d}`)}</div></div>`; },

  remove: id => { const b = find(id);
    return `<div class="body"><div class="between"><h1 class="h1">להסיר את <bdi>${b.s}</bdi> מהמשלוח?</h1>${roundX}</div>
    <div class="notice"><h3>${ic('alert')}<span class="grow">השקית לא תגיע למלון</span></h3><p class="sub">היא תישאר ב־<bdi>${b.s}</bdi>, ותצטרכי לחזור לחנות ולאסוף אותה בעצמך עד הסגירה.</p>
      <div class="between"><span>${things(count(b))}</span><b class="num">${nis(total(b))}</b></div></div>
    <button class="btn" data-act="back">להשאיר במשלוח</button>
    <div class="slide cut" data-act2="removed:${id}"><span>החליקי כדי להסיר</span><button role="slider" aria-label="הסרה מהמשלוח. חץ ימינה כדי להחליק" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">${ic('x', 24)}</button></div></div>`; },

  wallet: step => { const c = S.card, dot = c.num.padEnd(16, '•').replace(/(.{4})(?=.)/g, '$1 ');
    const art = `<div class="cc dark" dir="ltr"><span>Credit</span><b id="cc-n">${dot}</b><span class="between"><span>DANA COHEN</span><span id="cc-e">${c.exp || '••/••'}</span></span></div>`;
    const top = (b, t, s) => `<div class="between">${b}<span class="sub sm b">${L('Apple Pay')}</span><span style="width:44px"></span></div><div><h1 class="h1 c">${t}</h1><p class="sub c" style="margin-top:6px">${s}</p></div>`;
    const prev = k => `<button class="round" data-act="wstep:${k}" aria-label="חזרה">${ic('back', 24)}</button>`, f = (k, l, ph, v) => `<label class="wf"><span>${l}</span><input data-fake="${k}" inputmode="numeric" autocomplete="off" dir="ltr" placeholder="${ph}" value="${v}"></label>`;
    const fill = `<p class="fake">הדגמה: כרטיס לדוגמה שמולא מראש. לא נשמרים פרטים אמיתיים.</p>`;
    if (step === 'expiry') return `<form class="body" data-form="wallet">${top(prev('number'), 'תוקף וקוד אבטחה', 'שלוש הספרות בגב הכרטיס.')}${art}<div class="card list">${f('exp', 'תוקף', 'MM/YY', c.exp)}${f('cvv', 'קוד אבטחה', 'CVV', c.cvv)}</div><button class="btn" id="wnext" ${wok('expiry') ? '' : 'disabled'}>הבא</button>${fill}</form>`;
    if (step === 'ready') return `<div class="body">${top('<span style="width:44px"></span>', S.wallet ? 'הכרטיס מוכן' : 'מוסיפים את הכרטיס', S.wallet ? 'מעכשיו משלמים בלחיצה כפולה ומבט.' : 'מאמתים מול הבנק. זה לוקח כמה שניות.')}${art}<div class="c wst" role="status">${S.wallet ? `<i>${ic('check', 40)}</i>` : '<i class="spin"></i>'}</div></div>${S.wallet ? '<div class="foot"><button class="btn" data-act="wdone">סיום</button></div>' : ''}`;
    return `<form class="body" data-form="wallet">${top(roundX, 'הוספת כרטיס', 'בדקי שהפרטים תואמים לכרטיס שלך.')}${art}<div class="card list"><div class="wf"><span>שם</span><b dir="ltr">Dana Cohen</b></div>${f('num', 'מספר', '0000 0000 0000 0000', fmt4(c.num))}</div><button class="btn" id="wnext" ${c.num.length < 16 ? 'disabled' : ''}>הבא</button>${fill}</form>`; },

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
    return `<div class="map" style="min-height:150px;flex:0 1 230px"><div class="in">${geo('city', NODES[inn()], `<span class="pin L" style="${at('city', NODES[inn()])}">${ic('hotel')}</span>`, 'near')}</div></div>
    <div class="over tr" style="flex:1 1 auto;min-height:0"><div><h1 class="h1" style="display:flex;gap:12px;align-items:center"><span class="round k">${ic(m ? 'bags' : 'check', 24)}</span>${m ? `הגיעו ${n - 1} מתוך ${n}` : 'נמסר'}</h1><p class="sub" style="margin-top:6px">${S.late ? '22:24' : '21:38'} · ${S.desk ? 'בקבלה של המלון' : 'נמסר לידיים'}${m ? '' : ` · ${bags(n)}`}</p></div>
    ${m ? notice('bag', `השקית מ־<bdi>${m.s}</bdi> תגיע מחר ב־10:00`, 'החנות נסגרה לפני שהשליח הגיע. השקית שמורה שם, אטומה, והמשלוח שלה בלי תוספת.') : ''}
    <div class="col"><div class="photo" style="height:${m ? 120 : 180}px" role="img" aria-label="צילום המסירה"></div><p class="sub sm c">צילום במסירה · ${S.late ? '22:24' : '21:38'}</p></div>
    <div class="card" style="padding:6px 16px 6px 10px">${driverRow('הביא לך את השקיות')}</div>
    <button class="btn" data-act="${m ? 'thanks' : 'torate'}">${m ? 'בסדר, נתראה מחר' : 'הכל הגיע, תודה'}</button>
    <div class="c"><p class="sub" style="display:flex;justify-content:center;gap:8px">${ic('alert', 20)}${m ? 'זה לא מסתדר לך?' : 'חסר משהו או נפגע?'}</p><button class="link" data-go="chat">${m ? 'לדבר איתנו' : 'דיווח על בעיה'}</button></div>
    <button class="btn o s" data-go="sum">${ic('receipt')}צפייה בקבלה</button></div>`; },

  courier: () => `<div class="body">${roundBack()}<div class="c col" style="justify-items:center;align-items:center"><span class="av" style="width:96px;height:96px">${ic('user', 44)}</span><h1 class="h1">${DRIVER.n}</h1><p class="sub">שליח מזוהה · ${DRIVER.about}</p></div>
    <div class="stats"><span><b>${DRIVER.score}${ic('star', 20)}</b>דירוג</span><span><b>${L(DRIVER.trips)}</b>משלוחים</span><span><b>${DRIVER.years}</b>איתנו</span></div>
    <div class="col"><h2 class="lbl">על מה מחמיאים לו</h2><div class="chips">${DRIVER.praise.map(([t, n]) => `<span class="tagl">${t} <b>${n}</b></span>`).join('')}</div></div>
    <div class="col" style="gap:5px" role="img" aria-label="${DRIVER.bars[0]} אחוז נתנו 5 כוכבים"><h2 class="lbl" style="margin-bottom:3px">איך דירגו אותו</h2>${DRIVER.bars.map((p, i) => `<div class="bar"><span>${5 - i}</span><i><em style="width:${p}%"></em></i><span class="num">${L(p + '%')}</span></div>`).join('')}</div>
    <div class="col"><h2 class="lbl">מה אמרו עליו</h2>${[...(mine ? [mine] : []), ...DRIVER.says].map(([n, k, w, t]) => `<div class="card say"><div class="between"><b><bdi>${n}</bdi></b><span class="sub sm">${w}</span></div>${starsOf(k)}${t ? `<p>${esc(t)}</p>` : ''}</div>`).join('')}</div></div>
    <div class="foot edge"><button class="btn o" data-go="call">${ic('phone')}<span>ליצור קשר עם ${DRIVER.n}</span></button></div>`,

  rate: () => { const k = S.stars || 0, tip = tipOf(), w = ['', 'לא טוב', 'לא משהו', 'בסדר', 'טוב', 'מצוין'][k];
    return `<div class="body"><div class="between">${roundBack()}<button class="link g" data-act="thanks">לא עכשיו</button></div>
    <div class="c col" style="align-items:center"><button class="av" style="width:72px;height:72px" data-go="courier" aria-label="הפרופיל של ${DRIVER.n}">${ic('user', 34)}</button><h1 class="h1">איך היה עם ${DRIVER.n}?</h1></div>
    <div class="c"><div class="stars" role="radiogroup" aria-label="דירוג">${[1, 2, 3, 4, 5].map(i => `<button role="radio" aria-checked="${i === k}" class="${i <= k ? 'f' : ''}" data-act="star:${i}" aria-label="${i} מתוך 5">${ic('star', 38)}</button>`).join('')}</div><p class="sub b" style="min-height:21px" role="status">${w || 'הקשה על כוכב'}</p></div>
    ${k ? `<div class="chips" style="justify-content:center">${(k > 3 ? GOOD : BAD).map(t => `<button class="chip" data-act="why:${t}" aria-pressed="${S.why.includes(t)}">${t}</button>`).join('')}</div>
    <input class="field" id="rnote" maxlength="140" autocomplete="off" placeholder="${k > 3 ? 'רוצה להוסיף מילה טובה?' : 'מה קרה?'}" aria-label="ביקורת" value="${esc(S.note)}">${k < 3 ? '<button class="link" data-go="chat">משהו נפגע או חסר? לדבר איתנו</button>' : ''}` : ''}
    <div class="col"><div><h2 class="h2">להוסיף טיפ?</h2><p class="sub sm">לא חובה. הכל עובר ל${DRIVER.n}.</p></div><div class="tips">${TIPS.map(t => `<button class="chip" data-act="tip:${t}" aria-pressed="${S.tip === t}">${nis(t)}</button>`).join('')}<button class="chip" data-act="tip:x" aria-pressed="${S.tip === 'x'}">אחר</button></div>
    ${S.tip === 'x' ? `<label class="wf card"><span>סכום ב־₪</span><input id="tipx" inputmode="numeric" maxlength="3" autocomplete="off" dir="ltr" placeholder="20" value="${S.tipx}"></label>` : ''}</div></div>
    <div class="foot edge"><button class="btn" id="rsend" data-act="rated" ${k || tip ? '' : 'disabled'}>${rateCta()}</button></div>`; },

  profile: () => `<div class="body"><div class="between">${'<span></span>'}${roundX}</div><div style="display:flex;gap:14px;align-items:center"><span class="av" style="width:72px;height:72px;font-size:26px">ד</span><div><h1 class="h1">דנה כהן</h1><p class="sub">3 טיולים · 14 שקיות שלא סחבת</p></div></div>
    <div class="col"><h2 class="lbl">מלונות מועדפים</h2><div class="card list">${HOTELS.map((h, i) => i === LOC && S.loc !== true || i === OTHER && !S.other.trim() ? '' : row(i === LOC ? 'pin' : i ? 'star' : 'hotel', hname(i), h.s, i === S.hotel ? '<span class="sub sm">פעיל</span>' : '', `data-act="sethotel:${i}"`)).join('')}${row('plus', 'הוספת מלון', '', null, 'data-act="nope"')}</div></div>
    <div class="col"><h2 class="lbl">משלוח משותף</h2><div class="card list">${row('users', S.friends.length ? `${ME}, ${S.friends[0]}${S.friends.length > 1 ? ` ועוד ${S.friends.length - 1}` : ''}` : 'רק את, בינתיים', S.friends.length ? (S.split === 'bags' ? 'חלוקה לפי כמות שקיות' : 'חלוקה שווה') : 'אפשר להזמין חברות', null, 'data-go="shared"')}</div></div>
    <div class="col"><h2 class="lbl">אמצעי תשלום</h2><div class="card list">${row('card', 'Apple Pay', S.pay === 'apple' ? 'ראשי' : '', '', 'data-act="usepay:apple"')}${row('card', 'כרטיס אשראי', `מסתיים ב־4411${S.pay === 'card' ? ' · ראשי' : ''}`, '', 'data-act="usepay:card"')}</div></div>
    <div class="col"><h2 class="lbl">התראות</h2>${togList()}</div>
    <div class="col"><h2 class="lbl">עזרה</h2><div class="card list">${row('help', 'איך זה עובד', '3 צעדים קצרים', null, 'data-go="hello1"')}${row('chat', 'צ׳אט תמיכה', 'בוט + נציג אנושי', null, 'data-go="chat"')}</div></div>
    <button class="btn o s" data-act="nope">${ic('out')}התנתקות</button><button class="link demo-l" data-act="panel">להדגמה: מצבי קצה</button></div>`,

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

// ---------- מפה ----------
const xy = (m, [a, o]) => { const b = MAPS[m]; return [(o - b.w) / (b.e - b.w) * 100, (b.n - a) / (b.n - b.s) * 100]; };
const at = (m, p) => { const [x, y] = xy(m, p); return `left:${x.toFixed(2)}%;top:${y.toFixed(2)}%`; };
const LABELS = {
  mid: [['Times Square', 40.7583, -73.9862], ['Bryant Park', 40.7537, -73.9836], ['Central Park', 40.7672, -73.9760], ['Hudson River', 40.7625, -74.0035, -61], ['Grand Central', 40.7524, -73.9768], ['5th Ave', 40.7478, -73.9851, -61], ['8th Ave', 40.7625, -73.9851, -61]],
  city: [['Central Park', 40.7705, -73.9735], ['Hudson River', 40.7440, -74.0165, -82], ['East River', 40.7365, -73.9685, 78], ['SoHo', 40.7205, -74.0020], ['Chelsea', 40.7455, -74.0020], ['Brooklyn', 40.7150, -73.9560]],
};
const geo = (m, focus, inner, cls = '', c) => { const [x, y] = c || xy(m, focus); return `<div class="geo ${m} ${cls}" dir="ltr" style="--x:${-x}%;--y:${-y}%;--z:${c ? c[2] : 1};aspect-ratio:${MAPS[m].r}"><img src="assets/map-${m === 'mid' ? 'midtown' : 'manhattan'}.svg" alt="" draggable="false">${LABELS[m].map(([t, a, o, r = 0]) => `<span class="ml" style="${at(m, [a, o])};rotate:${r}deg">${t}</span>`).join('')}${inner}</div><small class="osm" dir="ltr">© OpenStreetMap</small>`; };
const mid = s => [(YOU[0] + s.at[0]) / 2, (YOU[1] + s.at[1]) / 2];
const dist = s => s.d < 950 ? `${Math.round(s.d / 10) * 10} מ׳` : `${(s.d / 1000).toFixed(1)} ק״מ`;
const walk = s => Math.max(1, Math.round(s.d * 1.3 / 80));
const navUrl = s => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.n} ${s.at}`)}`;
function pickShop(i, scroll) { // בלי רינדור מחדש, כדי שההחלקה והמפה יזוזו חלק
  const g = $('.map .geo', app), c = $('.car', app); if (!g) return;
  S.shop = i; const s = SHOPS[i], [x, y] = xy('mid', mid(s));
  Object.entries({ '--x': -x + '%', '--y': -y + '%', '--dx': '0px', '--dy': '0px' }).forEach(([k, v]) => g.style.setProperty(k, v));
  $$('.pin', g).forEach((e, k) => { e.classList.toggle('L', k === i); e.classList.toggle('p', k !== i); });
  $$('button', c).forEach((e, k) => { e.classList.toggle('k', k === i); e.setAttribute('aria-pressed', k === i); });
  $('#nav').href = navUrl(s); $('#nav bdi').textContent = s.n;
  if (scroll) { const e = c.children[i], a = e.getBoundingClientRect(), b = c.getBoundingClientRect(); c.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: 'smooth' }); }
}
const inWay = () => { const b = $('.car', app).getBoundingClientRect(), m = b.left + b.width / 2; let k = 0, d = 1e9; [...$('.car', app).children].forEach((e, i) => { const r = e.getBoundingClientRect(), z = Math.abs(r.left + r.width / 2 - m); if (z < d) { d = z; k = i; } }); return k; };

// ---------- נסיעת השליח ----------
const ORDER = ['levis', 'Midtown', 'SoHo', 'uniqlo', 'sephora', '5th Ave', 'zara', 'mango'];
const nodeOf = b => S.bags.length > 5 || !NODES[b.id] ? b.area : b.id;
const inn = () => 'hotel' + ([ABROAD, OTHER].includes(S.hotel) ? 0 : S.hotel);
const stops = f => ORDER.filter(k => S.bags.some(b => nodeOf(b) === k && f(b)));
const leg = (a, b) => { const r = ROUTES[a + '|' + b], q = r || ROUTES[b + '|' + a] || [], p = []; for (let i = 0; i < q.length; i += 2) p.push([q[i], q[i + 1]]); return r ? p : p.reverse(); };
const len = p => p.slice(1).reduce((t, [x, y], i) => t + Math.hypot((x - p[i][0]) * MAPS.city.r, y - p[i][1]), 0);
function cutAt(p, f) { // מחלק מסלול לשניים בנקודה f (בין 0 ל-1)
  let d = len(p) * f;
  for (let i = 1; i < p.length; i++) { const l = len([p[i - 1], p[i]]); if (d <= l) { const k = l ? d / l : 0, m = p[i].map((v, j) => p[i - 1][j] + (v - p[i - 1][j]) * k); return [[...p.slice(0, i), m], [m, ...p.slice(i)]]; } d -= l; }
  return [p, p.slice(-1)];
}
function way() {
  S.trail ||= S.sim ? ['van'] : [...(S.nobody ? stops(() => true) : stops(b => !isWait(b)).filter(k => !stops(isWait).includes(k))), S.nobody ? inn() : 'van'];
  const T = S.trail, chain = k => k.slice(1).flatMap((x, i) => leg(k[i], x));
  let done = chain(T), rest = [], here = T.at(-1), pos = xy('city', NODES[here]);
  if (S.leg) { const [a, b] = cutAt(leg(here, S.leg.to), S.leg.p); done = [...done, ...a]; rest = b; pos = b[0]; here = S.leg.to; }
  return { done, ahead: [...rest, ...chain([here, ...stops(isWait).filter(k => k !== here), ...(here === inn() ? [] : [inn()])])], pos };
}
const pts = p => p.map(q => q.map(v => v.toFixed(2)).join()).join(' ');
const clkNow = () => { const w = way(), a = len(w.done), b = len(w.ahead); return Math.round(S.c0 + (S.c1 - S.c0) * a / (a + b || 1)); };
const hhmm = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const clk = () => S.sim ? ` · עכשיו ${hhmm(clkNow())}` : '';
function paint() {
  const w = way(); $('#w1').setAttribute('points', pts(w.done)); $('#w2').setAttribute('points', pts(w.ahead));
  Object.assign($('#truck').style, { left: w.pos[0] + '%', top: w.pos[1] + '%' }); $('#clk').textContent = clk();
}
function mapTrack(many) {
  const w = way(), ln = (id, p, d) => `<polyline id="${id}" points="${pts(p)}" fill="none" stroke="#1c1c1c" stroke-width="${d ? 3 : 4.5}" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round" ${d ? 'stroke-dasharray="2 7"' : ''}/>`;
  const pins = many ? stops(() => true).map(k => { const a = S.bags.filter(b => b.area === k), g = a.filter(b => !isWait(b)).length; return `<button class="pin cl ${g < a.length ? 'w' : ''}" style="${at('city', NODES[k])}" data-act="photos:${k}" aria-label="${k}: נאספו ${g} מתוך ${a.length}"><small>${g}/${a.length}</small></button>`; }).join('')
    : S.bags.map(b => `<button class="pin ${isWait(b) ? 'w' : ''}" style="${at('city', NODES[nodeOf(b)])}" data-go="photo/${b.id}" aria-label="${esc(b.s)}, ${isWait(b) ? 'עוד בחנות' : 'נאסף'}">${ic(isWait(b) ? 'bag' : 'check', 18)}</button>`).join('');
  const d = S.moved ? '' : S.nobody ? demo('tick', 'הדגמה: נמסר') : S.sim ? demo('tick', 'הדגמה: לדלג') : demo('run', 'הדגמה: להריץ');
  return `<div class="map"><div class="in">${geo('city', WIDE, `<svg class="route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${ln('w2', w.ahead, 1)}${ln('w1', w.done)}</svg>${pins}<span class="pin L ho" style="${at('city', NODES[inn()])}">${ic('hotel')}</span><span class="pin L tr-k ${S.nobody || S.arrived ? 'side' : ''}" id="truck" style="left:${w.pos[0]}%;top:${w.pos[1]}%">${ic('truck')}</span>`, '', S.cam)}</div>
    <div class="legend"><span><i></i>נאסף</span>${S.wait.length ? '<span><i class="d"></i>עוד בחנות</span>' : ''}</div><span style="position:absolute;right:14px;top:calc(var(--top) + 2px)">${d}</span></div>`;
}
// מריץ את המשלוח מהר. המצב נשמר ב-S, ולכן אפשר לפתוח תמונה באמצע ולחזור לאותה נקודה.
// המצלמה עוקבת אחרי השליח, ומתקרבת כשהוא ליד חנות או ליד המלון. S.cam = [x, y, זום]
const WIDE = [40.7430, -73.9895], ZOOM = 3;
function camera(on) {
  let t0; const o = xy('city', WIDE); S.cam ||= [...o, 1];
  const f = t => { if (!on()) return; const k = 1 - Math.exp(-Math.min(60, t - (t0 ?? t)) / 420), p = S.near ? [...way().pos, ZOOM] : [...o, 1], c = S.cam; t0 = t;
    c[0] += (p[0] - c[0]) * k; c[1] += (p[1] - c[1]) * k; c[2] *= (p[2] / c[2]) ** k;
    const g = $('.geo.city', app).style; g.setProperty('--x', -c[0] + '%'); g.setProperty('--y', -c[1] + '%'); g.setProperty('--z', c[2]); requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
let simId = 0;
async function sim() {
  const me = ++simId, on = () => me === simId && route()[1] === 'track', nap = ms => new Promise(r => later(r, ms)), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (S.c0 == null) { S.c0 = S.wait.length < S.bags.length ? 1250 : 1210; S.c1 = S.late ? 1344 : 1298; }
  S.picked ||= {}; render(); if (!calm) camera(on); await nap(S.leg ? 200 : 900);
  while (on()) {
    const here = S.trail.at(-1), b = !S.leg && S.bags.find(b => isWait(b) && nodeOf(b) === here);
    if (b) { S.wait = S.wait.filter(x => x !== b.id); S.picked[b.id] = hhmm(clkNow()); render(); await nap(S.bags.length > 5 ? 230 : 1000); continue; }
    if (here === inn() && !S.leg) { S.arrived = true; render(); await nap(2600); if (on()) go('done'); return; }
    const to = S.leg?.to || stops(isWait)[0] || inn();
    if (to === inn() && !S.sealed) { render(); await nap(1200); S.sealed = true; render(); }
    S.leg ||= { to, p: 0 };
    const ms = calm ? 1 : Math.min(5200, Math.max(2600, len(leg(here, to)) * 110)), p0 = S.leg.p, q0 = p0 < .5 ? Math.sqrt(p0 / 2) : 1 - Math.sqrt((1 - p0) / 2);
    await new Promise(r => { let t0; const f = t => { if (!on()) return; t0 ??= t; const k = Math.min(1, q0 + (t - t0) / ms); S.leg.p = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2; S.near = (1 - k) * ms < 1400 || k * ms < 250; if (k === 1) { S.trail.push(to); S.leg = null; } paint(); k < 1 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
  }
}
// פרטי כרטיס: תמיד כרטיס לדוגמה, לא משנה מה מקלידים. ככה אף אחד לא מזין כאן כרטיס אמיתי.
const FAKE = { num: '4242424242424411', exp: '0829', cvv: '123' };
const fmt4 = s => s.replace(/(.{4})(?=.)/g, '$1 '), fmtE = s => s.length > 2 ? s.slice(0, 2) + '/' + s.slice(2) : s;
const wok = s => s === 'number' ? S.card.num.length === 16 : S.card.exp.length === 5 && S.card.cvv.length === 3;
function typeFake(e) { const k = e.dataset.fake, v = FAKE[k].slice(0, e.value.replace(/[\s/]/g, '').length); S.card[k] = k === 'exp' ? fmtE(v) : v; e.value = k === 'num' ? fmt4(v) : S.card[k]; $('#cc-n').textContent = fmt4(S.card.num.padEnd(16, '•')); $('#cc-e').textContent = S.card.exp || '••/••'; $('#wnext').disabled = !wok(route()[2]); }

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
  map() { const c = $('.car', app); pickShop(S.shop); c.children[S.shop].scrollIntoView({ inline: 'center', block: 'nearest' }); let q; c.onscroll = () => { cancelAnimationFrame(q); q = requestAnimationFrame(() => { const k = inWay(); if (k !== S.shop) pickShop(k); }); }; panMap($('.map', app)); },
  wallet(step) { if (step === 'ready' && !S.wallet) later(() => { S.wallet = true; render(); }, 1900); },
  track() { if (S.sim) sim(); if (S.nobody && !S.moved) { const t = () => { const e = $('#cd'); if (e) { e.textContent = left(); later(t, 1000); } }; later(t, 1000); } },
};

function addBag() {
  const b = { ...[...MAIN, ...EXTRA].find(x => !find(x.id) && !S.self.some(y => y.id === x.id)) };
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
  panel: () => { const o = $('#panel').classList.toggle('open'); $('#phone').inert = o; if (o) $('#panel-x').focus(); },
  start: () => { if (!S.open) { S.open = true; S.bags = []; } go('day'); },
  pickhotel: () => { S.pick = true; render(); },
  saved: () => { S.saved = !S.saved; render(); },
  hotel: i => { S.hotel = +i; S.saved = false; if (+i === OTHER) { if (S.loc === 'busy') S.loc = false; render(); return $('#other').focus(); } if (+i === LOC && S.loc !== true) { S.loc = 'busy'; later(() => { if (S.loc !== 'busy') return; S.loc = true; S.pick = false; render(); }, 1100); } else { if (S.loc === 'busy') S.loc = false; S.pick = false; } render(); },
  sethotel: i => { S.hotel = +i; render(); toast('המלון הפעיל עודכן'); },
  setpay: p => { S.pay = p; if (p === 'apple' && !S.wallet) return ACT.setup('hello3'); go('hello3'); }, usepay: p => { S.pay = p; if (p === 'apple' && !S.wallet) return ACT.setup(); render(); },
  setup: next => { S.wnext = next; go('wallet/number'); }, wstep: k => { if (k === 'expiry') { S.card.exp = fmtE(FAKE.exp); S.card.cvv = FAKE.cvv; } go('wallet/' + k, true); }, // תוקף וקוד מתמלאים לבד
  wdone: () => S.wnext ? go(S.wnext, true) : back(),
  tog: (k, e) => e.setAttribute('aria-checked', S.tog[k] = !S.tog[k]), desk: (_, e) => { e.setAttribute('aria-checked', S.desk = !S.desk); later(render, 300); }, slot: i => { S.slot = +i; render(); },
  unnote: () => { S.notice = null; render(); }, full: id => { S.full = S.full === id ? null : id; render(); },
  filter: p => { S.filter = p; render(); }, split: k => { S.split = k; render(); }, area: a => { S.area = a; render(); $('.sheet .body').scrollTop = 0; },
  photos: a => { S.area = a; go('photos'); }, ph: id => go('photo/' + id, true), shop: i => pickShop(+i, true), toshop: i => { S.shop = +i; go('map'); },
  bright: () => { S.bright = !S.bright; render(); awake(S.bright); },
  removed: id => { const b = find(id); S.bags = S.bags.filter(x => x !== b); S.self.push(b); go('cart', true); toast(`<bdi>${b.s}</bdi> עברה לאיסוף עצמי`, () => ACT.restore(id)); },
  restore: id => { const b = S.self.find(x => x.id === id); if (!b) return; S.self = S.self.filter(x => x !== b); S.bags = sorted([...S.bags, b]); render(); },
  undo: () => { $('#toast').className = ''; toast.undo?.(); },
  scan: () => {
    if (S.ok) return;
    if (S.offline) { S.pending = (S.pending || 0) + 1; back(); return toast('אפשר ללכת. השקית תופיע כשתחזור הקליטה.'); }
    const b = addBag(); if (!b) return toast('נגמרו החנויות לדוגמה');
    timers.forEach(clearTimeout); navigator.vibrate?.(60); S.ok = b; render();
    later(() => { S.ok = null; S.noscan = false; S.just = b; back(); }, 1000);
  },
  online: () => { S.offline = false; let b; while (S.pending) { b = addBag() || b; S.pending--; } S.just = b; render(); AFTER.day(); },
  invite: () => { S.inviting = true; render(); later(() => { S.inviting = false; const f = PALS.find(x => !S.friends.includes(x)); if (f) S.friends.push(f); render(); toast(f ? `${f} הצטרפה ליום הקניות` : 'כל החברות כבר כאן'); }, 1600); },
  remind: () => { S.reminded = true; render(); },
  pay: () => { if (S.pay === 'apple' && !S.wallet) return ACT.setup(); S.failed = false; S.busy = true; render(); later(() => { S.busy = false; if (S.decline && S.pay === 'apple') { S.failed = true; render(); $('.sheet [role=alert]')?.scrollIntoView({ block: 'nearest' }); } else { S.wait = S.bags.map(b => b.id); ship(); S.sim = true; go('track'); } }, 900); },
  paycard: () => { S.pay = 'card'; ACT.pay(); },
  oklate: () => { S.okLate = true; render(); }, move: () => { S.moved = true; render(); }, unmove: () => { S.moved = false; render(); AFTER.track(); },
  down: () => { S.desk = false; toast('אמרנו לז׳ואאו שאת בדרך'); go('done'); },
  tick: () => { S.wait = []; go('done'); }, run: () => { S.sim = true; S.okLate = true; sim(); },
  torate: () => go('rate'), star: i => { if ((S.stars > 3) !== (+i > 3)) S.why = []; S.stars = +i; render(); },
  why: t => { S.why = S.why.includes(t) ? S.why.filter(x => x !== t) : [...S.why, t]; render(); },
  tip: t => { t = t === 'x' ? t : +t; S.tip = S.tip === t ? 0 : t; render(); if (S.tip === 'x') $('#tipx').focus(); },
  rated: () => { const t = tipOf(); if (S.stars) mine = [ME, S.stars, 'עכשיו', [S.note.trim(), ...S.why].filter(Boolean).join(' · ')];
    ACT.thanks(); toast(t ? `תודה! ${nis(t)} עברו ל${DRIVER.n}` : 'תודה, הדירוג נשמר'); },
  thanks: () => { const n = S.bags.length; reset('start'); S.done = S.wallet = true; toast(`${bags(n)}, ואף אחת לא סחבת`); go('home'); },
  nope: () => toast('עוד לא חלק מהפרוטוטייפ'),
  say, pic: () => say('#'), human: () => { S.chat.push(['b', 'מעבירה אותך לנציגה. זמן המתנה: בערך 2 דקות. השיחה הזו כבר אצלה.']); render(); bottom(); },
};
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'), a = e.target.closest('[data-act]'), s = e.target.closest('[data-sc]');
  if (s) { $('#panel').classList.remove('open'); $('#phone').inert = false; $('#toast').className = ''; return jump(s.dataset.sc); }
  if (g) return go(g.dataset.go);
  if (a) { const [k, ...v] = a.dataset.act.split(':'); ACT[k](v.join(':'), a); }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.dataset.form === 'wallet') { const s = route()[2]; if (wok(s)) { document.activeElement?.blur(); ACT.wstep(s === 'number' ? 'expiry' : 'ready'); } }
  else if (e.target.dataset.form === 'chat') { const v = $('#msg').value.trim(); if (v) { say(v); $('#msg').focus(); } }
  else { const v = $('#fcode').value.trim().toUpperCase(); if (v === CODE) S.joinErr = 'זה הקוד שלך. צריך את הקוד של החברה.'; else if (!/^[A-Z]{2}-?\d{4}$/.test(v)) S.joinErr = 'קוד בנוי משתי אותיות וארבע ספרות, למשל RN-3307.'; else { S.joinErr = ''; if (!S.friends.length) S.friends.push('רוני'); toast('הצטרפת ליום של רוני'); return back(); } render(); }
});
document.addEventListener('input', e => { if (e.target.dataset.fake) typeFake(e.target);
  if (e.target.id === 'other') { S.other = e.target.value; $('#hok').disabled = !hotelOk(); }
  if (e.target.id === 'rnote') S.note = e.target.value;
  if (e.target.id === 'tipx') { S.tipx = e.target.value = e.target.value.replace(/\D/g, '').replace(/^0+/, ''); $('#rsend').innerHTML = rateCta(); $('#rsend').disabled = !(S.stars || tipOf()); }
  if (e.target.id === 'q') { S.q = e.target.value; $('#list').innerHTML = cartList(S.bags.length > TIER); sizes(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#panel').classList.contains('open')) ACT.panel(); else if (SHEETS[route()[1]]) back(); } });

function slider(el) {
  const k = $('button', el); if (k.disabled) return;
  let x0 = null, x = 0; const fin = () => { const [f, v] = (el.dataset.act2 || '').split(':'); f ? ACT[f](v) : go('sum'); }, max = () => el.clientWidth - k.offsetWidth - 6;
  const set = v => { x = Math.max(0, Math.min(max(), v)); k.style.transform = `translateX(${x}px)`; $('span', el).style.opacity = 1 - x / max(); k.setAttribute('aria-valuenow', Math.round(100 * x / max())); };
  const end = () => { if (x0 === null) return; x0 = null; if (x > max() * .85) { set(max()); navigator.vibrate?.(30); later(fin, 120); } else { el.classList.add('back'); set(0); } };
  k.onpointerdown = e => { el.classList.remove('back'); x0 = e.clientX; k.setPointerCapture(e.pointerId); };
  k.onpointermove = e => { if (x0 !== null) set(e.clientX - x0); };
  k.onpointerup = end; k.onpointercancel = end;
  k.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); set(x + d * max() / 4); if (x >= max()) fin(); } };
}
function panMap(el) { // גרירה קצרה של המפה, עד 130 פיקסלים לכל כיוון
  const g = $('.geo', el), c = v => Math.max(-130, Math.min(130, v)); let s, ox = 0, oy = 0;
  el.onpointerdown = e => { s = [e.clientX, e.clientY]; ox = parseFloat(g.style.getPropertyValue('--dx')) || 0; oy = parseFloat(g.style.getPropertyValue('--dy')) || 0; };
  el.onpointermove = e => { if (!s) return; const x = e.clientX - s[0], y = e.clientY - s[1]; if (!el.classList.contains('on')) { if (Math.hypot(x, y) < 7) return; el.classList.add('on'); el.setPointerCapture(e.pointerId); } g.style.setProperty('--dx', c(ox + x) + 'px'); g.style.setProperty('--dy', c(oy + y) + 'px'); };
  el.onpointerup = el.onpointercancel = () => { s = null; setTimeout(() => el.classList.remove('on')); };
}
function dragSheet(el) {
  const g = $('.grab', el); let y0 = null, y = 0;
  g.onpointerdown = e => { y0 = e.clientY; g.setPointerCapture(e.pointerId); };
  g.onpointermove = e => { if (y0 !== null) { y = Math.max(0, e.clientY - y0); el.style.transform = `translateY(${y}px)`; } };
  g.onpointerup = g.onpointercancel = () => { y0 = null; if (y > 90) back(); else el.style.transform = ''; y = 0; };
}

// ---------- בהירות ----------
// אתר לא יכול להזיז את מד הבהירות של הטלפון. סרטון HDR לבן כן גורם למסך תומך להאיר מעבר ללבן הרגיל.
// באפליקציה אמיתית: UIScreen.brightness באייפון, screenBrightness באנדרואיד.
const HDR = ['(dynamic-range:high)', '(video-dynamic-range:high)'].some(q => matchMedia(q).matches);
const GLOW = Object.assign(document.createElement('video'), { className: 'glow', muted: true, loop: true, playsInline: true, preload: 'auto', innerHTML: '<source src="assets/bright.mp4" type="video/mp4;codecs=hvc1"><source src="assets/bright.webm" type="video/webm">' });
GLOW.setAttribute('playsinline', ''); GLOW.setAttribute('muted', ''); GLOW.setAttribute('aria-hidden', 'true'); GLOW.tabIndex = -1;
let lock;
async function awake(on) { try { if (on) { const l = await navigator.wakeLock.request('screen'); S.bright ? lock = l : l.release(); } else { GLOW.pause(); await lock?.release(); lock = null; } } catch { /* אין תמיכה: המסך פשוט ייכבה כרגיל */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.bright) { awake(true); GLOW.play().catch(() => {}); } });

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
