(function (DTB) {
    'use strict';

    const { clamp, lerp, smooth, easeIO, hash, mobile, S } = DTB;

    /* ===== 6. 3D SCENE (Three.js) ===== */
function terrainHeight(x, z) {
    if (x > 0) return 0;
    const m = smooth(0, -34, x);
    const fb = (a, b) => { let s = 0, amp = .5, f = 1; for (let o = 0; o < 4; o++) { s += amp * vnoise(a * f, b * f); f *= 2.03; amp *= .5; } return s; };
    const r = fb(x * .045 + 3, z * .045), ridge = 1 - Math.abs(2 * fb(x * .03 + 9, z * .03 + 4) - 1);
    return m * (4 + 22 * ridge * ridge + 8 * r) + smooth(0, -5, x) * .6 - .3;
}
function vnoise(x, z) {
    const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function groundAt(xw, z, sep) { if (xw <= -sep) return terrainHeight(xw + sep, z); if (xw >= sep) return .2; return -1.2; }

function buildScene3D() {
    const T3 = THREE, V = T3.Vector3, Col = T3.Color;
    let renderer, scene, camera, sky, landGroup, oceanMesh, seam, stars, motes, orb, orbHalo, pathGroup, markers, sun, hemi, rim, curve;
    let oX, oZ, oCount, lastOpacity = -1, lastFov = 0, t0 = 0;
    const canvas = document.getElementById('gl');
    const NUM = ['fov', 'sep', 'fogFar', 'sunI', 'hemi', 'seam', 'stars'], COL = ['fog', 'top', 'mid', 'bot', 'sunCol'];
    const mkState = o => { const s = { pos: new V(...o.pos), look: new V(...o.look) }; NUM.forEach(k => s[k] = o[k]); COL.forEach(k => s[k] = new Col(o[k])); return s; };
    const lerpState = (out, a, b, t) => { out.pos.lerpVectors(a.pos, b.pos, t); out.look.lerpVectors(a.look, b.look, t); NUM.forEach(k => out[k] = lerp(a[k], b[k], t)); COL.forEach(k => out[k].copy(a[k]).lerp(b[k], t)); };
    const dampState = (c, tg, k) => { c.pos.lerp(tg.pos, k); c.look.lerp(tg.look, k); NUM.forEach(n => c[n] = lerp(c[n], tg[n], k)); COL.forEach(n => c[n].lerp(tg[n], k)); };

    // Keyframes per scroll stage: 0 hero, 1 prefs, 2 scoring, 3 itinerary start, 4 itinerary end / map, 5 outro (sunset)
    const KD = [
        { pos: [0, 9, 24], look: [0, 7, -40], fov: 55, sep: 0, fogFar: 190, sunI: .9, hemi: .8, seam: .55, stars: .9, fog: 0x4a4682, top: 0x0a1033, mid: 0x303a85, bot: 0xff9d7a, sunCol: 0xffb48a },
        { pos: [0, 5.5, -10], look: [0, 5, -75], fov: 64, sep: 19, fogFar: 150, sunI: .5, hemi: .6, seam: .8, stars: 1, fog: 0x1c2158, top: 0x070b22, mid: 0x1b2160, bot: 0x7a5ab0, sunCol: 0xff9a80 },
        { pos: [0, 7, -42], look: [0, 6, -100], fov: 60, sep: 13, fogFar: 150, sunI: .6, hemi: .7, seam: .7, stars: 1, fog: 0x1b3466, top: 0x0b0f2c, mid: 0x23306f, bot: 0x3a8fc4, sunCol: 0xffb090 },
        { pos: [0, 20, -60], look: [0, 10, -100], fov: 62, sep: 0, fogFar: 130, sunI: .8, hemi: 1, seam: .3, stars: .6, fog: 0x5d7fb5, top: 0x0e1a3d, mid: 0x5f84c4, bot: 0xdfeaff, sunCol: 0xcfe4ff },
        { pos: [0, 10, -160], look: [0, 6, -200], fov: 62, sep: 0, fogFar: 130, sunI: 1, hemi: .9, seam: .3, stars: .4, fog: 0x1c8da0, top: 0x04202f, mid: 0x0b6a86, bot: 0x3de0d0, sunCol: 0xffd0a0 },
        { pos: [0, 16, -122], look: [0, 6, -215], fov: 52, sep: 2.5, fogFar: 280, sunI: 1.8, hemi: .8, seam: .9, stars: .5, fog: 0xa9506a, top: 0x1a0d3d, mid: 0x8a3a74, bot: 0xff9050, sunCol: 0xffa060 }
    ];
    const K = KD.map(mkState), Tg = mkState(KD[0]), Cu = mkState(KD[0]);
    const camOff = new V(0, 2.6, 3.6), tmpA = new V(), tmpB = new V();
    function camAt(f, pos, look) { curve.getPoint(Math.max(0, f - .05), tmpA); pos.copy(tmpA).add(camOff); curve.getPoint(Math.min(1, f + .05), look); }

    function landColor(h, x, i, c, cs) {
        if (h < 1.2 && x > -8) c.copy(cs.sand);
        else if (h < 7) c.copy(cs.pine).lerp(cs.rock, smooth(2, 7, h));
        else if (h < 15) c.copy(cs.rock).lerp(cs.light, smooth(7, 15, h));
        else c.copy(cs.light).lerp(cs.snow, smooth(15, 21, h));
        c.offsetHSL(0, 0, (hash(i, 3) - .5) * .08);
    }
    function build() {
        scene = new T3.Scene(); scene.fog = new T3.Fog(0x4a4682, 25, 190);
        camera = new T3.PerspectiveCamera(55, innerWidth / innerHeight, .5, 1400);
        // Sky dome with gradient + sun glow at the seam on the horizon
        sky = new T3.Mesh(new T3.SphereGeometry(520, 32, 16), new T3.ShaderMaterial({
            side: T3.BackSide, depthWrite: false, fog: false,
            uniforms: { top: { value: new Col() }, mid: { value: new Col() }, bot: { value: new Col() }, sunCol: { value: new Col() }, sunI: { value: 1 } },
            vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
            fragmentShader: 'uniform vec3 top,mid,bot,sunCol;uniform float sunI;varying vec3 vP;void main(){vec3 d=normalize(vP);float h=d.y;vec3 c=mix(bot,mid,smoothstep(-.05,.25,h));c=mix(c,top,smoothstep(.2,.8,h));float s=max(dot(d,normalize(vec3(0.,.06,-1.))),0.);c+=sunCol*(pow(s,48.)*1.2+pow(s,6.)*.25)*sunI;gl_FragColor=vec4(c,1.);}'
        }));
        sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
        // Stars
        const sc = mobile ? 250 : 520, sp = new Float32Array(sc * 3);
        for (let i = 0; i < sc; i++) { const u = Math.random() * Math.PI * 2, y = .08 + Math.random() * .92, r = Math.sqrt(1 - y * y); sp.set([Math.cos(u) * r * 480, y * 480, Math.sin(u) * r * 480], i * 3); }
        const sg = new T3.BufferGeometry(); sg.setAttribute('position', new T3.BufferAttribute(sp, 3));
        stars = new T3.Points(sg, new T3.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: .9, fog: false, depthWrite: false }));
        stars.frustumCulled = false; scene.add(stars);
        // Lights
        hemi = new T3.HemisphereLight(0xa5c0ff, 0x3a2a5a, .8); scene.add(hemi);
        sun = new T3.DirectionalLight(0xffb48a, .9); sun.position.set(40, 22, -80); scene.add(sun);
        rim = new T3.PointLight(0xff8a6a, 1.3, 95); scene.add(rim);
        // Mountains (left) -- low-poly heightfield with vertex colours
        landGroup = new T3.Group(); scene.add(landGroup);
        const ws = mobile ? 23 : 46, ls = mobile ? 75 : 150;
        const lg = new T3.PlaneGeometry(92, 300, ws, ls); lg.rotateX(-Math.PI / 2); lg.translate(-46, 0, -110);
        const lp = lg.attributes.position, ln = lp.count, lc = new Float32Array(ln * 3), c = new Col();
        const cs = { sand: new Col(0xe9cfa6), pine: new Col(0x1d4b57), rock: new Col(0x4a6290), light: new Col(0x9fb4d8), snow: new Col(0xffffff) };
        for (let i = 0; i < ln; i++) {
            let x = lp.getX(i), z = lp.getZ(i);
            if (x < -.01 && x > -91.9) x += (hash(i, 7) - .5) * 1.1; z += (hash(i, 13) - .5) * 1.1;
            const h = terrainHeight(x, z); lp.setXYZ(i, x, h, z); landColor(h, x, i, c, cs); lc[i * 3] = c.r; lc[i * 3 + 1] = c.g; lc[i * 3 + 2] = c.b;
        }
        lg.setAttribute('color', new T3.BufferAttribute(lc, 3));
        const land = new T3.Mesh(lg, new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95, metalness: 0 }));
        land.frustumCulled = false; landGroup.add(land);
        // Low-poly pines on the foothills (instanced)
        const pc = mobile ? 160 : 520, pines = new T3.InstancedMesh(new T3.ConeGeometry(.9, 3.2, 5), new T3.MeshStandardMaterial({ flatShading: true, roughness: 1 }), pc), dm = new T3.Object3D(), pcol = new Col();
        let placed = 0, tries = 0;
        while (placed < pc && tries < 6000) {
            tries++; const x = -9 - Math.random() * 40, z = 30 - Math.random() * 280, h = terrainHeight(x, z);
            if (h < 1.6 || h > 8) continue; dm.position.set(x, h + 1.3, z); dm.scale.setScalar(.7 + Math.random() * .9); dm.updateMatrix(); pines.setMatrixAt(placed, dm.matrix);
            pcol.setHSL(.42 + Math.random() * .08, .45, .14 + Math.random() * .1); pines.setColorAt(placed, pcol); placed++;
        }
        pines.count = placed; pines.frustumCulled = false; landGroup.add(pines);
        // Ocean (right) -- animated low-poly waves
        const og = new T3.PlaneGeometry(92, 300, mobile ? 15 : 30, mobile ? 50 : 100); og.rotateX(-Math.PI / 2); og.translate(46, 0, -110);
        const op = og.attributes.position; oCount = op.count; oX = new Float32Array(oCount); oZ = new Float32Array(oCount);
        for (let i = 0; i < oCount; i++) { oX[i] = op.getX(i); oZ[i] = op.getZ(i); }
        oceanMesh = new T3.Mesh(og, new T3.MeshStandardMaterial({ color: 0x14b8c4, flatShading: true, roughness: .35, metalness: .15, emissive: 0x053a4a, emissiveIntensity: .6 }));
        oceanMesh.frustumCulled = false; scene.add(oceanMesh);
        // Valley floor revealed when the landscapes part, and the glowing blend seam
        const fl = new T3.Mesh(new T3.PlaneGeometry(500, 500).rotateX(-Math.PI / 2).translate(0, -1.6, -110), new T3.MeshBasicMaterial({ color: 0x0b0d26 })); fl.frustumCulled = false; scene.add(fl);
        seam = new T3.Mesh(new T3.PlaneGeometry(1.4, 300).rotateX(-Math.PI / 2).translate(0, .55, -110), new T3.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: .5, blending: T3.AdditiveBlending, depthWrite: false }));
        seam.frustumCulled = false; scene.add(seam);
        // Fireflies
        const mc = mobile ? 120 : 320, mp = new Float32Array(mc * 3);
        for (let i = 0; i < mc; i++)mp.set([(Math.random() - .5) * 100, 1 + Math.random() * 28, 30 - Math.random() * 290], i * 3);
        const mg = new T3.BufferGeometry(); mg.setAttribute('position', new T3.BufferAttribute(mp, 3));
        motes = new T3.Points(mg, new T3.PointsMaterial({ color: 0xffd9a0, size: .4, transparent: true, opacity: .7, blending: T3.AdditiveBlending, depthWrite: false })); motes.frustumCulled = false; scene.add(motes);
        // Glowing itinerary path winding from alpine ridges to the sea
        const pts = [];
        for (let i = 0; i <= 8; i++) {
            const t = i / 8, z = -78 - 86 * t, x = -24 + 48 * smooth(0, 1, t) + 5 * Math.sin(t * 7);
            let g = x < 0 ? terrainHeight(x, z) : .4;
            [[5, 0], [-5, 0], [0, 5], [0, -5]].forEach(o => { const xx = x + o[0], gg = xx < 0 ? terrainHeight(xx, z + o[1]) : .4; if (gg > g) g = gg; });
            pts.push(new V(x, g + 4.2 + 2.2 * (1 - t), z));
        }
        curve = new T3.CatmullRomCurve3(pts, false, 'catmullrom', .5);
        pathGroup = new T3.Group(); scene.add(pathGroup);
        const TS = 200, RS = 8, tubeCols = (radius, op, add) => {
            const g = new T3.TubeGeometry(curve, TS, radius, RS, false), n = g.attributes.position.count, arr = new Float32Array(n * 3), cc = new Col(), c1 = new Col(0xcfe4ff), c2 = new Col(0xffc46b), c3 = new Col(0x2fe0d0);
            for (let v = 0; v < n; v++) { const t = Math.floor(v / (RS + 1)) / TS; t < .5 ? cc.copy(c1).lerp(c2, t * 2) : cc.copy(c2).lerp(c3, (t - .5) * 2); arr.set([cc.r, cc.g, cc.b], v * 3); }
            g.setAttribute('color', new T3.BufferAttribute(arr, 3));
            return new T3.Mesh(g, new T3.MeshBasicMaterial({ vertexColors: true, transparent: op < 1, opacity: op, blending: add ? T3.AdditiveBlending : T3.NormalBlending, depthWrite: !add, fog: false }));
        };
        const core = tubeCols(.28, 1, false), halo = tubeCols(.95, .15, true); core.frustumCulled = false; halo.frustumCulled = false; pathGroup.add(core, halo);
        orb = new T3.Mesh(new T3.SphereGeometry(.6, 16, 16), new T3.MeshBasicMaterial({ color: 0xfff2d0, fog: false }));
        orbHalo = new T3.Mesh(new T3.SphereGeometry(1.7, 16, 16), new T3.MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: .25, blending: T3.AdditiveBlending, depthWrite: false, fog: false }));
        scene.add(orb, orbHalo);
        markers = new T3.Group(); scene.add(markers);
        // Camera keyframes 3 and 4 come from the path itself
        camAt(0, K[3].pos, K[3].look); camAt(1, K[4].pos, K[4].look);
        Cu.pos.copy(K[0].pos); Cu.look.copy(K[0].look);
    }
    function disposeObj(o) { o.traverse(n => { if (n.geometry) n.geometry.dispose(); if (n.material) { (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => m.dispose()); } }); }
    function setDays(kinds) {
        while (markers.children.length) { const c = markers.children.pop(); disposeObj(c); }   // free old marker geometry
        const col = { A: 0x8ec5ff, B: 0xff8a78, X: 0xffc46b, E: 0xffffff }, n = kinds.length;
        kinds.forEach((k, i) => {
            const p = curve.getPoint(n === 1 ? 0 : i / (n - 1));
            const m = new T3.Mesh(new T3.SphereGeometry(.55, 12, 12), new T3.MeshBasicMaterial({ color: col[k] || 0xffffff, fog: false }));
            const h = new T3.Mesh(new T3.SphereGeometry(1.25, 12, 12), new T3.MeshBasicMaterial({ color: col[k] || 0xffffff, transparent: true, opacity: .18, blending: T3.AdditiveBlending, depthWrite: false, fog: false }));
            m.position.copy(p); h.position.copy(p); markers.add(m, h);
        });
    }
    function resize() {
        if (!renderer) return; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.25 : 2));
        renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); lastFov = 0;
    }
    function fadeFor(s) { return s < 4.5 ? 1 - smooth(3.85, 4.25, s) : smooth(4.7, 5.2, s); }

    function frame(now, dt) {
        if (document.hidden) return;
        dt = Math.min(dt || .016, .05); const t = now / 1000;
        const s = clamp(S.s, 0, 5), i = Math.min(4, Math.floor(s)), f = s - i;
        lerpState(Tg, K[i], K[i + 1], i === 3 ? f : easeIO(f));
        if (i === 3) camAt(f, Tg.pos, Tg.look);                         // camera rides the glowing path
        dampState(Cu, Tg, 1 - Math.pow(.0025, dt));                      // scrub smoothing
        // canvas fade (3D dissolves into the flat map, returns at sunset)
        const op = fadeFor(s);
        if (Math.abs(op - lastOpacity) > .004) { canvas.style.opacity = op.toFixed(3); lastOpacity = op; }
        if (op < .02) return;                                           // nothing visible: skip rendering
        // scene state from the single timeline
        landGroup.position.x = -Cu.sep; oceanMesh.position.x = Cu.sep;
        scene.fog.color.copy(Cu.fog); scene.fog.far = Cu.fogFar; scene.fog.near = 22;
        const u = sky.material.uniforms; u.top.value.copy(Cu.top); u.mid.value.copy(Cu.mid); u.bot.value.copy(Cu.bot); u.sunCol.value.copy(Cu.sunCol); u.sunI.value = Cu.sunI;
        sun.color.copy(Cu.sunCol); sun.intensity = Cu.sunI; hemi.intensity = Cu.hemi;
        seam.material.opacity = Cu.seam * (.7 + .3 * Math.sin(t * 1.3)); stars.material.opacity = Cu.stars;
        // waves
        const pa = oceanMesh.geometry.attributes.position.array;
        for (let n = 0; n < oCount; n++) {
            const x = oX[n], z = oZ[n], fade = .4 + .6 * smooth(0, 10, x);
            pa[n * 3 + 1] = -.25 + (Math.sin(x * .32 + t * 1.1 + z * .11) * .32 + Math.cos(z * .23 - t * .8 + x * .07) * .28) * fade;
        }
        oceanMesh.geometry.attributes.position.needsUpdate = true;
        motes.position.y = Math.sin(t * .3) * .6; motes.rotation.y = t * .01;
        // glowing orb travels with the itinerary scroll progress
        const fi = clamp(s - 3, 0, 1), show = s > 2.6 && s < 4.4; orb.visible = orbHalo.visible = pathGroup.visible = markers.visible = s > 2.2 && s < 4.8;
        if (show) { curve.getPoint(fi, tmpB); orb.position.copy(tmpB); orbHalo.position.copy(tmpB); orbHalo.scale.setScalar(1 + .15 * Math.sin(t * 4)); } else { orb.visible = orbHalo.visible = false; }
        // camera: drift + mouse parallax (hero) + ground clamp
        const pw = clamp(1 - s, 0, 1), px = S.mx * 2.2 * pw, py = -S.my * 1.1 * pw;
        camera.position.set(Cu.pos.x + px + Math.sin(t * .2) * .6, Cu.pos.y + py + Math.sin(t * .27) * .25, Cu.pos.z);
        const g = groundAt(camera.position.x, camera.position.z, Cu.sep) + 2.5; if (camera.position.y < g) camera.position.y = g;
        camera.lookAt(Cu.look.x + S.mx * 3 * pw, Cu.look.y, Cu.look.z);
        const fov = Cu.fov * (camera.aspect < .8 ? 1.25 : 1); if (Math.abs(fov - lastFov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); lastFov = fov; }
        sky.position.copy(camera.position); rim.position.set(0, 5, camera.position.z - 30);
        renderer.render(scene, camera);
    }
    function init() {
        try {
            renderer = new T3.WebGLRenderer({ canvas, antialias: !mobile, alpha: false, powerPreference: 'high-performance' });
            if (!renderer.getContext()) return false;
            renderer.setClearColor(0x070a1c); build(); resize();
            let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
            addEventListener('pagehide', dispose); return true;
        } catch (e) { console.warn('WebGL unavailable, using gradient fallback', e); return false; }
    }
    function dispose() { if (!scene) return; disposeObj(scene); renderer.dispose(); }
    return { init, frame, setDays };
}

    DTB.buildScene3D = buildScene3D;
})(window.DTB = window.DTB || {});
