// The FitFlat intro, taken unchanged from the FitFlat app: the logo peels out of a white sheet, stands up and turns.
// Needs three-r147.min.js. Plays at the top of the about page, which the logo in the header leads to.
(() => {
  const $ = q => document.querySelector(q), dlg = document.body, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const logo = (() => {
    const L = Math.PI / 2, U = 2 + L, NA = 30, RR = 0.5, DARK = [0x1f, 0x24, 0x2b];
    let rdr = null, scene, cam, geo, shadows = [], line, lineMat, segU = [], raf = 0, t0 = 0, qTop, qEnd;
    // plan position of the strip at length u when everything past uf has been rolled back over (radius RR); the still part sits at y = -0.5
    const path = (u, uf) => {
      if (u <= uf) return [0.5 - u, -0.5];
      const a = u - uf, xf = 0.5 - uf;
      if (a <= L) { const ph = a / RR; return [xf - RR * Math.sin(ph), -0.5 + RR * (1 - Math.cos(ph))]; }
      return [xf + (a - L), 0.5];
    };
    const quads = [], NS = 64; // [u0, u1, z0, z1]: fine slices along the strip, so the roll can pass anywhere
    for (let i = 0; i < NS; i++) { const u0 = U * i / NS, u1 = U * (i + 1) / NS, um = (u0 + u1) / 2;
      if (um < 0.5 || um > U - 0.5) quads.push([u0, u1, 0, 2]); else quads.push([u0, u1, 1.5, 2], [u0, u1, 0.5, 1]); }
    { const cutAt = [0.5, U - 0.5]; for (const q of quads) for (const c of cutAt) { if (Math.abs(q[0] - c) < U / NS / 2) q[0] = c; if (Math.abs(q[1] - c) < U / NS / 2) q[1] = c; } }
    const ramp = stops => u => { const x = u / U; let i = 0; while (i < stops.length - 2 && x > stops[i + 1][0]) i++; const a = stops[i], b = stops[i + 1], f = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(q => (a[q] + (b[q] - a[q]) * f) / 255); };
    const pale = ramp([[0, 0xf6, 0xf7, 0xff], [0.14, 0xd4, 0xd8, 0xfc], [0.3, 0xa6, 0xac, 0xf8], [0.55, 0x86, 0x8f, 0xee], [1, 0x94, 0x9b, 0xf2]]);  // the white side, as the logo shows it
    const blue = ramp([[0, 0x5a, 0x66, 0xf6], [0.3, 0x70, 0x7c, 0xf0], [0.62, 0x40, 0x56, 0xfa], [0.75, 0x22, 0x44, 0xf9], [1, 0x00, 0x33, 0xf8]]); // the blue side
    const cols = quads.map(([u0, u1]) => ({ p: [pale(u0), pale(u1)], b: [blue(u0), blue(u1)] }));
    const init = () => {
      const cv = $('#introLogo'), px = Math.round(Math.min(2, devicePixelRatio || 1) * (cv.clientWidth || 360));
      rdr = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); rdr.setPixelRatio(1); rdr.setSize(px, px, false);
      scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
      const N = quads.length * 18;
      geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N), 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(N), 3));
      // the piece's own shadow on the sheet: a few offset copies, so its edge is soft
      for (const k of Array.from({ length: 18 }, (_, i) => 0.13 + 0.3 * i / 17)) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N), 3));
        const m = new THREE.MeshBasicMaterial({ color: 0x0a1030, transparent: true, opacity: 0.014, side: THREE.DoubleSide, depthWrite: false });
        const mesh = new THREE.Mesh(g, m); mesh.renderOrder = -2; scene.add(mesh); shadows.push({ g, m, k }); }
      // the cut in the sheet, shown only where the piece has come away
      const loops = [[[0, 0], [0, 2], [U, 2], [U, 0], [U - 0.5, 0], [U - 0.5, 0.5], [0.5, 0.5], [0.5, 0]], [[0.5, 1], [U - 0.5, 1], [U - 0.5, 1.5], [0.5, 1.5]]], segs = [];
      for (const lp of loops) lp.forEach((a, i) => { const b = lp[(i + 1) % lp.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06));
        for (let q = 0; q < n; q++) segs.push([[a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n], [a[0] + (b[0] - a[0]) * (q + 1) / n, a[1] + (b[1] - a[1]) * (q + 1) / n]]); });
      segs.sort((p, q) => Math.min(q[0][0], q[1][0]) - Math.min(p[0][0], p[1][0])); segU = segs.map(sg => Math.min(sg[0][0], sg[1][0]));
      const lg = new THREE.BufferGeometry(), lp = []; for (const [a, b] of segs) lp.push(0.5 - a[0], -0.5 - a[1], 0.004, 0.5 - b[0], -0.5 - b[1], 0.004);
      lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
      lineMat = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38 });
      line = new THREE.LineSegments(lg, lineMat); line.renderOrder = -1; scene.add(line);
      scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
      const look = (dir, up) => { const c = new THREE.PerspectiveCamera(); c.up.set(...up); c.position.set(...dir); c.lookAt(0, 0, 0); return c.quaternion.clone(); };
      qTop = look([0, 0, 1], [0, -1, 0]); qEnd = look([0.415, 0.814, 0.407], [0, 0, 1]);
    };
    const c01 = x => Math.max(0, Math.min(1, x)), inOut = x => { x = c01(x); return x * x * (3 - 2 * x); };
    const smoother = x => { x = c01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
    const draw = t => {
      const uf = U - (U - 1) * inOut((t - 0.5) / 2.5);                          // the roll travels from the right end to the middle
      // the phases overlap, so it is one move: still peeling as it starts to rise, already turning as it comes upright
      const stand = smoother((t - 2.3) / 1.9), tilt = (1 - stand) * Math.PI / 2, ct = Math.cos(tilt), st = Math.sin(tilt);
      const night = inOut((t - 2.5) / 1.4);                                      // the white sheet gives way to a dark background
      const e = 0.4 * inOut((t - 0.6) / 2.2) + 0.6 * stand;                      // camera: straight down, then round to the logo view
      // one full turn that eases in and out; the slow sway grows out of its last part, so it never comes to a dead stop
      const settle = inOut((t - 5.4) / 2.6), spin = Math.PI * 2 * smoother((t - 3.0) / 3.1) + Math.sin(Math.max(0, t - 5.4) * 0.75) * 0.2 * settle;
      const zoom = 2.3 - 0.8 * smoother((t - 2.4) / 2.4);  // it ends larger than it started
      const q = qTop.clone().slerp(qEnd, e).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), spin + user.yaw - user.fx * 0.7));
      { const pt = user.pitch - user.fy * 0.3; if (pt) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0).applyQuaternion(q), pt)); } // tilt about the view's own horizontal
      const v = new THREE.Vector3(0, 0, 1).applyQuaternion(q);                   // from the piece towards the camera
      const P = geo.attributes.position.array, C = geo.attributes.color.array; let o = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, zl = 1e9, zh = -1e9;
      quads.forEach(([u0, u1, z0, z1], qi) => { const a = path(u0, uf), b = path(u1, uf), tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
        const nx = -ty / tl, ny = tx / tl, d = nx * v.x + ny * ct * v.y + ny * st * v.z, under = d > 0;
        const face = Math.abs(ny * st) * (1 - stand) + Math.abs(d) * stand;     // lit from above while it lies in the sheet, from the viewer once it stands
        for (const [p, z, w] of [[a, z0, 0], [b, z0, 1], [b, z1, 1], [a, z0, 0], [b, z1, 1], [a, z1, 0]]) {
          const X = p[0], Y = -0.5 + (p[1] + 0.5) * ct - z * st, Z = (p[1] + 0.5) * st + z * ct;
          if (under) { const c = cols[qi].b[w], sh = 0.7 + 0.3 * face; C[o] = c[0] * sh; C[o + 1] = c[1] * sh; C[o + 2] = Math.min(1, c[2] * (0.86 + 0.14 * face)); }
          else { const c = cols[qi].p[w], sh = 0.78 + 0.22 * face; for (let j = 0; j < 3; j++) C[o + j] = (1 + (c[j] - 1) * stand) * sh; }
          P[o++] = X; P[o++] = Y; P[o++] = Z;
          if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; if (Z < zl) zl = Z; if (Z > zh) zh = Z; } });
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
      for (const s of shadows) { const SP = s.g.attributes.position.array;
        for (let i = 0; i < P.length; i += 9) { const up = P[i + 2] > 0.004 || P[i + 5] > 0.004 || P[i + 8] > 0.004; // only what has left the sheet casts a shadow
          for (let j = i; j < i + 9; j += 3) { const h = Math.max(0, P[j + 2]); SP[j] = up ? P[j] - h * s.k : P[i]; SP[j + 1] = up ? P[j + 1] + h * s.k : P[i + 1]; SP[j + 2] = -0.012; } }
        s.g.attributes.position.needsUpdate = true; s.m.opacity = 0.014 * (1 - 0.45 * stand); }
      let shown = 0; while (shown < segU.length && segU[shown] > uf + 0.02) shown++;
      line.geometry.setDrawRange(0, shown * 2); lineMat.opacity = 0.38 * (1 - night);
      dlg.style.backgroundColor = `rgb(${DARK.map(c => Math.round(255 + (c - 255) * night)).join(',')})`;
      // while it lies in the sheet the view stays on the whole cut-out; once it stands the view follows the piece
      const cx = (0.5 - U / 2) * (1 - stand) + (x0 + x1) / 2 * stand, cy = -1.5 * (1 - stand) + (y0 + y1) / 2 * stand, cz = (zl + zh) / 2 * stand + Math.sin(Math.max(0, t - 5.4) * 1.1) * 0.03 * settle;
      cam.left = -zoom; cam.right = zoom; cam.top = zoom; cam.bottom = -zoom; cam.updateProjectionMatrix();
      cam.quaternion.copy(q); cam.position.set(cx + v.x * 20, cy + v.y * 20, cz + v.z * 20);
      rdr.render(scene, cam);
    };
    // once it has landed you can grab the logo and turn it; let go and it coasts, then drifts back to the logo view
    const user = { yaw: 0, pitch: 0, vy: 0, vp: 0, drag: false, x: 0, y: 0, last: 0, rest: 0, hx: 0, hy: 0, fx: 0, fy: 0 }, READY = 5.6;
    const bind = cv => {
      cv.addEventListener('pointerdown', e => { if ((performance.now() - t0) / 1000 < READY && !still) return; user.drag = true; user.x = e.clientX; user.y = e.clientY; user.vy = user.vp = 0; cv.setPointerCapture(e.pointerId); cv.classList.add('grab'); e.preventDefault(); });
      cv.addEventListener('pointermove', e => { if (!user.drag) return; const k = 5 / (cv.clientWidth || 360), dx = (e.clientX - user.x) * k, dy = (e.clientY - user.y) * k;
        user.x = e.clientX; user.y = e.clientY; user.yaw -= dx; user.pitch = Math.max(-1.0, Math.min(0.5, user.pitch - dy * 0.6)); user.vy = -dx * 60; user.vp = 0; if (still) draw(30); });
      // without a button held it simply looks towards the cursor
      dlg.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = cv.getBoundingClientRect(); user.hx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (innerWidth / 2))); user.hy = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / (innerHeight / 2))); });
      dlg.addEventListener('pointerleave', () => { user.hx = user.hy = 0; });
      const up = () => { if (!user.drag) return; user.drag = false; user.rest = performance.now(); cv.classList.remove('grab'); };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    };
    const coast = dt => { const live = (performance.now() - t0) / 1000 >= READY, f = 1 - Math.exp(-5 * dt);
      user.fx += ((live ? user.hx : 0) - user.fx) * f; user.fy += ((live ? user.hy : 0) - user.fy) * f;
      if (user.drag) return;
      user.yaw += user.vy * dt; user.vy *= Math.exp(-2.2 * dt);
      if (performance.now() - user.rest > 1400) { const home = Math.round(user.yaw / (Math.PI * 2)) * Math.PI * 2, k = 1 - Math.exp(-1.6 * dt); user.yaw += (home - user.yaw) * k; user.pitch += (0 - user.pitch) * k; } };
    const tick = now => { raf = requestAnimationFrame(tick); const dt = Math.min(0.05, (now - user.last) / 1000 || 0); user.last = now; coast(dt); $('#introLogo').classList.toggle('live', (now - t0) / 1000 >= READY); draw((now - t0) / 1000); };
    return {
      start() { try { if (!rdr) { init(); bind($('#introLogo')); } } catch (e) { return false; } cancelAnimationFrame(raf); t0 = performance.now(); user.yaw = user.pitch = user.vy = user.fx = user.fy = user.hx = user.hy = 0; user.drag = false; $('#introLogo').classList.toggle('live', still); if (still) draw(30); else { draw(0); raf = requestAnimationFrame(tick); } return true; },
      stop() { cancelAnimationFrame(raf); raf = 0; },
      at(t) { try { if (!rdr) init(); } catch (e) { return; } cancelAnimationFrame(raf); draw(t); },
    };
  })();
  window.FFIntro = () => { if (logo.start() && !still) document.documentElement.classList.add('play'); };
  window.FFIntro.at = t => logo.at(t);
})();
