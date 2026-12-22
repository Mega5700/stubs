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
const REL = { t: { poster: 'Poster from the same tour', ticket: 'Ticket from the same tour' }, p: { photo: 'Photo of the venue', poster: 'Flyer from the venue' }, b: { photo: 'Photo of the band, another year', poster: 'Poster from another year', release: 'Their live album' }, a: { album: 'Album from then' } };
const what = x => x.rel === 'n' ? '' : REL[x.rel]?.[x.t] || KIND[x.t];
// Pictures live on other people's sites. Ask eBay for the size needed, and leave the rest alone.
const sized = (u, w) => u.replace(/(i\.ebayimg\.com\/.*\/s-l)\d+\./, `$1${w > 600 ? 1600 : 500}.`);
const ratio = x => x.w ? x.w / x.h : .75;
// If a picture is gone, the next one for that night takes its place; when none is left, the name stands in.
const pic = (s, eager, extra = '') => `<span class="pic${extra}" data-s="${s.id}" data-n="0" style="aspect-ratio:${ratio(s.pics[0]).toFixed(3)}"><img src="${esc(sized(s.pics[0].img, eager ? 900 : 500))}" alt="" referrerpolicy="no-referrer" ${eager ? '' : 'loading="lazy"'} decoding="async">${s.have ? '<span class="own"></span>' : ''}</span>`;
addEventListener('error', e => {
  const im = e.target, p = im.closest?.('.pic'); if (!p || im.tagName !== 'IMG') return;
  const s = byId[p.dataset.s], n = ++p.dataset.n && +p.dataset.n, x = s.pics[n];
  if (x) { im.src = sized(x.img, 500); if (!p.classList.contains('sq')) p.style.aspectRatio = ratio(x); const t = p.closest('.card')?.querySelector('.what'); if (t) t.textContent = what(x); }
  else { im.remove(); p.classList.add('bare'); p.insertAdjacentHTML('afterbegin', `<b>${esc(s.act)}</b>`); }
}, true);
const card = (s, wide) => { const w = what(s.pics[0]); return `<a class="card${wide ? ' ' + wide : ''}" href="#show-${s.id}">${pic(s)}<p>${wide === 'solo' ? `<em>${esc(s.hook)}</em>` : ''}<strong>${esc(s.act)}</strong>${esc(s.venue)}<span class="what">${w}</span></p></a>`; };
// Tickets run the full width. Everything else hangs in two columns, each picture at its own shape.
function hang(l) {
  let out = '', run = [];
  const flush = () => { if (run.length === 1) out += card(run[0], ratio(run[0].pics[0]) > 1.2 ? 'full' : 'solo'); else if (run.length) { const c = [[], []], h = [0, 0]; for (const s of run) { const k = h[1] < h[0] ? 1 : 0; c[k].push(card(s)); h[k] += 1 / ratio(s.pics[0]) + .5; } out += `<div class="cols"><div>${c[0].join('')}</div><div>${c[1].join('')}</div></div>`; } run = []; };
  for (const s of l) if (ratio(s.pics[0]) > 1.75) { flush(); out += card(s, 'full'); } else run.push(s);
  flush(); return out;
}

// Next anniversary
function nextUp() {
  const now = new Date(), t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return S.map(s => { const d = day(s.id); let n = new Date(t.getFullYear(), d.getMonth(), d.getDate()); if (n < t) n = new Date(t.getFullYear() + 1, d.getMonth(), d.getDate()); return { s, n, days: Math.round((n - t) / 864e5), yrs: n.getFullYear() - d.getFullYear() }; }).sort((a, b) => a.days - b.days || b.yrs - a.yrs)[0];
}
const state = { seg: 'all', q: '', y: 0 };
const SEG = [['all', 'All'], ['90', 'To 1999'], ['00', '2000s'], ['10', '2010s'], ['own', 'In Plex']];

function shows() {
  const u = nextUp(), s = u.s;
  const when = u.days === 0 ? `${u.yrs} years ago today` : u.days === 1 ? `${u.yrs} years ago tomorrow` : `${u.yrs} years this ${u.n.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`;
  view.innerHTML = `<header class="head"><h1>Stubs</h1><p>${S.length} nights<br>${S[0].id.slice(0, 4)} to ${S.at(-1).id.slice(0, 4)}</p></header>
  <a class="next" style="${inks(s)}" href="#show-${s.id}">${pic(s, 1)}<div><span class="when">${when}</span><b>${esc(s.act)}</b><span>${esc(s.hook)}</span></div></a>
  <div class="find"><input type="search" placeholder="Band, venue, city, song or year" aria-label="Search shows" value="${esc(state.q)}"></div>
  <div class="seg" role="group" aria-label="Filter">${SEG.map(([k, n]) => `<button data-k="${k}" aria-pressed="${k === state.seg}">${n}</button>`).join('')}</div><div id="wall"></div>`;
  const wall = () => {
    const q = state.q.trim().toLowerCase();
    const hit = S.filter(x => (state.seg === 'all' || (state.seg === 'own' ? x.have : state.seg === '90' ? x.id < '2000' : x.id.startsWith('20' + state.seg[0]))) && (!q || (x.text ||= [x.id, x.nice, x.act, x.with, x.venue, x.city, ...(x.sets || []).flatMap(z => z[1].map(w => w[0]))].join(' ').toLowerCase()).includes(q)));
    const years = {}; hit.forEach(x => (years[x.id.slice(0, 4)] ||= []).push(x));
    $('#wall').innerHTML = Object.entries(years).map(([y, l]) => `<section class="year"><h2>${y}</h2>${hang(l)}</section>`).join('') || `<p class="none">Nothing matches. Try part of a name, a city or a song title.</p>`;
  };
  wall();
  $('.find input').oninput = e => { state.q = e.target.value; wall(); };
  $('.seg').onclick = e => { const k = e.target.dataset.k; if (!k) return; state.seg = k; view.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); wall(); const top = $('.seg').offsetTop; if (scrollY > $('#wall').offsetTop) scrollTo(0, $('#wall').offsetTop - 60); };
}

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
  <button class="cover shot" data-n="0" aria-label="See the picture larger">${pic({ ...s, have: null }, 1)}</button><p class="credit">${what(s.pics[0]) ? what(s.pics[0]) + '. ' : ''}${esc(s.pics[0].title)}. <a href="${esc(s.pics[0].url)}" target="_blank" rel="noopener noreferrer">${esc(s.pics[0].by)}</a></p>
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
  const draw = () => { const x = s.pics[n]; d.innerHTML = `<div class="pan"><img src="${esc(sized(x.img, 1600))}" alt="${esc(x.title)}" referrerpolicy="no-referrer"></div><div class="bar"><p><b>${what(x) || KIND[x.t]}</b>${esc(x.title)}<br><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${x.t === 'video' ? 'Watch at' : x.t === 'tape' ? 'Listen at' : 'See it at'} ${esc(x.by)}</a></p><div>${s.pics.length > 1 ? '<button data-go="-1" aria-label="Previous"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button data-go="1" aria-label="Next"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>' : ''}<button data-go="0" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div></div>`; };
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
async function mine(id) {
  const box = $('.mine'), ta = $('textarea'), pic = $('#pic'), oops = e => { box.innerHTML = `<p style="grid-column:1/-1">That didn't save on this device. ${esc(e && e.message || '')}</p>`; };
  let v = { note: '', pics: [] };
  const draw = () => { box.innerHTML = v.pics.map((p, i) => `<figure><img src="${p}" alt="Your photo ${i + 1}"><button data-i="${i}" aria-label="Remove photo ${i + 1}">&times;</button></figure>`).join(''); };
  try { v = await load(id) || v; } catch (e) { return oops(e); }
  if (!ta.isConnected) return;
  ta.value = v.note; draw(); let t;
  ta.oninput = () => { v.note = ta.value; clearTimeout(t); t = setTimeout(() => save(id, v).catch(oops), 300); };
  ta.onblur = () => save(id, v).catch(oops);
  pic.onchange = async () => { try { for (const f of [...pic.files]) v.pics.push(await shrink(f)); await save(id, v); draw(); } catch (e) { oops(e); } pic.value = ''; };
  box.onclick = async e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.sure) { v.pics.splice(+b.dataset.i, 1); await save(id, v).catch(oops); draw(); } else { b.dataset.sure = 1; b.textContent = 'Remove?'; b.style.cssText = 'width:auto;padding:0 12px;font-size:15px'; } };
}

const thumbs = l => `<div class="thumbs">${l.map(s => `<a href="#show-${s.id}" aria-label="${esc(s.act)}, ${s.nice}">${pic(s, 0, ' sq')}</a>`).join('')}</div>`;
function places() {
  const m = {}; S.forEach(s => (m[s.venue === 'The Fillmore Auditorium' ? 'Fillmore Auditorium' : s.venue] ||= []).push(s));
  const l = Object.entries(m).sort((a, b) => b[1].length - a[1].length || (a[1][0].id < b[1][0].id ? -1 : 1));
  const big = l.filter(x => x[1].length > 1), cities = {}; l.filter(x => x[1].length === 1).forEach(([v, [s]]) => (cities[s.city] ||= []).push(s));
  view.innerHTML = `<header class="head"><h1>Places</h1><p>${l.length} venues<br>${new Set(S.map(s => s.city)).size} towns</p></header>${big.map(([v, x]) => `<section class="place"><h2>${esc(v)}</h2><p>${esc(x[0].city)}. ${names[x.length] || x.length} nights, ${x[0].id.slice(0, 4)} to ${x.at(-1).id.slice(0, 4)}.</p>${thumbs(x)}</section>`).join('')}
  ${Object.entries(cities).map(([c, x]) => `<section class="place"><h2>${esc(c)}</h2><p>${x.map(s => esc(s.venue)).join(', ')}</p>${thumbs(x)}</section>`).join('')}`;
}
function tallies() {
  const acts = {}; const ALIAS = { 'The Breeders': 'The Breeders', 'Medeski Martin & Wood': 'Medeski Martin & Wood' };
  const add = (n, s) => { n = ALIAS[n] || n; if (!(acts[n] ||= []).includes(s)) acts[n].push(s); };
  S.forEach(s => { s.act.split(/ & (?=Yeah)/).forEach(n => add(n, s)); (s.with || '').split(', ').forEach(n => n && n !== 'Bumbershoot' && n !== 'Great GoogaMooga' && add(n, s)); });
  const top = Object.entries(acts).filter(x => x[1].length > 1 && x[0] !== 'RockyGrass' && !/Benjamin|Glaser/.test(x[0])).sort((a, b) => b[1].length - a[1].length || (a[1][0].id < b[1][0].id ? -1 : 1));
  const songs = Object.entries(heard).filter(x => x[1].length > 2).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const yrs = Array.from({ length: 32 }, (_, i) => 1987 + i), n = yrs.map(y => S.filter(s => s.id.startsWith(y))), max = Math.max(...n.map(x => x.length)), peak = yrs.filter((_, i) => n[i].length === max);
  view.innerHTML = `<header class="head"><h1>Tallies</h1></header>
  <section class="sec"><h2>${peak.join(' and ')} ${peak.length > 1 ? 'were the big years' : 'was the big year'}</h2><p>${names[max] || max} shows${peak.length > 1 ? ' each' : ''}. One block is one night, in the color of its picture.</p><div class="chart" role="img" aria-label="Shows per year. ${n.map((x, i) => x.length ? yrs[i] + ': ' + x.length : '').filter(Boolean).join(', ')}">${n.map(x => `<div>${x.map(s => `<i style="background:${s.pal || 'var(--accent)'}"></i>`).join('')}</div>`).join('')}</div><div class="axis"><span>1987</span><span>1997</span><span>2007</span><span>2018</span></div></section>
  <section class="sec"><h2>Seen more than once</h2>${top.map(([a, l]) => `<div class="band"><b>${l.length}</b><div><p>${esc(a)}</p><div>${l.map(s => `<a href="#show-${s.id}" aria-label="${s.nice}">${pic({ ...s, have: null }, 0, ' sq')}</a>`).join('')}</div></div></div>`).join('')}</section>
  <section class="sec"><h2>Songs you've heard most</h2><p>From the ${S.filter(s => s.sets).length} shows with a setlist.</p><ol class="songs">${songs.map(([t, l]) => `<li><span>${esc(t)} <small>${esc(byId[l[0]].act)}</small></span><b>${l.length}</b></li>`).join('')}</ol></section>
  <section class="sec"><h2>Your photos and notes</h2><p>They are kept on this phone only. Save a copy now and then.</p><button class="btn" id="out">Save a copy</button><input type="file" id="in" accept="application/json,.json"><label class="btn line" for="in">Bring a copy back</label><p id="say" role="status"></p></section>`;
  const say = t => $('#say').textContent = t;
  $('#out').onclick = async () => { if (self !== top) return say('Saving a copy works from the home-screen version, not this preview.'); try { const d = await db(), all = {}; await new Promise((ok, no) => { const r = d.transaction('mine').objectStore('mine').openCursor(); r.onsuccess = () => { const c = r.result; if (c) { all[c.key] = c.value; c.continue(); } else ok(); }; r.onerror = () => no(r.error); }); const f = new File([JSON.stringify(all)], 'stubs-copy.json', { type: 'application/json' }); if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); } say(`Copied ${Object.keys(all).length} shows.`); } catch (e) { if (e.name !== 'AbortError') say(`That didn't work. ${e.message}`); } };
  $('#in').onchange = async e => { try { const all = JSON.parse(await e.target.files[0].text()); let k = 0; for (const [id, v] of Object.entries(all)) if (byId[id] && v && Array.isArray(v.pics)) { const cur = await load(id) || { note: '', pics: [] }; const note = !cur.note || cur.note === v.note ? String(v.note || '') : v.note ? cur.note + '\n' + v.note : cur.note; await save(id, { note, pics: [...new Set([...cur.pics, ...v.pics.filter(p => /^data:image\/jpeg;base64,/.test(p))])] }); k++; } say(`Added notes and photos to ${k} shows.`); } catch (x) { say(`That file couldn't be read. ${x.message}`); } };
}

let cameFrom = '', last = '';
const pos = {};
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
function go() {
  const h = location.hash || '#shows', m = h.match(/^#show-(.+)/);
  if (m && !/^#show-/.test(last)) cameFrom = last || '#shows';
  document.body.classList.toggle('open', !!m);
  const tab = h === '#places' ? 'places' : h === '#tallies' ? 'tallies' : 'shows';
  document.querySelectorAll('#tabs a').forEach(a => a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  m ? show(m[1]) : tab === 'places' ? places() : tab === 'tallies' ? tallies() : shows();
  scrollTo(0, m ? 0 : pos[h] || 0); last = h;
}
addEventListener('scroll', () => { if (last && !last.startsWith('#show-') && last === (location.hash || '#shows')) pos[last] = scrollY; }, { passive: true });
addEventListener('hashchange', go); go();
if ('serviceWorker' in navigator && location.protocol === 'https:' && /github\.io$/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
