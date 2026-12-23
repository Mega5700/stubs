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
function hear() { for (const k in heard) delete heard[k];
for (const s of S) for (const n of new Set((s.sets || []).filter(x => x[0] !== 'Sound check').flatMap(x => x[1].map(y => songKey(y[0])))))
  if (!/^(Drums|Space|Jam)$/.test(n)) (heard[n] ||= []).push(s.id); }
hear();
function songKey(n) { return n.replace(/ \((drone|UK Surf)\)$/, ''); }

const KIND = { poster: 'Poster', ticket: 'Ticket', photo: 'Photo', tape: 'Recording', audio: 'Recording', release: 'Release', video: 'Video', review: 'Review', listing: 'Reference', album: 'Album', shirt: 'Tour shirt', pass: 'Pass', program: 'Tour program', picks: 'Guitar picks' };
const REL = { t: { poster: 'Poster from the same tour', ticket: 'Ticket from the same tour' }, p: { photo: 'Photo of the venue', poster: 'Flyer from the venue' }, b: { photo: 'Photo of the band', poster: 'Poster from another year', release: 'Their live album' }, f: { photo: 'Same festival, another year' }, a: { album: 'Album from then' } };
// How much each night holds, in a fixed order so cards compare down the feed
const GLYPH = { pictures: '<path d="M4 5h16v14H4zM4.500 17l5-5.500 4 4 2.500-2.500 4 4"/>', videos: '<path d="M4 5h16v14H4zM10 9v6l5-3z"/>', recordings: '<path d="M3 6h18v12H3zM9 12a1.700 1.700 0 1 1-3.400 0 1.700 1.700 0 0 1 3.400 0zM18.400 12a1.700 1.700 0 1 1-3.400 0 1.700 1.700 0 0 1 3.400 0z"/>', songs: '<path d="M4 6h16M4 12h16M4 18h9"/>' };
function count(s) {
  const all = [...s.pics, ...(s.items || [])], n = f => new Set(all.filter(f).map(x => x.t === 'photo' || x.img && !/video|tape|audio/.test(x.t) ? x.img || x.url : x.url)).size;
  const pictures = s.pics.filter(x => !x.mine && !/video|audio/.test(x.t)).length + (s.mineN || 0), videos = n(x => x.t === 'video'), recordings = n(x => /tape|audio/.test(x.t)) + (s.have || []).length, songs = (s.sets || []).filter(x => x[0] !== 'Sound check').reduce((a, x) => a + x[1].length, 0);
  return { pictures, videos, recordings, songs };
}
const total = s => { const c = count(s); return c.pictures + c.videos + c.recordings + (c.songs ? 1 : 0); };
const holds = s => { const c = count(s), l = Object.entries(c); return `<span class="holds" role="img" aria-label="${l.filter(x => x[1]).map(([k, n]) => `${n} ${n === 1 ? k.slice(0, -1) : k}`).join(', ')}">${l.map(([k, n]) => `<span${n ? '' : ' class="no"'}><svg viewBox="0 0 24 24" aria-hidden="true">${GLYPH[k]}</svg>${n || ''}</span>`).join('')}</span>`; };
const what = x => x.rel === 'n' ? '' : REL[x.rel]?.[x.t] || KIND[x.t];
// Pictures live on other people's sites. Ask eBay for the size needed, and leave the rest alone.
const sized = (u, w) => u.replace(/(i\.ebayimg\.com\/.*\/s-l)\d+\./, `$1${w > 600 ? 1600 : 500}.`);
const ratio = x => x.r || (x.w ? x.w / x.h : .75);
// If a picture is gone, the next one for that night takes its place; when none is left, the name stands in.
const pic = (s, eager, extra = '') => { const x = s.pics[0]; return `<span class="pic${extra}" data-s="${s.id}" data-n="0" style="aspect-ratio:${ratio(x).toFixed(3)}"><img src="${esc(sized(x.img, eager ? 900 : 500))}" alt="" referrerpolicy="no-referrer" ${eager ? '' : 'loading="lazy"'} decoding="async"></span>`; };
// Posters photographed on a floor or in a frame are squared up and cropped to the edge of the paper.
// x.q holds the paper's four corners as fractions of the photo; this maps them onto the space the picture has.
function square(root) {
  pack(root);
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
    im.style.cssText = `position:absolute;padding:0;left:0;top:0;width:${W}px;height:${ih}px;max-width:none;object-fit:fill;transform-origin:0 0;transform:matrix3d(${[a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, 1].join()})`;
    p.style.clipPath = !fill && (w < W - 1 || k < H - 1) ? `inset(${t}px ${l}px)` : '';
  });
}
addEventListener('error', e => {
  const im = e.target, p = im.closest?.('.pic'); if (!p || im.tagName !== 'IMG') return;
  const s = byId[p.dataset.s], n = ++p.dataset.n && +p.dataset.n, x = s.pics[n];
  if (x) { im.removeAttribute('style'); p.style.clipPath = ''; im.src = sized(x.img, 500); if (!p.matches('.sq,.cell')) p.style.aspectRatio = shape(x); const t = p.closest('.card')?.querySelector('.what'); if (t) t.textContent = what(x); }
  else { im.remove(); p.classList.add('bare'); p.insertAdjacentHTML('afterbegin', `<b>${esc(s.act)}</b>`); }
}, true);
// The feed: one card a night. The picture is never cropped and the rest is behind a tap.
const shape = x => Math.max(ratio(x), .66).toFixed(3);
// Inside a show, pictures sit in rows of one height at their own width, so edges line up and nothing is cut off or boxed in.
const span = x => { const r = Math.min(2, Math.max(.62, x.w || x.r ? ratio(x) : .75)); return `--r:${r.toFixed(3)}`; };
// Works out the rows: pictures are added until the row is full, then the row is sized to reach both edges.
function pack(root) {
  root.querySelectorAll('.wall').forEach(el => {
    const W = el.clientWidth, gap = 6, goal = parseFloat(getComputedStyle(el).getPropertyValue('--h')); if (!W) return;
    let row = [], sum = 0; const set = h => { row.forEach(([b, r]) => { b.style.width = `${Math.floor(r * h * 100) / 100}px`; b.firstChild.style.height = `${h}px`; }); row = []; sum = 0; };
    el.querySelectorAll('.shot').forEach(b => { const im = b.firstChild, r = im.naturalWidth > 1 ? Math.min(2, Math.max(.62, im.naturalWidth / im.naturalHeight)) : +b.style.getPropertyValue('--r'); row.push([b, r]); sum += r; const h = (W - gap * (row.length - 1)) / sum; if (h <= goal * 1.12) set(h); });
    if (row.length) set(Math.min(goal, (W - gap * (row.length - 1)) / sum));
  });
}
addEventListener('load', e => { const w = e.target.closest?.('.wall'); if (w) pack(w.parentNode); }, true);
const SHORT = { t: 'Same tour', p: 'The venue', b: 'Another time', f: 'Another year', a: 'Album' };
const spot = x => x.at ? `object-position:${x.at}` : '';
const short = id => day(id).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
// What can play inside the app: YouTube and the Internet Archive. These three can't be shown on other pages, so they stay links.
const SHUT = ['FWQhw9PcuCo', 'vVAeLnUSNFU', 'pavement1999-09-04ape'];
function plays(s) {
  const l = [], tape = x => /tape|audio/.test(x.t);
  [...(s.items || []), ...s.pics].forEach(x => {
    if (x.mine || x.t !== 'video' && !tape(x)) return;
    const y = x.url?.match(/youtube\.com\/watch\?v=([\w-]{11})/)?.[1], i = !y && x.url?.match(/archive\.org\/details\/([\w.-]+)$/)?.[1], id = y || i;
    if (id && !SHUT.includes(id) && !l.some(p => p.id === id)) l.push({ id, yt: !!y, hear: tape(x), title: x.title.replace(/,? (from the show|with the run's poster)$/, ''), by: x.by, top: x === s.pics[0], all: /full|whole|film|pro-shot/i.test(x.title) });
  });
  return l.sort((p, q) => q.top - p.top || p.hear - q.hear || q.all - p.all);
}
const frame = (p, auto) => `<iframe class="${p.yt ? 'yt' : 'ia'}" title="${esc(p.title)}" src="${p.yt ? `https://www.youtube-nocookie.com/embed/${p.id}?playsinline=1&rel=0${auto ? '&autoplay=1' : ''}` : `https://archive.org/embed/${p.id}?playlist=1&list_height=220${auto ? '&autoplay=1' : ''}`}" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>`;
const deck = (l, auto) => `<div class="deck">${frame(l[0], auto)}${l.length > 1 ? `<div class="reel">${l.map((p, i) => `<button data-play="${i}" aria-pressed="${!i}">${esc(p.title)}</button>`).join('')}</div>` : ''}</div>`;
// One thing plays at a time. A card's player opens under its picture and closes with the same button.
addEventListener('click', e => {
  const o = e.target.closest?.('.play'), r = e.target.closest?.('[data-play]');
  if (o) {
    const c = o.closest('.card'), was = c.querySelector('.deck'), shut = d => { const b = d.closest('.card')?.querySelector('.play'); d.remove(); if (b) { b.setAttribute('aria-expanded', false); b.lastChild.textContent = b.dataset.word; } };
    document.querySelectorAll('.card .deck').forEach(shut); if (was) return;
    c.querySelector('.face').insertAdjacentHTML('afterend', deck(plays(byId[o.dataset.s]), true)); o.setAttribute('aria-expanded', true); o.lastChild.textContent = 'Close';
    c.querySelector('.deck').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  } else if (r) {
    const d = r.closest('.deck'), id = d.closest('.card')?.id.slice(2) || location.hash.slice(6);
    d.querySelectorAll('[data-play]').forEach(b => b.setAttribute('aria-pressed', b === r)); d.firstChild.remove(); d.insertAdjacentHTML('afterbegin', frame(plays(byId[id])[r.dataset.play], true));
  }
});
const playBtn = s => { const p = plays(s)[0]; if (!p) return ''; const w = p.hear ? 'Listen' : 'Watch'; return `<button class="play" data-s="${s.id}" data-word="${w}" aria-expanded="false" aria-label="${w}: ${esc(p.title)}, ${esc(s.act)}"><i></i><span>${w}</span></button>`; };
const card = s => `<article class="card" id="c-${s.id}" style="${inks(s)}"><div class="face"><a href="#show-${s.id}" tabindex="-1" aria-hidden="true"><span class="pic" data-s="${s.id}" data-n="0" style="aspect-ratio:${shape(s.pics[0])}"><img src="${esc(sized(s.pics[0].img, 900))}" alt="" referrerpolicy="no-referrer" loading="lazy" decoding="async"></span></a>${playBtn(s)}</div><a class="cap" href="#show-${s.id}"><strong>${esc(s.act)}</strong><time>${short(s.id)}</time><span class="venue">${esc(s.venue)}</span>${s.have ? '<span class="plex"><i></i>In Plex</span>' : ''}<span class="what">${what(s.pics[0])}</span>${holds(s)}</a></article>`;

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
  line.innerHTML = `<div class="marks">${Array.from({ length: l.at(-1).id.slice(0, 4) - l[0].id.slice(0, 4) + 1 }, (_, i) => +l[0].id.slice(0, 4) + i).map(y => yr[y] ? `<div style="flex:${yr[y].length}" data-y="${y}">${yr[y].map(s => `<i style="--c:${s.pal};--h:${Math.min(28, 7 + total(s) * 2.300).toFixed(0)}px"></i>`).join('')}</div>` : '<u></u>').join('')}</div><div class="years"></div><output></output>`;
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
addEventListener('resize', () => { pack(document); if ($('#feed')) { const i = at; timeline(nights); if (state.all) mark(i); } square(view); });

const plexUrl = k => `https://app.plex.tv/desktop/#!/server/${PLEX.server}/details?key=${encodeURIComponent('/library/metadata/' + k)}`;
const row = (url, a, b) => `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer"><span><b>${esc(a)}</b><small>${esc(b)}</small></span>${OUT}</a></li>`;

function show(id) {
  const s = byId[id]; if (!s) { location.replace('#shows'); return; }
  const i = S.indexOf(s), on = plays(s), rest = (s.items || []).filter(x => !on.some(p => x.url?.includes(p.id))), all = s.pics.slice(1), more = [...all.filter(x => x.rel === 'n'), ...all.filter(x => x.rel !== 'n')];
  const shot = x => `<button class="shot" data-n="${s.pics.indexOf(x)}" style="${span(x)}"><img src="${esc(sized(x.img, 500))}" alt="${esc(x.title)}" referrerpolicy="no-referrer" loading="lazy" style="${spot(x)}"><span>${x.mine ? 'Yours' : SHORT[x.rel] || KIND[x.t]}</span></button>`;
  const album = e => { const t = `<span class="lp">${e.img ? `<img src="${esc(e.img)}" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.remove()">` : ''}<i>${esc(e.name)}</i></span><b>${esc(e.name)}</b><small>${esc(e.year)}${e.key ? ', in Plex' : ''}</small>`; return e.key && PLEX.server ? `<a href="${esc(plexUrl(e.key))}" target="_blank" rel="noopener noreferrer">${t}</a>` : `<div>${t}</div>`; };
  const live = s.have?.find(e => e.key && PLEX.server);
  view.innerHTML = `<article class="show" style="${inks(s)}">
  <div class="top"><button aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button></div>
  <button class="cover shot" data-n="0" aria-label="See the picture larger">${pic(s, 1)}</button><p class="credit">${what(s.pics[0]) ? what(s.pics[0]) + '. ' : ''}${esc(s.pics[0].title)}.${s.pics[0].url ? ` <a href="${esc(s.pics[0].url)}" target="_blank" rel="noopener noreferrer">${esc(s.pics[0].by)}</a>` : ''}</p>
  <h1>${esc(s.act)}</h1>
  <p class="meta">${long(id)}<br>${esc(s.venue)}, ${esc(s.city)}</p>
  ${s.with ? `<p class="with">With ${esc(s.with)}</p>` : ''}
  ${s.have ? (live ? `<a class="btn" href="${esc(plexUrl(live.key))}" target="_blank" rel="noopener noreferrer"><span class="tri"></span>Play this night in Plex</a>` : `<a class="btn" href="https://listen.plex.tv/open-app"><span class="tri"></span>Open Plexamp</a>`) + `<p class="small">You own this night. It is filed as ${s.have.map(e => esc(e.path)).join(' and as ')}.</p>` : ''}
  ${on.length ? `<h2>${on.every(p => p.hear) ? 'Listen' : on.some(p => p.hear) ? 'Watch and listen' : 'Watch'}</h2>${deck(on)}` : ''}
  ${s.hook ? `<p class="hook">${esc(s.hook)}</p>` : ''}
  ${s.facts ? `<div class="facts">${s.facts.map(([t, u, n]) => `<p>${esc(t)}<br><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(n)}</a></p>`).join('')}</div>` : ''}
  ${(s.tales || []).map(([h, t, n, u]) => `<div class="tale"><h2>${esc(h)}</h2><p>${esc(t)}</p><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">Read it at ${esc(n)}</a></div>`).join('')}
  ${s.doubt ? `<h2>Worth checking</h2><p class="note">${esc(s.doubt)}</p>` : ''}
  <h2>Pictures</h2>
  ${more.length ? `<div class="wall">${more.map(shot).join('')}</div>` : ''}
  <div class="two"><input type="file" id="pic" accept="image/*" multiple><label class="btn line" for="pic">Add yours</label><button class="btn line" id="more">Find more</button></div>
  ${rest.length ? `<h2>Links</h2><ul class="rows" id="links">${rest.map(x => row(x.url, x.title, `${KIND[x.t]}, ${x.by}`)).join('')}</ul>` : ''}
  <h2>Notes</h2>
  <textarea aria-label="Your notes" placeholder="Who you went with, where you sat, what you remember"></textarea><p class="small" id="oops" role="status"></p>
  ${s.sets ? `<h2>Setlist</h2><div class="set">${s.sets.map(([n, l]) => `<h3>${esc(n)}</h3><p>${l.map(([t, seg], k) => { const c = (heard[songKey(t)] || []).length; return esc(t) + (c > 1 ? `<sup>${c}</sup>` : '') + (k < l.length - 1 ? `&nbsp;<i>${seg ? '&rarr;' : '/'}</i> ` : ''); }).join('')}</p>`).join('')}</div>
  <p class="small">A small number is how many of your shows had that song. ${s.setsrc ? `Setlist from <a href="${esc(s.setsrc[1])}" target="_blank" rel="noopener noreferrer">${esc(s.setsrc[0])}</a>.` : ''}</p>` : `<h2>Setlist</h2><p>${s.noset ? `${esc(s.noset.split(' | ')[0])} <a href="${esc(s.noset.split(' | ')[2])}" target="_blank" rel="noopener noreferrer">${esc(s.noset.split(' | ')[1])}</a>` : 'I looked and found no setlist from this night.'}</p>`}
  ${s.own || s.near ? `<h2>On your shelf</h2>${s.near ? `<p style="padding-bottom:12px">${esc(s.near)}</p>` : ''}${s.own ? `<div class="lps">${s.own.map(album).join('')}</div>` : ''}` : ''}
  <div class="pair">${S[i - 1] ? `<a href="#show-${S[i - 1].id}">${pic(S[i - 1], 0, ' sq')}Before: ${esc(S[i - 1].nice)}</a>` : '<span></span>'}${S[i + 1] ? `<a href="#show-${S[i + 1].id}">${pic(S[i + 1], 0, ' sq')}After: ${esc(S[i + 1].nice)}</a>` : '<span></span>'}</div>
  ${chatBox()}</article>`;
  $('.top button').onclick = () => { if (cameFrom) location.hash = cameFrom; else location.hash = '#shows'; };
  view.querySelectorAll('.wall img').forEach(im => { im.onerror = () => im.closest('.shot').remove(); });
  view.querySelectorAll('.shot').forEach(b => b.onclick = () => look(s, +(b.querySelector('.pic')?.dataset.n ?? b.dataset.n)));
  $('#more').onclick = () => hunt(id);
  mine(id); chat(id);
}

// One picture, full screen. Tap it to zoom, drag to move around, arrows for the next one.
function look(s, n) {
  const d = document.createElement('dialog'); d.className = 'look'; document.body.append(d);
  const draw = () => { const x = s.pics[n]; const p = x.t === 'video' && plays(s).find(q => x.url?.includes(q.id)); d.innerHTML = `<div class="pan">${p ? frame(p) : `<img src="${esc(sized(x.img, 1600))}" alt="${esc(x.title)}" referrerpolicy="no-referrer">`}</div><div class="bar"><p><b>${what(x) || KIND[x.t]}</b>${esc(x.title)}${x.url ? `<br><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${x.t === 'video' ? 'Watch at' : /tape|audio/.test(x.t) ? 'Listen at' : 'See it at'} ${esc(x.by)}</a>` : ''}</p>${n || x.mine || x.kept ? `<div class="acts">${n ? '<button data-act="main">Make main picture</button>' : ''}${x.kept || x.mine ? '<button data-act="drop">Remove</button>' : ''}</div>` : ''}<div class="go">${s.pics.length > 1 ? '<button data-go="-1" aria-label="Previous"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button data-go="1" aria-label="Next"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>' : ''}<button data-go="0" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div></div>`; };
  draw(); d.showModal();
  d.onclick = async e => { const b = e.target.closest('[data-go]'), a = e.target.closest('[data-act]');
    if (a) { a.disabled = true; try { { const x = s.pics[n], act = a.dataset.act; await (x.mine ? own(s.id, x.img, act) : act === 'main' ? lift(s.id, x.img) : drop(s.id, x.img)); } d.close(); show(s.id); square(view); scrollTo(0, 0); } catch (x) { a.textContent = `That didn't work. ${x.message}`; } return; } if (b) { if (b.dataset.go === '0') return d.close(); n = (n + +b.dataset.go + s.pics.length) % s.pics.length; return draw(); }
    if (e.target.tagName === 'IMG') { const p = e.target.parentNode, r = e.target.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; if (p.classList.toggle('big')) { p.scrollLeft = p.scrollWidth * fx - p.clientWidth / 2; p.scrollTop = p.scrollHeight * fy - p.clientHeight / 2; } } };
  d.onclose = () => d.remove(); addEventListener('hashchange', () => d.open && d.close(), { once: true });
}

// Your own photos and notes, kept on this phone and, once sync is on, in your Google Drive
let dbp; const db = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open('stubs', 1); r.onupgradeneeded = () => r.result.createObjectStore('mine'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('mine', mode), r = fn(t.objectStore('mine')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }); };
const load = id => tx('readonly', s => s.get(id)), put = (id, v) => tx('readwrite', s => s.put(v, id));
const save = async (id, v) => { await put(id, v); touched(id); };
async function shrink(file) { const u = URL.createObjectURL(file); try { const im = new Image(); im.src = u; await im.decode(); const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .84); } finally { URL.revokeObjectURL(u); } }
// One of your own pictures can stand in for the found one everywhere. Its number, size and color are kept with it.
// Changes made in the chat are kept as a list and laid over the page as it was built, so any of them can be undone.
const built = Object.fromEntries(S.map(s => [s.id, JSON.stringify(s)]));
function lead(id, v) {
  const s = byId[id], m = v?.main, img = m && v.pics[m.i]; for (const k in s) delete s[k]; Object.assign(s, JSON.parse(built[id]));
  for (const e of (v?.edits || []).flatMap(x => x.changes)) try { change(s, e); } catch {}
  s.mineN = v?.pics?.length || 0;
  const own = (img, m) => ({ mine: true, rel: 'n', t: 'photo', title: 'Your own picture', by: '', url: '', img, w: m?.w, h: m?.h });
  if (v?.pics?.length) s.pics.splice(1, 0, ...v.pics.filter(p => p !== img).map(p => own(p)));
  if (img) { s.pics.unshift(own(img, m)); s.pal = m.pal; }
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
  hear();
}
async function mine(id) {
  const ta = $('.show>textarea'), pic = $('#pic'), oops = e => { const p = $('#oops'); if (p) p.textContent = `That didn't save on this device. ${e && e.message || ''}`; };
  let v; try { v = await load(id); } catch (e) { return oops(e); }
  if (!ta.isConnected) return;
  if (v?.note) ta.value = v.note; let t, was = ta.value;
  const note = async () => { clearTimeout(t); if (ta.value === was) return; was = ta.value; const v = await load(id) || { note: '', pics: [] }; v.note = was; await save(id, v).catch(oops); };
  ta.oninput = () => { clearTimeout(t); t = setTimeout(note, 300); }; ta.onblur = note;
  pic.onchange = async () => { const l = $('label[for=pic]'); l.textContent = 'Adding'; try { await add(id, [...pic.files]); const y = scrollY; show(id); square(view); scrollTo(0, y); } catch (e) { l.textContent = 'Add yours'; oops(e); } };
}
async function add(id, files) {
  const v = await load(id) || { note: '', pics: [] }; for (const f of files) { const p = await shrink(f); if (!v.pics.includes(p)) v.pics.push(p); }
  await save(id, v); lead(id, v); hear();
}
// Your own picture: make it the main one, or take it off the page
async function own(id, img, act) {
  const v = await load(id), i = v.pics.indexOf(img), m = v.main?.i; if (i < 0) return;
  if (act === 'main') v.main = { i, ...await measure(img) }; else { v.pics.splice(i, 1); if (m === i) delete v.main; else if (m > i) v.main.i--; }
  await save(id, v); lead(id, v); hear();
}

// ---- The chat on each page. It talks to a small script in the owner's Google account, which holds the Claude key and hands back a list of changes.
const web = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const txt = (x, n = 400) => String(x ?? '').trim().slice(0, n);
const FIELD = { act: 'band', with: 'support', venue: 'venue', city: 'city', hook: 'headline line', doubt: '"Worth checking" note' };
// Makes one change to a show and says what it did. Throws if the change can't be made.
function change(s, e) {
  const need = x => { if (!x) throw Error('Missing details'); return x; };
  switch (e.op) {
    case 'set_field': { need(FIELD[e.field]); const v = txt(e.value); if (!v && /act|venue|city/.test(e.field)) need(0); v ? s[e.field] = v : delete s[e.field]; return `${v ? 'Changed' : 'Removed'} the ${FIELD[e.field]}`; }
    case 'add_fact': (s.facts ||= []).push([need(txt(e.text, 700)), need(web(e.url)), need(txt(e.by, 80))]); return 'Added a fact';
    case 'remove_fact': { const i = (s.facts || []).findIndex(f => f[0] === e.text); if (i < 0) need(0); s.facts.splice(i, 1); if (!s.facts.length) delete s.facts; return 'Removed a fact'; }
    case 'set_setlist': { const l = (e.sets || []).map(x => [txt(x.name, 60) || 'Set', (x.songs || []).map(y => y.segue ? [txt(y.title, 120), 1] : [txt(y.title, 120)]).filter(y => y[0])]).filter(x => x[1].length); need(l.length); s.sets = l; delete s.noset; web(e.url) ? s.setsrc = [txt(e.by, 80) || new URL(e.url).hostname, web(e.url)] : delete s.setsrc; return `Set the setlist, ${l.reduce((a, x) => a + x[1].length, 0)} songs`; }
    case 'remove_setlist': delete s.sets; delete s.setsrc; return 'Removed the setlist';
    case 'add_link': (s.items ||= []).push({ t: need(KIND[e.kind] && e.kind), title: need(txt(e.title, 160)), by: txt(e.by, 80), url: need(web(e.url)) }); return `Added a link: ${txt(e.title, 160)}`;
    case 'remove_link': { const i = (s.items || []).findIndex(x => x.url === e.url); if (i < 0) need(0); s.items.splice(i, 1); if (!s.items.length) delete s.items; return 'Removed a link'; }
    case 'add_picture': { const x = { t: need(KIND[e.kind] && e.kind), rel: /^[ntpbfa]$/.test(e.when) ? e.when : 'b', title: need(txt(e.title, 240)), by: txt(e.by, 80), url: web(e.url), img: need(web(e.img)), ...(e.w && { w: +e.w, h: +e.h }), kept: true }; if (s.pics.some(p => p.img === x.img)) need(0); e.main ? s.pics.unshift(x) : s.pics.push(x); return `Added a picture: ${x.title}`; }
    case 'remove_picture': { const i = s.pics.findIndex(x => x.img === e.img); if (i < 0 || s.pics.length < 2) throw Error('Each page keeps at least one picture'); s.pics.splice(i, 1); return 'Removed a picture'; }
    case 'main_picture': { const i = s.pics.findIndex(x => x.img === e.img); if (i < 0) need(0); s.pics.unshift(...s.pics.splice(i, 1)); return 'Changed the main picture'; }
    case 'set_color': { let c = need(/^#[0-9a-f]{6}$/i.test(e.color) && e.color); const dark = contrast(c, '#ffffff') >= contrast(c, '#111213'); while (Math.max(contrast(c, '#111213'), contrast(c, '#ffffff')) < 7.2) c = '#' + [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16); return Math.round(dark ? v * .95 : v + (255 - v) * .06 + .5).toString(16).padStart(2, '0'); }).join(''); s.pal = c; return 'Changed the color'; }
    case 'add_note': need(txt(e.text, 2000)); return 'Added to your notes';
  }
  throw Error('Unknown change');
}
const SCRIPT = 'https://script.google.com/macros/s/AKfycbyS6NXv42eL4CKukPtQ0MUKkXmgc8LKdNAZNGViUs6Uqt132zCBQbzNgiD02v3N2lAO/exec';
const talks = {}; let busy = '';
const chatBox = () => `<form class="chat"><div class="log" role="log" hidden></div><div class="ask"><textarea rows="1" aria-label="Ask for a change to this page" placeholder="Ask for a change"></textarea><button aria-label="Send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></div></form>`;
function brief(s) {
  return { date: s.id, act: s.act, with: s.with, venue: s.venue, city: s.city, hook: s.hook, doubt: s.doubt, facts: (s.facts || []).map(([text, url, by]) => ({ text, url, by })), setlist: (s.sets || []).map(([name, l]) => ({ name, songs: l.map(([title, segue]) => segue ? { title, segue: true } : { title }) })), setlist_source: s.setsrc?.[1],
    links: (s.items || []).map(({ t, title, by, url }) => ({ kind: t, title, by, url })), pictures: s.pics.filter(x => !x.mine).map(({ t, rel, title, by, url, img }) => ({ kind: t, when: rel, title, by, url, img })), color: s.pal };
}
const loads = src => new Promise((ok, no) => { const im = new Image(), t = setTimeout(() => no(Error('slow')), 15000); im.referrerPolicy = 'no-referrer'; im.onload = () => { clearTimeout(t); im.naturalWidth > 40 ? ok(im) : no(Error('small')); }; im.onerror = () => { clearTimeout(t); no(Error('gone')); }; im.src = src; });
// A long lookup can outlast the connection. The script keeps the answer, so the page asks for it again until it is ready.
async function call(body) {
  const id = crypto.randomUUID(), t = Date.now(), post = async b => JSON.parse(await (await fetch(SCRIPT, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b) })).text());
  let r = await post({ ...body, code: link.code, id }).catch(() => ({ waiting: true }));
  while (r.waiting && Date.now() - t < 160000) { await new Promise(ok => setTimeout(ok, 2500)); r = await post({ id, get: true }).catch(() => ({ waiting: true })); }
  if (r.waiting) throw Error('No answer came back. Check your connection and try again.');
  if (r.error) throw Error(r.error); return r;
}

// ---- Sync. iPhone gives Safari and the Home Screen app separate storage, so both keep a copy and meet in the owner's Google Drive.
// The private code is made here and never leaves the owner's copies of the app. `base` is the version of each show last seen in Drive; `dirty` marks shows changed since.
const DRIVE = 'https://script.google.com/macros/s/AKfycbxGdr8QCgHrd_4g3l2kyj30mqnQ38hoe0Q_4DdSMdyA2aZtqkumc1AKvO7AUpDEgSk/exec';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } }, keepIn = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const link = read('stubs-sync', { code: '', base: {} }), dirty = read('stubs-dirty', {});
let syncing = null, more = false, soon, told = '';
const tellSync = t => { told = t; document.querySelectorAll('.sync [role=status]').forEach(p => p.textContent = t); };
function touched(id) { if (!link.code) return; dirty[id] = Date.now() + Math.random(); keepIn('stubs-dirty', dirty); clearTimeout(soon); soon = setTimeout(sync, 1500); }
async function drive(op, body = {}) {
  for (let n = 1; ; n++) {
    let r; try { r = JSON.parse(await (await fetch(DRIVE, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ op, code: link.code, ...body }) })).text()); } catch { if (n > 2) throw Error('No connection to your Drive right now.'); await new Promise(ok => setTimeout(ok, 1500 * n)); continue; }
    if (r.error) throw Error(r.error); return r;
  }
}
const print = async p => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(p)))].slice(0, 20).map(b => b.toString(16).padStart(2, '0')).join('');
// Both copies changed the same show: keep everything from each.
function join(a, b) {
  const pics = [...new Set([...a.pics, ...b.pics])], x = (a.note || '').trim(), y = (b.note || '').trim(), m = a.main ? [a, a.main] : b.main ? [b, b.main] : 0, edits = new Map();
  for (const e of [...(b.edits || []), ...(a.edits || [])]) { const had = edits.get(e.at); edits.set(e.at, had ? { ...had, changes: [...new Map([...had.changes, ...e.changes].map(c => [JSON.stringify(c), c])).values()] } : e); }
  const found = a.found || b.found ? [...new Map([...(b.found || []), ...(a.found || [])].map(p => [p.img, p])).values()] : 0;
  return { ...(found && { found }), note: x.includes(y) ? a.note || '' : y.includes(x) ? b.note : `${y}\n${x}`, pics, edits: [...edits.values()].sort((p, q) => p.at - q.at), ...(m && { main: { ...m[1], i: pics.indexOf(m[0].pics[m[1].i]) } }) };
}
const same = (a, b) => { const f = v => JSON.stringify([v.note || '', v.pics, v.main?.i ?? -1, v.edits || [], v.found || 0]); return f(a) === f(b); };
async function pull(id) {
  const r = await drive('show', { show: id }), old = await load(id), have = {}; for (const p of old?.pics || []) have[await print(p)] = p;
  const pics = []; for (const h of r.record?.pics || []) pics.push(have[h] || (await drive('pic', { pic: h })).data);
  return [r.rev, { note: '', edits: [], ...r.record, pics }];
}
async function push(id) {
  const v = await load(id) || { note: '', pics: [] }, stamp = dirty[id], pics = []; for (const p of v.pics) pics.push(await print(p));
  if (pics.length) for (const h of (await drive('has', { pics })).missing) await drive('addpic', { show: id, pic: h, data: v.pics[pics.indexOf(h)] });
  const r = await drive('save', { show: id, rev: link.base[id] || 0, record: { ...v, pics } });
  if (r.clash) return false; link.base[id] = r.rev; if (dirty[id] === stamp) delete dirty[id]; else more = true;
  keepIn('stubs-sync', link); keepIn('stubs-dirty', dirty); return true;
}
// A page being typed on, or with something open over it, is left alone until the next round.
const inUse = id => location.hash === '#show-' + id && (!!document.querySelector('dialog[open]') || /TEXTAREA|INPUT|IFRAME/.test(document.activeElement?.tagName) || !!$('.chat textarea')?.value || busy === id);
function sync() {
  if (!link.code || !DRIVE) return Promise.resolve(); if (syncing) { more = true; return syncing; }
  return syncing = (async () => {
    let got = 0, sent = 0, wait = 0, tries = 0;
    try {
      do {
        more = false; const { shows } = await drive('list');
        for (const id of new Set([...Object.keys(shows), ...Object.keys(dirty)])) {
          if (!byId[id]) continue;
          if ((shows[id] || 0) !== (link.base[id] || 0)) {
            if (inUse(id)) { wait++; continue; }
            tellSync(`Bringing in ${byId[id].act}, ${byId[id].nice}.`);
            const [rev, there] = await pull(id); if (inUse(id)) { wait++; continue; }
            const here = await load(id), next = dirty[id] && here ? join(here, there) : there;
            await put(id, next); link.base[id] = rev; if (same(next, there)) delete dirty[id]; keepIn('stubs-sync', link); keepIn('stubs-dirty', dirty); lead(id, next); got++;
            if (location.hash === '#show-' + id) { const y = scrollY; show(id); square(view); scrollTo(0, y); }
          }
          if (dirty[id]) { tellSync(`Saving ${byId[id].act}, ${byId[id].nice}.`); if (await push(id)) sent++; else more = true; }
        }
      } while (more && ++tries < 4);
      if (wait) { clearTimeout(soon); soon = setTimeout(sync, 15000); }
      tellSync(`Up to date at ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`);
      if (got) { hear(); if (!location.hash.startsWith('#show-') && !document.querySelector('dialog[open], .card .deck') && last) { const y = scrollY; go(); requestAnimationFrame(() => scrollTo(0, y)); } }
    } catch (x) { tellSync(`${x.message} What you add is safe on this phone and will be sent later.`); }
    finally { syncing = null; }
    return { got, sent };
  })();
}
async function connect(code, op) {
  const was = link.code; link.code = code; try { await drive(op); } catch (x) { link.code = was; throw x; }
  link.base = {}; for (const k in dirty) delete dirty[k]; for (const id of await tx('readonly', s => s.getAllKeys())) { const v = await load(id); if (full(v) || v?.found) dirty[id] = Date.now(); }
  keepIn('stubs-sync', link); keepIn('stubs-dirty', dirty); navigator.storage?.persist?.().catch(() => {}); return sync();
}
// The first copy that has photos turns sync on. The next copy opened within the hour joins by itself, and after that one the door is closed.
const me = crypto.randomUUID(), full = v => v && (v.note || v.pics?.length || v.edits?.length);
async function pair() {
  if (link.code || !DRIVE || self !== top) return;
  try {
    const r = await drive('pair', { me }); if (r.code) { await connect(r.code, 'list'); return; }
    if (!r.open || !(await tx('readonly', s => s.getAll())).some(full)) return;
    await connect(btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''), 'start');
  } catch {}
}
const copyCode = () => navigator.clipboard.writeText('stubs-' + link.code);
const syncBox = () => link.code ? `<div class="sync"><p>Kept in the Stubs folder in your Google Drive. Safari and the Home Screen app stay in step.</p><p role="status">${esc(told)}</p><button class="btn line" id="copy">Copy the code for another phone or computer</button></div>`
  : !DRIVE ? '<p>They are kept on this phone only. Save a copy now and then.</p>' : `<div class="sync"><p>They are on this phone only until sync connects. If you have a code from another copy, copy it and tap Connect.</p><button class="btn line" id="join">Connect</button><p role="status">${esc(told)}</p></div>`;
addEventListener('click', async e => {
  if (e.target.id === 'copy') { try { await copyCode(); tellSync('Copied. On the other one, open Tallies and tap Connect.'); } catch { tellSync('The code could not be copied.'); } }
  if (e.target.id === 'join') try { const m = /stubs-([\w-]{43})(?![\w-])/.exec(await navigator.clipboard.readText()); if (!m) throw Error('There is no code to paste. Tap Copy the code on the other one first.'); tellSync('Connecting.'); await connect(m[1], 'list'); const t = told; $('.sync').outerHTML = syncBox(); tellSync(t); } catch (x) { tellSync(x.message); }
});
addEventListener('visibilitychange', () => { if (!document.hidden) link.code ? sync() : pair(); }); addEventListener('online', sync);

function chat(id) {
  for (const k of ['stubs-link', 'stubs-pass']) localStorage.removeItem(k);
  const f = $('.chat'), log = $('.log', f), ta = $('textarea', f), go = $('.ask button', f), t = talks[id] ||= [];
  const here = () => f.isConnected;
  const draw = () => {
    log.innerHTML = t.map((m, i) => `<p class="${m.me ? 'me' : 'it'}">${esc(m.text)}</p>${m.done?.length ? `<ul>${m.done.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${m.batch && !m.undone ? `<button type="button" data-undo="${i}">${m.old ? 'Undo the last one' : 'Undo'}</button>` : m.undone ? '<p class="it">Undone.</p>' : ''}`).join('') + (busy === id ? '<p class="it wait">Working on it. Looking things up can take a minute.</p>' : '');
    log.hidden = !t.length && busy !== id; go.disabled = !!busy; log.scrollTop = log.scrollHeight;
  };
  const again = async () => { const y = scrollY; hear(); if (location.hash === '#show-' + id) { show(id); square(view); scrollTo(0, y); } };
  ta.onfocus = async () => {
    if (t.length) return;
    const l = (await load(id).catch(() => 0))?.edits; if (l?.length && !t.length && here()) { t.push({ text: `This page has ${l.length === 1 ? 'one earlier change' : l.length + ' earlier changes'} from here.`, batch: l.at(-1).at, old: true }); draw(); }
  };
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(132, ta.scrollHeight + 4) + 'px'; };
  ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit(); } };
  f.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.undo) {
      const m = t[+b.dataset.undo]; b.disabled = true;
      try { const v = await load(id); const gone = v.edits.find(x => x.at === m.batch); v.edits = v.edits.filter(x => x.at !== m.batch); for (const c of gone?.changes || []) if (c.op === 'add_note') v.note = v.note.replace(c.text, '').trim(); await save(id, v); lead(id, v); m.undone = true; await again(); } catch (x) { t.push({ text: `That didn't undo. ${x.message}` }); draw(); }
    }
  };
  f.onsubmit = async e => {
    e.preventDefault(); const say = ta.value.trim(); if (!say || busy) return;
    const past = t.filter(m => !m.bad && !m.old).slice(-8).map(m => ({ role: m.me ? 'user' : 'assistant', text: m.text + (m.done?.length ? `\n[${m.undone ? 'Undone by the user' : 'Done'}: ${m.done.join('; ')}]` : '') }));
    t.push({ me: true, text: say }); ta.value = ''; ta.oninput(); busy = id; draw();
    try {
      const r = await call({ show: brief(byId[id]), past, say }), v = await load(id) || { note: '', pics: [] }, ok = [], done = [], trial = JSON.parse(JSON.stringify(byId[id]));
      for (const c of (r.changes || []).slice(0, 40)) {
        try { if (c.op === 'add_picture') { const im = await loads(web(c.img)); c.w = im.naturalWidth; c.h = im.naturalHeight; } done.push(change(trial, c)); ok.push(c); }
        catch (x) { done.push(c.op === 'add_picture' ? `Left out a picture that would not load: ${txt(c.title, 160)}` : `Skipped one change. ${x.message}.`); }
      }
      const at = ok.length ? Date.now() : 0;
      if (at) { (v.edits ||= []).push({ at, changes: ok }); for (const c of ok) if (c.op === 'add_note') v.note = (v.note ? v.note.trim() + '\n' : '') + txt(c.text, 2000); await save(id, v); lead(id, v); }
      t.push({ text: r.say || 'Done.', done, batch: at }); busy = ''; if (at) return again();
    } catch (x) { t.push({ text: x.message, bad: true }); }
    busy = ''; const now = $('.chat'); if (now && location.hash === '#show-' + id) now === f ? draw() : chat(id);
  };
  draw();
}

// ---- Finding pictures without leaving the app. Two open libraries answer at once from the phone; the script looks through the rest of the web.
async function edit(id, f) { const v = await load(id) || { note: '', pics: [] }; v.edits ||= []; f(v); v.edits = v.edits.filter(x => x.changes.length); await save(id, v); lead(id, v); hear(); }
const keep = (id, x) => edit(id, v => { const c = { op: 'add_picture', kind: x.kind, when: x.when, title: x.title, by: x.by, url: x.url, img: x.img, w: x.w, h: x.h }; change(byId[id], c); v.edits.push({ at: Date.now(), changes: [c] }); });
const drop = (id, img) => edit(id, v => { if (byId[id].pics.filter(p => !p.mine).length < 2) throw Error('Each page keeps at least one picture'); v.edits.forEach(e => e.changes = e.changes.filter(c => c.img !== img)); });
const lift = (id, img) => edit(id, v => { delete v.main; v.edits.push({ at: Date.now(), changes: [{ op: 'main_picture', img }] }); });
const bare = h => new DOMParser().parseFromString(String(h || ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
const ask = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw Error(r.status); return r.json(); };
const flickr = async q => (await ask('https://api.openverse.org/v1/images/?page_size=20&q=' + encodeURIComponent(q))).results.filter(x => x.source !== 'wikimedia' && web(x.url)).map(x => ({ img: web(x.url), small: x.url.replace(/(staticflickr\.com\/.*_\w+)_b\.jpg$/, '$1_n.jpg'), url: web(x.foreign_landing_url), by: x.source === 'flickr' ? 'Flickr' : txt(x.source, 40), name: bare(x.title) || 'Untitled', who: x.creator, lic: `CC ${x.license.toUpperCase()}${x.license_version ? ' ' + x.license_version : ''}`, w: x.width, h: x.height, all: `${x.title} ${(x.tags || []).map(t => t.name).join(' ')}` }));
const commons = async q => Object.values((await ask('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=20&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1280&iiextmetadatafilter=DateTimeOriginal|Artist|LicenseShortName|ImageDescription&gsrsearch=' + encodeURIComponent(q + ' filetype:bitmap'))).query?.pages || {}).sort((a, b) => a.index - b.index).map(p => { const i = p.imageinfo[0], m = i.extmetadata || {}, g = i.thumburl?.split('?')[0] || i.url, name = p.title.replace(/^File:|\.\w+$/g, '').replace(/_/g, ' '); return { img: g, small: g.replace('/1280px-', '/500px-'), url: i.descriptionurl, by: 'Wikimedia Commons', name, who: bare(m.Artist?.value), lic: bare(m.LicenseShortName?.value), date: bare(m.DateTimeOriginal?.value), w: i.width, h: i.height, all: `${name} ${bare(m.ImageDescription?.value)}` }; });
const plainly = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
// What the web search found is remembered on the phone, so opening a night again doesn't use up another search.
const finds = {};
async function remember(id, l) { const v = await load(id) || { note: '', pics: [] }; v.found = l; await save(id, v); }
// Results saved the older way, on this copy only, move to where sync can see them.
async function gather() { for (const k of Object.keys(localStorage).filter(k => k.startsWith('found2-'))) { const id = k.slice(7), l = read(k, null); if (byId[id] && l && !(await load(id))?.found) await remember(id, l); localStorage.removeItem(k); } }
const SHELF = { n: 'From this night', t: 'From the same tour', s: 'Tour shirts', p: 'The venue', f: 'Same festival, other years', b: 'The band at other times' };
function hunt(id) {
  const s = byId[id], f = finds[id] ||= { web: null, libs: null }, d = document.createElement('dialog'), act = s.act.replace(/["“”]/g, '').split(/ & (?=Yeah)/)[0]; let changed = false;
  d.className = 'hunt'; d.setAttribute('aria-labelledby', 'night');
  d.innerHTML = `<header><h2 id="night">${esc(s.act)}</h2><p>${esc(s.nice)}, ${esc(s.venue)}.<br>Tap a picture to save it.</p><button type="button" class="x" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header><div class="out" aria-live="polite"></div>`;
  document.body.append(d); const out = $('.out', d);
  const has = x => s.pics.some(p => p.img === x.img);
  let list = [];
  const draw = () => {
    if (!d.isConnected) return;
    const seen = new Set(); list = [...(f.web || []), ...(f.libs || [])].filter(x => !f.gone?.has(x.img) && !seen.has(x.img) && seen.add(x.img));
    const tile = x => `<button class="shot" data-i="${list.indexOf(x)}" style="${span(x)}" aria-pressed="${has(x)}" aria-label="${esc(x.title)}"><img src="${esc(x.small || x.img)}" alt="" referrerpolicy="no-referrer" loading="lazy"></button>`, shelf = x => x.kind === 'shirt' && x.when !== 'n' ? 's' : x.when;
    out.innerHTML = Object.entries(SHELF).map(([k, name]) => {
      const l = list.filter(x => shelf(x) === k), note = k !== 'n' ? '' : f.busy ? `<p class="wait">Searching the web. This takes up to a minute.</p>` : f.bad ? `<p class="wait">The web search stopped. ${esc(f.bad)}</p>` : l.length ? '' : '<p class="wait">Nothing from this night so far.</p>';
      return l.length || note ? `<section><h2>${name}</h2>${note}${l.length ? `<div class="wall">${l.map(tile).join('')}</div>` : ''}</section>` : '';
    }).join('') + // DuckDuckGo has no way for an app to show its pictures, so it opens with the night filled in and a copied picture is pasted back here.
      (f.busy ? '' : `<section class="duck"><h2>Not here?</h2><div class="two"><a class="btn line" href="https://duckduckgo.com/?iax=images&ia=images&q=${encodeURIComponent(`${act} ${s.venue} ${s.city.split(',')[0]} ${s.nice.replace(',', '')}`)}" target="_blank" rel="noopener noreferrer">DuckDuckGo</a><button class="btn line" id="paste">Paste picture</button></div><p role="status">${esc(f.said || 'Hold a picture there and choose Copy. Then paste it here.')}</p><button class="plain" id="again">Search the web again</button></section>`);
    pack(out);
  };
  // Flickr and Wikimedia Commons, for the band and the venue
  const dress = (l, when) => l.filter(x => x.img && !(x.w < 300)).map(x => { const on = [x.date, x.all].some(t => t && t.includes(id)), y = (x.date || '').match(/\b(19|20)\d\d\b/)?.[0]; return { img: x.img, small: x.small, url: x.url, by: x.by, w: x.w, h: x.h, y, kind: 'photo', when: on ? 'n' : when, title: [txt(x.name, 90) + (y && !x.name.includes(y) ? ` (${y})` : ''), x.who && `by ${txt(x.who, 50)}`, x.lic].filter(Boolean).join(', ') }; });
  const names = (l, n, k = 'all') => { const say = t => ` ${plainly(t).replace(/theatre/g, 'theater')} `, a = say(n).replace(/^ the /, ' '), by = {}; return l.filter(x => say(x[k]).includes(a) && (by[x.who] = (by[x.who] || 0) + 1) < 4); };
  async function libraries() {
    const get = async l => (await Promise.allSettled(l)).flatMap(x => x.value || []), town = s.city.split(',')[0], year = +id.slice(0, 4), far = x => x.y ? Math.abs(x.y - year) : 15;
    const [band, place] = await Promise.all([get([flickr(`"${act}" (band | concert | live | music)`), commons(`"${act}" (concert OR band OR live OR music)`)]), get([flickr(`"${s.venue}" ${town}`), commons(`"${s.venue}" ${town}`)])]);
    f.libs = [...dress(names(place, s.venue, 'name'), 'p').slice(0, 6), ...dress(names(band, act), 'b').sort((a, b) => far(a) - far(b)).slice(0, 9)]; draw();
  }
  async function wide() {
    f.busy = true; f.bad = ''; draw();
    try {
      const r = await call({ find: { act: s.act, with: s.with, venue: s.venue, city: s.city, date: id } });
      const l = await Promise.all((r.pictures || []).slice(0, 30).map(async p => { try { const im = await loads(web(p.img)); return Math.max(im.naturalWidth, im.naturalHeight) < 240 ? 0 : { img: web(p.img), url: web(p.url), by: txt(p.by, 80), title: txt(p.title, 240), kind: KIND[p.kind] ? p.kind : 'photo', when: SHELF[p.when] ? p.when : 'b', w: im.naturalWidth, h: im.naturalHeight }; } catch { return 0; } }));
      f.web = l.filter(Boolean); await remember(id, f.web);
    } catch (x) { f.bad = x.message; }
    f.busy = false; draw();
  }
  // Safari only allows this straight from a tap, so the clipboard is read before anything else happens.
  async function paste() {
    const tell = t => { f.said = t; const p = $('.duck p', d); if (p) p.textContent = t; };
    try {
      if (!navigator.clipboard?.read) throw Error('This browser cannot paste pictures. Save it to Photos, then tap Add yours on the show page.');
      const got = await navigator.clipboard.read(), read = async type => { const i = got.find(x => x.types.includes(type)); return i && i.getType(type); };
      const kind = got.flatMap(x => x.types).find(x => x.startsWith('image/')), blob = kind && await read(kind);
      if (blob) { tell('Saving.'); const v = await load(id) || { note: '', pics: [] }, pic = await shrink(blob); if (v.pics.includes(pic)) return tell('That picture is already saved.'); v.pics.push(pic); await save(id, v); lead(id, v); changed = true; return tell('Saved to this show.'); }
      const html = await (await read('text/html'))?.text(), link = web(html && new DOMParser().parseFromString(html, 'text/html').querySelector('img')?.src || (await (await read('text/plain'))?.text())?.trim());
      if (!link) return tell('There is no picture to paste. Hold the picture and choose Copy first.');
      tell('Saving.'); const im = await loads(link).catch(() => { throw Error('That was a link to a page, not a picture. Hold the picture itself and choose Copy.'); }), x = { kind: 'photo', when: 'n', title: 'Picture you added', by: new URL(link).hostname.replace(/^www\./, ''), url: link, img: link, w: im.naturalWidth, h: im.naturalHeight };
      if (has(x)) return tell('That picture is already saved.'); await keep(id, x); changed = true; tell('Saved to this show.');
    } catch (x) { tell(x.name === 'NotAllowedError' ? 'Nothing was pasted. Tap Paste picture again, then tap the small Paste bubble.' : x.message); }
  }
  d.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('.x')) return d.close();
    if (b.id === 'paste') return paste();
    if (b.id === 'again') return wide();
    if (b.matches('.shot')) { const x = list[b.dataset.i], on = has(x); b.disabled = true; try { await (on ? drop(id, x.img) : keep(id, x)); changed = true; b.setAttribute('aria-pressed', !on); } catch (z) { b.setAttribute('aria-label', z.message); } b.disabled = false; }
  };
  out.addEventListener('error', e => { if (e.target.tagName === 'IMG') { const x = list[e.target.closest('.shot').dataset.i]; if (x.small && x.small !== x.img && e.target.src !== x.img) e.target.src = x.img; else { (f.gone ||= new Set()).add(x.img); e.target.closest('.shot').remove(); } } }, true);
  d.onclose = () => { d.remove(); if (changed && location.hash === '#show-' + id) { const y = scrollY; show(id); square(view); scrollTo(0, y); } };
  addEventListener('hashchange', () => d.open && d.close(), { once: true });
  d.showModal(); d.focus(); draw();
  if (!f.libs) libraries();
  if (!f.web && !f.busy) load(id).catch(() => {}).then(v => { if (v?.found) { f.web = v.found; draw(); } else if (!f.busy) wide(); });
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
  <section class="sec"><h2>Your photos, notes and changes</h2>${syncBox()}<button class="btn" id="out">Save a copy</button><input type="file" id="in" accept="application/json,.json"><label class="btn line" for="in">Bring a copy back</label><p id="say" role="status"></p><p id="cost"></p></section>`;
  if (link.code) call({ spent: true }).then(r => { const p = $('#cost'); if (p) p.textContent = `Claude has cost about $${r.spent.dollars.toFixed(2)} this month in this app.`; }).catch(() => {});
  const say = t => $('#say').textContent = t;
  $('#out').onclick = async () => { if (self !== top) return say('Saving a copy works from the home-screen version, not this preview.'); try { const d = await db(), all = {}; await new Promise((ok, no) => { const r = d.transaction('mine').objectStore('mine').openCursor(); r.onsuccess = () => { const c = r.result; if (c) { all[c.key] = c.value; c.continue(); } else ok(); }; r.onerror = () => no(r.error); }); const f = new File([JSON.stringify(all)], 'stubs-copy.json', { type: 'application/json' }); if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); } say(`Copied ${Object.keys(all).length} shows.`); } catch (e) { if (e.name !== 'AbortError') say(`That didn't work. ${e.message}`); } };
  $('#in').onchange = async e => { try { const all = JSON.parse(await e.target.files[0].text()); let k = 0; for (const [id, v] of Object.entries(all)) if (byId[id] && v && Array.isArray(v.pics)) { const cur = await load(id) || { note: '', pics: [] }; const note = !cur.note || cur.note === v.note ? String(v.note || '') : v.note ? cur.note + '\n' + v.note : cur.note; const next = { note, pics: [...new Set([...cur.pics, ...v.pics.filter(p => /^data:image\/jpeg;base64,/.test(p))])], ...(cur.main && { main: cur.main }), ...((cur.found || v.found) && { found: cur.found || v.found }), edits: cur.edits?.length ? cur.edits : Array.isArray(v.edits) ? v.edits : [] }, i = v.main ? next.pics.indexOf(v.pics[v.main.i]) : -1; if (!cur.main && i >= 0) next.main = { i, ...await measure(next.pics[i]) }; await save(id, next); lead(id, next); k++; } hear(); say(`Added notes and photos to ${k} shows.`); } catch (x) { say(`That file couldn't be read. ${x.message}`); } };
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
Promise.race([leads().catch(() => {}), new Promise(r => setTimeout(r, 1200))]).then(() => { addEventListener('hashchange', go); go(); gather().catch(() => {}).then(() => link.code ? sync() : pair()); });
if ('serviceWorker' in navigator && location.protocol === 'https:' && /github\.io$/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
