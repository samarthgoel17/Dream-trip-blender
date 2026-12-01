(function (DTB) {
    'use strict';

    const { $, $$, clamp, reduced, mobile, hasGSAP, state } = DTB;

    /* ===== 7. SCROLL TIMELINE (Lenis + GSAP/ScrollTrigger) ===== */
    const SEC_IDS = ['hero', 'prefs', 'scoring', 'itinerary', 'mapcost', 'outro'];
    const secEls = SEC_IDS.map(id => document.getElementById(id));
    let tops = [], hs = [];
    function measure() { const y = window.scrollY; secEls.forEach((el, i) => { const r = el.getBoundingClientRect(); tops[i] = r.top + y; hs[i] = r.height; }); }
    function sCoord(y) {
        if (!tops.length) return 0; let i = 0; for (let k = 0; k < secEls.length; k++)if (y >= tops[k] - 1) i = k;
        const last = i === secEls.length - 1, den = last ? Math.max(1, hs[i] - innerHeight) : Math.max(1, hs[i]);
        return i + clamp((y - tops[i]) / den, 0, 1);
    }
    DTB.lenis = null;
    DTB.Scene3D = null;
    let motionReady = false, dayTriggers = [];
    const car = { sel: 0, idx: 0, spin: reduced ? 0 : 200, intro: reduced ? 1 : .6 };
    const Counters = { armed: reduced, last: {} };
    function startLoop(fn) {
        if (hasGSAP) { gsap.ticker.add((t, dt) => fn(t * 1000, dt / 1000)); gsap.ticker.lagSmoothing(0); }
        else { let last = performance.now(); const tick = n => { fn(n, (n - last) / 1000); last = n; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
    }
    function scrollToEl(el) {
        if (DTB.lenis) DTB.lenis.scrollTo(el, { duration: 1.6, easing: t => 1 - Math.pow(1 - t, 4) });
        else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
        el.setAttribute('tabindex', '-1'); setTimeout(() => el.focus({ preventScroll: true }), 700);
    }
    function initMotion() {
        gsap.registerPlugin(ScrollTrigger);
        if (typeof Lenis !== 'undefined') {
            DTB.lenis = new Lenis({ duration: .7, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
            DTB.lenis.on('scroll', ScrollTrigger.update);
            gsap.ticker.add(t => DTB.lenis.raf(t * 1000));
        }
        ScrollTrigger.addEventListener('refresh', measure);
        // Hero copy dissolves as the camera flies forward
        gsap.to('.hero-copy', { y: -90, opacity: 0, scale: .94, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: '50% top', scrub: true } });
        gsap.to('.flank.left', { x: -90, opacity: 0, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: '35% top', scrub: true } });
        gsap.to('.flank.right', { x: 90, opacity: 0, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: '35% top', scrub: true } });
        gsap.to('.scrollcue', { opacity: 0, scrollTrigger: { trigger: '#hero', start: 'top top', end: '8% top', scrub: true } });
        // Preference panels float in 3D space with depth + perspective tilt
        const tl = (sel, x, ry) => gsap.fromTo(sel, { x: x, rotateY: ry * 4, z: -300, opacity: 0 }, { x: 0, rotateY: ry, z: 0, opacity: 1, ease: 'power2.out', scrollTrigger: { trigger: '#prefs', start: 'top 85%', end: 'top 25%', scrub: 1.2 } });
        if (!mobile) { tl('[data-p=A]', -160, 6); tl('[data-p=B]', 160, -6); }
        else gsap.from('.pwrap', { y: 60, opacity: 0, stagger: .15, scrollTrigger: { trigger: '#profiles', start: 'top 85%', end: 'top 55%', scrub: true } });
        // Scoring: pinned depth-stack carousel spins into place; rank #1 lands front with a glow
        const spinTo = p => { const e = 1 - Math.pow(1 - p, 2); gsap.to(car, { spin: 200 * (1 - e), intro: .6 + .4 * e, duration: .6, ease: 'power2.out', overwrite: 'auto', onUpdate: () => DTB.updateCarousel() }); };
        if (!mobile) ScrollTrigger.create({ trigger: '#pinwrap', start: 'top top', end: () => '+=' + Math.round(innerHeight * .55), pin: true, anticipatePin: 1, onUpdate: s => spinTo(s.progress) });
        else ScrollTrigger.create({ trigger: '#pinwrap', start: 'top 85%', end: 'top 30%', onUpdate: s => spinTo(s.progress) });
        ScrollTrigger.create({ trigger: '#pinwrap', start: 'top 60%', once: true, onEnter: () => { Counters.armed = true; DTB.runCounters(true); } });
        // Map reveal: the 3D scene dissolves into the flat map
        gsap.fromTo('#map-wrap', { clipPath: 'circle(6% at 50% 40%)', opacity: .2 }, { clipPath: 'circle(150% at 50% 50%)', opacity: 1, ease: 'power2.out', scrollTrigger: { trigger: '#mapcost', start: 'top 62%', end: 'top 8%', scrub: .8, onLeave: () => { $('#map-wrap').style.clipPath = 'none'; } } });
        // Cost bars grow as the section scrolls in
        ScrollTrigger.create({ trigger: '#cost', start: 'top 88%', end: 'top 38%', scrub: .5, onUpdate: s => { state.grow = s.progress; DTB.applyGrow(); } });
        gsap.from('.outro-card', { y: 70, opacity: 0, ease: 'power2.out', scrollTrigger: { trigger: '#outro', start: 'top 45%', end: 'top 5%', scrub: true } });
        motionReady = true; bindDayMotion();
    }
    function bindDayMotion() {
        dayTriggers.forEach(t => t.kill && t.kill()); dayTriggers = []; if (!motionReady) return;
        $$('.day').forEach(card => {
            const a = gsap.from(card, { y: 80, opacity: 0, rotateX: 8, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: card, start: 'top 90%', toggleActions: 'play none none reverse' } });
            const b = gsap.fromTo(card.querySelector('.wm'), { y: -50 }, { y: 70, ease: 'none', scrollTrigger: { trigger: card, start: 'top bottom', end: 'bottom top', scrub: true } });
            const c = gsap.fromTo(card.querySelector('.acts'), { y: 22 }, { y: -10, ease: 'none', scrollTrigger: { trigger: card, start: 'top bottom', end: 'bottom top', scrub: true } });
            dayTriggers.push(a.scrollTrigger, b.scrollTrigger, c.scrollTrigger, a, b, c);
        });
    }
    let refreshT; const softRefresh = () => { if (!motionReady) { measure(); return; } clearTimeout(refreshT); refreshT = setTimeout(() => ScrollTrigger.refresh(), 250); };

    Object.assign(DTB, { measure, sCoord, car, Counters, startLoop, scrollToEl, initMotion, bindDayMotion, softRefresh });
})(window.DTB = window.DTB || {});
