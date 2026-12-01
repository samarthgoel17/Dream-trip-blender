(function (DTB) {
    'use strict';

    const {
        $, $$, clamp, esc, cap,
        MONTHS, VIBES, RATES, DESTS,
        W, TOL_T, rankDestinations, SLOTS, mkAct, generateItinerary, fairness, dayType,
        findAct, removeAct, moveAct, dropAct, swapAct, addAct,
        costEstimate, budgetVerdict, reduced, mobile, hasGSAP,
        S, state, nm, fmtMoney, curRow,
        buildScene3D,
        measure, sCoord, car, Counters, startLoop, scrollToEl,
        initMotion, bindDayMotion, softRefresh
    } = DTB;

    /* ===== 8. UI ===== */
const seg = (name, label, opts, val, f) => `<div class="seg" role="radiogroup" aria-label="${label}">${opts.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}" data-f="${f}" ${v === val ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
function profileHTML(k) {
    const role = k === 'A' ? 'Mountains' : 'Beaches', icon = k === 'A' ? '<path d="M2 19 9 6l4 7 3-4 6 10z"/>' : '<path d="M2 9c3-4 5 4 8 0s5 4 8 0 4 2 4 2M2 15c3-4 5 4 8 0s5 4 8 0 4 2 4 2"/>';
    return `<div class="pwrap" data-p="${k}"><article class="profile glass ${k}" aria-label="Traveler ${k} preferences (${role})">
  <header class="phead"><span class="role"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>Traveler ${k} &middot; ${role}</span>
    <input class="pname" id="name-${k}" data-f="name" type="text" maxlength="22" spellcheck="false" aria-label="Name for Traveler ${k}"></header>
  <fieldset><legend>Climate</legend>
    <div class="row"><span>Comfortable temperature</span><output id="tout-${k}"></output></div>
    <div class="dual"><div class="track"></div><div class="fill" id="fill-${k}"></div>
      <input type="range" id="tmin-${k}" data-f="tmin" min="-5" max="40" step="1" aria-label="Minimum comfortable temperature, degrees Celsius">
      <input type="range" id="tmax-${k}" data-f="tmax" min="-5" max="40" step="1" aria-label="Maximum comfortable temperature, degrees Celsius"></div>
    <div class="row"><span>Humidity &amp; cold tolerance</span></div>
    ${seg('tol-' + k, 'Humidity and cold tolerance', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], state.prof[k].tol, 'tol')}
  </fieldset>
  <fieldset><legend>Budget</legend>
    <div class="row"><label for="bud-${k}">Total trip budget per person</label><output id="bout-${k}"></output></div>
    <input type="range" class="rng" id="bud-${k}" data-f="budget" min="20000" max="600000" step="5000">
    <div class="row"><span>Flexibility</span></div>
    ${seg('flex-' + k, 'Budget flexibility', [['strict', 'Strict'], ['flexible', 'Flexible']], state.prof[k].flex, 'flex')}
  </fieldset>
  <fieldset><legend>Vibe</legend>
    <div class="chips" role="group" aria-label="Vibes for Traveler ${k}">${VIBES.map(v => `<button type="button" class="chip" data-vibe="${v}" aria-pressed="false">${cap(v)}</button>`).join('')}</div>
    <div class="row"><label for="act-${k}">Activity level</label><output id="aout-${k}"></output></div>
    <input type="range" class="rng" id="act-${k}" data-f="act" min="1" max="5" step="1">
  </fieldset></article></div>`;
}
const setP = el => el.style.setProperty('--p', ((el.value - el.min) / (el.max - el.min) * 100) + '%');
const ACT_LABELS = ['', 'Chill', 'Easy', 'Balanced', 'Active', 'Intense'];
function syncProfile(k, withName) {
    const p = state.prof[k], root = $(`[data-p="${k}"]`);
    if (withName) $('#name-' + k).value = state.names[k];
    $('#tmin-' + k).value = p.tmin; $('#tmax-' + k).value = p.tmax;
    $('#tout-' + k).textContent = `${p.tmin}\u2013${p.tmax} \u00B0C`;
    const f = $('#fill-' + k); f.style.left = ((p.tmin + 5) / 45 * 100) + '%'; f.style.width = ((p.tmax - p.tmin) / 45 * 100) + '%';
    const b = $('#bud-' + k); b.value = p.budget; setP(b); $('#bout-' + k).textContent = fmtMoney(p.budget);
    const a = $('#act-' + k); a.value = p.act; setP(a); $('#aout-' + k).textContent = `${p.act} \u00B7 ${ACT_LABELS[p.act]}`;
    $$('[data-vibe]', root).forEach(c => c.setAttribute('aria-pressed', p.vibes.includes(c.dataset.vibe)));
    $$('input[data-f=tol]', root).forEach(r => r.checked = r.value === p.tol);
    $$('input[data-f=flex]', root).forEach(r => r.checked = r.value === p.flex);
}
function syncTrip() {
    $('#days').value = state.days; setP($('#days')); $('#days-out').textContent = state.days + ' days';
    $('#month').value = state.month; $$('input[name=cur]').forEach(r => r.checked = r.value === state.cur);
}
function renderNames() {
    $$('[data-name]').forEach(el => el.textContent = nm(el.dataset.name));
    $('#th-a').textContent = nm('A'); $('#th-b').textContent = nm('B');
}
let rafPending = false, pendingRegen = false;
function schedule(regen) { pendingRegen = pendingRegen || regen; if (rafPending) return; rafPending = true; requestAnimationFrame(() => { rafPending = false; const r = pendingRegen; pendingRegen = false; refreshAll(r); }); }
function bindInputs() {
    const onProf = e => {
        const t = e.target, f = t.dataset && t.dataset.f; if (!f) return; if (t.type === 'radio' && e.type !== 'change') return;
        const k = t.closest('[data-p]').dataset.p, p = state.prof[k];
        if (f === 'name') { state.names[k] = t.value; renderNames(); return; }
        if (f === 'tmin') { p.tmin = Math.min(+t.value, p.tmax - 2); }
        else if (f === 'tmax') { p.tmax = Math.max(+t.value, p.tmin + 2); }
        else if (f === 'budget') p.budget = +t.value; else if (f === 'act') p.act = +t.value; else if (f === 'tol') p.tol = t.value; else if (f === 'flex') p.flex = t.value;
        syncProfile(k, false); schedule(true);
    };
    $$('[data-p]').forEach(root => {
        root.addEventListener('input', onProf); root.addEventListener('change', onProf);
        root.addEventListener('click', e => {
            const c = e.target.closest('[data-vibe]'); if (!c) return; const k = root.dataset.p, v = c.dataset.vibe, arr = state.prof[k].vibes;
            const i = arr.indexOf(v); i > -1 ? arr.splice(i, 1) : arr.push(v); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
            syncProfile(k, false); schedule(true);
        });
    });
    $('#days').addEventListener('input', e => { state.days = +e.target.value; syncTrip(); schedule(true); });
    $('#month').addEventListener('change', e => { state.month = +e.target.value; schedule(true); });
    $$('input[name=cur]').forEach(r => r.addEventListener('change', e => { state.cur = e.target.value;['A', 'B'].forEach(k => syncProfile(k, false)); schedule(false); }));
}

/* --- carousel --- */
function cardHTML(r, i) {
    const id = r.d.id, chosen = state.userPicked && id === state.destId, last = Counters.last[id] || 0;
    return `<article class="dcard${chosen ? ' chosen' : ''}" data-i="${i}" data-id="${id}" tabindex="0" role="group" aria-label="Rank ${i + 1} of ${DTB.TOP.length}: ${esc(r.d.name)}, harmony ${Math.round(r.h)}">
   <div class="rank"><span>#${i + 1} MATCH</span>${chosen ? '<span class="tag">Your pick</span>' : i === 0 ? '<span class="tag">Top harmony</span>' : ''}</div>
   <h3>${esc(r.d.name)}</h3><p class="where">${esc(r.d.country)} &middot; ${MONTHS[state.month]} avg ${r.d.temp[state.month]}&deg;C</p>
   <div class="harm"><span class="num" data-target="${Math.round(r.h)}" data-cur="${last}">${Counters.armed ? Math.round(last) : 0}</span><small>Harmony</small></div>
   <div class="two">
     <div class="sc A"><span class="who"><span data-name="A">${esc(nm('A'))}</span> &middot; mountains</span><b>${Math.round(r.a.total)}</b><div class="bar"><i style="--w:${Math.round(r.a.total)}%"></i></div></div>
     <div class="sc B"><span class="who"><span data-name="B">${esc(nm('B'))}</span> &middot; beaches</span><b>${Math.round(r.b.total)}</b><div class="bar"><i style="--w:${Math.round(r.b.total)}%"></i></div></div>
   </div>
   <p class="why">${esc(r.why)}</p>
   <button type="button" class="pick" data-pick="${id}">${chosen ? 'Planned below \u2193' : 'Plan this trip \u2192'}</button></article>`;
}
function renderCards() {
    $('#ring').innerHTML = DTB.TOP.map(cardHTML.bind(null)).join('');
    if (!state.userPicked) { car.idx = 0; car.sel = 0; }
    updateCarousel();
    if (Counters.armed) runCounters(false);
}
function runCounters(fromZero) {
    DTB.TOP.forEach((r, i) => { Counters.last[r.d.id] = Counters.last[r.d.id] || 0; });
    $$('#ring .num').forEach(el => {
        const to = +el.dataset.target, id = el.closest('.dcard').dataset.id, from = fromZero ? 0 : (+el.dataset.cur || 0);
        if (!hasGSAP || reduced) { el.textContent = to; el.dataset.cur = to; Counters.last[id] = to; return; }
        const o = { v: from }; gsap.to(o, { v: to, duration: 1.4, ease: 'power2.out', overwrite: 'auto', onUpdate: () => { el.textContent = Math.round(o.v); el.dataset.cur = o.v; Counters.last[id] = o.v; } });
    });
}
function updateCarousel() {
    if (reduced) return; const cards = $$('#ring .dcard'), N = cards.length; if (!N) return;
    const step = 360 / N, R = mobile ? 230 : 430;
    cards.forEach((c, i) => {
        let r = ((i - car.sel) % N + N) % N; if (r > N / 2) r -= N;
        const th = (r * step + car.spin) * Math.PI / 180, cs = Math.cos(th), vis = (cs + 1) / 2;
        const x = Math.sin(th) * R, z = (cs - 1) * R * .9, sc = car.intro * (.78 + .22 * vis) * (1 - .03 * Math.abs(r));
        c.style.transform = `translate(-50%,-50%) translate3d(${x.toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${(th * 180 / Math.PI * .6).toFixed(1)}deg) scale(${sc.toFixed(3)})`;
        c.style.opacity = (.18 + .82 * vis * vis).toFixed(3); c.style.zIndex = Math.round(vis * 100);
        c.style.pointerEvents = cs > .1 ? 'auto' : 'none';
        c.classList.toggle('front', Math.abs(r) < .5 && car.spin < 20);
    });
}
function rotateTo(idx) {
    car.idx = idx;
    if (hasGSAP && !reduced) gsap.to(car, { sel: idx, duration: .85, ease: 'power3.out', overwrite: 'auto', onUpdate: updateCarousel });
    else { car.sel = idx; updateCarousel(); }
}
function choose(id) {
    state.userPicked = true; state.destId = id; refreshAll(true);
    const r = curRow(); toast('Planning ' + r.d.name); scrollToEl($('#itinerary'));
}
function bindCarousel() {
    $('#ring').addEventListener('click', e => {
        const pk = e.target.closest('[data-pick]'); if (pk) { choose(pk.dataset.pick); return; }
        const c = e.target.closest('.dcard'); if (!c) return;
        const i = +c.dataset.i, N = DTB.TOP.length; let r = ((i - car.idx) % N + N) % N; if (r > N / 2) r -= N; if (r !== 0) rotateTo(car.idx + r);
    });
    $('#ring').addEventListener('keydown', e => { if (e.key === 'ArrowRight') { rotateTo(car.idx + 1); e.preventDefault(); } else if (e.key === 'ArrowLeft') { rotateTo(car.idx - 1); e.preventDefault(); } });
    $('#prev').addEventListener('click', () => rotateTo(car.idx - 1)); $('#next').addEventListener('click', () => rotateTo(car.idx + 1));
}
function renderRankTable() {
    $('#rank-body').innerHTML = DTB.RANK.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.d.name)}</td><td>${Math.round(r.a.total)}</td><td>${Math.round(r.b.total)}</td><td><b>${Math.round(r.h)}</b></td></tr>`).join('');
    $('#f-sat').textContent = `satisfaction = ${W.climate} \u00D7 climate + ${W.budget} \u00D7 budget + ${W.vibe} \u00D7 vibe + ${W.affinity} \u00D7 affinity`;
}

/* --- itinerary --- */
function buildDayCards() {
    const list = $('#days-list');
    list.innerHTML = state.itin.map((_, i) => `<article class="day glass${reduced ? ' reveal' : ''}" data-day="${i}" aria-label="Day ${i + 1}">
    <div class="wm" aria-hidden="true">${String(i + 1).padStart(2, '0')}</div>
    <header><h3>Day ${i + 1}<span class="dtype"></span></h3><button type="button" class="mini" data-showmap="${i}">Show on map</button></header>
    <ul class="acts" data-day="${i}"></ul><button type="button" class="mini add" data-add="${i}">+ Add activity</button></article>`).join('');
    if (reduced) $$('.day').forEach(el => revealObserver && revealObserver.observe(el));
}
function actHTML(a, idx, di, last) {
    const kn = a.kind === 'X' ? 'Both' : a.kind, full = a.kind === 'A' ? 'Traveler A (Mountains)' : a.kind === 'B' ? 'Traveler B (Beaches)' : 'both travelers';
    const n = esc(a.name);
    return `<li class="act" draggable="true" data-uid="${a.uid}"><span class="slot">${SLOTS[idx] || 'Late'}</span>
   <span class="badge ${a.kind}" role="img" aria-label="Pick of ${full}">${kn}</span><span class="aname">${n}</span>
   <span class="ctl"><button type="button" data-act="up" aria-label="Move ${n} earlier" title="Move earlier" ${di === 0 && idx === 0 ? 'disabled' : ''}>&uarr;</button>
   <button type="button" data-act="down" aria-label="Move ${n} later" title="Move later" ${last ? 'disabled' : ''}>&darr;</button>
   <button type="button" data-act="swap" aria-label="Swap ${n} for another idea" title="Swap">&#8644;</button>
   <button type="button" data-act="del" aria-label="Remove ${n}" title="Remove">&#10005;</button></span></li>`;
}
function renderDays() {
    const nD = state.itin.length;
    state.itin.forEach((day, di) => {
        const card = $(`.day[data-day="${di}"]`); if (!card) return;
        const t = dayType(day), tag = $('.dtype', card); tag.className = 'dtype ' + t.cls; tag.textContent = t.label;
        $('.acts', card).innerHTML = day.map((a, i) => actHTML(a, i, di, di === nD - 1 && i === day.length - 1)).join('') || '<li class="note" style="padding:10px 6px">Nothing planned. Add something.</li>';
        card.classList.toggle('sel', state.selDay === di);
    });
}
function renderFairness() {
    const f = fairness(state.itin), n = f.n || 1;
    const [a, x, b] = $$('#meter i'); a.style.width = (f.a / n * 100) + '%'; x.style.width = (f.x / n * 100) + '%'; b.style.width = (f.b / n * 100) + '%';
    $('#meter').setAttribute('aria-label', `Fairness: ${Math.round(f.pctA)} percent ${nm('A')}, ${Math.round(f.pctB)} percent ${nm('B')}`);
    $('#fairtxt').innerHTML = `<span><b>${Math.round(f.pctA)}%</b> <span data-name="A">${esc(nm('A'))}</span></span><span><b>${Math.round(f.pctB)}%</b> <span data-name="B">${esc(nm('B'))}</span></span>`;
    $('#faircount').textContent = `${f.a} A picks \u00B7 ${f.x} shared \u00B7 ${f.b} B picks (shared picks count half each)`;
}
function renderDayChips() {
    const bar = $('#mapbar'), n = state.itin.length;
    bar.innerHTML = `<button type="button" class="dchip" data-md="all" aria-pressed="${state.selDay === null}">All days</button>` + state.itin.map((_, i) => `<button type="button" class="dchip" data-md="${i}" aria-pressed="${state.selDay === i}">Day ${i + 1}</button>`).join('');
}
function renderItinerary() {
    const r = curRow();
    $('#it-title').textContent = r.d.name;
    $('#it-sub').innerHTML = `${state.days} days in ${MONTHS[state.month]} &middot; Harmony <b>${Math.round(r.h)}</b>`;
    renderDays(); renderFairness(); renderDayChips(); renderNames();
    if (DTB.Scene3D) DTB.Scene3D.setDays(state.itin.map(d => dayType(d).cls));
    MapView.render();
    $('#out-sum').innerHTML = `${esc(r.d.name)} &middot; ${state.days} days in ${MONTHS[state.month]} &middot; Harmony ${Math.round(r.h)} &middot; ${Math.round(fairness(state.itin).pctA)}/${Math.round(fairness(state.itin).pctB)} split`;
}
function setSelDay(v) { state.selDay = v; $$('.day').forEach(c => c.classList.toggle('sel', state.selDay !== null && +c.dataset.day === state.selDay)); renderDayChips(); MapView.render(); }
let focusAfter = null;
function afterEdit(msg) {
    renderItinerary(); softRefresh(); if (msg) announce(msg);
    if (focusAfter) { const el = $(focusAfter); if (el) el.focus(); focusAfter = null; }
}
function bindItinerary() {
    const list = $('#days-list');
    list.addEventListener('click', e => {
        const sm = e.target.closest('[data-showmap]'); if (sm) { setSelDay(+sm.dataset.showmap); scrollToEl($('#map-h')); return; }
        const ad = e.target.closest('[data-add]'); if (ad) { const d = +ad.dataset.add; addAct(curRow().d, state.itin, d); focusAfter = `[data-add="${d}"]`; afterEdit('Activity added to day ' + (d + 1)); return; }
        const b = e.target.closest('[data-act]');
        if (b) {
            const li = b.closest('.act'), uid = li.dataset.uid, act = b.dataset.act, f = findAct(state.itin, uid), dest = curRow().d; let ok = false, msg = '';
            focusAfter = `[data-uid="${uid}"] [data-act="${act}"]`;
            if (act === 'up') { ok = moveAct(state.itin, uid, -1); msg = 'Moved earlier'; }
            else if (act === 'down') { ok = moveAct(state.itin, uid, 1); msg = 'Moved later'; }
            else if (act === 'swap') { ok = swapAct(dest, state.itin, uid); msg = ok ? 'Swapped for a new idea' : 'No more alternatives to swap in'; }
            else if (act === 'del') { focusAfter = f ? `[data-add="${f.d}"]` : null; ok = removeAct(state.itin, uid); msg = 'Removed'; }
            if (ok) afterEdit(msg); else announce(msg);
            return;
        }
        const card = e.target.closest('.day'); if (card && !e.target.closest('button')) setSelDay(+card.dataset.day);
    });
    // drag & drop reordering (buttons above are the keyboard / touch alternative)
    let dragUid = null;
    list.addEventListener('dragstart', e => { const li = e.target.closest('.act'); if (!li) return; dragUid = li.dataset.uid; li.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragUid); });
    list.addEventListener('dragend', () => { dragUid = null; $$('.dragging,.over').forEach(el => el.classList.remove('dragging', 'over')); });
    list.addEventListener('dragover', e => { if (!dragUid) return; const ul = e.target.closest('.acts'); if (!ul) return; e.preventDefault(); $$('.over').forEach(el => el.classList.remove('over')); const li = e.target.closest('.act'); if (li) li.classList.add('over'); });
    list.addEventListener('drop', e => {
        if (!dragUid) return; const ul = e.target.closest('.acts'); if (!ul) return; e.preventDefault();
        const di = +ul.dataset.day, li = e.target.closest('.act'); let idx = state.itin[di].length;
        if (li) { idx = Array.from(ul.children).indexOf(li); const r = li.getBoundingClientRect(); if (e.clientY > r.top + r.height / 2) idx++; }
        if (dropAct(state.itin, dragUid, di, idx)) afterEdit('Activity moved to day ' + (di + 1));
    });
    $('#reset-it').addEventListener('click', () => { regenItinerary(); renderItinerary(); softRefresh(); announce('Itinerary reset'); });
    $('#mapbar').addEventListener('click', e => { const b = e.target.closest('[data-md]'); if (!b) return; setSelDay(b.dataset.md === 'all' ? null : +b.dataset.md); });
}
function regenItinerary() {
    const r = curRow(); state.itin = generateItinerary(r.d, state.days, r.a.total, r.b.total); state.selDay = null;
    if (state.pendingIt && state.pendingIt.length === state.days) {
        try { state.itin = state.pendingIt.map(day => day.map(id => mkAct(r.d, id))); } catch (e) { }
    }
    state.pendingIt = null; buildDayCards(); bindDayMotion();
}

/* --- map --- */
const MapView = {
    map: null, layer: null, first: true,
    init() {
        if (typeof L === 'undefined') { $('#map').innerHTML = '<p class="maperr">The map library could not load (are you offline?). Your stops are still listed in the itinerary above.</p>'; return; }
        this.map = L.map('map', { scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false, zoomSnap: .5 }).setView([20, 0], 2);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(this.map);
        this.layer = L.layerGroup().addTo(this.map);
        this.map.on('focus', () => this.map.scrollWheelZoom.enable()); this.map.on('blur', () => this.map.scrollWheelZoom.disable());
    },
    render() {
        const r = curRow(), stops = [];
        state.itin.forEach((day, di) => day.forEach(a => { if (state.selDay === null || state.selDay === di) stops.push(Object.assign({ day: di }, a)); }));
        $('#map-alt').innerHTML = stops.map((s, i) => `<li>Stop ${i + 1}, day ${s.day + 1}: ${esc(s.name)} (${s.kind === 'X' ? 'both' : s.kind})</li>`).join('');
        if (!this.map) return;
        this.layer.clearLayers();
        const ll = stops.map(s => [s.lat, s.lng]);
        L.circleMarker([r.d.lat, r.d.lng], { radius: 9, color: '#ffc46b', weight: 3, fillColor: '#ffc46b', fillOpacity: .25 }).bindTooltip(r.d.name, { direction: 'top' }).addTo(this.layer);
        if (ll.length) L.polyline(ll, { color: '#ffc46b', weight: 3, opacity: .9, dashArray: '6 8' }).addTo(this.layer);
        stops.forEach((s, i) => {
            L.marker([s.lat, s.lng], {
                title: s.name, alt: `Stop ${i + 1}: ${s.name}`, keyboard: true,
                icon: L.divIcon({ className: 'pinwrap2', html: `<span class="pin ${s.kind}">${i + 1}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] })
            })
                .bindPopup(`<b>${esc(s.name)}</b><br>Day ${s.day + 1} &middot; ${s.kind === 'A' ? esc(nm('A')) : s.kind === 'B' ? esc(nm('B')) : 'Both'}`).addTo(this.layer);
        });
        this.map.invalidateSize();
        if (ll.length) this.map.fitBounds(L.latLngBounds(ll).pad(.25), { maxZoom: 12, animate: !this.first });
        else this.map.setView([r.d.lat, r.d.lng], 9, { animate: false });
        this.first = false;
    }
};

/* --- cost --- */
const CATS = [['flights', 'Flights', '#8ec5ff'], ['stay', 'Stay', '#27d3c4'], ['food', 'Food', '#ffc46b'], ['activities', 'Activities', '#ff8a78'], ['transport', 'Local transport', '#b9a6ff']];
function renderCost() {
    const r = curRow(), c = costEstimate(r.d, state.days), pp = c.perPerson;
    $('#c-total').textContent = fmtMoney(c.both.total);
    $('#c-sub').textContent = `Estimated total for two travelers \u00B7 ${r.d.name} \u00B7 ${state.days} days \u00B7 budget tier ${r.d.tier} of 4`;
    $('#c-pp').textContent = fmtMoney(pp.total); $('#c-day').textContent = fmtMoney((pp.total - pp.flights) / state.days); $('#c-fl').textContent = fmtMoney(pp.flights);
    $('#d-mid').textContent = fmtMoney(pp.total);
    $('#donut-img').setAttribute('aria-label', 'Cost split per person: ' + CATS.map(([k, l]) => `${l} ${Math.round(pp[k] / pp.total * 100)} percent`).join(', '));
    $('#bars').innerHTML = CATS.map(([k, l, col]) => `<div class="brow"><span><i class="sw" style="background:${col}"></i>${l}</span><b>${fmtMoney(pp[k])} &middot; ${Math.round(pp[k] / pp.total * 100)}%</b><div class="t"><i data-k="${k}" style="background:${col}"></i></div></div>`).join('');
    $('#bud').innerHTML = ['A', 'B'].map(k => {
        const p = state.prof[k], v = budgetVerdict(p, pp.total), diff = Math.abs(p.budget - pp.total);
        const ic = { ok: '\u2713', warn: '~', bad: '\u2715' }[v], tx = { ok: 'Within budget', warn: 'Stretch, but inside their flexibility', bad: 'Over budget' }[v];
        const sub = pp.total <= p.budget ? `${fmtMoney(diff)} to spare of ${fmtMoney(p.budget)}` : `${fmtMoney(diff)} over a ${fmtMoney(p.budget)} budget (${p.flex})`;
        return `<div class="budc ${v}" role="group" aria-label="${esc(nm(k))}: ${tx}"><div class="ic" aria-hidden="true">${ic}</div><div><b><span data-name="${k}">${esc(nm(k))}</span>: ${tx}</b><span>${sub}</span></div></div>`;
    }).join('');
    applyGrow();
}
function applyGrow() {
    const r = curRow(), pp = costEstimate(r.d, state.days).perPerson, g = clamp(state.grow, 0, 1);
    let cum = 0;
    $('#donut').innerHTML = CATS.map(([k, l, col]) => { const pc = pp[k] / pp.total * 100, dash = pc * g, o = `<circle cx="21" cy="21" r="15.9155" stroke="${col}" stroke-dasharray="${dash.toFixed(2)} ${(100 - dash).toFixed(2)}" stroke-dashoffset="${(-cum).toFixed(2)}"/>`; cum += pc; return o; }).join('');
    $$('#bars [data-k]').forEach(el => { el.style.transform = `scaleX(${(pp[el.dataset.k] / pp.total * g).toFixed(3)})`; });
}

/* --- refresh pipeline --- */
function refreshAll(regen) {
    DTB.RANK = rankDestinations(state); DTB.TOP = DTB.RANK.slice(0, 5);
    const prev = state.destId;
    if (!(state.userPicked && DTB.RANK.some(r => r.d.id === state.destId))) { state.userPicked = false; state.destId = DTB.TOP[0].d.id; }
    else if (!DTB.TOP.some(r => r.d.id === state.destId)) {/* picked but now outside top 5 */ state.userPicked = false; state.destId = DTB.TOP[0].d.id; }
    const changed = state.destId !== prev;
    if (state.userPicked) { const i = DTB.TOP.findIndex(r => r.d.id === state.destId); if (i > -1) { car.idx = i; car.sel = i; } }
    if (regen || changed || !state.itin.length) regenItinerary();
    renderCards(); renderRankTable(); renderItinerary(); renderCost(); renderNames();
    syncBudgetLabels(); softRefresh();
}
function syncBudgetLabels() { ['A', 'B'].forEach(k => $('#bout-' + k).textContent = fmtMoney(state.prof[k].budget)); }

/* --- save / share --- */
function compact() { return { n: [nm('A').slice(0, 22), nm('B').slice(0, 22)], p: state.prof, d: state.days, m: state.month, c: state.cur, t: state.destId, it: state.itin.map(d => d.map(a => a.id)) }; }
const b64e = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = s => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
function loadFromHash() {
    const m = location.hash.match(/^#trip=(.+)$/); if (!m) return;
    try {
        const o = b64d(m[1]);
        ['A', 'B'].forEach((k, i) => {
            state.names[k] = String(o.n[i] || '').slice(0, 22); const p = o.p[k], t = state.prof[k];
            t.tmin = clamp(+p.tmin | 0, -5, 40); t.tmax = clamp(+p.tmax | 0, t.tmin + 2, 40); t.budget = clamp(+p.budget || t.budget, 20000, 600000); t.act = clamp(+p.act | 0, 1, 5);
            if (TOL_T[p.tol]) t.tol = p.tol; if (p.flex === 'strict' || p.flex === 'flexible') t.flex = p.flex; t.vibes = (p.vibes || []).filter(v => VIBES.includes(v));
        });
        state.days = clamp(+o.d | 0, 3, 14); state.month = clamp(+o.m | 0, 0, 11); if (RATES[o.c]) state.cur = o.c;
        if (DESTS.some(d => d.id === o.t)) { state.destId = o.t; state.userPicked = true; }
        if (Array.isArray(o.it)) state.pendingIt = o.it;
    } catch (e) { console.warn('Could not read shared trip', e); }
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600); }
function announce(msg) { $('#live').textContent = msg; }
function bindOutro() {
    $('#save').addEventListener('click', () => { try { localStorage.setItem('dtb_trip', JSON.stringify(compact())); toast('Trip saved in this browser'); } catch (e) { toast('Could not save (storage blocked)'); } });
    $('#share').addEventListener('click', async () => {
        const url = location.href.split('#')[0] + '#trip=' + b64e(compact());
        try { if (navigator.share) { await navigator.share({ title: 'Our Dream Trip', url }); return; } } catch (e) { }
        try { await navigator.clipboard.writeText(url); toast('Share link copied'); } catch (e) { window.prompt('Copy this link:', url); }
    });
    $('#top').addEventListener('click', () => { if (DTB.lenis) DTB.lenis.scrollTo(0, { duration: 2 }); else scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); });
}

/* --- progress / nav / reveal --- */
let revealObserver = null;
function bindChrome() {
    const bar = $('#progress i'), dots = $$('.dots a'); let tick = false;
    const upd = () => {
        tick = false; const y = scrollY, max = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${max > 0 ? clamp(y / max, 0, 1) : 0})`;
        const idx = Math.round(clamp(sCoord(y) + .0001, 0, 5) - .25 + (sCoord(y) % 1 > .5 ? .0 : 0)); const cur = Math.min(5, Math.floor(sCoord(y) + .35)); dots.forEach((d, i) => d.classList.toggle('on', i === cur));
    };
    addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true }); upd();
    $$('[data-scroll]').forEach(a => a.addEventListener('click', e => { const t = document.querySelector(a.getAttribute('href')); if (!t) return; e.preventDefault(); scrollToEl(t); }));
    if (!mobile) addEventListener('pointermove', e => { S.mx = e.clientX / innerWidth * 2 - 1; S.my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
    revealObserver = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); revealObserver.unobserve(en.target); } }), { threshold: .12 });
    $$('.reveal').forEach(el => revealObserver.observe(el));
    addEventListener('resize', () => { measure(); MapView.map && MapView.map.invalidateSize(); updateCarousel(); });
    addEventListener('load', () => { measure(); MapView.map && MapView.map.invalidateSize(); });
}

/* ===== 9. BOOT ===== */
function boot() {
    if (reduced) document.body.classList.add('reduced', 'no3d');
    if (reduced) $('#scoring').classList.add('noring');
    $('#profiles').innerHTML = profileHTML('A') + profileHTML('B');
    $('#month').innerHTML = MONTHS.map((m, i) => `<option value="${i}">${m}</option>`).join('');
    loadFromHash();
    ['A', 'B'].forEach(k => syncProfile(k, true)); syncTrip();
    bindInputs(); bindCarousel(); bindItinerary(); bindOutro(); bindChrome();
    MapView.init();
    refreshAll(true);
    measure();
    // 3D scene + scroll timeline (skipped for reduced motion / missing libs / no WebGL)
    if (!reduced) {
        if (typeof THREE !== 'undefined') { DTB.Scene3D = buildScene3D(); if (!DTB.Scene3D.init()) { DTB.Scene3D = null; document.body.classList.add('no3d'); } }
        else document.body.classList.add('no3d');
        if (DTB.Scene3D) { DTB.Scene3D.setDays(state.itin.map(d => dayType(d).cls)); startLoop((now, dt) => { S.s = sCoord(scrollY); DTB.Scene3D.frame(now, dt); }); }
        if (hasGSAP) { initMotion(); }
        else { $('#scoring').classList.add('noring'); $$('.reveal').forEach(el => el.classList.add('in')); Counters.armed = true; runCounters(true); state.grow = 1; applyGrow(); }
    } else { Counters.armed = true; runCounters(true); applyGrow(); }
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => location.reload());
    setTimeout(measure, 600);
}
    Object.assign(DTB, { updateCarousel, runCounters, applyGrow });
    boot();
})(window.DTB = window.DTB || {});
