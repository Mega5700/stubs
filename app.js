const $ = (s, e = document) => e.querySelector(s), view = $('#view');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const S = window.SHOWS, byId = Object.fromEntries(S.map(s => [s.id, s]));
const day = id => { const [y, m, d] = id.split('-').map(Number); return new Date(y, m - 1, d); };
const long = id => day(id).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const OUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';
const names = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

// A page takes its colour from its own picture. Text is black or white, whichever reads better on it.
const lum = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(x => x <= .04 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const inks = s => { if (!s.pal) return ''; const bg = s.pal, fg = contrast(bg, '#111213') > contrast(bg, '#ffffff') ? '#111213' : '#ffffff'; return `--bg:${bg};--fg:${fg};--rule:${fg}40;--accent:${fg}`; };

// Songs heard, counted once per show
const heard = {};
for (const s of S) for (const n of new Set((s.sets || []).filter(x => x[0] !== 'Sound check').flatMap(x => x[1].map(y => songKey(y[0])))))
  if (!/^(Drums|Space|Jam)$/.test(n)) (heard[n] ||= []).push(s.id);
function songKey(n) { return n.replace(/ \((drone|UK Surf)\)$/, ''); }

const KIND = { poster: 'Poster', ticket: 'Ticket', photo: 'Photo', tape: 'Recording', release: 'Release', video: 'Video', review: 'Review', listing: 'Reference', album: 'Album', shirt: 'Tour shirt', pass: 'Pass', program: 'Tour program', picks: 'Guitar picks' };
const REL = { t: { poster: 'Poster from the same tour', ticket: 'Ticket from the same tour' }, p: { photo: 'Photo of the venue', poster: 'Flyer from the venue' }, b: { photo: 'Photo of the band, another year', poster: 'Poster from another year', release: 'Their live album' }, f: { photo: 'Same festival, another year' }, a: { album: 'Album from then' } };
const what = x => x.rel === 'n' ? '' : REL[x.rel]?.[x.t] || KIND[x.t];
// Pictures live on other people's sites. Ask eBay for the size needed, and leave the rest alone.
const sized = (u, w) => u.replace(/(i\.ebayimg\.com\/.*\/s-l)\d+\./, `$1${w > 600 ? 1600 : 500}.`);
const ratio = x => x.r || (x.w ? x.w / x.h : .75);
// If a picture is gone, the next one for that night takes its place; when none is left, the name stands in.
const pic = (s, eager, extra = '') => { const x = s.pics[0]; return `<span class="pic${extra}" data-s="${s.id}" data-n="0" style="aspect-ratio:${ratio(x).toFixed(3)}"><img src="${esc(sized(x.img, eager ? 900 : 500))}" alt="" referrerpolicy="no-referrer" ${eager ? '' : 'loading="lazy"'} decoding="async"></span>`; };
// Posters photographed on a floor or in a frame are squared up and cropped to the edge of the paper.
// x.q holds the paper's four corners as fractions of the photo; this maps them onto the space the picture has.
function square(root) {
  root.querySelectorAll('.pic').forEach(p => {
    const x = byId[p.dataset.s].pics[+p.dataset.n], im = p.querySelector('img'), W = p.clientWidth, H = p.clientHeight; if (!im || !W || !x?.q) return;
    const fill = p.matches('.sq,.cell'), k = (fill ? Math.max : Math.min)(W / x.r, H), w = k * x.r, l = (W - w) / 2, t = fill ? (H - k) * .3 : (H - k) / 2, ih = W * x.h / x.w;
    const src = [0, 2, 4, 6].map(i => [x.q[i] * W, x.q[i + 1] * ih]), dst = [[l, t], [l + w, t], [l + w, t + k], [l, t + k]];
    const m = src.flatMap(([a, b], i) => { const [u, v] = dst[i]; return [[a, b, 1, 0, 0, 0, -u * a, -u * b, u], [0, 0, 0, a, b, 1, -v * a, -v * b, v]]; });
    for (let i = 0; i < 8; i++) {
      let b = i; for (let r = i + 1; r < 8; r++) if (Math.abs(m[r][i]) > Math.abs(m[b][i])) b = r;
      [m[i], m[b]] = [m[b], m[i]];
      for (let r = 0; r < 8; r++) if (r !== i) { const f = m[r][i] / m[i][i]; for (let c = i; c < 9; c++) m[r][c] -= f * m[i][c]; }
    }
    const [a, b, c, d, e, f, g, h] = m.map((r, i) => r[8] / r[i]);
    im.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${ih}px;max-width:none;object-fit:fill;transform-origin:0 0;transform:matrix3d(${[a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, 1].join()})`;
    p.style.clipPath = !fill && (w < W - 1 || k < H - 1) ? `inset(${t}px ${l}px)` : '';
  });
}
addEventListener('error', e => {
  const im = e.target, p = im.closest?.('.pic'); if (!p || im.tagName !== 'IMG') return;
  const s = byId[p.dataset.s], n = ++p.dataset.n && +p.dataset.n, x = s.pics[n];
  if (x) { im.removeAttribute('style'); p.style.clipPath = ''; im.src = sized(x.img, 500); if (!p.classList.contains('sq')) p.style.aspectRatio = shape(x); const t = p.closest('.card')?.querySelector('.what'); if (t) t.textContent = what(x); }
  else { im.remove(); p.classList.add('bare'); p.insertAdjacentHTML('afterbegin', `<b>${esc(s.act)}</b>`); }
}, true);
// The feed: one card a night. The picture is never cropped and the rest is behind a tap.
const short = id => day(id).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const shape = x => Math.max(ratio(x), .66).toFixed(3);
const card = s => `<a class="card" id="c-${s.id}" href="#show-${s.id}" style="${inks(s)}"><span class="pic" data-s="${s.id}" data-n="0" style="aspect-ratio:${shape(s.pics[0])}"><img src="${esc(sized(s.pics[0].img, 900))}" alt="" referrerpolicy="no-referrer" loading="lazy" decoding="async"></span><span class="cap"><strong>${esc(s.act)}</strong><time>${short(s.id)}</time><span>${esc(s.venue)}</span>${s.have ? '<span class="plex"><i></i>In Plex</span>' : ''}<span class="what">${what(s.pics[0])}</span></span></a>`;

// Next anniversary
function nextUp() {
  const now = new Date(), t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return S.map(s => { const d = day(s.id); let n = new Date(t.getFullYear(), d.getMonth(), d.getDate()); if (n < t) n = new Date(t.getFullYear() + 1, d.getMonth(), d.getDate()); return { s, n, days: Math.round((n - t) / 864e5), yrs: n.getFullYear() - d.getFullYear() }; }).sort((a, b) => a.days - b.days || b.yrs - a.yrs)[0];
}
const state = { own: false, q: '', find: false, all: false };

// The overview: every night at once. Tap one to go to it in the feed.
const cell = (s, i) => `<button data-i="${i}" aria-label="${esc(s.act)}, ${s.nice}">${pic(s, 0, ' cell')}</button>`;

function shows() {
  const u = nextUp(), s = u.s;
  const when = u.days === 0 ? `${u.yrs} years ago today` : u.days === 1 ? `${u.yrs} years ago tomorrow` : `${u.yrs} years on ${u.n.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`;
  view.innerHTML = `<div class="find"${state.find ? '' : ' hidden'}><input type="search" placeholder="Band, venue, city, song or year" aria-label="Search shows" value="${esc(state.q)}"><button aria-pressed="${state.own}">In Plex</button></div>
  <a class="next" href="#show-${s.id}">${pic(s, 0, ' sq')}<span><b>${esc(s.act)}</b>${when}</span></a><div id="feed"></div>`;
  const feed = () => {
    const q = state.q.trim().toLowerCase();
    const hit = S.filter(x => (!state.own || x.have) && (!q || (x.text ||= [x.id, x.nice, x.act, x.with, x.venue, x.city, ...(x.sets || []).flatMap(z => z[1].map(w => w[0]))].join(' ').toLowerCase()).includes(q)));
    $('.next').hidden = !!(q || state.own || state.all);
    const f = $('#feed'); f.className = state.all && hit.length ? 'all' : ''; f.style.setProperty('--rows', Math.ceil(hit.length / 6));
    f.innerHTML = hit.map(state.all ? cell : card).join('') || `<p class="none">Nothing matches. Try part of a name, a city or a song title.</p>`;
    timeline(hit); square(f);
  };
  feed();
  $('#feed').onclick = e => { const b = state.all && e.target.closest('[data-i]'); if (b) { mark(+b.dataset.i); glance(false); } };
  $('.find input').oninput = e => { state.q = e.target.value; feed(); };
  $('.find button').onclick = e => { state.own = !state.own; e.target.setAttribute('aria-pressed', state.own); feed(); };
}
function glance(on) {
  state.all = on; $('#glance').setAttribute('aria-pressed', on);
  if (!$('#feed')) { pos['#shows'] = 0; location.hash = '#shows'; return; }
  const id = nights[at]?.id; shows(); scrollTo(0, 0); const i = nights.findIndex(s => s.id === id); if (i > 0) on ? mark(i) : jump(i);
}
$('#glance').onclick = () => glance(!state.all || !$('#feed'));
$('#seek').onclick = () => {
  if (!$('.find')) { state.find = true; location.hash = '#shows'; return setTimeout(() => $('.find input')?.focus(), 60); }
  state.find = !state.find; $('.find').hidden = !state.find; $('#seek').setAttribute('aria-expanded', state.find); scrollTo(0, 0);
  if (state.find) $('.find input').focus(); else if (state.q || state.own) { state.q = ''; state.own = false; shows(); }
};

// The timeline: one mark a night, in the color of its picture, with a gap between years. Years without a show keep a short blank. Drag it to move through the feed.
const line = $('#line'); let nights = [], marks = [], at = -1, held = false;
function timeline(l) {
  nights = l; at = -1; line.hidden = l.length < 2; if (line.hidden) return;
  const yr = {}; l.forEach(s => (yr[s.id.slice(0, 4)] ||= []).push(s));
  line.innerHTML = `<div class="marks">${Array.from({ length: l.at(-1).id.slice(0, 4) - l[0].id.slice(0, 4) + 1 }, (_, i) => +l[0].id.slice(0, 4) + i).map(y => yr[y] ? `<div style="flex:${yr[y].length}" data-y="${y}">${yr[y].map(s => `<i style="--c:${s.pal}"></i>`).join('')}</div>` : '<u></u>').join('')}</div><div class="years"></div><output></output>`;
  marks = [...line.querySelectorAll('i')]; line.setAttribute('aria-valuemin', 1); line.setAttribute('aria-valuemax', l.length);
  // Name as many years as fit without touching
  const box = $('.years', line), x0 = box.getBoundingClientRect().left, w = box.clientWidth; let free = 0;
  const g = [...line.querySelectorAll('[data-y]')].map(d => [d.dataset.y, d.getBoundingClientRect().left - x0]);
  const end = Math.min(g.at(-1)[1], w - 30);
  g.forEach(([y, x], i) => { const lastOne = i === g.length - 1; if (lastOne) x = end; if (x >= free && (lastOne || x + 40 <= end)) { box.insertAdjacentHTML('beforeend', `<span style="left:${x}px">${y}</span>`); free = x + 40; } });
  box.insertAdjacentHTML('beforeend', '<b></b>');
  state.all ? mark(0) : follow();
}
function mark(i) {
  if (i === at || !nights[i]) return; marks[at]?.classList.remove('on'); at = i; marks[i].classList.add('on');
  if (state.all) { $('#feed .on')?.classList.remove('on'); $('#feed').children[i]?.classList.add('on'); }
  const s = nights[i], b = $('.years b', line), o = $('output', line), box = $('.years', line).getBoundingClientRect(), r = marks[i].getBoundingClientRect(), x = r.left + r.width / 2 - box.left;
  b.textContent = s.id.slice(0, 4); b.style.left = Math.max(17, Math.min(box.width - 17, x)) + 'px';
  $('.years', line).querySelectorAll('span').forEach(y => y.style.visibility = Math.abs(parseFloat(y.style.left) + 15 - parseFloat(b.style.left)) < 36 ? 'hidden' : '');
  o.innerHTML = `<b>${esc(s.act)}</b>${short(s.id)}`; o.style.left = Math.max(0, Math.min(box.width - o.offsetWidth, x - o.offsetWidth / 2)) + box.left + 'px';
  line.setAttribute('aria-valuenow', i + 1); line.setAttribute('aria-valuetext', `${s.act}, ${s.nice}`);
}
// The night nearest the middle of the screen is the one marked
function follow() {
  if (held || state.all || line.hidden || !nights.length || !$('#feed')) return;
  const c = $('#feed').children, mid = innerHeight * .42; let a = 0, b = nights.length - 1;
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) a = b;
  while (a < b) { const m = (a + b) >> 1; c[m].getBoundingClientRect().bottom < mid ? a = m + 1 : b = m; }
  mark(a);
}
const jump = i => { mark(i); if (state.all) return; const c = $('#c-' + nights[i].id), r = c.firstChild.getBoundingClientRect(), room = innerHeight - line.offsetHeight; scrollTo(0, scrollY + r.top - Math.max(0, (room - r.height - 60) / 2)); };
const drag = e => { let best = 0, d = 1e9; marks.forEach((m, i) => { const r = m.getBoundingClientRect(), k = Math.abs(r.left + r.width / 2 - e.clientX); if (k < d) { d = k; best = i; } }); if (best !== at || e.type === 'pointerdown') jump(best); };
line.onpointerdown = e => { held = true; line.setPointerCapture(e.pointerId); line.classList.add('held'); drag(e); };
line.onpointermove = e => { if (held) drag(e); };
line.onpointerup = line.onpointercancel = () => { held = false; line.classList.remove('held'); };
line.onkeydown = e => { const n = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: nights.length - 1 }[e.key]; if (n === undefined) return; e.preventDefault(); if (nights[n]) jump(n); };
addEventListener('resize', () => { if ($('#feed')) { const i = at; timeline(nights); if (state.all) mark(i); } square(view); });

const plexUrl = k => `https://app.plex.tv/desktop/#!/server/${PLEX.server}/details?key=${encodeURIComponent('/library/metadata/' + k)}`;
const row = (url, a, b) => `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer"><span><b>${esc(a)}</b><small>${esc(b)}</small></span>${OUT}</a></li>`;

function show(id) {
  const s = byId[id]; if (!s) { location.replace('#shows'); return; }
  const i = S.indexOf(s), rest = s.items || [], night = s.pics.slice(1).filter(x => x.rel === 'n'), around = s.pics.slice(1).filter(x => x.rel !== 'n');
  const shot = x => { const n = s.pics.indexOf(x), h = Math.min(300, 320 / ratio(x)); return `<button class="shot" data-n="${n}"><img src="${esc(sized(x.img, 500))}" alt="" referrerpolicy="no-referrer" loading="lazy" style="height:${Math.round(h)}px;aspect-ratio:${ratio(x).toFixed(3)}"><span><b>${what(x) || KIND[x.t]}</b>${esc(x.title)}</span></button>`; };
  const q = encodeURIComponent(`${s.act.replace(/"/g, '')} ${s.venue} ${s.nice}`);
  const album = e => { const t = `<span class="lp">${e.img ? `<img src="${esc(e.img)}" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.remove()">` : ''}<i>${esc(e.name)}</i></span><b>${esc(e.name)}</b><small>${esc(e.year)}${e.key ? ', in Plex' : ''}</small>`; return e.key && PLEX.server ? `<a href="${esc(plexUrl(e.key))}" target="_blank" rel="noopener noreferrer">${t}</a>` : `<div>${t}</div>`; };
  const live = s.have?.find(e => e.key && PLEX.server);
  view.innerHTML = `<article class="show" style="${inks(s)}">
  <div class="top"><button aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button></div>
  <button class="cover shot" data-n="0" aria-label="See the picture larger">${pic(s, 1)}</button><p class="credit">${what(s.pics[0]) ? what(s.pics[0]) + '. ' : ''}${esc(s.pics[0].title)}.${s.pics[0].url ? ` <a href="${esc(s.pics[0].url)}" target="_blank" rel="noopener noreferrer">${esc(s.pics[0].by)}</a>` : ''}</p>
  <h1>${esc(s.act)}</h1>
  <p class="meta">${long(id)}<br>${esc(s.venue)}, ${esc(s.city)}</p>
  ${s.with ? `<p class="with">With ${esc(s.with)}</p>` : ''}
  ${s.have ? (live ? `<a class="btn" href="${esc(plexUrl(live.key))}" target="_blank" rel="noopener noreferrer"><span class="tri"></span>Play this night in Plex</a>` : `<a class="btn" href="https://listen.plex.tv/open-app"><span class="tri"></span>Open Plexamp</a>`) + `<p class="small">You own this night. It is filed as ${s.have.map(e => esc(e.path)).join(' and as ')}.</p>` : ''}
  <p class="hook">${esc(s.hook)}</p>
  ${s.facts ? `<div class="facts">${s.facts.map(([t, u, n]) => `<p>${esc(t)}<br><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(n)}</a></p>`).join('')}</div>` : ''}
  ${s.doubt ? `<h2>Worth checking</h2><p class="note">${esc(s.doubt)}</p>` : ''}
  ${night.length || rest.length || s.pics[0].rel !== 'n' ? '<h2>From the night</h2>' : ''}
  ${night.length ? `<div class="strip">${night.map(shot).join('')}</div>` : s.pics[0].rel === 'n' ? '' : `<p class="gap">I found no picture from this exact night. If you kept the stub, add it below.</p>`}
  ${rest.length ? `<ul class="rows" id="links">${rest.map(x => row(x.url, x.title, `${KIND[x.t]}, ${x.by}`)).join('')}</ul>` : ''}
  ${around.length ? `<h2>Around it</h2><div class="strip">${around.map(shot).join('')}</div>` : ''}
  <p class="small"><a href="https://www.google.com/search?udm=2&q=${q}" target="_blank" rel="noopener noreferrer">Look for more pictures</a></p>
  <h2>Your own</h2>
  <textarea aria-label="Your notes" placeholder="Who you went with, where you sat, what you remember"></textarea>
  <input type="file" id="pic" accept="image/*" multiple><label class="btn line" for="pic">Add your stub, shirt or photos</label>
  <div class="mine"></div>
  ${s.sets ? `<h2>Setlist</h2><div class="set">${s.sets.map(([n, l]) => `<h3>${esc(n)}</h3><p>${l.map(([t, seg], k) => { const c = (heard[songKey(t)] || []).length; return esc(t) + (c > 1 ? `<sup>${c}</sup>` : '') + (k < l.length - 1 ? `&nbsp;<i>${seg ? '&rarr;' : '/'}</i> ` : ''); }).join('')}</p>`).join('')}</div>
  <p class="small">A small number is how many of your shows had that song. Setlist from <a href="${esc(s.setsrc[1])}" target="_blank" rel="noopener noreferrer">${esc(s.setsrc[0])}</a>.</p>` : `<h2>Setlist</h2><p>I couldn't find one. <a href="https://www.setlist.fm/search?query=${q}" target="_blank" rel="noopener noreferrer">Look on setlist.fm</a></p>`}
  ${s.own || s.near ? `<h2>On your shelf</h2>${s.near ? `<p style="padding-bottom:12px">${esc(s.near)}</p>` : ''}${s.own ? `<div class="lps">${s.own.map(album).join('')}</div>` : ''}` : ''}
  <div class="pair">${S[i - 1] ? `<a href="#show-${S[i - 1].id}">${pic(S[i - 1], 0, ' sq')}Before: ${esc(S[i - 1].nice)}</a>` : '<span></span>'}${S[i + 1] ? `<a href="#show-${S[i + 1].id}">${pic(S[i + 1], 0, ' sq')}After: ${esc(S[i + 1].nice)}</a>` : '<span></span>'}</div>
  </article>`;
  $('.top button').onclick = () => { if (cameFrom) location.hash = cameFrom; else location.hash = '#shows'; };
  view.querySelectorAll('.strip img').forEach(im => { im.onerror = () => im.closest('.shot').remove(); });
  view.querySelectorAll('.shot').forEach(b => b.onclick = () => look(s, +(b.querySelector('.pic')?.dataset.n ?? b.dataset.n)));
  mine(id);
}

// One picture, full screen. Tap it to zoom, drag to move around, arrows for the next one.
function look(s, n) {
  const d = document.createElement('dialog'); d.className = 'look'; document.body.append(d);
  const draw = () => { const x = s.pics[n]; d.innerHTML = `<div class="pan"><img src="${esc(sized(x.img, 1600))}" alt="${esc(x.title)}" referrerpolicy="no-referrer"></div><div class="bar"><p><b>${what(x) || KIND[x.t]}</b>${esc(x.title)}${x.url ? `<br><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${x.t === 'video' ? 'Watch at' : x.t === 'tape' ? 'Listen at' : 'See it at'} ${esc(x.by)}</a>` : ''}</p><div>${s.pics.length > 1 ? '<button data-go="-1" aria-label="Previous"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button data-go="1" aria-label="Next"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>' : ''}<button data-go="0" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div></div>`; };
  draw(); d.showModal();
  d.onclick = e => { const b = e.target.closest('[data-go]'); if (b) { if (b.dataset.go === '0') return d.close(); n = (n + +b.dataset.go + s.pics.length) % s.pics.length; return draw(); }
    if (e.target.tagName === 'IMG') { const p = e.target.parentNode, r = e.target.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; if (p.classList.toggle('big')) { p.scrollLeft = p.scrollWidth * fx - p.clientWidth / 2; p.scrollTop = p.scrollHeight * fy - p.clientHeight / 2; } } };
  d.onclose = () => d.remove(); addEventListener('hashchange', () => d.open && d.close(), { once: true });
}

// Your own photos and notes stay on this phone
let dbp; const db = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open('stubs', 1); r.onupgradeneeded = () => r.result.createObjectStore('mine'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('mine', mode), r = fn(t.objectStore('mine')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }); };
const load = id => tx('readonly', s => s.get(id)), save = (id, v) => tx('readwrite', s => s.put(v, id));
async function shrink(file) { const u = URL.createObjectURL(file); try { const im = new Image(); im.src = u; await im.decode(); const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .84); } finally { URL.revokeObjectURL(u); } }
// One of your own pictures can stand in for the found one everywhere. Its number, size and color are kept with it.
S.forEach(s => s.pal0 = s.pal);
function lead(id, v) {
  const s = byId[id], m = v?.main, img = m && v.pics[m.i]; s.pics = s.pics.filter(x => !x.mine); s.pal = s.pal0;
  if (img) { s.pics.unshift({ mine: true, rel: 'n', t: 'photo', title: 'Your own picture', by: '', url: '', img, w: m.w, h: m.h }); s.pal = m.pal; }
}
async function measure(src) {
  const im = new Image(); im.src = src; await im.decode();
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 32, 32);
  // The most common color, with lively ones counting for more
  const d = g.getImageData(0, 0, 32, 32).data, bins = {};
  for (let i = 0; i < d.length; i += 4) { const b = bins[[d[i] >> 5, d[i + 1] >> 5, d[i + 2] >> 5]] ||= [0, 0, 0, 0]; b[0]++; for (let j = 0; j < 3; j++) b[j + 1] += d[i + j]; }
  let p = Object.values(bins).map(b => { const c = b.slice(1).map(x => x / b[0]); return [b[0] * (.1 + (Math.max(...c) - Math.min(...c)) / 255), c]; }).sort((a, b) => b[0] - a[0])[0][1];
  const hex = () => '#' + p.map(x => Math.round(x).toString(16).padStart(2, '0')).join(''), light = contrast(hex(), '#111213') > contrast(hex(), '#ffffff');
  while (Math.max(contrast(hex(), '#111213'), contrast(hex(), '#ffffff')) < 7.2) p = p.map(x => light ? x + (255 - x) * .04 : x * .96);
  return { w: im.naturalWidth, h: im.naturalHeight, pal: hex() };
}
async function leads() {
  const d = await db();
  await new Promise((ok, no) => { const r = d.transaction('mine').objectStore('mine').openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return ok(); if (byId[c.key]) lead(c.key, c.value); c.continue(); }; r.onerror = () => no(r.error); });
}
async function mine(id) {
  const box = $('.mine'), ta = $('textarea'), pic = $('#pic'), oops = e => { box.innerHTML = `<p style="grid-column:1/-1">That didn't save on this device. ${esc(e && e.message || '')}</p>`; };
  let v = { note: '', pics: [] };
  const draw = () => { box.innerHTML = v.pics.map((p, i) => `<figure><img src="${p}" alt="Your photo ${i + 1}"><button data-i="${i}" aria-label="Remove photo ${i + 1}">&times;</button><button class="lead" data-lead="${i}" aria-pressed="${v.main?.i === i}">${v.main?.i === i ? 'Main picture' : 'Make main picture'}</button></figure>`).join(''); };
  try { v = await load(id) || v; } catch (e) { return oops(e); }
  if (!ta.isConnected) return;
  ta.value = v.note; draw(); let t;
  ta.oninput = () => { v.note = ta.value; clearTimeout(t); t = setTimeout(() => save(id, v).catch(oops), 300); };
  ta.onblur = () => save(id, v).catch(oops);
  pic.onchange = async () => { try { for (const f of [...pic.files]) v.pics.push(await shrink(f)); await save(id, v); draw(); } catch (e) { oops(e); } pic.value = ''; };
  box.onclick = async e => { 
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.lead) {
      const i = +b.dataset.lead;
      try { if (v.main?.i === i) delete v.main; else v.main = { i, ...await measure(v.pics[i]) }; await save(id, v); lead(id, v); show(id); square(view); scrollTo({ top: 0, behavior: 'smooth' }); } catch (x) { oops(x); }
      return;
    }
    if (b.dataset.sure) {
      const i = +b.dataset.i, was = v.main?.i; v.pics.splice(i, 1); if (was === i) delete v.main; else if (was > i) v.main.i--;
      await save(id, v).catch(oops); lead(id, v); if (was === i) { const y = scrollY; show(id); square(view); scrollTo(0, y); } else draw();
    } else { b.dataset.sure = 1; b.textContent = 'Remove?'; b.style.cssText = 'width:auto;padding:0 12px;font-size:15px'; } };
}

const thumbs = l => `<div class="thumbs">${l.map(s => `<a href="#show-${s.id}" aria-label="${esc(s.act)}, ${s.nice}">${pic(s, 0, ' sq')}</a>`).join('')}</div>`;
function places() {
  const m = {}; S.forEach(s => (m[s.venue === 'The Fillmore Auditorium' ? 'Fillmore Auditorium' : s.venue] ||= []).push(s));
  const l = Object.entries(m).sort((a, b) => b[1].length - a[1].length || (a[1][0].id < b[1][0].id ? -1 : 1));
  const big = l.filter(x => x[1].length > 1), cities = {}; l.filter(x => x[1].length === 1).forEach(([v, [s]]) => (cities[s.city] ||= []).push(s));
  view.innerHTML = `<p class="lead">${l.length} venues in ${new Set(S.map(s => s.city)).size} towns</p>${big.map(([v, x]) => `<section class="place"><h2>${esc(v)}</h2><p>${esc(x[0].city)}. ${names[x.length] || x.length} nights, ${x[0].id.slice(0, 4)} to ${x.at(-1).id.slice(0, 4)}.</p>${thumbs(x)}</section>`).join('')}
  ${Object.entries(cities).map(([c, x]) => `<section class="place"><h2>${esc(c)}</h2><p>${x.map(s => esc(s.venue)).join(', ')}</p>${thumbs(x)}</section>`).join('')}`;
}
function tallies() {
  const acts = {}; const ALIAS = { 'The Breeders': 'The Breeders', 'Medeski Martin & Wood': 'Medeski Martin & Wood' };
  const add = (n, s) => { n = ALIAS[n] || n; if (!(acts[n] ||= []).includes(s)) acts[n].push(s); };
  S.forEach(s => { s.act.split(/ & (?=Yeah)/).forEach(n => add(n, s)); (s.with || '').split(', ').forEach(n => n && n !== 'Bumbershoot' && n !== 'Great GoogaMooga' && add(n, s)); });
  const top = Object.entries(acts).filter(x => x[1].length > 1 && x[0] !== 'RockyGrass' && !/Benjamin|Glaser/.test(x[0])).sort((a, b) => b[1].length - a[1].length || (a[1][0].id < b[1][0].id ? -1 : 1));
  const songs = Object.entries(heard).filter(x => x[1].length > 2).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const yrs = Array.from({ length: 32 }, (_, i) => 1987 + i), n = yrs.map(y => S.filter(s => s.id.startsWith(y))), max = Math.max(...n.map(x => x.length)), peak = yrs.filter((_, i) => n[i].length === max);
  view.innerHTML = `<section class="sec"><h2>${peak.join(' and ')} ${peak.length > 1 ? 'were the big years' : 'was the big year'}</h2><p>${names[max] || max} shows${peak.length > 1 ? ' each' : ''}. One block is one night, in the color of its picture.</p><div class="chart" role="img" aria-label="Shows per year. ${n.map((x, i) => x.length ? yrs[i] + ': ' + x.length : '').filter(Boolean).join(', ')}">${n.map(x => `<div>${x.map(s => `<i style="background:${s.pal || 'var(--accent)'}"></i>`).join('')}</div>`).join('')}</div><div class="axis"><span>1987</span><span>1997</span><span>2007</span><span>2018</span></div></section>
  <section class="sec"><h2>Seen more than once</h2>${top.map(([a, l]) => `<div class="band"><b>${l.length}</b><div><p>${esc(a)}</p><div>${l.map(s => `<a href="#show-${s.id}" aria-label="${s.nice}">${pic(s, 0, ' sq')}</a>`).join('')}</div></div></div>`).join('')}</section>
  <section class="sec"><h2>Songs you've heard most</h2><p>From the ${S.filter(s => s.sets).length} shows with a setlist.</p><ol class="songs">${songs.map(([t, l]) => `<li><span>${esc(t)} <small>${esc(byId[l[0]].act)}</small></span><b>${l.length}</b></li>`).join('')}</ol></section>
  <section class="sec"><h2>Your photos and notes</h2><p>They are kept on this phone only. Save a copy now and then.</p><button class="btn" id="out">Save a copy</button><input type="file" id="in" accept="application/json,.json"><label class="btn line" for="in">Bring a copy back</label><p id="say" role="status"></p></section>`;
  const say = t => $('#say').textContent = t;
  $('#out').onclick = async () => { if (self !== top) return say('Saving a copy works from the home-screen version, not this preview.'); try { const d = await db(), all = {}; await new Promise((ok, no) => { const r = d.transaction('mine').objectStore('mine').openCursor(); r.onsuccess = () => { const c = r.result; if (c) { all[c.key] = c.value; c.continue(); } else ok(); }; r.onerror = () => no(r.error); }); const f = new File([JSON.stringify(all)], 'stubs-copy.json', { type: 'application/json' }); if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); } say(`Copied ${Object.keys(all).length} shows.`); } catch (e) { if (e.name !== 'AbortError') say(`That didn't work. ${e.message}`); } };
  $('#in').onchange = async e => { try { const all = JSON.parse(await e.target.files[0].text()); let k = 0; for (const [id, v] of Object.entries(all)) if (byId[id] && v && Array.isArray(v.pics)) { const cur = await load(id) || { note: '', pics: [] }; const note = !cur.note || cur.note === v.note ? String(v.note || '') : v.note ? cur.note + '\n' + v.note : cur.note; const next = { note, pics: [...new Set([...cur.pics, ...v.pics.filter(p => /^data:image\/jpeg;base64,/.test(p))])], ...(cur.main && { main: cur.main }) }, i = v.main ? next.pics.indexOf(v.pics[v.main.i]) : -1; if (!cur.main && i >= 0) next.main = { i, ...await measure(next.pics[i]) }; await save(id, next); lead(id, next); k++; } say(`Added notes and photos to ${k} shows.`); } catch (x) { say(`That file couldn't be read. ${x.message}`); } };
}

let cameFrom = '', last = '', opened = '', y0 = 0;
const pos = {}, bar = $('#tabs');
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
function go() {
  const h = location.hash || '#shows', m = h.match(/^#show-(.+)/), was = last.match(/^#show-(.+)/);
  if (m && !was) { cameFrom = last || '#shows'; opened = m[1]; }
  const tab = h === '#places' ? 'places' : h === '#tallies' ? 'tallies' : 'shows';
  const draw = () => {
    last = ''; document.body.classList.toggle('open', !!m); bar.classList.remove('away'); line.hidden = true;
    document.querySelectorAll('#tabs a').forEach(a => a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    m ? show(m[1]) : tab === 'places' ? places() : tab === 'tallies' ? tallies() : shows();
    square(view);
    scrollTo(0, m ? 0 : pos[h] || 0); last = h; y0 = scrollY;
    // Paging to another night and then going back lands on that night
    if (!m && tab === 'shows') { const i = was && was[1] !== opened ? nights.findIndex(s => s.id === was[1]) : -1; i < 0 ? follow() : jump(i); }
  };
  // The picture grows from the feed into its page, and back
  const from = m && !was && $(`#c-${CSS.escape(m[1])} .pic`), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || calm || !(from || (was && tab === 'shows' && !m))) return draw();
  const old = from || $('.cover .pic'); if (old) old.style.viewTransitionName = 'pic';
  const t = document.startViewTransition(() => { if (old) old.style.viewTransitionName = ''; draw(); const now = m ? $('.cover .pic') : $(`#c-${CSS.escape(was[1])} .pic`); if (now) now.style.viewTransitionName = 'pic'; t0 = now; });
  let t0; t.ready.catch(() => {}); t.finished.catch(() => {}).finally(() => { if (t0) t0.style.viewTransitionName = ''; });
}
addEventListener('scroll', () => {
  if (!last || last.startsWith('#show-') || last !== (location.hash || '#shows')) return;
  pos[last] = scrollY;
  if (Math.abs(scrollY - y0) > 6) { bar.classList.toggle('away', scrollY > y0 && scrollY > 60 && !held); y0 = scrollY; }
  if (last === '#shows') follow();
}, { passive: true });
// Wait briefly for your own main pictures, so the feed does not change under you
Promise.race([leads().catch(() => {}), new Promise(r => setTimeout(r, 1200))]).then(() => { addEventListener('hashchange', go); go(); });
if ('serviceWorker' in navigator && location.protocol === 'https:' && /github\.io$/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
