(function (DTB) {
    'use strict';

    const { clamp, MONTHS, VIBES, TIER_DAILY, SPLIT, RATES, DESTS, FILL } = DTB;

    /* ===== 2. SCORING ENGINE (pure functions) ===== */
const W = { climate: .30, budget: .20, vibe: .20, affinity: .30 };
const TOL_T = { low: 6, medium: 10, high: 15 };   // °C outside comfy range before temp score hits 0
const TOL_H = { low: 60, medium: 72, high: 85 };  // humidity % considered comfortable
function climateFit(p, d, month) {
    const t = d.temp[month], h = d.hum[month];
    const out = Math.max(p.tmin - t, t - p.tmax, 0);
    const sT = clamp(100 - out * (100 / TOL_T[p.tol]), 0, 100);
    const sH = clamp(100 - Math.max(0, h - TOL_H[p.tol]) * 3.5, 0, 100);
    return .75 * sT + .25 * sH;
}
function budgetFit(p, costPP) {
    const ratio = costPP / p.budget, allow = p.flex === 'flexible' ? .15 : 0;
    const stretch = Math.min(Math.max(ratio - 1, 0), allow), over = Math.max(0, ratio - 1 - allow);
    return clamp(100 - stretch * 60 - over * 220, 0, 100);
}
function vibeFit(p, d) {
    const matched = p.vibes.filter(v => d.tags.includes(v)).length;
    const base = p.vibes.length ? Math.min(100, 100 * matched / Math.min(p.vibes.length, 3)) : 60;
    const act = 100 - Math.abs(p.act - d.act) * 22;
    return .75 * base + .25 * clamp(act, 0, 100);
}
function satisfaction(p, role, d, month, costPP) {
    const climate = climateFit(p, d, month), budget = budgetFit(p, costPP), vibe = vibeFit(p, d);
    const affinity = role === 'A' ? d.mountain : d.beach;
    const total = W.climate * climate + W.budget * budget + W.vibe * vibe + W.affinity * affinity;
    return { total, climate, budget, vibe, affinity };
}
function harmony(sA, sB) { return .5 * ((sA + sB) / 2) + .35 * Math.min(sA, sB) + .15 * (100 - Math.abs(sA - sB)); }
function whyText(d, a, b, names) {
    const gap = Math.abs(a.total - b.total), lead = a.total > b.total ? names.A : names.B;
    const note = gap <= 8 ? 'Near-equal happiness' : 'Edges toward ' + lead + ' by ' + Math.round(gap) + ' pts, blend days even it out';
    return d.pitch + '. ' + note + '.';
}
function rankDestinations(S) {
    return DESTS.map(d => {
        const cost = costEstimate(d, S.days).perPerson.total;
        const a = satisfaction(S.prof.A, 'A', d, S.month, cost), b = satisfaction(S.prof.B, 'B', d, S.month, cost);
        return { d, a, b, h: harmony(a.total, b.total), cost, why: whyText(d, a, b, S.names) };
    }).sort((x, y) => y.h - x.h);
}

/* ===== 3. ITINERARY GENERATOR (pure-ish; uid counter only) ===== */
let _uid = 0; const nextUid = () => 'u' + (++_uid);
const SLOTS = ['Morning', 'Afternoon', 'Evening', 'Night'];
function activity(d, K, i) {
    const pool = d[K === 'A' ? 'm' : K === 'B' ? 'b' : 'x'];
    if (i < pool.length) { const p = pool[i]; return { id: K + i, kind: K, name: p[0], lat: p[1], lng: p[2] }; }
    const j = i - pool.length, ang = j * 2.4 + (K === 'A' ? 0 : K === 'B' ? 2 : 4);
    return { id: K + i, kind: K, name: FILL[K][j % 6] + (j >= 6 ? ' II' : ''), lat: d.lat + .02 * Math.sin(ang), lng: d.lng + .02 * Math.cos(ang * 1.3) };
}
function mkAct(d, id) { return Object.assign({ uid: nextUid() }, activity(d, id[0], +id.slice(1))); }
function planDays(days, sA, sB) {
    const targetA = clamp(.5 + (sB - sA) / 200, .35, .65), plan = []; let a = 0, b = 0;
    for (let i = 0; i < days; i++) {
        if (i % 3 === 0) { plan.push('X'); continue; }                 // every third day is a blend day
        const wantA = (a + b === 0) ? targetA >= .5 : (a / (a + b) < targetA);   // lean toward whoever is behind
        plan.push(wantA ? 'A' : 'B'); wantA ? a++ : b++;
    }
    return plan;
}
function generateItinerary(d, days, sA, sB) {
    const plan = planDays(days, sA, sB), next = { A: 0, B: 0, X: 0 }; let ta = 0, tb = 0, tx = 0;
    const mk = K => { const act = activity(d, K, next[K]++); K === 'A' ? ta++ : K === 'B' ? tb++ : tx++; return Object.assign({ uid: nextUid() }, act); };
    return plan.map(t => {
        let slots;
        if (t === 'A') slots = ['A', 'A', 'X']; else if (t === 'B') slots = ['B', 'B', 'X'];
        else { const n = ta + tb + tx || 1; slots = ['X', 'X', ((ta + tx / 2) / n < .5) ? 'A' : 'B']; }
        return slots.map(mk);
    });
}
function fairness(itin) {
    let a = 0, b = 0, x = 0; itin.forEach(day => day.forEach(s => { s.kind === 'A' ? a++ : s.kind === 'B' ? b++ : x++; }));
    const n = a + b + x, pa = n ? ((a + x / 2) / n) * 100 : 50; return { a, b, x, n, pctA: pa, pctB: 100 - pa };
}
function dayType(day) {
    const c = { A: 0, B: 0, X: 0 }; day.forEach(s => c[s.kind]++);
    if (!day.length) return { cls: 'E', label: 'Free day' };
    if (c.A >= 2 && c.A > c.B) return { cls: 'A', label: 'Mountain day' };
    if (c.B >= 2 && c.B > c.A) return { cls: 'B', label: 'Beach day' };
    return { cls: 'X', label: 'Blend day' };
}
function findAct(itin, uid) { for (let d = 0; d < itin.length; d++) { const i = itin[d].findIndex(a => a.uid === uid); if (i > -1) return { d, i }; } return null; }
function usedIds(itin) { const s = new Set(); itin.forEach(day => day.forEach(a => s.add(a.id))); return s; }
function removeAct(itin, uid) { const f = findAct(itin, uid); if (!f) return false; itin[f.d].splice(f.i, 1); return true; }
function moveAct(itin, uid, dir) {
    const f = findAct(itin, uid); if (!f) return false; const { d, i } = f, day = itin[d];
    if (dir < 0) { if (i > 0) [day[i - 1], day[i]] = [day[i], day[i - 1]]; else if (d > 0) itin[d - 1].push(day.splice(i, 1)[0]); else return false; }
    else { if (i < day.length - 1) [day[i + 1], day[i]] = [day[i], day[i + 1]]; else if (d < itin.length - 1) itin[d + 1].unshift(day.splice(i, 1)[0]); else return false; }
    return true;
}
function dropAct(itin, uid, toDay, toIdx) {
    const f = findAct(itin, uid); if (!f) return false;
    const act = itin[f.d].splice(f.i, 1)[0]; if (f.d === toDay && f.i < toIdx) toIdx--;
    itin[toDay].splice(clamp(toIdx, 0, itin[toDay].length), 0, act); return true;
}
function altIds(d) { const out = [];['A', 'B', 'X'].forEach(K => { const n = d[K === 'A' ? 'm' : K === 'B' ? 'b' : 'x'].length; for (let i = 0; i < n + 8; i++)out.push(K + i); }); return out; }
function swapAct(d, itin, uid) {
    const f = findAct(itin, uid); if (!f) return false;
    const cur = itin[f.d][f.i], list = altIds(d), used = usedIds(itin), start = Math.max(0, list.indexOf(cur.id));
    for (let s = 1; s <= list.length; s++) {
        const id = list[(start + s) % list.length];
        if (!used.has(id)) { const keep = cur.uid; itin[f.d][f.i] = Object.assign(activity(d, id[0], +id.slice(1)), { uid: keep }); return true; }
    }
    return false;
}
function addAct(d, itin, day) {
    const fr = fairness(itin), K = fr.pctA < 46 ? 'A' : fr.pctA > 54 ? 'B' : 'X', used = usedIds(itin);
    let i = 0; while (used.has(K + i)) i++;
    itin[day].push(mkAct(d, K + i)); return true;
}

/* ===== 4. COST MODEL (pure functions) ===== */
function costEstimate(d, days) {
    const daily = TIER_DAILY[d.tier], r = v => Math.round(v / 100) * 100;
    const pp = { flights: d.flight, stay: r(daily * SPLIT.stay * days), food: r(daily * SPLIT.food * days), activities: r(daily * SPLIT.activities * days), transport: r(daily * SPLIT.transport * days) };
    pp.total = pp.flights + pp.stay + pp.food + pp.activities + pp.transport;
    const both = {}; Object.keys(pp).forEach(k => both[k] = pp[k] * 2);
    return { perPerson: pp, both, daily };
}
function money(inr, cur) {
    return new Intl.NumberFormat(cur === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(Math.round(inr * RATES[cur]));
}
function budgetVerdict(p, costPP) {
    const ratio = costPP / p.budget, allow = p.flex === 'flexible' ? .15 : 0;
    if (ratio <= 1) return 'ok'; if (ratio <= 1 + allow) return 'warn'; return 'bad';
}

/* ===== 5. APP STATE ===== */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]reduce=1/.test(location.search);
const mobile = matchMedia('(max-width:768px)').matches || matchMedia('(pointer:coarse)').matches;
const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
const S = { s: 0, mx: 0, my: 0 };                  // shared scroll coordinate (section index + progress) and mouse
const state = {
    names: { A: 'Traveler A', B: 'Traveler B' },
    prof: {
        A: { tmin: 8, tmax: 24, tol: 'high', budget: 150000, flex: 'flexible', vibes: ['adventure', 'wellness', 'offbeat'], act: 4 },
        B: { tmin: 24, tmax: 33, tol: 'medium', budget: 110000, flex: 'strict', vibes: ['relaxation', 'food', 'romantic', 'nightlife'], act: 2 }
    },
    days: 7, month: 0, cur: 'INR', destId: null, userPicked: false, itin: [], selDay: null, grow: reduced ? 1 : 0, pendingIt: null
};
DTB.RANK = [];
DTB.TOP = [];
const nm = k => (state.names[k] || '').trim() || ('Traveler ' + k);
const fmtMoney = inr => money(inr, state.cur);
const curRow = () => DTB.RANK.find(r => r.d.id === state.destId) || DTB.RANK[0];

Object.assign(DTB, {
    W, TOL_T, TOL_H, rankDestinations,
    SLOTS, mkAct, generateItinerary, fairness, dayType,
    findAct, removeAct, moveAct, dropAct, swapAct, addAct,
    costEstimate, budgetVerdict,
    reduced, mobile, hasGSAP, S, state, nm, fmtMoney, curRow
});
})(window.DTB = window.DTB || {});
