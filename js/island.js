// Realistic models of Shool-ZERO and Shool Auto Zero, built in real metres (x = forward, y = up, z = right).
// shoolRobots(THREE, env) -> { makeAutoZero(), makeShoolZero() }; each returns { root, update(dt, speed, t) }
function shoolRobots(THREE) {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const M = {
    azBody: std({ color: 0x2a2c30, roughness: 0.78, metalness: 0.05 }),
    azTop: std({ color: 0x232528, roughness: 0.7, metalness: 0.05 }),
    black: std({ color: 0x17191c, roughness: 0.6, metalness: 0.15 }),
    blackGloss: std({ color: 0x07080a, roughness: 0.18, metalness: 0.3 }),
    rubber: std({ color: 0x141517, roughness: 0.92, metalness: 0.0 }),
    silver: std({ color: 0xa9afb7, roughness: 0.32, metalness: 0.95 }),
    steel: std({ color: 0x8d939b, roughness: 0.38, metalness: 0.9 }),
    gold: std({ color: 0xc9a24a, roughness: 0.3, metalness: 1.0 }),
    white: std({ color: 0xf1f2f2, roughness: 0.45, metalness: 0.0 }),
    lens: std({ color: 0x0b0d12, roughness: 0.05, metalness: 0.6 }),
    ledWhite: std({ color: 0xffffff, emissive: 0xdde8ff, emissiveIntensity: 0.6, roughness: 0.2 }),
    ptzLed: std({ color: 0xffffff, emissive: 0xfff3dc, emissiveIntensity: 1.4, roughness: 0.15 }),
    blue: std({ color: 0x4fb0e3, roughness: 0.5, metalness: 0.02 }),
    camGray: std({ color: 0x4a4f56, roughness: 0.5, metalness: 0.3 }),
    panel: std({ color: 0xe9ecef, roughness: 0.35, metalness: 0.1 }),
    panelEdge: std({ color: 0x9aa1a8, roughness: 0.4, metalness: 0.5 }),
    orange: std({ color: 0xdd6b2f, roughness: 0.5 })
  };

  function mesh(geo, mat, x, y, z, parent) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }
  function box(w, h, d) { return new THREE.BoxGeometry(w, h, d); }
  function cylX(r1, r2, len, seg) { const g = new THREE.CylinderGeometry(r1, r2, len, seg || 20); g.rotateZ(-Math.PI / 2); return g; }
  function cylZ(r1, r2, len, seg) { const g = new THREE.CylinderGeometry(r1, r2, len, seg || 20); g.rotateX(Math.PI / 2); return g; }
  function cylY(r1, r2, len, seg) { return new THREE.CylinderGeometry(r1, r2, len, seg || 20); }
  // a rod from point a to point b
  function rod(a, b, r, mat, parent, seg) {
    const A = new THREE.Vector3().fromArray(a), B = new THREE.Vector3().fromArray(b);
    const len = A.distanceTo(B);
    const m = mesh(cylY(r, r, len, seg || 10), mat, 0, 0, 0, parent);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    return m;
  }
  function rbox(w, h, d, r, mat, x, y, z, parent) {
    const b = Math.max(0.0005, Math.min(r, w / 2 - 0.0005, h / 2 - 0.0005, d / 2 - 0.0005));
    const s = new THREE.Shape(), hw = w / 2 - b, hh = h / 2 - b;
    s.moveTo(-hw, -hh); s.lineTo(hw, -hh); s.lineTo(hw, hh); s.lineTo(-hw, hh); s.lineTo(-hw, -hh);
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2 });
    g.translate(0, 0, -(d - 2 * b) / 2);
    return mesh(g, mat, x, y, z, parent);
  }
  // side profile [[x,y]...] extruded across width (z), centred
  function profile(points, width, mat, parent, bevel) {
    const s = new THREE.Shape(points.map((p) => new THREE.Vector2(p[0], p[1])));
    const b = bevel || 0.004;
    const g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2 });
    g.translate(0, 0, -(width - 2 * b) / 2);
    return mesh(g, mat, 0, 0, 0, parent);
  }
  // loft through cross-sections (each a ring of [z,y] at an x), flat shaded, capped
  function loft(sections, mat, parent) {
    const pos = [], n = sections[0].ring.length;
    function v(s, i) { const p = sections[s].ring[i % n]; return [sections[s].x, p[1], p[0]]; }
    for (let s = 0; s < sections.length - 1; s++) {
      for (let i = 0; i < n; i++) {
        const a = v(s, i), b = v(s, i + 1), c = v(s + 1, i + 1), d = v(s + 1, i);
        pos.push(...a, ...c, ...b, ...a, ...d, ...c);
      }
    }
    const capF = (s, flip) => {
      const c = [sections[s].x, 0, 0];
      let cy = 0; sections[s].ring.forEach((p) => { cy += p[1]; }); c[1] = cy / n;
      for (let i = 0; i < n; i++) {
        const a = v(s, i), b = v(s, i + 1);
        if (flip) pos.push(...c, ...a, ...b); else pos.push(...c, ...b, ...a);
      }
    };
    capF(0, true); capF(sections.length - 1, false);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return mesh(g, mat, 0, 0, 0, parent);
  }
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return t;
  }

  // ---------- rubber track with moving lugs (instanced), road wheels and sprockets
  function makeTrack(o) {
    // o: len, h, w, wheels (count), wheelR, sprocketR, side (+1 right / -1 left), frontRise
    const g = new THREE.Group();
    const r = o.h / 2, L = o.len / 2 - r;
    const shp = new THREE.Shape();
    shp.moveTo(-L, -r); shp.lineTo(L, -r); shp.absarc(L, 0, r, -Math.PI / 2, Math.PI / 2, false);
    shp.lineTo(-L, r); shp.absarc(-L, 0, r, Math.PI / 2, Math.PI * 1.5, false);
    const holeR = r - 0.012, hl = new THREE.Path();
    hl.moveTo(-L, -holeR); hl.lineTo(L, -holeR); hl.absarc(L, 0, holeR, -Math.PI / 2, Math.PI / 2, false);
    hl.lineTo(-L, holeR); hl.absarc(-L, 0, holeR, Math.PI / 2, Math.PI * 1.5, false);
    shp.holes.push(hl);
    const tg = new THREE.ExtrudeGeometry(shp, { depth: o.w, bevelEnabled: false, curveSegments: 24 });
    tg.translate(0, 0, -o.w / 2);
    mesh(tg, M.rubber, 0, 0, 0, g);
    const spin = [];
    const face = o.side * (o.w / 2 + 0.004);
    function wheel(x, y, rad, mat, hub) {
      const wg = new THREE.Group(); wg.position.set(x, y, 0); g.add(wg);
      mesh(cylZ(rad, rad, o.w * 0.86, 24), mat, 0, 0, 0, wg);
      mesh(cylZ(rad * 0.42, rad * 0.42, o.w + 0.008, 14), hub || M.steel, 0, 0, 0, wg);
      for (let k = 0; k < 5; k++) {
        const b = mesh(box(rad * 0.18, rad * 0.9, 0.003), M.black, 0, 0, face * 0.98, wg);
        b.rotation.z = k * Math.PI * 2 / 5; b.position.x = Math.cos(k * Math.PI * 2 / 5 + Math.PI / 2) * rad * 0.45; b.position.y = Math.sin(k * Math.PI * 2 / 5 + Math.PI / 2) * rad * 0.45;
      }
      spin.push({ g: wg, r: rad });
    }
    wheel(L, 0, o.sprocketR, M.black, M.silver);
    wheel(-L, 0, o.sprocketR, M.black, M.silver);
    for (let i = 0; i < o.wheels; i++) {
      const x = -L + 0.02 + (2 * L - 0.04) * (i + 0.5) / o.wheels;
      wheel(x, -r + o.wheelR + 0.012, o.wheelR, M.silver, M.black);
    }
    // lugs
    const P = 4 * L + 2 * Math.PI * r;
    function perim(p) {
      const B = 2 * L, A = Math.PI * r; p = ((p % P) + P) % P;
      if (p < B) return [-L + p, -r, 0];
      p -= B; if (p < A) { const a = -Math.PI / 2 + p / r; return [L + r * Math.cos(a), r * Math.sin(a), a + Math.PI / 2]; }
      p -= A; if (p < B) return [L - p, r, Math.PI];
      p -= B; const a2 = Math.PI / 2 + p / r; return [-L + r * Math.cos(a2), r * Math.sin(a2), a2 + Math.PI / 2];
    }
    const pitch = o.pitch || 0.022, nl = Math.round(P / pitch);
    const lugGeo = box(pitch * 0.5, 0.007, o.w * 1.02);
    const inst = new THREE.InstancedMesh(lugGeo, M.rubber, nl);
    inst.castShadow = true; inst.receiveShadow = true; g.add(inst);
    const dummy = new THREE.Object3D();
    function update(dist) {
      for (let k = 0; k < nl; k++) {
        const q = perim(k * pitch - dist), th = q[2];
        dummy.position.set(q[0] + Math.sin(th) * 0.004, q[1] - Math.cos(th) * 0.004, 0);
        dummy.rotation.set(0, 0, th); dummy.updateMatrix(); inst.setMatrixAt(k, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      for (let m = 0; m < spin.length; m++) spin[m].g.rotation.z = -dist / spin[m].r;
    }
    update(0);
    return { group: g, update };
  }

  // ======================= Shool Auto Zero =======================
  function makeAutoZero() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    // tracks
    const tr = [];
    [-1, 1].forEach((s) => {
      const t = makeTrack({ len: 0.43, h: 0.125, w: 0.062, wheels: 4, wheelR: 0.022, sprocketR: 0.046, side: s, pitch: 0.02 });
      t.group.position.set(-0.01, 0.0625, s * 0.158); body.add(t.group); tr.push(t);
    });
    // belly box between tracks (front)
    rbox(0.2, 0.07, 0.2, 0.01, M.black, 0.14, 0.085, 0, body);
    rbox(0.32, 0.05, 0.2, 0.01, M.black, -0.04, 0.1, 0, body);
    // hull: octagonal loft with chamfered ends
    const full = [[0.12, 0.112], [0.222, 0.225], [0.222, 0.345], [0.172, 0.418], [-0.172, 0.418], [-0.222, 0.345], [-0.222, 0.225], [-0.12, 0.112]];
    const endRing = full.map((p) => [p[0] * 0.8, 0.13 + (p[1] - 0.112) * 0.86]);
    const HL = 0.285, C = 0.052;
    loft([{ x: -HL, ring: endRing }, { x: -HL + C, ring: full }, { x: HL - C, ring: full }, { x: HL, ring: endRing }], M.azBody, body);
    // top lid plate + seam
    rbox(0.42, 0.012, 0.3, 0.004, M.azTop, -0.01, 0.424, 0, body);
    rbox(0.46, 0.004, 0.452, 0.002, M.black, 0, 0.3, 0, body);
    // front camera window with lenses
    const fx = HL + 0.001;
    rbox(0.012, 0.042, 0.175, 0.012, M.blackGloss, fx, 0.27, 0, body);
    [[-0.055, 0.01], [-0.02, 0.008], [0.03, 0.012], [0.062, 0.007]].forEach((l, i) => {
      mesh(cylX(l[1], l[1], 0.008, 16), i === 2 ? M.lens : M.steel, fx + 0.006, 0.27, l[0], body);
    });
    mesh(cylX(0.004, 0.004, 0.006, 10), M.ledWhite, fx + 0.007, 0.27, 0.075, body);
    // rear camera window (smaller)
    rbox(0.012, 0.034, 0.12, 0.01, M.blackGloss, -HL - 0.001, 0.29, 0, body);
    // screws on the sides
    [-0.18, 0.0, 0.18].forEach((x) => [-1, 1].forEach((s) => {
      mesh(cylZ(0.006, 0.006, 0.004, 10), M.black, x, 0.37, s * 0.2235, body);
    }));
    // top: round cap, rear box, GNSS dome on post at rear-left corner
    mesh(cylY(0.019, 0.019, 0.01, 20), M.black, 0.08, 0.434, 0, body);
    rbox(0.09, 0.04, 0.06, 0.006, M.black, -0.13, 0.448, 0.02, body);
    mesh(cylY(0.012, 0.012, 0.03, 12), M.black, -0.19, 0.444, -0.155, body);
    const dome = mesh(new THREE.SphereGeometry(0.058, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.white, -0.19, 0.462, -0.165, body);
    dome.scale.y = 0.5;
    mesh(cylY(0.06, 0.06, 0.008, 28), M.white, -0.19, 0.461, -0.165, body);
    // antennas: hinged at the top side edges, pointing out and down
    [-1, 1].forEach((s) => {
      const hx = 0.13, hy = 0.395, hz = s * 0.205;
      mesh(cylZ(0.008, 0.008, 0.02, 12), M.gold, hx, hy, hz + s * 0.012, body);
      mesh(cylZ(0.011, 0.011, 0.02, 12), M.black, hx, hy, hz + s * 0.03, body);
      const a = [hx, hy, hz + s * 0.04], b = [hx - 0.01, hy - 0.215, hz + s * 0.115];
      rod(a, b, 0.0085, M.black, body, 12);
    });
    // rear handle bracket
    rbox(0.012, 0.06, 0.03, 0.003, M.black, -0.275, 0.44, 0.19, body);
    let dist = 0;
    return {
      root,
      update(dt, speed, t) {
        dist += speed * dt; tr.forEach((x) => x.update(dist));
        body.position.y = 0.0015 * Math.sin(t * 23);
      }
    };
  }

  // ======================= Shool-ZERO =======================
  const logoTex = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#1d1f23'; c.fillRect(0, 0, w, h);
    // stylised S mark
    c.fillStyle = '#d9a25b';
    c.beginPath(); c.moveTo(60, 70); c.lineTo(150, 50); c.lineTo(140, 80); c.lineTo(90, 92); c.lineTo(140, 112); c.lineTo(120, 150); c.lineTo(40, 170); c.lineTo(52, 140); c.lineTo(100, 128); c.lineTo(48, 106); c.closePath(); c.fill();
    c.fillStyle = '#8fd0ee'; c.font = 'bold 86px Arial, sans-serif'; c.textBaseline = 'middle';
    c.fillText('SHOOL', 170, 108);
    c.fillStyle = '#c9ced6'; c.font = '600 34px Arial, sans-serif';
    c.fillText('R O B O T I C S', 176, 172);
    c.strokeStyle = '#8f96a0'; c.lineWidth = 3; c.beginPath(); c.moveTo(170, 150); c.lineTo(470, 150); c.stroke();
  });
  const logoMat = new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.55, metalness: 0.1 });

  function makeShoolZero() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    // ----- tracked base
    const tr = [];
    [-1, 1].forEach((s) => {
      const t = makeTrack({ len: 0.64, h: 0.15, w: 0.085, wheels: 6, wheelR: 0.022, sprocketR: 0.058, side: s, pitch: 0.024 });
      t.group.position.set(0.0, 0.075, s * 0.205); body.add(t.group); tr.push(t);
      // side frame plates with holes
      const plate = rbox(0.46, 0.06, 0.012, 0.004, M.black, -0.01, 0.112, s * 0.258, body);
      for (let i = 0; i < 9; i++) mesh(cylZ(0.0045, 0.0045, 0.006, 8), M.steel, -0.2 + i * 0.05, 0.112 + ((i % 2) ? 0.016 : -0.016), s * 0.266, body);
      // suspension rod + shock
      rod([-0.24, 0.13, s * 0.27], [0.1, 0.085, s * 0.27], 0.0065, M.silver, body, 12);
      rod([-0.02, 0.11, s * 0.272], [0.12, 0.092, s * 0.272], 0.011, M.steel, body, 12);
      mesh(cylZ(0.012, 0.012, 0.012, 14), M.silver, -0.24, 0.13, s * 0.272, body);
      // front bumper block on each side
      rbox(0.12, 0.05, 0.03, 0.005, M.black, 0.24, 0.135, s * 0.25, body);
    });
    // chassis deck
    rbox(0.6, 0.075, 0.34, 0.01, M.black, -0.01, 0.165, 0, body);
    rbox(0.6, 0.03, 0.46, 0.006, M.black, -0.01, 0.2, 0, body);
    // ----- blue body (faceted) with black lower panel
    profile([[-0.27, 0.215], [0.06, 0.215], [0.15, 0.34], [0.12, 0.44], [0.08, 0.55], [-0.27, 0.55]], 0.35, M.blue, body, 0.006);
    // black lower-front panel wrapping the sides (logo area)
    profile([[-0.12, 0.21], [0.1, 0.21], [0.165, 0.34], [0.12, 0.35], [0.04, 0.31], [-0.12, 0.31]], 0.37, M.black, body, 0.004);
    [-1, 1].forEach((s) => {
      const lg = mesh(new THREE.PlaneGeometry(0.2, 0.1), logoMat, -0.02, 0.262, s * 0.1905, body);
      lg.rotation.y = s > 0 ? 0 : Math.PI;
      lg.castShadow = false;
    });
    // small black lever on the side
    [-1, 1].forEach((s) => rod([0.0, 0.38, s * 0.178], [0.03, 0.42, s * 0.178], 0.006, M.black, body, 8));
    // ----- rear tower (blue) + mast
    profile([[-0.43, 0.2], [-0.26, 0.2], [-0.26, 0.5], [-0.3, 0.63], [-0.38, 0.63], [-0.43, 0.52]], 0.16, M.blue, body, 0.006);
    mesh(cylY(0.022, 0.022, 0.36, 18), M.black, -0.34, 0.78, 0, body);
    mesh(cylY(0.034, 0.034, 0.05, 18), M.black, -0.34, 0.64, 0, body);
    mesh(cylY(0.034, 0.034, 0.045, 18), M.black, -0.34, 0.86, 0, body);
    mesh(cylY(0.026, 0.018, 0.05, 18), M.black, -0.34, 0.985, 0, body);
    // arm up-forward to the flat panel
    rod([-0.34, 0.86, 0], [-0.18, 0.96, 0], 0.014, M.black, body, 12);
    rod([-0.34, 0.84, 0], [-0.2, 0.92, 0.0], 0.01, M.black, body, 10);
    const panel = new THREE.Group(); panel.position.set(-0.12, 1.0, 0); panel.rotation.z = 0.62; body.add(panel);
    rbox(0.5, 0.024, 0.3, 0.008, M.panel, 0.0, 0.0, 0, panel);
    rbox(0.505, 0.008, 0.305, 0.004, M.panelEdge, 0.0, -0.014, 0, panel);
    mesh(cylY(0.035, 0.035, 0.03, 16), M.black, -0.06, -0.03, 0, panel);
    // arm back to the small flat module
    rod([-0.34, 0.9, 0], [-0.47, 0.97, 0], 0.011, M.black, body, 10);
    rbox(0.12, 0.018, 0.085, 0.004, M.black, -0.5, 0.98, 0, body);
    rbox(0.05, 0.01, 0.035, 0.003, M.camGray, -0.5, 0.993, 0, body);
    // antennas: two paddles on the body, one long angled from the tower
    [-1, 1].forEach((s) => {
      const p = rod([-0.2, 0.55, s * 0.055], [-0.22, 0.8, s * 0.1], 0.009, M.black, body, 8);
      p.scale.set(1.2, 1, 0.55);
    });
    rod([-0.32, 0.62, 0.06], [-0.14, 0.42, 0.13], 0.012, M.black, body, 8);
    // ----- PTZ camera on a pedestal at the front
    rbox(0.18, 0.055, 0.22, 0.006, M.black, 0.235, 0.24, 0, body);
    const ped = mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.07, 4), M.black, 0.25, 0.3, 0, body);
    ped.rotation.y = Math.PI / 4;
    rbox(0.03, 0.12, 0.05, 0.004, M.black, 0.17, 0.33, 0.0, body);
    const ptz = new THREE.Group(); ptz.position.set(0.25, 0.335, 0); body.add(ptz);
    mesh(cylY(0.062, 0.066, 0.1, 28), M.camGray, 0, 0.05, 0, ptz);
    mesh(cylY(0.066, 0.066, 0.012, 28), M.black, 0, 0.004, 0, ptz);
    [-1, 1].forEach((s) => {
      rod([0.0, 0.07, s * 0.06], [0.1, 0.07, s * 0.075], 0.011, M.camGray, ptz, 12);
    });
    const head = new THREE.Group(); head.position.set(0, 0.155, 0); ptz.add(head);
    const hs = mesh(new THREE.SphereGeometry(0.063, 28, 20), M.black, 0, 0, 0, head);
    hs.scale.set(1, 1.05, 0.92);
    rbox(0.03, 0.09, 0.085, 0.012, M.black, 0.05, 0.0, 0, head);
    rbox(0.006, 0.045, 0.06, 0.006, M.blackGloss, 0.066, 0.002, 0, head);
    mesh(cylX(0.014, 0.014, 0.006, 18), M.lens, 0.07, 0.002, 0, head);
    // spotlight LEDs above and below the lens
    rbox(0.006, 0.026, 0.026, 0.006, M.blackGloss, 0.066, 0.033, -0.016, head);
    rbox(0.006, 0.026, 0.026, 0.006, M.blackGloss, 0.066, -0.029, -0.016, head);
    mesh(cylX(0.0105, 0.0105, 0.006, 14), M.ptzLed, 0.07, 0.033, -0.016, head);
    mesh(cylX(0.0105, 0.0105, 0.006, 14), M.ptzLed, 0.07, -0.029, -0.016, head);
    // a few dimples on the dome
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      mesh(new THREE.SphereGeometry(0.006, 8, 6), M.blackGloss, Math.cos(a) * 0.045 - 0.01, 0.045, Math.sin(a) * 0.045, head);
    }
    let dist = 0;
    return {
      root, head,
      update(dt, speed, t) {
        dist += speed * dt; tr.forEach((x) => x.update(dist));
        ptz.rotation.y = 0.65 * Math.sin(t * 0.45);
        head.rotation.z = 0.08 * Math.sin(t * 0.31);
      }
    };
  }

  return { makeAutoZero, makeShoolZero, materials: M };
}
// Shool robots island, realistic version: Shool-ZERO on a remote ridge trail, Shool Auto Zero in a city block.
// shoolRealScene(THREE, canvas, { labels: { zero, auto }, onPick(name), onHover(name), manual, preserve }) -> { step(dt), dispose() }
// Needs shoolRobots(THREE) (robots.js) defined first.
function shoolRealScene(THREE, canvas, opts) {
  opts = opts || {};
  const labels = opts.labels || {};
  THREE.ColorManagement.legacyMode = false;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve });
  } catch (e) { if (opts.onFail) opts.onFail(e); return { step() {}, dispose() {} }; }
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.6));
  renderer.setClearColor(0x000000, 0);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1.6, 0.5, 400);
  const disposables = [];

  // ---------------- helpers
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const sm = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const perm = new Uint8Array(512);
  (() => { const p = []; for (let i = 0; i < 256; i++) p.push(i); for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; })();
  function grad(h, x, y) { switch (h & 7) { case 0: return x + y; case 1: return -x + y; case 2: return x - y; case 3: return -x - y; case 4: return x; case 5: return -x; case 6: return y; default: return -y; } }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), X = xi & 255, Y = yi & 255; x -= xi; y -= yi;
    const u = fade(x), v = fade(y), a = perm[X] + Y, b = perm[X + 1] + Y;
    return 0.7 * lerp(lerp(grad(perm[a], x, y), grad(perm[b], x - 1, y), u), lerp(grad(perm[a + 1], x, y - 1), grad(perm[b + 1], x - 1, y - 1), u), v);
  }
  function fbm(x, y, o) { let a = 0, amp = 0.5, f = 1; for (let i = 0; i < o; i++) { a += amp * noise(x * f, y * f); f *= 2.03; amp *= 0.5; } return a; }
  const C = (hex) => new THREE.Color(hex);
  function std(o) { const m = new THREE.MeshStandardMaterial(o); disposables.push(m); return m; }
  function add(geo, mat, x, y, z, parent, cast, recv) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = cast !== false; m.receiveShadow = recv !== false;
    (parent || world).add(m); return m;
  }
  function tex(w, h, draw, srgb) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); if (srgb !== false) t.encoding = THREE.sRGBEncoding;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; disposables.push(t); return t;
  }
  function speckle(ctx, w, h, n, cols, size) {
    for (let i = 0; i < n; i++) { ctx.fillStyle = cols[Math.floor(rnd() * cols.length)]; const s = size * (0.4 + rnd()); ctx.fillRect(rnd() * w, rnd() * h, s, s); }
  }

  // ---------------- environment lighting (gradient sky -> PMREM)
  const skyScene = new THREE.Scene();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float h = vP.y; vec3 top = vec3(0.30, 0.45, 0.72); vec3 hor = vec3(0.92, 0.86, 0.78); vec3 gnd = vec3(0.22, 0.21, 0.19);' +
      ' vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.55)) : mix(hor, gnd, pow(-h, 0.35));' +
      ' float sun = pow(max(dot(vP, normalize(vec3(0.55, 0.45, 0.7))), 0.0), 64.0); c += vec3(1.0, 0.85, 0.6) * sun * 6.0; gl_FragColor = vec4(c, 1.0); }'
  });
  skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(skyScene, 0.03);
  scene.environment = envRT.texture;
  skyMat.dispose(); pmrem.dispose();

  const hemi = new THREE.HemisphereLight(0xcfdcf0, 0x3a3328, 0.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe9d6, 2.2);
  sun.position.set(14, 22, 16); sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 2048 : 4096, small ? 2048 : 4096);
  const sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 5; sc.far = 70;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target);

  const world = new THREE.Group(); scene.add(world);
  // night mode bookkeeping: [object, property, dayValue, nightValue]
  const nightProps = [];
  const nightOn = (obj, prop, dayV, nightV) => { nightProps.push([obj, prop, dayV, nightV]); obj[prop] = dayV; return obj; };
  const poolTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(255,214,150,1)'); rg.addColorStop(0.45, 'rgba(255,196,120,0.45)'); rg.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; })();
  function lightPool(parent, x, y, z, r, strength, sx) {
    const mat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, color: 0xffffff });
    disposables.push(mat);
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); if (sx) m.scale.x = sx;
    m.renderOrder = 2; (parent || world).add(m);
    nightOn(mat, 'opacity', 0, strength || 0.6);
    return m;
  }
  function nightLight(parent, color, x, y, z, intensity, distance) {
    const l = new THREE.PointLight(color, 0, distance, 2); l.position.set(x, y, z); (parent || world).add(l);
    nightOn(l, 'intensity', 0, intensity); return l;
  }
  const R = 13.2;

  // ---------------- layout constants
  const BC = { x: 6.55, z: 0.2 };                 // city block centre
  const INNER = { hx: 1.65, hz: 1.45, r: 0.5 };    // building footprint area
  const SW = 2.75, RW = 1.95;                        // sidewalk and road widths
  const WALK = { hx: INNER.hx + SW, hz: INNER.hz + SW, r: INNER.r + SW };
  const ROAD = { hx: WALK.hx + RW, hz: WALK.hz + RW, r: WALK.r + RW };
  const TC = { x: -6.6, z: 0.9, rx: 3.9, rz: 3.3 }; // Shool-ZERO trail ellipse
  const SIDEWALK_Y = 0.15, ROAD_Y = 0.02;
  const CC = { x: -5.6, z: 7.4, hx: 2.7, hz: 1.65 };   // fenced compound on the remote side
  const ZEBRA_X = BC.x + 0.8;                         // zebra crossing on the front straight (clear of the parked sedan)
  const sdBox = (x, z, hx, hz) => { const dx = Math.abs(x) - hx, dz = Math.abs(z) - hz; return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0); };
  const inCompound = (x, z, pad) => sdBox(x - CC.x, z - CC.z, CC.hx, CC.hz) < (pad || 0);

  function inRR(x, z, rr, pad) {
    const dx = Math.abs(x - BC.x) - (rr.hx + (pad || 0) - rr.r - (pad || 0)), dz = Math.abs(z - BC.z) - (rr.hz + (pad || 0) - rr.r - (pad || 0));
    const qx = Math.max(dx, 0), qz = Math.max(dz, 0);
    return Math.hypot(qx, qz) + Math.min(Math.max(dx, dz), 0) - (rr.r + (pad || 0)) < 0;
  }
  // rounded-rect perimeter walker: point, outward normal, tangent at arc length s
  function rrWalker(hx, hz, r) {
    const a = hx - r, b = hz - r, segs = [];
    segs.push({ type: 'L', p0: [hx, -b], d: [0, 1], n: [1, 0], len: 2 * b });
    segs.push({ type: 'A', c: [a, b], t0: 0, len: Math.PI / 2 * r });
    segs.push({ type: 'L', p0: [a, hz], d: [-1, 0], n: [0, 1], len: 2 * a });
    segs.push({ type: 'A', c: [-a, b], t0: Math.PI / 2, len: Math.PI / 2 * r });
    segs.push({ type: 'L', p0: [-hx, b], d: [0, -1], n: [-1, 0], len: 2 * b });
    segs.push({ type: 'A', c: [-a, -b], t0: Math.PI, len: Math.PI / 2 * r });
    segs.push({ type: 'L', p0: [-a, -hz], d: [1, 0], n: [0, -1], len: 2 * a });
    segs.push({ type: 'A', c: [a, -b], t0: Math.PI * 1.5, len: Math.PI / 2 * r });
    const total = segs.reduce((s, g) => s + g.len, 0);
    function at(s, off) {
      s = ((s % total) + total) % total;
      for (const g of segs) {
        if (s <= g.len || g === segs[segs.length - 1]) {
          let px, pz, nx, nz, tx, tz;
          if (g.type === 'L') { px = g.p0[0] + g.d[0] * s; pz = g.p0[1] + g.d[1] * s; nx = g.n[0]; nz = g.n[1]; tx = g.d[0]; tz = g.d[1]; }
          else { const th = g.t0 + s / r; nx = Math.cos(th); nz = Math.sin(th); px = g.c[0] + r * nx; pz = g.c[1] + r * nz; tx = -nz; tz = nx; }
          off = off || 0;
          return { x: BC.x + px + nx * off, z: BC.z + pz + nz * off, nx, nz, tx, tz };
        }
        s -= g.len;
      }
    }
    return { at, total };
  }
  function rrShape(rr, ox, oz) {
    const s = new THREE.Shape(), a = rr.hx - rr.r, b = rr.hz - rr.r, x0 = ox || 0, z0 = oz || 0;
    // shape is drawn in (x, -z) because ground meshes are rotated -90deg about x
    s.moveTo(x0 + rr.hx, -(z0 - b));
    s.lineTo(x0 + rr.hx, -(z0 + b)); s.absarc(x0 + a, -(z0 + b), rr.r, 0, -Math.PI / 2, true);
    s.lineTo(x0 - a, -(z0 + rr.hz)); s.absarc(x0 - a, -(z0 + b), rr.r, -Math.PI / 2, -Math.PI, true);
    s.lineTo(x0 - rr.hx, -(z0 - b)); s.absarc(x0 - a, -(z0 - b), rr.r, Math.PI, Math.PI / 2, true);
    s.lineTo(x0 + a, -(z0 - rr.hz)); s.absarc(x0 + a, -(z0 - b), rr.r, Math.PI / 2, 0, true);
    return s;
  }

  // ---------------- terrain height
  const trailDist = (x, z) => Math.abs(Math.hypot((x - TC.x) / TC.rx, (z - TC.z) / TC.rz) - 1) * Math.min(TC.rx, TC.rz);
  function Hraw(x, z) {
    const m = sm(-0.2, -2.2, x);
    if (m <= 0) return 0;
    const base = 1.5 * fbm(x * 0.085 + 11.3, z * 0.085 + 3.1, 2) + 1.0;
    let h = base + 0.55 * fbm(x * 0.3 + 2.0, z * 0.3 + 7.0, 3) + 0.12 * fbm(x * 1.3, z * 1.3, 2);
    h += 3.2 * sm(-3.5, -10.5, z) * sm(-1.5, -6.5, x) * (0.65 + 0.5 * fbm(x * 0.22 + 5, z * 0.22, 3));
    const tw = 1 - sm(0.55, 1.4, trailDist(x, z));
    h = lerp(h, base - 0.05, tw);
    return h * m;
  }
  const PAD_H = Hraw(CC.x, CC.z);
  function H(x, z) {
    const h = Hraw(x, z);
    const w = 1 - sm(0, 1.8, sdBox(x - CC.x, z - CC.z, CC.hx + 0.5, CC.hz + 0.5));
    return w > 0 ? lerp(h, PAD_H, w) : h;
  }

  // ---------------- textures
  const grainTex = tex(256, 256, (c, w, h) => {
    const id = c.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const v = 200 + (rnd() * 55) | 0; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
    c.putImageData(id, 0, 0);
  }, false);
  grainTex.repeat.set(22, 22);
  const asphaltTex = tex(512, 512, (c, w, h) => {
    c.fillStyle = '#3b3d40'; c.fillRect(0, 0, w, h);
    speckle(c, w, h, 9000, ['#2c2e31', '#46494d', '#55585c', '#34363a', '#5f6266'], 2.2);
    c.strokeStyle = 'rgba(20,20,22,0.35)'; c.lineWidth = 1.2;
    for (let i = 0; i < 14; i++) { c.beginPath(); let x = rnd() * w, y = rnd() * h; c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 60; y += (rnd() - 0.5) * 60; c.lineTo(x, y); } c.stroke(); }
  });
  asphaltTex.repeat.set(0.28, 0.28);
  const concreteTex = tex(512, 512, (c, w, h) => {
    c.fillStyle = '#b4b2ad'; c.fillRect(0, 0, w, h);
    speckle(c, w, h, 7000, ['#a7a5a0', '#bfbdb8', '#9d9b96', '#c8c6c1'], 2);
    c.strokeStyle = 'rgba(70,68,64,0.55)'; c.lineWidth = 3;
    c.strokeRect(1.5, 1.5, w - 3, h - 3); c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
  });
  concreteTex.repeat.set(0.48, 0.48);
  const barkTex = tex(64, 256, (c, w, h) => { c.fillStyle = '#4b3a2c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = rnd() > 0.5 ? '#3a2c21' : '#5a4636'; c.fillRect(rnd() * w, 0, 1 + rnd() * 3, h); } });

  function facade(kind, i) {
    const pal = {
      brick: { wall: '#7d4636', alt: '#6c3a2c', frame: '#d9d2c4' },
      stone: { wall: '#c2b293', alt: '#b3a283', frame: '#efe8da' },
      concrete: { wall: '#8e9297', alt: '#7f8388', frame: '#3e4247' },
      glass: { wall: '#2f4556', alt: '#3a5468', frame: '#1c2126' }
    }[kind];
    const lit = [];
    const map = tex(256, 256, (c, w, h) => {
      c.fillStyle = pal.wall; c.fillRect(0, 0, w, h);
      if (kind === 'brick') { c.strokeStyle = 'rgba(40,20,14,0.35)'; c.lineWidth = 1; for (let y = 0; y < h; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); for (let x = (y / 8) % 2 ? 0 : 8; x < w; x += 16) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 8); c.stroke(); } } }
      else speckle(c, w, h, 1500, [pal.alt, pal.wall], 2);
      for (let fy = 0; fy < 2; fy++) for (let bx = 0; bx < 2; bx++) {
        const x0 = bx * 128, y0 = fy * 128;
        if (kind === 'glass') {
          const g = c.createLinearGradient(x0, y0, x0 + 128, y0 + 128); g.addColorStop(0, '#5f7f96'); g.addColorStop(1, '#22313d');
          c.fillStyle = g; c.fillRect(x0 + 4, y0 + 6, 120, 116);
          c.fillStyle = pal.frame; c.fillRect(x0, y0, 128, 6); c.fillRect(x0, y0, 4, 128); c.fillRect(x0 + 62, y0, 4, 128);
        } else {
          c.fillStyle = pal.frame; c.fillRect(x0 + 26, y0 + 22, 76, 84);
          const g = c.createLinearGradient(x0, y0 + 26, x0, y0 + 102); g.addColorStop(0, '#6d8396'); g.addColorStop(1, '#1d2730');
          c.fillStyle = g; c.fillRect(x0 + 31, y0 + 27, 66, 74);
          c.fillStyle = pal.frame; c.fillRect(x0 + 62, y0 + 27, 4, 74); c.fillRect(x0 + 31, y0 + 58, 66, 3);
          c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x0 + 24, y0 + 106, 80, 5);
        }
        lit.push(rnd() < (kind === 'glass' ? 0.35 : 0.3));
      }
    });
    const em = tex(256, 256, (c, w, h) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
      let k = 0;
      for (let fy = 0; fy < 2; fy++) for (let bx = 0; bx < 2; bx++) {
        if (lit[k++]) { c.fillStyle = kind === 'glass' ? '#c9b58a' : '#e8c27a'; if (kind === 'glass') c.fillRect(bx * 128 + 4, fy * 128 + 6, 120, 116); else c.fillRect(bx * 128 + 31, fy * 128 + 27, 66, 74); }
      }
    });
    return { map, em, kind };
  }
  const facades = { brick: facade('brick'), stone: facade('stone'), concrete: facade('concrete'), glass: facade('glass') };
  const shopTex = tex(1024, 128, (c, w, h) => {
    c.fillStyle = '#2b2e33'; c.fillRect(0, 0, w, h);
    const signs = ['#b8452f', '#2f6f8f', '#d39a2c', '#3c7a4a'];
    for (let i = 0; i < 4; i++) {
      const x0 = i * 256;
      c.fillStyle = signs[i]; c.fillRect(x0 + 6, 6, 244, 26);
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(x0 + 60, 14, 120, 10);
      const g = c.createLinearGradient(0, 38, 0, 124); g.addColorStop(0, '#8fa6b6'); g.addColorStop(1, '#2a3540');
      c.fillStyle = g; c.fillRect(x0 + 10, 40, 170, 84);
      c.fillStyle = '#1a1d21'; c.fillRect(x0 + 192, 44, 52, 84);
      c.fillStyle = '#c9cdd2'; c.fillRect(x0 + 92, 40, 3, 84);
    }
  });
  const shopEm = tex(1024, 128, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { c.fillStyle = '#6b5a3a'; c.fillRect(i * 256 + 10, 40, 170, 84); } });

  // ---------------- island top (terrain + lawn) and sides
  (function island() {
    const RINGS = small ? 80 : 110, SEG = small ? 200 : 260;
    const pos = [], col = [], uv = [], idx = [];
    const cGrassA = C(0x6b6639), cGrassB = C(0x4f5a2c), cRock = C(0x605b54), cDirt = C(0x6f5639), cLawn = C(0x45582f), cLawn2 = C(0x3a4d28), cGravel = C(0x6c6963);
    const tmp = new THREE.Color();
    pos.push(0, H(0, 0), 0); col.push(cLawn.r, cLawn.g, cLawn.b); uv.push(0, 0);
    for (let r = 1; r <= RINGS; r++) {
      const rad = R * r / RINGS;
      for (let s = 0; s < SEG; s++) {
        const a = s / SEG * Math.PI * 2, x = Math.cos(a) * rad, z = Math.sin(a) * rad, h = H(x, z);
        pos.push(x, h, z); uv.push(x / 4, z / 4);
        if (x > 0.4) { tmp.copy(cLawn).lerp(cLawn2, clamp01(0.5 + fbm(x * 0.4, z * 0.4, 3))); }
        else {
          const e = 0.25;
          const sl = Math.hypot(H(x + e, z) - H(x - e, z), H(x, z + e) - H(x, z - e)) / (2 * e);
          tmp.copy(cGrassA).lerp(cGrassB, clamp01(0.5 + 1.2 * fbm(x * 0.35 + 4, z * 0.35, 3)));
          tmp.lerp(cRock, clamp01((sl - 0.55) * 2.2) * 0.85 + clamp01((h - 3.6) * 0.6) * 0.7);
          tmp.lerp(cDirt, (1 - sm(0.45, 1.05, trailDist(x, z))) * sm(-0.6, -2.4, x) * 0.92);
          tmp.lerp(cGravel, (1 - sm(-0.1, 0.7, sdBox(x - CC.x, z - CC.z, CC.hx + 0.35, CC.hz + 0.35))) * 0.95);
          tmp.lerp(cLawn, sm(-1.6, 0.4, x));
        }
        col.push(tmp.r, tmp.g, tmp.b);
      }
    }
    for (let s = 0; s < SEG; s++) idx.push(0, 1 + (s + 1) % SEG, 1 + s);
    for (let r = 1; r < RINGS; r++) {
      const o = 1 + (r - 1) * SEG, n = 1 + r * SEG;
      for (let s = 0; s < SEG; s++) {
        const s1 = (s + 1) % SEG;
        idx.push(o + s, o + s1, n + s, o + s1, n + s1, n + s);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    add(g, std({ vertexColors: true, roughness: 0.96, metalness: 0, map: grainTex }), 0, 0, 0, world, false, true);
    // sides: rocky cliff with soil band
    const DEPTH = 5.2, VS = 16;
    const sp = [], scol = [], sidx = [];
    const cSoil = C(0x3b2f23), cR1 = C(0x575149), cR2 = C(0x45413b);
    for (let v = 0; v <= VS; v++) {
      const t = v / VS;
      for (let s = 0; s <= SEG; s++) {
        const a = s / SEG * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const top = H(ca * R, sa * R);
        const rad = R * lerp(1, 0.5, Math.pow(t, 1.4)) + (t > 0 ? (0.35 + 0.6 * t) * fbm(a * 6, t * 4, 3) : 0);
        const y = t === 0 ? top : lerp(top, -DEPTH, t) + 0.25 * fbm(a * 9, t * 6 + 3, 2) * (t < 1 ? 1 : 0);
        sp.push(ca * rad, y, sa * rad);
        tmp.copy(cSoil).lerp(cR1, sm(0.05, 0.22, t)).lerp(cR2, clamp01(0.5 + fbm(a * 12, t * 8, 2)) * sm(0.2, 0.5, t));
        scol.push(tmp.r, tmp.g, tmp.b);
      }
    }
    for (let v = 0; v < VS; v++) for (let s = 0; s < SEG; s++) {
      const a0 = v * (SEG + 1) + s, b0 = a0 + SEG + 1;
      sidx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    sg.setAttribute('color', new THREE.Float32BufferAttribute(scol, 3));
    sg.setIndex(sidx); sg.computeVertexNormals();
    add(sg, std({ vertexColors: true, roughness: 0.95, flatShading: true }), 0, 0, 0, world, false, true);
  })();

  // ---------------- remote side: rocks, pines, bushes, grass, pipeline, power line
  const rockMat = std({ vertexColors: true, roughness: 0.92, flatShading: true });
  function rock(x, z, s, sy) {
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, cols = [];
    const ox = rnd() * 50, base = C(rnd() > 0.5 ? 0x6a655e : 0x58544e), t2 = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), d = 1 + 0.32 * fbm(vx * 1.6 + ox, vz * 1.6 + vy * 1.3, 3);
      p.setXYZ(i, vx * d, vy * d, vz * d);
      t2.copy(base).multiplyScalar(0.85 + 0.3 * rnd()); cols.push(t2.r, t2.g, t2.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals();
    const m = add(g, rockMat, x, H(x, z) + s * (sy || 0.5) * 0.12, z);
    m.scale.set(s, s * (sy || 0.55), s * (0.8 + rnd() * 0.4)); m.rotation.y = rnd() * 6.3;
    disposables.push(g); return m;
  }
  const pineMat = std({ color: 0x223a26, roughness: 0.92 }), pineMat2 = std({ color: 0x2b4630, roughness: 0.92 });
  const trunkMat = std({ color: 0x5a4636, roughness: 0.95, map: barkTex });
  function pine(x, z, s) {
    const g = new THREE.Group(); g.position.set(x, H(x, z) - 0.05, z); g.scale.setScalar(s); g.rotation.y = rnd() * 6.3; world.add(g);
    add(new THREE.CylinderGeometry(0.05, 0.1, 1.4, 7), trunkMat, 0, 0.7, 0, g);
    const tiers = 7;
    for (let i = 0; i < tiers; i++) {
      const f = i / (tiers - 1), rad = lerp(0.78, 0.16, f) * (0.9 + rnd() * 0.2), hh = lerp(0.75, 0.45, f);
      const cg = new THREE.ConeGeometry(rad, hh, 10, 1), p = cg.attributes.position;
      for (let k = 0; k < p.count; k++) { if (p.getY(k) < 0) { const j2 = 1 + 0.22 * (rnd() - 0.5); p.setX(k, p.getX(k) * j2); p.setZ(k, p.getZ(k) * j2); p.setY(k, p.getY(k) - 0.06 * rnd()); } }
      cg.computeVertexNormals(); disposables.push(cg);
      add(cg, i % 2 ? pineMat : pineMat2, 0, 0.75 + i * 0.36, 0, g);
    }
    return g;
  }
  const bushMat = std({ color: 0x4f5229, roughness: 0.95, flatShading: true });
  function bush(x, z, s) {
    const g = new THREE.IcosahedronGeometry(0.5, 1), p = g.attributes.position, ox = rnd() * 40;
    for (let i = 0; i < p.count; i++) { const d = 1 + 0.35 * fbm(p.getX(i) * 3 + ox, p.getZ(i) * 3 + p.getY(i) * 2, 2); p.setXYZ(i, p.getX(i) * d, p.getY(i) * d * 0.7, p.getZ(i) * d); }
    g.computeVertexNormals(); disposables.push(g);
    const m = add(g, bushMat, x, H(x, z) + 0.15 * s, z); m.scale.setScalar(s); return m;
  }
  const okRemote = (x, z, clear) => x < -1.6 && Math.hypot(x, z) < R - 0.7 && trailDist(x, z) > (clear || 1.5) && !(z < -5.0 && z > -6.9 && x > -11.5) && !inCompound(x, z, 1.1);
  let placed = 0;
  for (let i = 0; i < 400 && placed < 16; i++) { const x = -R + rnd() * R, z = -R + 2 * R * rnd(); if (okRemote(x, z, 1.7)) { rock(x, z, 0.15 + rnd() * 0.32); placed++; } }
  [[-2.9, -2.6, 0.8], [-10.4, -2.4, 1.1], [-2.4, 4.6, 0.55], [-11.0, 3.6, 0.85]].forEach((r) => rock(r[0], r[1], r[2], 0.62));
  placed = 0;
  for (let i = 0; i < 600 && placed < (small ? 18 : 26); i++) {
    const x = -R + rnd() * R, z = -R + 2 * R * rnd();
    const inLoop = Math.hypot((x - TC.x) / TC.rx, (z - TC.z) / TC.rz) < 1.0;
    const backBias = z < TC.z - 2.2 || x < -10.6;
    if (okRemote(x, z, 1.9) && backBias && !inLoop) { pine(x, z, 0.85 + rnd() * 0.6); placed++; }
  }
  placed = 0;
  for (let i = 0; i < 400 && placed < 30; i++) { const x = -R + rnd() * R, z = -R + 2 * R * rnd(); if (okRemote(x, z, 1.3)) { bush(x, z, 0.3 + rnd() * 0.45); placed++; } }
  // dry grass tufts (instanced)
  (function tufts() {
    const g = new THREE.ConeGeometry(0.022, 0.26, 3); g.translate(0, 0.13, 0); disposables.push(g);
    const N = small ? 1200 : 2600, inst = new THREE.InstancedMesh(g, std({ color: 0x9a8f58, roughness: 1 }), N);
    const d = new THREE.Object3D(); let n = 0;
    for (let i = 0; i < N * 4 && n < N; i++) {
      const x = -R + rnd() * R, z = -R + 2 * R * rnd();
      if (!(x < -1.0 && Math.hypot(x, z) < R - 0.3 && trailDist(x, z) > 0.75 && !inCompound(x, z, 0.5))) continue;
      d.position.set(x, H(x, z) - 0.02, z); d.rotation.set((rnd() - 0.5) * 0.5, rnd() * 6.3, (rnd() - 0.5) * 0.5);
      const s = 0.7 + rnd() * 0.8; d.scale.set(s, s * (0.7 + rnd() * 0.7), s); d.updateMatrix(); inst.setMatrixAt(n++, d.matrix);
      inst.setColorAt && inst.setColorAt(n - 1, C(rnd() > 0.5 ? 0x8c8150 : 0x5f6236));
    }
    inst.count = n; inst.castShadow = false; inst.receiveShadow = true; world.add(inst);
  })();
  // pipeline across the back of the site
  (function pipeline() {
    const z = -5.95, x0 = -11.6, x1 = -1.3; let top = 0;
    for (let x = x0; x <= x1; x += 0.25) top = Math.max(top, H(x, z));
    const py = top + 0.55, pipeMat = std({ color: 0x9aa0a6, roughness: 0.45, metalness: 0.7 });
    const pg = new THREE.CylinderGeometry(0.2, 0.2, x1 - x0, 24); pg.rotateZ(Math.PI / 2); disposables.push(pg);
    add(pg, pipeMat, (x0 + x1) / 2, py, z);
    const supMat = std({ color: 0x5b5f64, roughness: 0.6, metalness: 0.5 });
    for (let x = x0 + 0.6; x < x1; x += 1.6) {
      const hgt = py - H(x, z);
      add(new THREE.BoxGeometry(0.12, hgt, 0.12), supMat, x, H(x, z) + hgt / 2 - 0.2, z);
      add(new THREE.BoxGeometry(0.5, 0.08, 0.14), supMat, x, py - 0.22, z);
      add(new THREE.TorusGeometry(0.21, 0.025, 8, 24), supMat, x, py, z).rotation.y = Math.PI / 2;
    }
    [x0, x1].forEach((x) => { add(new THREE.CylinderGeometry(0.2, 0.2, py - H(x, z) + 0.3, 20), pipeMat, x, (py + H(x, z) - 0.3) / 2, z); add(new THREE.SphereGeometry(0.2, 16, 12), pipeMat, x, py, z); });
    const vx = -6.6;
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 10), supMat, vx, py + 0.4, z);
    const wheel = add(new THREE.TorusGeometry(0.2, 0.03, 8, 24), std({ color: 0xb23b2a, roughness: 0.5 }), vx, py + 0.66, z); wheel.rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.26, 0.26, 0.3, 24).rotateZ(Math.PI / 2), pipeMat, vx, py, z);
  })();

  // fenced compound: gravel pad, chain-link fence + gate, containers, comms mast, generator, floodlight, barriers
  let beacon = null, redBox = null;
  (function compound() {
    const y0 = PAD_H;
    const metal = std({ color: 0x8c9299, roughness: 0.42, metalness: 0.8 });
    const darkMetal = std({ color: 0x4a4f55, roughness: 0.5, metalness: 0.7 });
    const linkTex = tex(128, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(200,205,212,1)'; c.lineWidth = 3.2; c.beginPath();
      for (let i = -h; i < w + h; i += 18) { c.moveTo(i, 0); c.lineTo(i + h, h); c.moveTo(i, h); c.lineTo(i + h, 0); }
      c.stroke();
    });
    function rodW(a, b, r, mat) {
      const A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(b[0], b[1], b[2]), len = A.distanceTo(B);
      const m = add(new THREE.CylinderGeometry(r, r, len, 6), mat, 0, 0, 0);
      m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
      return m;
    }
    const FH = 1.5, x0 = CC.x - CC.hx, x1 = CC.x + CC.hx, z0 = CC.z - CC.hz, z1 = CC.z + CC.hz;
    const gx0 = CC.x - 0.9, gx1 = CC.x + 1.1;  // gate gap on the south side, facing the viewer
    const segs = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, gx1, z1], [gx0, z1, x0, z1], [x0, z1, x0, z0]];
    segs.forEach((sg) => {
      const L = Math.hypot(sg[2] - sg[0], sg[3] - sg[1]), ang = Math.atan2(-(sg[3] - sg[1]), sg[2] - sg[0]);
      const n = Math.max(1, Math.ceil(L / 1.2));
      for (let i = 0; i <= n; i++) { const t = i / n; add(new THREE.CylinderGeometry(0.045, 0.045, FH + 0.12, 8), metal, lerp(sg[0], sg[2], t), y0 + (FH + 0.12) / 2, lerp(sg[1], sg[3], t)); }
      const lt = linkTex.clone(); lt.needsUpdate = true; lt.repeat.set(L * 2.6, FH * 2.6); disposables.push(lt);
      const pm = std({ map: lt, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 });
      const panel = add(new THREE.PlaneGeometry(L, FH), pm, (sg[0] + sg[2]) / 2, y0 + FH / 2 + 0.05, (sg[1] + sg[3]) / 2, world, false, false);
      panel.rotation.y = ang;
      rodW([sg[0], y0 + FH + 0.05, sg[1]], [sg[2], y0 + FH + 0.05, sg[3]], 0.03, metal);
    });
    // open gate leaves
    [[gx0, 1], [gx1, -1]].forEach((gl) => {
      const g = new THREE.Group(); g.position.set(gl[0], y0, z1); g.rotation.y = -gl[1] * 1.0; world.add(g);
      const lt = linkTex.clone(); lt.needsUpdate = true; lt.repeat.set(2.6, FH * 2.6); disposables.push(lt);
      const pm = std({ map: lt, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 });
      const p = add(new THREE.PlaneGeometry(0.98, FH - 0.1), pm, gl[1] * 0.5, FH / 2 + 0.05, 0, g, false, false);
      add(new THREE.BoxGeometry(1.0, 0.04, 0.04), metal, gl[1] * 0.5, FH, 0, g); add(new THREE.BoxGeometry(1.0, 0.04, 0.04), metal, gl[1] * 0.5, 0.12, 0, g);
      add(new THREE.BoxGeometry(0.04, FH - 0.1, 0.04), metal, gl[1] * 0.98, FH / 2 + 0.05, 0, g);
    });
    // shipping containers
    const ribTex = tex(64, 8, (c, w, h) => { for (let x = 0; x < w; x++) { const v = 150 + 70 * Math.sin(x / w * Math.PI * 8); c.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; c.fillRect(x, 0, 1, h); } }, false);
    function container(cx, cz, rot, color, L, door) {
      const Wd = 1.7, Hc = 1.8, g = new THREE.Group(); g.position.set(cx, y0, cz); g.rotation.y = rot; world.add(g);
      const side = ribTex.clone(), end = ribTex.clone(); side.needsUpdate = end.needsUpdate = true; side.repeat.set(L * 1.6, 1); end.repeat.set(Wd * 1.6, 1); disposables.push(side, end);
      const ms = std({ color, map: side, roughness: 0.75, metalness: 0.35 }), me = std({ color, map: end, roughness: 0.75, metalness: 0.35 }), mt = std({ color, roughness: 0.8, metalness: 0.3 });
      add(new THREE.BoxGeometry(L, Hc, Wd), [me, me, mt, mt, ms, ms], 0, Hc / 2 + 0.06, 0, g);
      const cast = std({ color: 0x2c2e31, roughness: 0.7, metalness: 0.5 });
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach((p) => { add(new THREE.BoxGeometry(0.16, 0.16, 0.16), cast, p[0] * (L / 2 - 0.06), 0.14, p[1] * (Wd / 2 - 0.06), g); add(new THREE.BoxGeometry(0.16, 0.16, 0.16), cast, p[0] * (L / 2 - 0.06), Hc - 0.02, p[1] * (Wd / 2 - 0.06), g); });
      [-0.55, -0.18, 0.18, 0.55].forEach((z) => add(new THREE.CylinderGeometry(0.018, 0.018, Hc - 0.15, 6), darkMetal, L / 2 + 0.02, Hc / 2 + 0.06, z, g));
      if (door) {
        // side doors on the long face: dark opening behind two hinged leaves
        const DW = 0.56, DH = 1.62, zf = Wd / 2, dx = door.x;
        add(new THREE.PlaneGeometry(DW * 2 - 0.02, DH - 0.02), std({ color: 0x0a0a0b, roughness: 1, metalness: 0 }), dx, 0.1 + DH / 2, zf + 0.004, g, false, false);
        add(new THREE.BoxGeometry(DW * 2 + 0.12, 0.07, 0.05), cast, dx, 0.1 + DH + 0.04, zf + 0.02, g);
        const leaves = [];
        [-1, 1].forEach((sd) => {
          const piv = new THREE.Group(); piv.position.set(dx + sd * DW, 0.1, zf + 0.026); g.add(piv);
          const lt = ribTex.clone(); lt.needsUpdate = true; lt.repeat.set(DW * 1.6, 1); disposables.push(lt);
          add(new THREE.BoxGeometry(DW - 0.012, DH, 0.03), std({ color, map: lt, roughness: 0.75, metalness: 0.35 }), -sd * DW / 2, DH / 2, 0, piv);
          [0.3, 0.72].forEach((f) => add(new THREE.CylinderGeometry(0.016, 0.016, DH - 0.08, 6), darkMetal, -sd * DW * f, DH / 2, 0.026, piv));
          add(new THREE.BoxGeometry(0.03, 0.16, 0.03), darkMetal, -sd * DW * 0.9, DH * 0.5, 0.03, piv);
          leaves.push({ piv, sd });
        });
        g.userData.doors = leaves; g.userData.door = { x: cx + dx, z: cz + zf };
      }
      return g;
    }
    redBox = container(CC.x - 1.15, CC.z - 0.7, 0.0, 0x8b3a24, 2.8, { x: 0.5 });
    container(CC.x + 1.5, CC.z - 0.7, 0.0, 0x55626e, 2.2);
    // lattice comms mast with dish, antennas and a red beacon
    const mx = CC.x - 2.1, mz = CC.z + 0.85, MH = 6.4, b0 = 0.42, b1 = 0.14;
    const legs = [0, 1, 2].map((i) => i / 3 * Math.PI * 2 + 0.3);
    const legPt = (i, hgt) => { const r = lerp(b0, b1, hgt / MH); return [mx + Math.cos(legs[i]) * r, y0 + hgt, mz + Math.sin(legs[i]) * r]; };
    for (let i = 0; i < 3; i++) rodW(legPt(i, 0), legPt(i, MH), 0.035, metal);
    for (let k = 0; k < 9; k++) {
      const h0 = k * MH / 9, h1 = (k + 1) * MH / 9;
      for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; rodW(legPt(i, h0), legPt(j, h1), 0.012, metal); rodW(legPt(i, h1), legPt(j, h1), 0.012, metal); }
    }
    rodW([mx, y0 + MH, mz], [mx, y0 + MH + 1.1, mz], 0.025, darkMetal);
    rodW([mx + 0.12, y0 + MH - 0.6, mz], [mx + 0.12, y0 + MH + 0.4, mz], 0.02, darkMetal);
    const dish = add(new THREE.SphereGeometry(0.34, 20, 10, 0, Math.PI * 2, 0, Math.PI / 3), std({ color: 0xe4e6e8, roughness: 0.4, side: THREE.DoubleSide }), mx + 0.25, y0 + MH - 1.2, mz + 0.15);
    dish.rotation.set(0, 0, -Math.PI / 2 - 0.25);
    const beaconMat = new THREE.MeshStandardMaterial({ color: 0x5a0d0a, emissive: 0xff2a1a, emissiveIntensity: 0.4 }); disposables.push(beaconMat);
    beacon = add(new THREE.SphereGeometry(0.08, 12, 8), beaconMat, mx, y0 + MH + 1.15, mz, world, false, false);
    // generator
    const gen = std({ color: 0x6b7078, roughness: 0.6, metalness: 0.3 });
    add(new THREE.BoxGeometry(1.1, 0.75, 0.7), gen, CC.x + 1.95, y0 + 0.43, CC.z + 0.8);
    add(new THREE.BoxGeometry(0.02, 0.45, 0.5), darkMetal, CC.x + 1.39, y0 + 0.45, CC.z + 0.8);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), darkMetal, CC.x + 2.3, y0 + 0.95, CC.z + 0.95);
    // concrete barriers just inside the gate (chicane)
    const bs = new THREE.Shape([[-0.3, 0], [0.3, 0], [0.3, 0.08], [0.1, 0.25], [0.08, 0.58], [-0.08, 0.58], [-0.1, 0.25], [-0.3, 0.08]].map((p) => new THREE.Vector2(p[0], p[1])));
    const bg = new THREE.ExtrudeGeometry(bs, { depth: 1.3, bevelEnabled: false }); bg.translate(0, 0, -0.65); disposables.push(bg);
    const conc = std({ color: 0xa8a49c, roughness: 0.92 });
    [[CC.x + 0.55, CC.z + 0.62, 1.57]].forEach((b) => { const m = add(bg, conc, b[0], y0, b[1]); m.rotation.y = b[2]; });
    // floodlight pole lighting the yard at night
    const fx = CC.x + CC.hx - 0.25, fz = CC.z + CC.hz - 0.25;
    add(new THREE.CylinderGeometry(0.05, 0.07, 3.4, 8), darkMetal, fx, y0 + 1.7, fz);
    const head = add(new THREE.BoxGeometry(0.32, 0.22, 0.12), darkMetal, fx - 0.12, y0 + 3.35, fz - 0.1); head.rotation.set(-0.5, -0.8, 0);
    const fl = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xfff0d0, emissiveIntensity: 0.3 }); disposables.push(fl); nightOn(fl, 'emissiveIntensity', 0.3, 5);
    add(new THREE.BoxGeometry(0.26, 0.02, 0.1), fl, fx - 0.14, y0 + 3.24, fz - 0.14, world, false, false);
    nightLight(world, 0xffe6c4, CC.x + 0.6, y0 + 3.2, CC.z, 2.2, 9);
    lightPool(world, CC.x + 0.4, y0 + 0.04, CC.z - 0.1, 3.0, 0.45, 1.4);
  })();

  // ---------------- city block
  const concreteMat = std({ color: 0xaeaaa3, roughness: 0.9, map: concreteTex });
  const asphaltMat = std({ color: 0xffffff, roughness: 0.95, map: asphaltTex });
  (function streets() {
    const slab = new THREE.ExtrudeGeometry(rrShape(WALK, BC.x, BC.z), { depth: SIDEWALK_Y - 0.005, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.02, bevelSegments: 1, curveSegments: 24 });
    slab.rotateX(-Math.PI / 2); disposables.push(slab);
    add(slab, concreteMat, 0, 0.0, 0, world, false, true);
    const road = rrShape(ROAD, BC.x, BC.z); road.holes.push(rrShape({ hx: WALK.hx + 0.02, hz: WALK.hz + 0.02, r: WALK.r + 0.02 }, BC.x, BC.z));
    const rg = new THREE.ShapeGeometry(road, 32); rg.rotateX(-Math.PI / 2); disposables.push(rg);
    add(rg, asphaltMat, 0, ROAD_Y, 0, world, false, true);
    // outer curb
    const curb = rrShape({ hx: ROAD.hx + 0.12, hz: ROAD.hz + 0.12, r: ROAD.r + 0.12 }, BC.x, BC.z); curb.holes.push(rrShape(ROAD, BC.x, BC.z));
    const cg = new THREE.ExtrudeGeometry(curb, { depth: 0.1, bevelEnabled: false, curveSegments: 32 }); cg.rotateX(-Math.PI / 2); disposables.push(cg);
    add(cg, concreteMat, 0, 0, 0, world, false, true);
    // road markings: dashed yellow centre line, white edge line
    const yellow = std({ color: 0xd9b23a, roughness: 0.7 }), white = std({ color: 0xe9e9e4, roughness: 0.7 });
    const mid = rrWalker(WALK.hx + RW / 2, WALK.hz + RW / 2, WALK.r + RW / 2);
    const dashG = new THREE.PlaneGeometry(0.55, 0.07); dashG.rotateX(-Math.PI / 2); disposables.push(dashG);
    for (let s = 0; s < mid.total; s += 1.05) {
      const p = mid.at(s); const d = add(dashG, yellow, p.x, ROAD_Y + 0.006, p.z, world, false, true); d.rotation.y = Math.atan2(-p.tz, p.tx);
    }
    const edge = rrWalker(ROAD.hx - 0.12, ROAD.hz - 0.12, ROAD.r - 0.12);
    const lineG = new THREE.PlaneGeometry(0.32, 0.05); lineG.rotateX(-Math.PI / 2); disposables.push(lineG);
    for (let s = 0; s < edge.total; s += 0.3) { const p = edge.at(s); const d = add(lineG, white, p.x, ROAD_Y + 0.006, p.z, world, false, true); d.rotation.y = Math.atan2(-p.tz, p.tx); }
    // zebra crossing on the front straight
    const barG = new THREE.PlaneGeometry(1.3, 0.3); barG.rotateX(-Math.PI / 2); disposables.push(barG);
    const z0 = BC.z + WALK.hz + 0.25;
    for (let k = 0; k < 4; k++) add(barG, white, ZEBRA_X, ROAD_Y + 0.007, z0 + k * 0.5, world, false, true);
  })();
  function building(x0, x1, z0, z1, hgt, kind, opt) {
    opt = opt || {};
    const w = x1 - x0, d = z1 - z0, f = facades[kind], fl = 0.82, bay = 0.85;
    const mk = (faceW) => {
      const m = f.map.clone(), e = f.em.clone(); m.needsUpdate = e.needsUpdate = true;
      m.repeat.set(Math.max(1, Math.round(faceW / bay)) / 2, Math.max(1, Math.round((hgt - (opt.shopH || 0)) / fl)) / 2);
      e.repeat.copy(m.repeat); disposables.push(m, e);
      return nightOn(std({ map: m, emissiveMap: e, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: kind === 'glass' ? 0.25 : 0.85, metalness: kind === 'glass' ? 0.4 : 0.02 }), 'emissiveIntensity', 0.35, 2.2);
    };
    const roof = std({ color: 0x4a4c50, roughness: 0.9 });
    const sx = mk(d), sz = mk(w);
    const y0 = SIDEWALK_Y + (opt.shopH || 0), bh = hgt - (opt.shopH || 0);
    const b = add(new THREE.BoxGeometry(w, bh, d), [sx, sx, roof, roof, sz, sz], (x0 + x1) / 2, y0 + bh / 2, (z0 + z1) / 2);
    // parapet + rooftop units
    const par = std({ color: kind === 'brick' ? 0x6b3b2e : 0x8f9398, roughness: 0.85 });
    add(new THREE.BoxGeometry(w + 0.06, 0.16, 0.08), par, (x0 + x1) / 2, y0 + bh + 0.08, z0 + 0.04);
    add(new THREE.BoxGeometry(w + 0.06, 0.16, 0.08), par, (x0 + x1) / 2, y0 + bh + 0.08, z1 - 0.04);
    add(new THREE.BoxGeometry(0.08, 0.16, d), par, x0 + 0.04, y0 + bh + 0.08, (z0 + z1) / 2);
    add(new THREE.BoxGeometry(0.08, 0.16, d), par, x1 - 0.04, y0 + bh + 0.08, (z0 + z1) / 2);
    const unit = std({ color: 0xa8acb1, roughness: 0.6, metalness: 0.3 });
    for (let i = 0; i < 2; i++) add(new THREE.BoxGeometry(0.45 + rnd() * 0.3, 0.3, 0.35), unit, lerp(x0 + 0.5, x1 - 0.5, rnd()), y0 + bh + 0.15, lerp(z0 + 0.4, z1 - 0.4, rnd()));
    if (opt.shopH) {
      // storefront ground floor facing +z, with awnings
      const sh = opt.shopH, m = shopTex.clone(), e = shopEm.clone(); m.needsUpdate = e.needsUpdate = true; m.repeat.set(w / 4.4, 1); e.repeat.copy(m.repeat); disposables.push(m, e);
      const shopMat = nightOn(std({ map: m, emissiveMap: e, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.5, metalness: 0.2 }), 'emissiveIntensity', 0.5, 2.6);
      const plain = std({ color: 0x2b2e33, roughness: 0.7 });
      add(new THREE.BoxGeometry(w, sh, d), [plain, plain, plain, plain, shopMat, plain], (x0 + x1) / 2, SIDEWALK_Y + sh / 2, (z0 + z1) / 2);
      const aw = [0xb8452f, 0x2f6f8f, 0xd39a2c, 0x3c7a4a];
      const n = Math.max(1, Math.round(w / 1.1));
      for (let i = 0; i < n; i++) {
        const a = add(new THREE.BoxGeometry(w / n - 0.12, 0.04, 0.5), std({ color: aw[i % 4], roughness: 0.8 }), x0 + (i + 0.5) * w / n, SIDEWALK_Y + sh - 0.12, z1 + 0.22);
        a.rotation.x = 0.32;
      }
    }
    return b;
  }
  const bx0 = BC.x - INNER.hx + 0.2, bx1 = BC.x + INNER.hx - 0.2, bz0 = BC.z - INNER.hz + 0.2, bz1 = BC.z + INNER.hz - 0.2;
  building(bx0, bx0 + 1.45, bz0, bz0 + 1.4, 4.4, 'brick');
  building(bx0 + 1.6, bx1, bz0, bz0 + 1.55, 6.6, 'glass');
  building(bx0, bx1, bz0 + 1.6, bz1, 2.5, 'stone', { shopH: 1.0 });
  // back row outside the ring road
  building(1.5, 4.0, -10.0, -7.6, 7.4, 'concrete');
  building(4.6, 7.1, -10.4, -8.1, 5.2, 'brick');
  building(7.8, 9.5, -9.4, -7.4, 9.2, 'glass');
  // street lamps on the outer verge, trees on the lawns, front plaza props
  const lampMat = std({ color: 0x33373c, roughness: 0.5, metalness: 0.6 });
  const lampGlow = new THREE.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffd89a, emissiveIntensity: 1.2 }); disposables.push(lampGlow); nightOn(lampGlow, 'emissiveIntensity', 0.6, 6);
  function lamp(x, z, ang) {
    const g = new THREE.Group(); g.position.set(x, 0.1, z); g.rotation.y = ang; world.add(g);
    add(new THREE.CylinderGeometry(0.05, 0.07, 3.2, 10), lampMat, 0, 1.6, 0, g);
    add(new THREE.BoxGeometry(0.7, 0.05, 0.06), lampMat, 0.33, 3.15, 0, g);
    add(new THREE.BoxGeometry(0.34, 0.08, 0.2), lampMat, 0.62, 3.1, 0, g);
    add(new THREE.BoxGeometry(0.28, 0.02, 0.15), lampGlow, 0.62, 3.055, 0, g, false, false);
    lightPool(g, 0.62, -0.06, 0, 1.7, 0.75);
  }
  const outer = rrWalker(ROAD.hx + 0.45, ROAD.hz + 0.45, ROAD.r + 0.45);
  for (let s = 0.8; s < outer.total; s += 5.2) {
    const p = outer.at(s); let px = p.x;
    if (Math.abs(p.z - (BC.z + ROAD.hz + 0.45)) < 0.05 && Math.abs(px - ZEBRA_X) < 1.2) px = ZEBRA_X + 1.15;  // keep the crossing clear
    if (Math.hypot(px, p.z) < R - 0.4 && px > 0.6) lamp(px, p.z, Math.atan2(p.nz, -p.nx));
  }
  const leafCols = [0x9a5a26, 0xa8782e, 0x5e6b2e, 0x8c4524, 0x76762f];
  function tree(x, z, s) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = rnd() * 6.3; world.add(g);
    add(new THREE.CylinderGeometry(0.07, 0.12, 1.6, 8), trunkMat, 0, 0.8, 0, g);
    const lm = std({ color: leafCols[Math.floor(rnd() * leafCols.length)], roughness: 0.95, flatShading: true });
    for (let i = 0; i < 11; i++) {
      const fg = new THREE.IcosahedronGeometry(0.32 + rnd() * 0.2, 2), p = fg.attributes.position, ox = rnd() * 30;
      for (let k = 0; k < p.count; k++) { const dd = 1 + 0.28 * fbm(p.getX(k) * 2.5 + ox, p.getZ(k) * 2.5 + p.getY(k) * 2, 2); p.setXYZ(k, p.getX(k) * dd, p.getY(k) * dd, p.getZ(k) * dd); }
      fg.computeVertexNormals(); disposables.push(fg);
      add(fg, lm, (rnd() - 0.5) * 1.0, 1.6 + rnd() * 0.95, (rnd() - 0.5) * 1.0, g);
    }
  }
  [[1.6, 8.2, 0.85], [10.4, 7.0, 0.8], [0.9, -6.6, 0.9], [11.2, -5.4, 0.75], [3.4, 10.4, 0.7]].forEach((t) => { if (!inRR(t[0], t[1], ROAD, 0.3)) tree(t[0], t[1], t[2]); });
  (function plaza() {
    const benchMat = std({ color: 0x6b4a32, roughness: 0.8 }), metal = std({ color: 0x2f3236, roughness: 0.5, metalness: 0.6 });
    const g = new THREE.Group(); g.position.set(6.3, 0.02, 9.0); g.rotation.y = 0.0; world.add(g);
    add(new THREE.BoxGeometry(1.3, 0.06, 0.38), benchMat, 0, 0.42, 0, g); add(new THREE.BoxGeometry(1.3, 0.3, 0.05), benchMat, 0, 0.62, -0.18, g);
    [-0.55, 0.55].forEach((x) => add(new THREE.BoxGeometry(0.06, 0.42, 0.38), metal, x, 0.21, 0, g));
    const hyd = std({ color: 0xb5372a, roughness: 0.5, metalness: 0.2 });
    add(new THREE.CylinderGeometry(0.1, 0.12, 0.45, 12), hyd, 9.0, 0.25, 8.2); add(new THREE.SphereGeometry(0.1, 12, 8), hyd, 9.0, 0.48, 8.2);
  })();
  nightLight(world, 0xffd9a0, BC.x, 2.6, BC.z + WALK.hz + 1.2, 1.6, 9);
  nightLight(world, 0xffd9a0, BC.x, 2.6, BC.z - WALK.hz - 1.2, 1.4, 9);
  // ---------------- people (walk cycle) and sidewalk clutter
  const skin = [0xc99a7a, 0x8d5a3c, 0xe2b896, 0x6b4630], shirts = [0x2f5d8a, 0xa33b2f, 0x3d6b45, 0xd1a23a, 0x5b4a7a, 0x2b2e33], pants = [0x2b3240, 0x3b3328, 0x1e2126, 0x51586a];
  function person(opt) {
    opt = opt || {};
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const mSkin = std({ color: opt.skin || pick(skin), roughness: 0.7 }), mShirt = std({ color: opt.shirt || pick(shirts), roughness: 0.85 });
    const mPants = std({ color: opt.pants || pick(pants), roughness: 0.9 }), mShoe = std({ color: 0x1a1b1d, roughness: 0.6 }), mHair = std({ color: rnd() > 0.5 ? 0x2a1d14 : 0x5a3a22, roughness: 0.8 });
    function limb(len, rad, mat, x, y, z) {
      const pivot = new THREE.Group(); pivot.position.set(x, y, z); body.add(pivot);
      const cg = new THREE.CapsuleGeometry(rad, len, 4, 10); cg.translate(0, -len / 2 - rad, 0); disposables.push(cg);
      add(cg, mat, 0, 0, 0, pivot); return pivot;
    }
    const legL = limb(0.62, 0.075, mPants, 0, 0.86, -0.09), legR = limb(0.62, 0.075, mPants, 0, 0.86, 0.09);
    add(new THREE.BoxGeometry(0.24, 0.07, 0.11), mShoe, 0.05, -0.8, 0, legL); add(new THREE.BoxGeometry(0.24, 0.07, 0.11), mShoe, 0.05, -0.8, 0, legR);
    const tg = new THREE.CapsuleGeometry(0.17, 0.36, 4, 12); disposables.push(tg);
    const torso = add(tg, mShirt, 0, 1.17, 0, body); torso.scale.set(0.72, 1, 1);
    const armL = limb(0.48, 0.05, mShirt, 0, 1.4, -0.23), armR = limb(0.48, 0.05, mShirt, 0, 1.4, 0.23);
    add(new THREE.SphereGeometry(0.045, 10, 8), mSkin, 0, -0.6, 0, armL); add(new THREE.SphereGeometry(0.045, 10, 8), mSkin, 0, -0.6, 0, armR);
    add(new THREE.CylinderGeometry(0.05, 0.055, 0.08, 10), mSkin, 0, 1.52, 0, body);
    const head = add(new THREE.SphereGeometry(0.115, 18, 14), mSkin, 0.01, 1.64, 0, body); head.scale.set(1, 1.12, 0.95);
    const hair = add(new THREE.SphereGeometry(0.12, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mHair, -0.01, 1.665, 0, body); hair.scale.set(1.02, 1.1, 1.0);
    if (opt.phone) { armR.rotation.set(0, 0, 1.1); add(new THREE.BoxGeometry(0.02, 0.14, 0.07), std({ color: 0x111214, roughness: 0.3 }), 0.02, -0.62, 0, armR); }
    g.scale.setScalar(opt.scale || 1.0); world.add(g);
    let phase = rnd() * 6.3;
    return {
      g, armL, armR, legL, legR, update(dt, speed) {
        phase += dt * speed * 5.2;
        const a = speed > 0.01 ? Math.sin(phase) : 0;
        legL.rotation.z = a * 0.5; legR.rotation.z = -a * 0.5;
        if (!opt.phone) { armL.rotation.z = -a * 0.4; armR.rotation.z = a * 0.4; }
        body.position.y = speed > 0.01 ? Math.abs(Math.cos(phase)) * 0.03 : 0;
      }
    };
  }
  function scooter(x, z, ang) {
    const g = new THREE.Group(); g.position.set(x, SIDEWALK_Y, z); g.rotation.y = ang; world.add(g);
    const deck = std({ color: 0x1e2124, roughness: 0.5, metalness: 0.4 }), accent = std({ color: 0x2aa37a, roughness: 0.5 });
    add(new THREE.BoxGeometry(0.85, 0.06, 0.17), deck, 0, 0.12, 0, g);
    add(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 8), accent, 0.42, 0.62, 0, g).rotation.z = 0.12;
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.48, 8).rotateX(Math.PI / 2), deck, 0.48, 1.12, 0, g);
    [[-0.38, 0.1], [0.42, 0.1]].forEach((w) => add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 16).rotateX(Math.PI / 2), deck, w[0], w[1], 0, g));
    add(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 6), deck, -0.36, 0.08, 0.1, g).rotation.x = 0.6;
    return g;
  }


  // cars (scaled down so the robots read as the heroes)
  const CAR_S = 0.74;
  function car(color, opt) {
    opt = opt || {};
    const g = new THREE.Group(), L = 3.2, Wd = 1.36;
    const paint = std({ color, roughness: 0.28, metalness: 0.55 });
    const glass = std({ color: 0x1b232b, roughness: 0.08, metalness: 0.7 });
    const prof = [[-1.6, 0.28], [1.6, 0.28], [1.62, 0.55], [1.5, 0.66], [0.75, 0.74], [0.25, 1.06], [-0.75, 1.08], [-1.3, 0.78], [-1.6, 0.72]];
    const s = new THREE.Shape(prof.map((p) => new THREE.Vector2(p[0], p[1])));
    const bg = new THREE.ExtrudeGeometry(s, { depth: Wd - 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 4, curveSegments: 8 });
    bg.translate(0, 0, -(Wd - 0.16) / 2); disposables.push(bg);
    add(bg, paint, 0, 0, 0, g);
    const gp = [[0.68, 0.76], [0.24, 1.03], [-0.72, 1.05], [-1.22, 0.79]];
    const gs = new THREE.Shape(gp.map((p) => new THREE.Vector2(p[0], p[1])));
    const gg = new THREE.ExtrudeGeometry(gs, { depth: Wd - 0.06, bevelEnabled: false }); gg.translate(0, 0, -(Wd - 0.06) / 2); disposables.push(gg);
    add(gg, glass, 0, 0.004, 0, g);
    const tire = std({ color: 0x141416, roughness: 0.9 }), rim = std({ color: 0xb9bec4, roughness: 0.3, metalness: 0.9 });
    const wheels = [];
    [[1.05, 1], [1.05, -1], [-1.05, 1], [-1.05, -1]].forEach((p) => {
      const wg = new THREE.Group(); wg.position.set(p[0], 0.3, p[1] * (Wd / 2 - 0.08)); g.add(wg);
      add(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 24).rotateX(Math.PI / 2), tire, 0, 0, 0, wg);
      add(new THREE.CylinderGeometry(0.19, 0.19, 0.24, 16).rotateX(Math.PI / 2), rim, 0, 0, 0, wg);
      wheels.push(wg);
    });
    const hl = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dc, emissiveIntensity: opt.lights ? 1.2 : 0.2 }); disposables.push(hl);
    if (opt.lights) { nightOn(hl, 'emissiveIntensity', 1.0, 6); lightPool(g, 3.0, 0.03, 0, 1.0, 0.8, 2.0); }
    const tl = new THREE.MeshStandardMaterial({ color: 0x8a1410, emissive: 0xb01810, emissiveIntensity: opt.lights ? 0.9 : 0.15 }); disposables.push(tl);
    [-1, 1].forEach((sd) => { add(new THREE.BoxGeometry(0.06, 0.1, 0.3), hl, 1.66, 0.56, sd * 0.44, g, false); add(new THREE.BoxGeometry(0.06, 0.1, 0.28), tl, -1.66, 0.62, sd * 0.45, g, false); });
    g.scale.setScalar(CAR_S); world.add(g);
    return { g, wheels };
  }
  const walk = rrWalker(WALK.hx - SW / 2, WALK.hz - SW / 2, WALK.r - SW / 2);
  function nearestS(wk, x, z) { let best = 0, bd = 1e9; for (let s = 0; s < wk.total; s += 0.05) { const p = wk.at(s); const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = s; } } return best; }
  // white sedan parked with two wheels up on the sidewalk (front straight, left of the crossing)
  const sedanS = nearestS(walk, BC.x - 1.15, BC.z + WALK.hz);
  const sp = walk.at(sedanS, SW / 2 + 0.02);
  const sedan = car(0xe9ebee);
  sedan.g.position.set(sp.x, ROAD_Y + 0.06, sp.z); sedan.g.rotation.y = Math.atan2(-sp.tz, sp.tx); sedan.g.rotateX(0.045);
  // parked cars along the back curb
  const parked = [[0x8c1d1d, 0.0], [0x2e3b4a, 0.0]];
  const backS = nearestS(rrWalker(WALK.hx + 0.55, WALK.hz + 0.55, WALK.r + 0.55), BC.x - 1.4, BC.z - WALK.hz - 0.55);
  const backW = rrWalker(WALK.hx + 0.55, WALK.hz + 0.55, WALK.r + 0.55);
  parked.forEach((c, i) => { const p = backW.at(backS + i * 2.9); const cc = car(c[0]); cc.g.position.set(p.x, ROAD_Y, p.z); cc.g.rotation.y = Math.atan2(-p.tz, p.tx); });
  // a car driving around the ring road (outer lane)
  const lane = rrWalker(WALK.hx + 1.5, WALK.hz + 1.5, WALK.r + 1.5);
  const mover = car(0x46586a, { lights: true });
  // traffic cone on the sidewalk (right side)
  const coneS = nearestS(walk, BC.x + WALK.hx - SW / 2, BC.z - 0.4);
  const SIDE = 0.42;
  const cp = walk.at(coneS, SIDE + 0.16);
  const coneMat = std({ color: 0xe85d1f, roughness: 0.6 }), stripe = std({ color: 0xf2f2f2, roughness: 0.6 });
  add(new THREE.BoxGeometry(0.42, 0.04, 0.42), coneMat, cp.x, SIDEWALK_Y + 0.02, cp.z);
  add(new THREE.ConeGeometry(0.15, 0.62, 20), coneMat, cp.x, SIDEWALK_Y + 0.34, cp.z);
  add(new THREE.CylinderGeometry(0.075, 0.1, 0.12, 20), stripe, cp.x, SIDEWALK_Y + 0.36, cp.z, world, false);
  // a person standing on the back sidewalk, on Auto Zero's line, looking at a phone
  const standS = nearestS(walk, BC.x + 0.7, BC.z - WALK.hz);
  const stP = walk.at(standS, SIDE + 0.05);
  const stander = person({ phone: true, shirt: 0xa33b2f });
  stander.g.position.set(stP.x, SIDEWALK_Y, stP.z); stander.g.rotation.y = Math.atan2(stP.nz, -stP.nx) + 0.6;
  // a parked e-scooter on the left sidewalk
  const scootS = nearestS(walk, BC.x - WALK.hx, BC.z + 0.6);
  const scP = walk.at(scootS, SIDE + 0.12);
  scooter(scP.x, scP.z, Math.atan2(-scP.tz, scP.tx) + 0.25);
  // a pedestrian strolling along the sidewalk (same direction, slower than the robot)
  const walker = person({ shirt: 0x2f5d8a });
  let sWalker = nearestS(walk, BC.x - WALK.hx, BC.z - 1.2), walkerSpeed = 0.42;
  // people on the plaza and at the crossing (scenery)
  const lawnWalker = person({ shirt: 0xd1a23a });
  const waiter = person({ shirt: 0x3d6b45 });
  waiter.g.position.set(ZEBRA_X - 1.15, 0.02, BC.z + ROAD.hz + 0.5); waiter.g.rotation.y = Math.PI / 2;

  // ---------------- easter egg: a brown bear that lives in the red container
  const furTex = tex(128, 128, (c, w, h) => {
    c.fillStyle = '#c8c8c8'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      const x = rnd() * w, y = rnd() * h, l = 3 + rnd() * 6, v = 150 + (rnd() * 105) | 0;
      c.strokeStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; c.lineWidth = 1 + rnd(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 2, y + l); c.stroke();
    }
  });
  furTex.repeat.set(3, 2);
  function makeBear() {
    const S = 0.9, g = new THREE.Group(); g.scale.setScalar(S); g.visible = false; world.add(g);
    const fur = std({ color: 0x6b4529, map: furTex, roughness: 1 }), furD = std({ color: 0x4a2e1a, map: furTex, roughness: 1 });
    const muz = std({ color: 0x8d6c4d, roughness: 0.95 }), noseM = std({ color: 0x141110, roughness: 0.35 });
    const mouthM = std({ color: 0x3b1616, roughness: 0.8 }), toothM = std({ color: 0xeee6d6, roughness: 0.45 }), clawM = std({ color: 0xd6cab3, roughness: 0.5 });
    const eyeM = new THREE.MeshStandardMaterial({ color: 0x0c0a08, roughness: 0.15, emissive: 0xffb347, emissiveIntensity: 0 }); disposables.push(eyeM); nightOn(eyeM, 'emissiveIntensity', 0, 1.8);
    const geo = (gg) => { disposables.push(gg); return gg; };
    const cap = (r, len, mat, x, y, z, parent, sx, sy, sz) => { const m = add(geo(new THREE.CapsuleGeometry(r, len, 6, 14).rotateZ(Math.PI / 2)), mat, x, y, z, parent); m.scale.set(sx || 1, sy || 1, sz || 1); return m; };
    const sph = (r, mat, x, y, z, parent, sx, sy, sz) => { const m = add(geo(new THREE.SphereGeometry(r, 18, 14)), mat, x, y, z, parent); m.scale.set(sx || 1, sy || 1, sz || 1); return m; };
    const HIP = 0.95, body = new THREE.Group(); body.position.set(-0.55, HIP, 0); g.add(body);
    cap(0.4, 0.85, fur, 0.5, 0, 0, body, 1, 1, 0.9);
    sph(0.42, fur, -0.02, 0.02, 0, body, 1, 0.95, 0.9);
    sph(0.34, furD, 0.98, 0.2, 0, body, 1.15, 0.85, 0.95);
    const belly = sph(0.36, fur, 0.55, -0.14, 0, body, 1.35, 0.85, 0.95);
    sph(0.07, furD, -0.43, 0.14, 0, body);
    const neck = cap(0.24, 0.26, fur, 1.24, 0.08, 0, body, 1, 1, 0.92); neck.rotation.z = -0.25;
    const head = new THREE.Group(); head.position.set(1.5, 0.06, 0); body.add(head);
    sph(0.25, fur, 0, 0.02, 0, head, 1.1, 0.98, 1.0);
    cap(0.105, 0.16, muz, 0.3, -0.05, 0, head, 1, 0.92, 1);
    sph(0.065, noseM, 0.49, -0.02, 0, head, 1, 0.8, 1.15);
    [-1, 1].forEach((sd) => { sph(0.028, eyeM, 0.19, 0.08, sd * 0.12, head); sph(0.085, furD, -0.04, 0.23, sd * 0.16, head, 0.6, 1, 1); });
    [-1, 1].forEach((sd) => add(geo(new THREE.ConeGeometry(0.018, 0.06, 6).rotateX(Math.PI)), toothM, 0.42, -0.135, sd * 0.05, head, false));
    const jaw = new THREE.Group(); jaw.position.set(0.12, -0.1, 0); head.add(jaw);
    cap(0.075, 0.2, muz, 0.2, -0.05, 0, jaw, 1, 0.8, 0.95);
    sph(0.1, mouthM, 0.17, 0.0, 0, jaw, 1.8, 0.35, 0.75);
    [-1, 1].forEach((sd) => add(geo(new THREE.ConeGeometry(0.016, 0.05, 6)), toothM, 0.31, 0.01, sd * 0.045, jaw, false));
    function leg(parent, x, y, z, len, r, mat, thigh, claws) {
      const piv = new THREE.Group(); piv.position.set(x, y, z); parent.add(piv);
      const cg = geo(new THREE.CapsuleGeometry(r, len, 5, 12)); cg.translate(0, -len / 2 - r, 0); add(cg, mat, 0, 0, 0, piv);
      if (thigh) sph(thigh, mat, 0.04, -0.12, 0, piv, 1.1, 1.3, 0.75);
      const fy = -(len + 2 * r) + 0.03;
      sph(r * 1.05, furD, 0.05, fy, 0, piv, 1.4, 0.5, 1.1);
      if (claws) [-1, 0, 1].forEach((k) => { const cl = add(geo(new THREE.ConeGeometry(0.014, 0.07, 5)), clawM, 0.19, fy - 0.01, k * 0.045, piv, false); cl.rotation.z = -Math.PI / 2 - 0.3; });
      return piv;
    }
    const FL = leg(body, 1.05, -0.12, -0.22, 0.56, 0.12, fur, 0, true), FR = leg(body, 1.05, -0.12, 0.22, 0.56, 0.12, fur, 0, true);
    const HL = leg(g, -0.5, 0.82, -0.23, 0.53, 0.13, fur, 0.24), HR = leg(g, -0.5, 0.82, 0.23, 0.53, 0.13, fur, 0.24);
    g.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });
    let ph = 0;
    const pose = { rear: 0, headP: 0, headY: 0, jaw: 0, reach: 0, full: 0 };
    return {
      g, jaw, pose, HIP,
      update(dt, speed) {
        ph += dt * (2.0 + speed * 2.8);
        const amp = speed > 0.05 ? Math.min(0.62, 0.2 + speed * 0.18) : 0, run = Math.min(1, speed / 2.2);
        const a = Math.sin(ph) * amp, b = Math.sin(ph + Math.PI) * amp;
        const rp = pose.rear / 0.95;
        FL.rotation.z = a * (1 - rp) + pose.reach; HR.rotation.z = a * (1 - rp);
        FR.rotation.z = b * (1 - rp) + pose.reach * 0.85; HL.rotation.z = b * (1 - rp);
        body.position.y = HIP + Math.abs(Math.sin(ph)) * 0.04 * Math.min(1, speed);
        body.rotation.z = pose.rear + Math.sin(ph * 2) * 0.05 * run;
        body.rotation.x = Math.sin(ph) * 0.045 * Math.min(1, speed) * (1 - rp);
        head.rotation.z = pose.headP + Math.sin(ph * 2) * 0.05 * Math.min(1, speed);
        head.rotation.y = pose.headY;
        jaw.rotation.z = -pose.jaw;
        const f = 1 + 0.32 * pose.full; belly.scale.set(1.35 * f, 0.85 * f, 0.95 * f);
      }
    };
  }
  const bear = makeBear();


  // ---------------- robots
  const RS = 2.85, RSZ = 3.4;
  const bots = shoolRobots(THREE);
  const auto = bots.makeAutoZero(), zero = bots.makeShoolZero();
  auto.root.scale.setScalar(RS); zero.root.scale.setScalar(RSZ);
  auto.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  world.add(auto.root); world.add(zero.root);
  auto.root.userData.name = 'auto'; zero.root.userData.name = 'zero';
  // robot lights for night: LEDs glow, a small light and a light pool in front of each robot
  nightOn(bots.materials.ledWhite, 'emissiveIntensity', 0.6, 4);
  nightLight(auto.root, 0xdfe9ff, 0.5, 0.3, 0, 1.4, 5);
  lightPool(auto.root, 0.75, 0.004, 0, 0.32, 0.7, 1.7);
  nightOn(bots.materials.ptzLed, 'emissiveIntensity', 1.4, 7);
  (function ptzBeam() {
    const spot = new THREE.SpotLight(0xfff1dc, 0, 7, 0.42, 0.55, 1.5);
    spot.position.set(0.07, 0, 0); zero.head.add(spot);
    const tgt = new THREE.Object3D(); tgt.position.set(1.2, -0.45, 0); zero.head.add(tgt); spot.target = tgt;
    nightOn(spot, 'intensity', 0, 4.5);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff0d4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    disposables.push(beamMat); nightOn(beamMat, 'opacity', 0, 0.09);
    const bg = new THREE.ConeGeometry(0.32, 1.25, 24, 1, true); bg.rotateZ(Math.PI / 2); bg.translate(0.7, 0, 0); disposables.push(bg);
    const beam = new THREE.Mesh(bg, beamMat); beam.rotation.z = -0.35; beam.position.set(0.06, 0, 0); beam.renderOrder = 3; zero.head.add(beam);
  })();
  lightPool(zero.root, 0.62, 0.004, 0, 0.26, 0.5, 1.5);
  // invisible pick volumes (easier to click)
  const pickMat = new THREE.MeshBasicMaterial({ visible: false }); disposables.push(pickMat);
  const pa = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.6), pickMat); pa.position.y = 0.28; auto.root.add(pa);
  const pz = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 0.7), pickMat); pz.position.y = 0.55; zero.root.add(pz);

  // obstacle passes for Auto Zero (lateral offset: + toward the road, keeps to its side)
  const obstacles = [
    { s: sedanS, half: 1.45, ramp: 1.6, pass: -0.45 },
    { s: coneS, half: 0.3, ramp: 1.4, pass: -0.55 },
    { s: standS, half: 0.3, ramp: 1.4, pass: -0.5 },
    { s: scootS, half: 0.5, ramp: 1.4, pass: -0.5 }
  ];
  function lateral(s) {
    let off = SIDE, slow = 0;
    obstacles.forEach((o) => {
      let d = s - o.s; d -= Math.round(d / walk.total) * walk.total; const a = Math.abs(d);
      const w = a < o.half ? 1 : a < o.half + o.ramp ? 0.5 * (1 + Math.cos(Math.PI * (a - o.half) / o.ramp)) : 0;
      if (w > 0) { off = lerp(off, o.pass, w); slow = Math.max(slow, w); }
    });
    return { off, slow };
  }
  // planned-route overlay (subtle)
  const RP = 36, routeGeo = new THREE.BufferGeometry();
  routeGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(RP * 3), 3));
  routeGeo.setAttribute('lineDistance', new THREE.Float32BufferAttribute(new Float32Array(RP), 1));
  const routeMat = new THREE.LineDashedMaterial({ color: 0xdd6b2f, dashSize: 0.22, gapSize: 0.14, transparent: true, opacity: 0.85 }); disposables.push(routeMat, routeGeo);
  const route = new THREE.Line(routeGeo, routeMat); world.add(route);

  if (redBox) redBox.userData.name = 'bear';

  // ---------------- interaction
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), par = { x: 0, y: 0 };
  let hover = null;
  function pick(ev) {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1; mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    par.x = mouse.x; par.y = mouse.y;
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(redBox ? [zero.root, auto.root, redBox] : [zero.root, auto.root], true)[0];
    if (!hit) return null; let o = hit.object; while (o && !o.userData.name) o = o.parent; return o ? o.userData.name : null;
  }
  function setHover(h) {
    if (h === hover) return; hover = h; canvas.style.cursor = h ? 'pointer' : '';
    if (labels.zero) labels.zero.setAttribute('data-hot', h === 'zero' ? '1' : '0');
    if (labels.auto) labels.auto.setAttribute('data-hot', h === 'auto' ? '1' : '0');
    if (opts.onHover) opts.onHover(h === 'bear' ? null : h);
  }
  const onMove = (ev) => setHover(pick(ev));
  const onLeave = () => { setHover(null); par.x = 0; par.y = 0; };
  const onClick = (ev) => { const h = pick(ev); if (h === 'bear') { startEgg(); return; } if (h && opts.onPick) opts.onPick(h); };
  canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerleave', onLeave); canvas.addEventListener('click', onClick);

  let aspect = 1.6;
  function resize() {
    const w = canvas.clientWidth || 800, h = canvas.clientHeight || 600;
    renderer.setSize(w, h, false); aspect = w / h; camera.aspect = aspect; camera.updateProjectionMatrix();
  }
  resize();
  const ro = window.ResizeObserver ? new ResizeObserver(resize) : null; if (ro) ro.observe(canvas); else window.addEventListener('resize', resize);
  let visible = true; const io = window.IntersectionObserver ? new IntersectionObserver((e) => { visible = e[0].isIntersecting; }) : null; if (io) io.observe(canvas);

  // ---------------- night mode
  const envMats = [];
  scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.isMeshStandardMaterial && envMats.indexOf(m) < 0) envMats.push(m); }); });
  const sunDay = new THREE.Color(0xffe9d6), sunNight = new THREE.Color(0x8ea6e8), hemiDay = new THREE.Color(0xcfdcf0), hemiNight = new THREE.Color(0x5a6f99);
  let night = opts.night ? 1 : 0, nightTarget = night, nightApplied = -1;
  function applyNight(n) {
    sun.intensity = lerp(2.2, 0.32, n); sun.color.copy(sunDay).lerp(sunNight, n);
    hemi.intensity = lerp(0.25, 0.2, n); hemi.color.copy(hemiDay).lerp(hemiNight, n);
    renderer.toneMappingExposure = lerp(0.8, 1.15, n);
    for (let i = 0; i < envMats.length; i++) envMats[i].envMapIntensity = lerp(1, 0.1, n);
    for (let i = 0; i < nightProps.length; i++) { const p = nightProps[i]; p[0][p[1]] = lerp(p[2], p[3], n); }
    nightApplied = n;
  }
  applyNight(night);

  // ---------------- loop
  const clock = new THREE.Clock();
  let t = opts.startTime || 0, sAuto = walk.at ? nearestS(walk, BC.x + 2.6, BC.z + WALK.hz) : 0, uZero = 2.2, sMover = 3, raf = 0;
  let camAz = 0, camX = 0, camZ = -0.6, hsA = 1, hsZ = 1;
  const proj = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3(), fwd = new THREE.Vector3(), rgt = new THREE.Vector3(), m4 = new THREE.Matrix4();
  function placeLabel(el, obj, hgt) {
    if (!el) return;
    proj.set(0, hgt, 0); obj.localToWorld(proj); proj.project(camera);
    el.style.transform = 'translate(' + ((proj.x * 0.5 + 0.5) * canvas.clientWidth).toFixed(1) + 'px,' + ((-proj.y * 0.5 + 0.5) * canvas.clientHeight).toFixed(1) + 'px) translate(-50%,-100%)';
    el.style.opacity = '1';
  }
  function orientOnGround(obj, x, z, heading) {
    const e = 0.35, hx = H(x + e, z) - H(x - e, z), hz = H(x, z + e) - H(x, z - e);
    up.set(-hx / (2 * e), 1, -hz / (2 * e)).normalize();
    fwd.set(Math.cos(heading), 0, -Math.sin(heading));
    rgt.crossVectors(fwd, up).normalize(); fwd.crossVectors(up, rgt).normalize();
    m4.makeBasis(fwd, up, rgt); obj.quaternion.setFromRotationMatrix(m4);
  }

  // ---------------- easter egg: click the red container.
  // A bear comes out and goes for the walker on the lawn; Auto Zero drives over, stands between them,
  // flashes its light and sends warning pulses until the bear backs off and runs home.
  const EGG_D = redBox ? redBox.userData.door : { x: 0, z: 0 };
  const easeIO = (k) => { k = clamp01(k); return k * k * (3 - 2 * k); };
  const wrapA = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
  const LAWN_Z = BC.z + ROAD.hz + 1.7;
  const egg = { st: 'idle', t: 0, x: 0, z: 0, hd: 0, sp: 0, tsp: 0, wi: 0, door: 0 };
  const OUT = [[EGG_D.x, EGG_D.z + 0.9, 0.9], [CC.x + 0.1, CC.z + 1.6, 1.1], [CC.x + 0.1, CC.z + 2.7, 1.6], [-1.5, 9.8, 2.3], [2.4, 9.3, 2.4], [3.0, LAWN_Z + 0.05, 2.2]];
  const HOME = [[2.4, 9.3, 2.7], [-1.5, 9.8, 2.5], [CC.x + 0.1, CC.z + 2.7, 1.6], [CC.x + 0.1, CC.z + 1.6, 1.0], [EGG_D.x, EGG_D.z + 0.9, 0.8], [EGG_D.x, EGG_D.z - 1.7, 0.8]];
  const lawnSt = { mode: 'free', t: 0 };
  // Auto Zero's rescue run: along the sidewalk to the zebra crossing, across, then between the bear and the walker
  const AZ_HALF = 0.85, CROSS_X = ZEBRA_X, SW_EDGE_Z = BC.z + WALK.hz - AZ_HALF, LAWN_EDGE_Z = BC.z + ROAD.hz + 0.12 + AZ_HALF;  // waits fully off the road
  const sCross = nearestS(walk, CROSS_X, BC.z + WALK.hz);
  const rz = { st: 'off', t: 0, x: 0, z: 0, y: SIDEWALK_Y, hd: 0, sp: 0, tsp: 0, rs: 0, dir: 1, off: SIDE, wi: 0, flash: 0, push: 0, anim: 0 };
  let carV = 1.6;
  const carM = { ahead: 99, side: 99 };
  const carOnCrossing = () => carM.side < 1.4 && carM.ahead > -2.3 && carM.ahead < 1.9;
  const tmpV = new THREE.Vector3();
  // warning light on Auto Zero's nose (strobe glow + point light) and orange pulses on the ground
  const flashTex = tex(64, 64, (c, w, h) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.22, 'rgba(255,244,222,0.9)'); g.addColorStop(1, 'rgba(255,190,120,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const flashMat = new THREE.SpriteMaterial({ map: flashTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); disposables.push(flashMat);
  const flashSpr = new THREE.Sprite(flashMat); flashSpr.position.set(0.31, 0.27, 0); flashSpr.scale.set(0.5, 0.5, 1); flashSpr.renderOrder = 5; auto.root.add(flashSpr);
  const flashLight = new THREE.PointLight(0xfff2dc, 0, 7, 1.6); flashLight.position.set(0.33, 0.27, 0); auto.root.add(flashLight);
  const ripples = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.MeshBasicMaterial({ color: 0xff7a2f, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); disposables.push(m);
    const gg = new THREE.RingGeometry(0.84, 1.0, 40, 1, -0.75, 1.5); gg.rotateX(-Math.PI / 2); disposables.push(gg);
    const r = new THREE.Mesh(gg, m); r.renderOrder = 4; r.visible = false; world.add(r); ripples.push(r);
  }
  function startEgg() {
    if (egg.st !== 'idle' || !redBox) return;
    egg.st = 'open'; egg.t = 0; egg.x = EGG_D.x; egg.z = EGG_D.z - 1.4; egg.hd = -Math.PI / 2; egg.sp = 0; egg.tsp = 0; egg.wi = 0;
    Object.assign(bear.pose, { rear: 0, headP: 0, headY: 0, jaw: 0, reach: 0, full: 0 });
    lawnSt.mode = 'shift'; lawnSt.t = 0;
  }
  function steer(tx, tz, sp, dt, turnOnly) {
    const dx = tx - egg.x, dz = tz - egg.z, d = Math.hypot(dx, dz);
    if (d > 1e-3) egg.hd += wrapA(Math.atan2(-dz, dx) - egg.hd) * Math.min(1, dt * 5);
    if (turnOnly) return d;
    const st = Math.min(d, sp * dt); if (d > 1e-3) { egg.x += dx / d * st; egg.z += dz / d * st; }
    return d - st;
  }
  function stage() {
    const wx = lawnWalker.g.position.x, sx = Math.max(3.0, wx - 4.0);
    return { sx, sz: LAWN_Z + 0.05, gx: Math.min(sx + 2.65, wx - 0.95), gz: LAWN_Z - 0.2 };
  }
  // ---- the bear
  function eggUpdate(dt) {
    if (egg.st === 'idle') return;
    egg.t += dt;
    const P = bear.pose, wp = lawnWalker.g.position;
    const dW = Math.hypot(wp.x - egg.x, wp.z - egg.z);
    const next = (st) => { egg.st = st; egg.t = 0; };
    egg.sp += (egg.tsp - egg.sp) * Math.min(1, dt * 2.2);
    const S = stage();
    switch (egg.st) {
      case 'open':
        egg.door = egg.t < 0.5 ? 0.06 * Math.abs(Math.sin(egg.t * 36)) : 1.85 * easeIO((egg.t - 0.5) / 0.8);
        if (egg.t > 0.8) { bear.g.visible = true; if (rz.st === 'off') rescueStart(); }
        if (egg.t > 1.3) { egg.wi = 0; next('out'); }
        break;
      case 'out': {
        if (egg.wi >= OUT.length) egg.wi = OUT.length - 1;
        const w = OUT[egg.wi]; egg.tsp = w[2];
        if (steer(w[0], w[1], egg.sp, dt) < 0.12) egg.wi++;
        if (egg.wi >= OUT.length) next('approach');
        break;
      }
      case 'approach':
        egg.tsp = 2.0;
        if (steer(S.sx, S.sz, egg.sp, dt) < 0.1) { egg.tsp = egg.sp = 0; next(rz.st === 'guard' ? 'rear' : 'wait'); }
        P.headP = lerp(P.headP, -0.15, Math.min(1, dt * 3));
        break;
      case 'wait':
        // sniffing, waiting for an opening
        egg.tsp = egg.sp = 0; steer(wp.x, wp.z, 0, dt, true);
        P.headP = -0.28 + Math.sin(egg.t * 3) * 0.08; P.headY = Math.sin(egg.t * 1.6) * 0.3;
        if (rz.st === 'guard' || egg.t > 12) { P.headY = 0; next('rear'); }
        break;
      case 'rear': {
        egg.tsp = egg.sp = 0; steer(auto.root.position.x, auto.root.position.z, 0, dt, true);
        const k = easeIO(egg.t / 0.7);
        P.rear = 0.95 * k; P.headP = lerp(P.headP, -0.3, k); P.headY = 0; P.jaw = 0.8 * k; P.reach = 0.6 * k;
        if (egg.t > 0.7) next('roar');
        break;
      }
      case 'roar':
        egg.tsp = egg.sp = 0;
        P.jaw = 0.72 + 0.12 * Math.sin(egg.t * 32); P.reach = 0.6 + 0.12 * Math.sin(egg.t * 7);
        if (egg.t > 1.7) next('drop');
        break;
      case 'drop': {
        const k = easeIO(egg.t / 0.6);
        P.rear = lerp(0.95, 0, k); P.jaw = lerp(0.8, 0, k); P.reach = lerp(0.6, 0, k); P.headP = lerp(-0.3, -0.38, k);
        if (egg.t > 0.65) { egg.wi = 0; next('flee'); }
        break;
      }
      case 'flee': {
        if (egg.wi >= HOME.length) egg.wi = HOME.length - 1;
        const w = HOME[egg.wi]; egg.tsp = w[2];
        if (steer(w[0], w[1], egg.sp, dt) < 0.15) egg.wi++;
        P.headP = lerp(P.headP, egg.wi < 2 ? -0.3 : 0, Math.min(1, dt * 2));
        if (egg.wi >= HOME.length - 1 && egg.z < EGG_D.z - 0.95) { bear.g.visible = false; next('close'); }
        break;
      }
      case 'close':
        egg.tsp = egg.sp = 0;
        egg.door = 1.85 * (1 - easeIO(egg.t / 0.8));
        if (egg.t > 0.9) next('done');
        break;
      case 'done':
        if ((lawnSt.mode === 'free' && rz.st === 'off') || egg.t > 30) egg.st = 'idle';
        break;
    }
    if (bear.g.visible) {
      bear.g.position.set(egg.x, H(egg.x, egg.z) + 0.02, egg.z);
      orientOnGround(bear.g, egg.x, egg.z, egg.hd);
      bear.update(dt, egg.sp);
    }
    if (redBox) redBox.userData.doors.forEach((d) => { d.piv.rotation.y = d.sd * egg.door; });
  }
  // ---- the walker on the lawn
  function lawnUpdate(dt) {
    const W = lawnWalker, wp = W.g.position;
    if (lawnSt.mode === 'free') return;
    lawnSt.t += dt;
    const dB = bear.g.visible ? Math.hypot(egg.x - wp.x, egg.z - wp.z) : 99;
    const threat = bear.g.visible && egg.st !== 'flee' && egg.st !== 'close' && egg.st !== 'done';
    if (lawnSt.mode === 'shift') {
      // keeps strolling east (away from the bear's side), then stops
      if (wp.x < 8.6) { wp.x = Math.min(8.6, wp.x + dt * 0.42); W.g.rotation.y = 0; W.update(dt, 0.42); } else W.update(dt, 0);
      wp.z = LAWN_Z;
      if (threat && dB < 6.0) { lawnSt.mode = 'scared'; lawnSt.t = 0; }
    } else if (lawnSt.mode === 'scared') {
      W.g.rotation.y = Math.atan2(-(egg.z - wp.z), egg.x - wp.x);
      W.update(dt, 0);
      const tr = Math.sin(t * 38) * 0.07; W.armL.rotation.z = 2.55 + tr; W.armR.rotation.z = 2.55 - tr;
      if (!threat && (dB > 6.5 || !bear.g.visible)) { lawnSt.mode = 'relief'; lawnSt.t = 0; }
    } else if (lawnSt.mode === 'relief') {
      // turns to Auto Zero and waves thanks
      const ap = auto.root.position;
      W.g.rotation.y += wrapA(Math.atan2(-(ap.z - wp.z), ap.x - wp.x) - W.g.rotation.y) * Math.min(1, dt * 4);
      W.update(dt, 0); W.armL.rotation.z = 0.15; W.armR.rotation.z = 2.95 + Math.sin(t * 11) * 0.35;
      if (lawnSt.t > 2.4) { lawnSt.mode = 'rejoin'; lawnSt.t = 0; }
    } else if (lawnSt.mode === 'rejoin') {
      const lx = BC.x - 3.2 + 6.4 * (0.5 + 0.5 * Math.sin(t * 0.07)), dx = lx - wp.x, dz = LAWN_Z - wp.z, d = Math.hypot(dx, dz);
      if (d < 0.06) { lawnSt.mode = 'free'; return; }
      const st = Math.min(d, dt * 0.5); wp.x += dx / d * st; wp.z += dz / d * st;
      W.g.rotation.y = Math.atan2(-dz, dx); W.update(dt, 0.5);
    }
  }
  // ---- Auto Zero to the rescue
  function rescueStart() {
    const p = auto.root.position;
    rz.st = 'alert'; rz.t = 0; rz.x = p.x; rz.z = p.z; rz.y = p.y; rz.hd = auto.root.rotation.y; rz.sp = 0; rz.tsp = 0;
    rz.rs = sAuto; rz.off = lateral(sAuto).off; rz.flash = 0; rz.push = 0;
    let d = sCross - sAuto; d -= Math.round(d / walk.total) * walk.total; rz.dir = d >= 0 ? 1 : -1;
  }
  function loopOff(s) {
    let off = lateral(s).off, d = sWalker - s; d -= Math.round(d / walk.total) * walk.total;
    if (Math.abs(d) < 2.2) off = Math.min(off, lateral(sWalker).off - 1.15);
    return off;
  }
  const loopHd = (s, dir) => { const a = walk.at(s, rz.off), b = walk.at(s + dir * 0.3, rz.off); return Math.atan2(-(b.z - a.z), b.x - a.x); };
  function pivot(target, dt) { const dh = wrapA(target - rz.hd); rz.hd += Math.sign(dh) * Math.min(Math.abs(dh), dt * 2.6); rz.anim = Math.abs(dh) > 0.03 ? 0.5 : 0; return Math.abs(dh) < 0.03; }
  function drive(tx, tz, dt) {
    const dx = tx - rz.x, dz = tz - rz.z, d = Math.hypot(dx, dz), dh = wrapA(Math.atan2(-dz, dx) - rz.hd);
    rz.hd += Math.sign(dh) * Math.min(Math.abs(dh), dt * 2.6);
    const st = Math.min(d, rz.sp * dt * Math.max(0, Math.cos(dh)));
    rz.x += Math.cos(rz.hd) * st; rz.z -= Math.sin(rz.hd) * st; rz.anim = rz.sp;
    return d;
  }
  function crossPath(back) {
    const S = stage(), pc = walk.at(sCross, lateral(sCross).off);
    return back ? [[CROSS_X, LAWN_EDGE_Z, 1.5], [CROSS_X, SW_EDGE_Z, 1.3], [pc.x, pc.z, 1.0]] : [[CROSS_X, SW_EDGE_Z, 1.4], [CROSS_X, LAWN_EDGE_Z, 1.7], [S.gx, S.gz, 1.9]];
  }
  const rpts = [];
  function routeTo(pts) {
    // dashed planned route from just ahead of Auto Zero along the given points
    const rpos = routeGeo.getAttribute('position'), ld = routeGeo.getAttribute('lineDistance');
    let seg = 0, pos = 0.95, segStart = 0, acc = 0;
    const segLen = (i) => Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    for (let i = 0; i < RP; i++) {
      while (seg < pts.length - 2 && pos > segStart + segLen(seg)) { segStart += segLen(seg); seg++; }
      const L = pts.length > 1 ? segLen(seg) : 0, f = L > 0 ? clamp01((pos - segStart) / L) : 0;
      const a = pts[seg], b = pts[Math.min(seg + 1, pts.length - 1)];
      const x = lerp(a[0], b[0], f), z = lerp(a[1], b[1], f);
      rpos.setXYZ(i, x, (inRR(x, z, WALK, 0) ? SIDEWALK_Y : 0.03) + 0.012, z);
      if (i > 0) acc += Math.hypot(rpos.getX(i) - rpos.getX(i - 1), rpos.getZ(i) - rpos.getZ(i - 1)); ld.setX(i, acc);
      pos += 0.1;
    }
    rpos.needsUpdate = true; ld.needsUpdate = true; route.visible = true;
  }
  function rescueUpdate(dt) {
    rz.t += dt;
    const next = (st) => { rz.st = st; rz.t = 0; rz.wi = 0; };
    rz.sp += (rz.tsp - rz.sp) * Math.min(1, dt * 2.5); rz.anim = 0;
    const bp = bear.g.position, dB = bear.g.visible ? Math.hypot(bp.x - rz.x, bp.z - rz.z) : 99;
    let flashT = 0;
    rpts.length = 0;
    switch (rz.st) {
      case 'alert':
        rz.tsp = rz.sp = 0; flashT = 0.35;
        if (rz.t > 0.6) next('turnA');
        break;
      case 'turnA':
        if (pivot(loopHd(rz.rs, rz.dir), dt)) next('loop');
        break;
      case 'loop': {
        rz.tsp = 2.0;
        let d = sCross - rz.rs; d -= Math.round(d / walk.total) * walk.total;
        const st = Math.min(Math.abs(d), rz.sp * dt);
        rz.rs += rz.dir * st; rz.off += (loopOff(rz.rs) - rz.off) * Math.min(1, dt * 3);
        const p = walk.at(rz.rs, rz.off); rz.x = p.x; rz.z = p.z; rz.hd = loopHd(rz.rs, rz.dir); rz.anim = rz.sp;
        rpts.push([rz.x, rz.z]);
        for (let k = 1; k < 14; k++) { const s2 = rz.rs + rz.dir * Math.min(Math.abs(d), k * 0.4), q = walk.at(s2, loopOff(s2)); rpts.push([q.x, q.z]); if (k * 0.4 >= Math.abs(d)) break; }
        crossPath(false).forEach((q) => rpts.push([q[0], q[1]]));
        if (Math.abs(d) < 0.02) { rz.rs = sCross; rz.sp = 0; next('turnB'); }
        break;
      }
      case 'turnB':
        rz.tsp = rz.sp = 0;
        if (pivot(-Math.PI / 2, dt)) next('cross');
        break;
      case 'cross': {
        const path = crossPath(false), w = path[rz.wi]; rz.tsp = w[2];
        if (rz.wi === 1 && rz.z + AZ_HALF < BC.z + WALK.hz + 0.1 && carOnCrossing()) { rz.tsp = 0; rz.sp = Math.min(rz.sp, 0.2); }
        const d = drive(w[0], w[1], dt);
        rpts.push([rz.x, rz.z]); for (let i = rz.wi; i < path.length; i++) rpts.push([path[i][0], path[i][1]]);
        if (d < 0.12) { if (rz.wi < path.length - 1) rz.wi++; else { rz.sp = 0; next('face'); } }
        flashT = 0.25;
        break;
      }
      case 'face':
        rz.tsp = rz.sp = 0; flashT = 0.4;
        if (pivot(Math.atan2(-(bp.z - rz.z), bp.x - rz.x), dt)) next('guard');
        break;
      case 'guard': {
        // stands its ground between the bear and the walker
        rz.tsp = rz.sp = 0;
        const S = stage();
        let mv = 0;
        if (egg.st === 'approach' || egg.st === 'wait' || egg.st === 'out') {
          // keeps itself between them (slides on its tracks, still facing the bear)
          const gx = S.gx - rz.x, gz = S.gz - rz.z, gd = Math.hypot(gx, gz);
          if (gd > 0.05) { const st = Math.min(gd, dt * 1.0); rz.x += gx / gd * st; rz.z += gz / gd * st; mv = 1.0; }
        }
        pivot(Math.atan2(-(bp.z - rz.z), bp.x - rz.x), dt); rz.anim = Math.max(rz.anim, mv);
        const strong = egg.st === 'rear' || egg.st === 'roar';
        flashT = strong ? 1 : dB < 8 ? 0.65 : 0.4;
        rz.push = Math.min(0.4, rz.push + (egg.st === 'roar' ? dt * 0.3 : 0));
        if (egg.st === 'flee' && dB > 4.5 || egg.st === 'close' || egg.st === 'done') next('turnC');
        break;
      }
      case 'turnC':
        rz.push = Math.max(0, rz.push - dt * 0.5);
        if (pivot(Math.atan2(-(LAWN_EDGE_Z - rz.z), CROSS_X - rz.x), dt) && rz.t > 1.2) next('back');
        break;
      case 'back': {
        rz.push = 0;
        const path = crossPath(true), w = path[rz.wi]; rz.tsp = w[2];
        if (rz.wi === 1 && rz.z - AZ_HALF > BC.z + ROAD.hz && carOnCrossing()) { rz.tsp = 0; rz.sp = Math.min(rz.sp, 0.2); }
        const d = drive(w[0], w[1], dt);
        rpts.push([rz.x, rz.z]); for (let i = rz.wi; i < path.length; i++) rpts.push([path[i][0], path[i][1]]);
        if (d < 0.1) { if (rz.wi < path.length - 1) rz.wi++; else { rz.sp = 0; next('turnD'); } }
        break;
      }
      case 'turnD':
        rz.tsp = rz.sp = 0; rz.off = lateral(sCross).off;
        if (pivot(loopHd(sCross, 1), dt)) { sAuto = sCross; rz.st = 'off'; }
        break;
    }
    rz.flash += (flashT - rz.flash) * Math.min(1, dt * 3);
    if (rz.st === 'off') rz.flash = 0;
    const yT = inRR(rz.x, rz.z, WALK, 0) ? SIDEWALK_Y : 0.02;
    rz.y += (yT - rz.y) * Math.min(1, dt * 10);
    const px = rz.x + Math.cos(rz.hd) * rz.push, pz = rz.z - Math.sin(rz.hd) * rz.push;
    auto.root.position.set(px, rz.y, pz); auto.root.rotation.set(0, rz.hd, 0);
    auto.update(dt, rz.anim / RS, t);
    if (rpts.length > 1) routeTo(rpts); else route.visible = rz.st === 'off';
    // strobe: double flash bursts; pulses roll out toward the bear
    const ph = (t * 2.4) % 1, on = ph < 0.1 || (ph > 0.2 && ph < 0.3);
    flashMat.opacity = on ? Math.min(1, rz.flash * 1.2) : rz.flash * 0.12;
    flashLight.intensity = on ? 6 * rz.flash : 0;
    flashSpr.scale.setScalar(0.45 + 0.25 * rz.flash);
    const fxp = px + Math.cos(rz.hd) * 0.75, fzp = pz - Math.sin(rz.hd) * 0.75;
    ripples.forEach((r, i) => {
      const f = (t * (0.7 + 0.5 * rz.flash) + i / 3) % 1;
      r.visible = rz.flash > 0.3; r.position.set(fxp, 0.05, fzp); r.rotation.y = rz.hd;
      r.scale.setScalar(0.35 + 3.0 * f); r.material.opacity = Math.pow(1 - f, 1.4) * 0.85 * clamp01((rz.flash - 0.3) / 0.5);
    });
  }
  function rescueOff() { flashMat.opacity = 0; flashLight.intensity = 0; ripples.forEach((r) => { r.visible = false; }); }
  rescueOff();
  // the car on the ring road stops for Auto Zero at the crossing
  function carShouldYield(m0, m1) {
    const hx = m1.x - m0.x, hz = m1.z - m0.z, hl = Math.hypot(hx, hz) || 1, ex = CROSS_X - m0.x, ez = (BC.z + WALK.hz + 1.5) - m0.z;
    carM.ahead = (ex * hx + ez * hz) / hl; carM.side = Math.abs(ex * hz - ez * hx) / hl;
    let dl = sCross - rz.rs; dl -= Math.round(dl / walk.total) * walk.total;
    if (!(rz.st === 'loop' && Math.abs(dl) < 1.5 || rz.st === 'turnB' || rz.st === 'cross' && rz.wi < 2 || rz.st === 'back' && rz.wi < 2 || rz.st === 'turnC')) return false;
    return carM.ahead > 1.9 && carM.ahead < 6.5 && carM.side < 1.4;
  }
  let readySent = false;
  function frame(dtIn, noRender) {
    const dt = Math.min(0.05, dtIn); t += dt;
    if (night !== nightTarget) { night += Math.sign(nightTarget - night) * Math.min(Math.abs(nightTarget - night), dt * 0.9); }
    if (Math.abs(night - nightApplied) > 0.001) applyNight(night);
    if (beacon) beacon.material.emissiveIntensity = lerp(0.4, (Math.sin(t * 4) > 0.3 ? 6 : 0.3), night);
    // Shool-ZERO on the trail
    hsZ += ((hover === 'zero' ? 0.25 : 1) - hsZ) * Math.min(1, dt * 4);
    const vz = 0.85 * hsZ;
    uZero += dt * vz / ((TC.rx + TC.rz) / 2);
    const zx = TC.x + TC.rx * Math.cos(uZero), zz = TC.z + TC.rz * Math.sin(uZero);
    const tx = -TC.rx * Math.sin(uZero), tz = TC.rz * Math.cos(uZero);
    zero.root.position.set(zx, H(zx, zz) + 0.01, zz);
    orientOnGround(zero.root, zx, zz, Math.atan2(-tz, tx));
    zero.update(dt, vz / RSZ, t);
    // Auto Zero on the sidewalk
    hsA += ((hover === 'auto' ? 0.25 : 1) - hsA) * Math.min(1, dt * 4);
    // pedestrian walking ahead: it avoids the parked things too
    const lw = lateral(sWalker), wOff = lerp(lw.off, lw.off - 0.1, lw.slow) - 0.05;
    let dW = sWalker - sAuto; dW -= Math.round(dW / walk.total) * walk.total;
    const passOff = wOff - 1.2, canPass = passOff > -1.05;
    const wWin = dW > -1.3 && dW < 3.0 ? (dW < 0 ? 0.5 * (1 + Math.cos(Math.PI * (-dW) / 1.3)) : dW < 1.6 ? 1 : 0.5 * (1 + Math.cos(Math.PI * (dW - 1.6) / 1.4))) : 0;
    const la = lateral(sAuto);
    let offA = la.off, va = 0.95 * hsA * (1 - 0.3 * la.slow);
    if (wWin > 0) {
      if (canPass) { offA = Math.min(offA, lerp(offA, passOff, wWin)); va *= 1 - 0.25 * wWin; }
      else if (dW > 0 && dW < 1.9) { va = Math.min(va, walkerSpeed * (dW < 1.5 ? 0.6 : 1)); }
    }
    const walkerYield = canPass && wWin > 0 ? 0.25 * wWin : 0;
    sWalker = (sWalker + dt * walkerSpeed) % walk.total;
    const pW = walk.at(sWalker, wOff + walkerYield), pW2 = walk.at(sWalker + 0.3, wOff + walkerYield);
    walker.g.position.set(pW.x, SIDEWALK_Y, pW.z); walker.g.rotation.y = Math.atan2(-(pW2.z - pW.z), pW2.x - pW.x);
    walker.update(dt, walkerSpeed);
    // plaza walker strolls back and forth along the front lawn
    const lx = BC.x - 3.2 + 6.4 * (0.5 + 0.5 * Math.sin(t * 0.07)), ldir = Math.cos(t * 0.07) > 0 ? 0 : Math.PI;
    if (lawnSt.mode === 'free') { lawnWalker.g.position.set(lx, 0.02, LAWN_Z); lawnWalker.g.rotation.y = ldir; lawnWalker.update(dt, Math.abs(Math.cos(t * 0.07)) * 0.45); }
    eggUpdate(dt);
    lawnUpdate(dt);
    waiter.update(dt, 0);
    if (rz.st !== 'off') rescueUpdate(dt);
    else {
      rescueOff(); route.visible = true;
      sAuto = (sAuto + dt * va) % walk.total;
      const pA = walk.at(sAuto, offA), pB = walk.at(sAuto + 0.3, offA);
      auto.root.position.set(pA.x, SIDEWALK_Y, pA.z);
      auto.root.rotation.set(0, Math.atan2(-(pB.z - pA.z), pB.x - pA.x), 0);
      auto.update(dt, va / RS, t);
      const rpos = routeGeo.getAttribute('position');
      for (let i = 0; i < RP; i++) { const s2 = sAuto + 0.95 + i * 0.1, q = walk.at(s2, i < 6 ? lerp(offA, lateral(s2).off, i / 6) : lateral(s2).off); rpos.setXYZ(i, q.x, SIDEWALK_Y + 0.012, q.z); }
      rpos.needsUpdate = true;
      const ld = routeGeo.getAttribute('lineDistance'); let acc = 0; ld.setX(0, 0);
      for (let i = 1; i < RP; i++) { acc += Math.hypot(rpos.getX(i) - rpos.getX(i - 1), rpos.getZ(i) - rpos.getZ(i - 1)); ld.setX(i, acc); }
      ld.needsUpdate = true;
    }
    // traffic (yields to Auto Zero at the crossing)
    const m0c = lane.at(lane.total - sMover), m1c = lane.at(lane.total - sMover - 0.3);
    const yieldNow = carShouldYield(m0c, m1c);
    carV += ((yieldNow ? 0 : 1.6) - carV) * Math.min(1, dt * (yieldNow ? 5 : 2));
    sMover = (sMover + dt * carV) % lane.total;
    const m0 = lane.at(lane.total - sMover), m1 = lane.at(lane.total - sMover - 0.3);
    mover.g.position.set(m0.x, ROAD_Y, m0.z); mover.g.rotation.y = Math.atan2(-(m1.z - m0.z), m1.x - m0.x);
    mover.wheels.forEach((w) => { w.rotation.z -= dt * carV / (0.3 * CAR_S); });
    // hover pop
    [[zero, 'zero', RSZ], [auto, 'auto', RS]].forEach((p) => { const tgt = p[2] * (hover === p[1] ? 1.08 : 1); const s = p[0].root.scale.x; p[0].root.scale.setScalar(s + (tgt - s) * Math.min(1, dt * 8)); });
    // camera
    const narrow = aspect < 1.05;
    let dist = Math.min(64, Math.max(40, 45 * Math.pow(1.6 / aspect, 0.75)));
    if (narrow) dist = Math.min(dist, 27);
    const focus = egg.st !== 'idle' && redBox ? (bear.g.visible ? (rz.st !== 'off' && rz.st !== 'alert' && rz.st !== 'turnA' ? tmpV.copy(bear.g.position).lerp(auto.root.position, 0.5) : bear.g.position) : rz.st !== 'off' ? auto.root.position : redBox.position) : (Math.floor(t / 9) % 2) ? auto.root.position : zero.root.position;
    camX += ((narrow ? focus.x : 0.3) - camX) * Math.min(1, dt * 1.2);
    camZ += ((narrow ? focus.z - 1.0 : -0.6) - camZ) * Math.min(1, dt * 1.2);
    camAz += ((0.14 * Math.sin(t * 0.09) + par.x * 0.1) - camAz) * Math.min(1, dt * 1.5);
    const el = 0.6 + par.y * 0.03;
    look.set(camX, 1.0, camZ);
    camera.position.set(look.x + Math.sin(camAz) * Math.cos(el) * dist, look.y + Math.sin(el) * dist, look.z + Math.cos(camAz) * Math.cos(el) * dist);
    camera.lookAt(look);
    if (noRender) return;
    renderer.render(scene, camera);
    placeLabel(labels.zero, zero.root, 1.25);
    placeLabel(labels.auto, auto.root, 0.68);
    if (!readySent) { readySent = true; if (opts.onReady) opts.onReady(); }
  }
  function loop() { raf = requestAnimationFrame(loop); const dt = clock.getDelta(); if (!visible || document.hidden) return; frame(dt); }
  if (opts.manual) frame(0.016); else loop();

  return {
    step: (dt, noRender) => frame(dt, noRender),
    setNight(b) { nightTarget = b ? 1 : 0; },
    isNight: () => nightTarget === 1,
    easterEgg: () => startEgg(),
    eggState: () => egg.st,
    rescueState: () => rz.st,
    dispose() {
      cancelAnimationFrame(raf); if (ro) ro.disconnect(); else window.removeEventListener('resize', resize); if (io) io.disconnect();
      canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerleave', onLeave); canvas.removeEventListener('click', onClick);
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose && m.dispose()); } });
      disposables.forEach((d) => d.dispose && d.dispose()); envRT.dispose(); renderer.dispose();
    }
  };
}
