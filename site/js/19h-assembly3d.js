/* EduHub Studio · 3D-симулятор сборки «Климат-контроль» с пультом Blynk: просмотр в 3D и WebAR на маркере Hiro.
   asm3dRuntime выполняется ВНУТРИ отдельной страницы (iframe или скачанный файл). Проверка цепей — общая с 19g-assembly.js. */
function asm3dRuntime(cfg) {
  'use strict';
  const AR = cfg.mode === 'ar', THREE = AR ? AFRAME.THREE : window.THREE, $ = id => document.getElementById(id);
  const tall = !AR && innerWidth < innerHeight * .95;
  const LAY = tall ? { W: 440, H: 750, b: [62, 24], d: [292, 40], r: [180, 300], f: [268, 480], rail: [18, 640, 404, 48], ph: [88, 470] } : { W: 900, H: 500, b: [66, 28], d: [352, 190], r: [530, 28], f: [742, 200], rail: [40, 372, 660, 78], ph: [806, 414] };
  const K = 1 / 330, X = x => (x - LAY.W / 2) * K, Z = y => (y - LAY.H / 2) * K, ORDER = ['b', 'd', 'r', 'f'];
  const COL = { board: '#1f2c3b', dht: '#2f7fd6', relay: '#2467b3', gold: '#e3b64f' };
  const world = new THREE.Group(), anim = [];
  let parts = {}, pins = {}, wires = [], pick = null, sel = null, mode = 'guide', on = false, net = '', res = null, cmd = false, relay = false, T = 24, thr = 26, auto = true, man = false, tasks = {}, log = [], msg = null, probe = false, busy = false, real = null, won = false, led = {}, blades = null, arm = null, clock = 0;

  /* ---------- Материалы и простые тела ---------- */
  const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .6, metalness: .05 }, o));
  const add = (g, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const box = (g, w, h, d, c, x, y, z, o) => add(g, new THREE.BoxGeometry(w, h, d), typeof c === 'string' ? mat(c, o) : c, x, y, z);
  function paint(w, h, s, draw) { const c = document.createElement('canvas'); c.width = w * s; c.height = h * s; const g = c.getContext('2d'); g.scale(s, s); draw(g); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.userData = { g, w, h }; return t; }
  const face = (g, tex, w, d, y) => { const m = add(g, new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex, roughness: .8 }), 0, y, 0); m.rotation.x = -Math.PI / 2; m.castShadow = false; return m; };
  const text = (g, t, x, y, a, c, f) => { g.font = f || '700 19px system-ui,sans-serif'; g.fillStyle = c || '#fff'; g.textAlign = a || 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };

  /* ---------- Стол, шины питания, телефон ---------- */
  const deskW = LAY.W * K + .16, deskD = LAY.H * K + .16;
  box(world, deskW, .04, deskD, '#d9ccb2', 0, -.022, 0, { roughness: .9 });
  const grid = paint(LAY.W, LAY.H, 1, g => { g.fillStyle = '#e4d9c3'; g.fillRect(0, 0, LAY.W, LAY.H); g.strokeStyle = 'rgba(120,100,60,.16)'; for (let i = 0; i < LAY.W; i += 30) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, LAY.H); g.stroke(); } for (let i = 0; i < LAY.H; i += 30) { g.beginPath(); g.moveTo(0, i); g.lineTo(LAY.W, i); g.stroke(); } });
  face(world, grid, LAY.W * K, LAY.H * K, .001);
  const [rx, ry, rw, rh] = LAY.rail, y1 = 26, y2 = 26 + rh * .5 + 8, RH = rh * .5 + 60;
  const railG = new THREE.Group(); railG.position.set(X(rx + rw / 2), 0, Z(ry + RH / 2)); world.add(railG); box(railG, rw * K, .06, RH * K, '#f4f1e8', 0, .03, 0);
  face(railG, paint(rw, RH, 2, g => { g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, rw, RH); g.lineWidth = 4; g.strokeStyle = '#e08a85'; g.beginPath(); g.moveTo(10, y1); g.lineTo(rw - 10, y1); g.stroke(); g.strokeStyle = '#7b8592'; g.beginPath(); g.moveTo(10, y2); g.lineTo(rw - 10, y2); g.stroke(); text(g, '+5 В', rw - 8, y1 - 13, 'right', '#b3322c'); text(g, 'GND', rw - 8, y2 + 15, 'right', '#22303f'); }), rw * K, RH * K, .0615);
  const phone = new THREE.Group(); phone.position.set(X(LAY.ph[0]), .07, Z(LAY.ph[1])); phone.rotation.x = .3; world.add(phone); box(phone, .32, .03, .5, '#10151d', 0, 0, 0, { roughness: .3 });
  const scr = paint(300, 480, 1, () => {}), scrM = new THREE.Mesh(new THREE.PlaneGeometry(.29, .465), new THREE.MeshBasicMaterial({ map: scr })); scrM.rotation.x = -Math.PI / 2; scrM.position.y = .017; phone.add(scrM);
  function screen() {
    const g = scr.userData.g; g.fillStyle = '#131b28'; g.fillRect(0, 0, 300, 480); text(g, 'Blynk', 18, 30, 'left', '#24c48e', '800 30px system-ui'); text(g, net ? '● online' : '○ offline', 284, 30, 'right', net ? '#5fe09a' : '#98a5b7', '600 18px system-ui');
    g.lineWidth = 18; g.lineCap = 'round'; g.strokeStyle = '#29364a'; g.beginPath(); g.arc(150, 165, 88, Math.PI, 0); g.stroke();
    const live = net && res && res.sensor; if (live) { g.strokeStyle = T >= thr ? '#ef6b3a' : '#4aa8ee'; g.beginPath(); g.arc(150, 165, 88, Math.PI, Math.PI * (1 + Math.max(.02, Math.min(1, T / 50)))); g.stroke(); }
    text(g, live ? climF(T) + '°' : '--', 150, 150, 'center', '#fff', '800 46px system-ui'); text(g, 'V0 температура', 150, 192, 'center', '#a9b6c8', '500 17px system-ui');
    const row = (y, n, v, c) => { g.fillStyle = '#222e40'; g.fillRect(16, y, 268, 50); text(g, n, 28, y + 26, 'left', '#b4c0d0', '600 19px system-ui'); text(g, v, 272, y + 26, 'right', c, '800 20px system-ui'); };
    row(222, 'V1 охлаждение', net ? (relay ? 'ВКЛ' : 'ВЫКЛ') : '--', relay ? '#6db1ff' : '#fff'); row(282, 'V2 порог', climF(thr) + '°', '#fff'); row(342, 'V3 режим', auto ? 'АВТО' : 'РУЧНОЙ', '#5fe09a'); row(402, 'V4 вручную', man ? 'ВКЛ' : 'ВЫКЛ', '#fff'); scr.needsUpdate = true;
  }

  /* ---------- Выводы ---------- */
  function mkPin(id, x, y, z, dir) {
    const g = new THREE.Group(); g.position.set(x, y, z); const m = mat(COL.gold, { metalness: .55, roughness: .35 });
    add(g, new THREE.CylinderGeometry(.019, .019, .05, 14), m, 0, .025, 0); add(g, new THREE.TorusGeometry(.021, .006, 8, 18), m, 0, .05, 0).rotation.x = Math.PI / 2; world.add(g); pins[id] = { g, m, dir, y };   // y — место вывода на столе, даже пока деталь ещё опускается
  }
  for (let i = 0; i < 8; i++) { const px = rx + rw * (i + .6) / 9; mkPin('p.' + i, X(px), .05, Z(ry + y1), [0, -1]); mkPin('n.' + i, X(px + rw / 18), .05, Z(ry + y2), [0, -1]); }
  const DIR = { l: [-1, 0], r: [1, 0] };

  /* ---------- Детали ---------- */
  const label = (k, bg, extra) => { const P = ASM_PARTS[k]; return paint(P.w, P.h, 3, g => { g.fillStyle = bg; g.fillRect(0, 0, P.w, P.h); Object.entries(P.pins).forEach(([n, a]) => { const t = k === 'f' ? (n === 'P' ? '+' : '−') : /^G[12]$/.test(n) ? 'GND' : n; text(g, t, a[0] + (a[2] === 'l' ? 17 : -17), a[1], a[2] === 'l' ? 'left' : 'right', k === 'f' ? '#22303f' : '#fff', k === 'd' || k === 'r' || k === 'b' ? '700 16px system-ui,sans-serif' : '800 22px system-ui'); }); if (extra) extra(g); }); };
  const BUILD = {
    b(g, P) {
      box(g, P.w * K, .025, P.h * K, COL.board, 0, .06, 0); face(g, label('b', COL.board, c => text(c, 'NodeMCU', 85, 66, 'center', '#cfd9e4', '700 15px system-ui')), P.w * K, P.h * K, .0735);
      box(g, .17, .035, .2, '#c3ccd5', 0, .09, .13, { metalness: .6, roughness: .35 }); box(g, .12, .05, .09, '#aab4bf', 0, .095, -P.h * K / 2 + .02, { metalness: .7, roughness: .3 });
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(s => box(g, .03, .05, .03, '#e9e4d8', s[0] * (P.w * K / 2 - .03), .024, s[1] * (P.h * K / 2 - .03)));
      led.p = add(g, new THREE.SphereGeometry(.014, 12, 10), mat('#5c6875'), -.05, .085, -.235); led.w = add(g, new THREE.SphereGeometry(.014, 12, 10), mat('#5c6875'), .05, .085, -.235);
    },
    d(g, P) {
      box(g, P.w * K, .03, P.h * K, COL.dht, 0, .05, 0); face(g, label('d', COL.dht), P.w * K, P.h * K, .0655);
      const c = box(g, .19, .11, .25, '#4b97e6', .09, .12, 0); for (let i = 0; i < 5; i++) box(g, .15, .004, .018, '#bfe0ff', .09, .177, -.088 + i * .044); c.name = 'dht';
    },
    r(g, P) {
      box(g, P.w * K, .03, P.h * K, COL.relay, 0, .05, 0); face(g, label('r', COL.relay), P.w * K, P.h * K, .0655);
      box(g, .2, .14, .19, '#dfe9f5', 0, .135, -.06, { roughness: .35 }); const t = paint(100, 95, 2, c => { c.fillStyle = '#dfe9f5'; c.fillRect(0, 0, 100, 95); text(c, 'РЕЛЕ', 50, 38, 'center', '#22303f', '800 24px system-ui'); text(c, '5 В', 50, 66, 'center', '#46525f', '700 18px system-ui'); }); face(g, t, .2, .19, .2065).position.z = -.06;
      led.r = add(g, new THREE.SphereGeometry(.017, 12, 10), mat('#5c6875'), 0, .08, .13);
    },
    f(g, P) {
      box(g, P.w * K, .03, P.h * K, '#e9eef4', 0, .05, 0); face(g, label('f', '#e9eef4'), P.w * K, P.h * K, .0655);
      const m = mat('#7d8b9a'), cx = .055, cy = .29; box(g, .1, .1, .08, m, cx, .1, 0); add(g, new THREE.TorusGeometry(.17, .02, 12, 40), m, cx, cy, 0); [0, 1, 2].forEach(i => { const s = box(g, .34, .012, .012, m, cx, cy, -.03); s.rotation.z = i * Math.PI / 3; });
      blades = new THREE.Group(); blades.position.set(cx, cy, 0); g.add(blades); for (let i = 0; i < 4; i++) { const b = new THREE.Group(); b.rotation.z = i * Math.PI / 2; const l = add(b, new THREE.SphereGeometry(.07, 16, 10), mat('#4f86d6'), 0, .08, 0); l.scale.set(.55, 1, .12); l.rotation.y = .5; blades.add(b); } add(blades, new THREE.SphereGeometry(.032, 14, 12), mat('#33404e'), 0, 0, .01);
      g.userData.air = [0, 1, 2, 3, 4, 5].map(i => { const a = add(g, new THREE.CylinderGeometry(.004, .004, .1, 6), new THREE.MeshBasicMaterial({ color: '#7fc0ff', transparent: true, opacity: 0 }), cx + Math.cos(i * 1.05) * .1, cy + Math.sin(i * 1.05) * .1, .1); a.rotation.x = Math.PI / 2; a.castShadow = false; a.userData.o = i / 6; return a; });
    }
  };
  const ghosts = {};
  ORDER.forEach(k => { const P = ASM_PARTS[k], e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(P.w * K, .08, P.h * K)), new THREE.LineBasicMaterial({ color: '#9a8a63' })); e.position.set(X(LAY[k][0] + P.w / 2), .045, Z(LAY[k][1] + P.h / 2)); world.add(e); ghosts[k] = e; });
  function place(k, now) {
    if (parts[k]) return; const P = ASM_PARTS[k], g = new THREE.Group(); BUILD[k](g, P); g.position.copy(ghosts[k].position).setY(0); world.add(g); parts[k] = g; ghosts[k].visible = false;
    Object.entries(P.pins).forEach(([n, a]) => mkPin(k + '.' + n, X(LAY[k][0] + a[0]) + (a[2] === 'l' ? .02 : -.02), .066, Z(LAY[k][1] + a[1]), DIR[a[2]]));
    if (!now) { const own = Object.keys(P.pins).map(n => pins[k + '.' + n].g), y0 = own.map(o => o.position.y); let t = 0; anim.push(dt => { t = Math.min(1, t + dt / .55); const h = (1 - t) * (1 - t) * .9; g.position.y = h; own.forEach((o, i) => { o.position.y = y0[i] + h; }); return t < 1; }); }
  }

  /* ---------- Провода ---------- */
  const color = w => { const h = r => w.some(p => r.test(p)); return h(/^n|\.G(1|2|ND)$|f\.M/) ? '#2b3340' : h(/^p|VU/) ? '#d8413a' : h(/3V3/) ? '#e8852c' : h(/D2|DATA/) ? '#e0ab14' : h(/D1|\.IN/) ? '#2c9a5b' : '#4a78d6'; };
  function curve(a, b) {
    const A = pins[a], B = pins[b], P = A.g.position.clone().setY(A.y + .05), Q = B.g.position.clone().setY(B.y + .05), d = P.distanceTo(Q), up = .1 + d * .22, s = .06 + d * .12;
    return new THREE.CubicBezierCurve3(P, new THREE.Vector3(P.x + A.dir[0] * s, P.y + up, P.z + A.dir[1] * s), new THREE.Vector3(Q.x + B.dir[0] * s, Q.y + up, Q.z + B.dir[1] * s), Q);
  }
  function addWire(a, b) {
    const c = curve(a, b), geo = new THREE.TubeGeometry(c, 44, .0125, 8), m = mat(color([a, b]), { roughness: .45 }), o = new THREE.Mesh(geo, m); o.castShadow = true; world.add(o);
    const dots = [0, .5].map(f => { const q = new THREE.Mesh(new THREE.SphereGeometry(.02, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff3b0' })); q.visible = false; q.userData.f = f; world.add(q); return q; });
    const w = { a, b, c, o, m, dots, pts: c.getPoints(24) }; wires.push(w); const n = geo.index.count; let t = 0; geo.setDrawRange(0, 0); anim.push(dt => { t = Math.min(1, t + dt / .35); geo.setDrawRange(0, Math.floor(n * t / 3) * 3); return t < 1; }); return w;
  }
  function dropWire(i) { const w = wires[i]; if (!w) return; world.remove(w.o); w.o.geometry.dispose(); w.dots.forEach(d => world.remove(d)); wires.splice(i, 1); sel = null; }
  const list = () => wires.map(w => [w.a, w.b]), full = () => ORDER.every(k => parts[k]);
  const step = () => { const N = asmNet(list()); return ASM_STEPS.findIndex(s => !N(s[0], s[1])); };
  const isEnd = (id, e) => e === 'p' || e === 'n' ? id[0] === e && id[1] === '.' : e === 'b.G1' ? /^b\.G/.test(id) : id === e;
  const tell = (t, c) => { msg = t ? { t, c: c || 'warn' } : null; };

  function connect(a, b) {
    pick = null; if (a === b) return ui();
    if (wires.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a))) return ui();
    if (mode === 'guide') { const S = ASM_STEPS[step()]; if (!S) { tell('Все провода уже на месте.', 'ok'); return ui(); }
      if (!((isEnd(a, S[0]) && isEnd(b, S[1])) || (isEnd(a, S[1]) && isEnd(b, S[0])))) { tell('Не сюда: ' + asmName(a) + ' ↔ ' + asmName(b) + '. Нужно: ' + S[2] + '.'); return ui(); } }
    addWire(a, b); probe = false; tell(); ui();
  }
  function tapPin(id) { sel = null; if (on) { tell('Сначала отключите питание: провода меняют только без напряжения.'); return ui(); } if (!pick) { pick = id; return ui(); } connect(pick, id); }

  /* ---------- Питание, программа платы, Blynk ---------- */
  const say = t => { log.push(t); if (log.length > 60) log.shift(); };
  function off() { on = false; net = ''; relay = cmd = false; res = null; if (real) { clearInterval(real.t); real = null; } }
  function power() {
    if (on) { off(); tell(); return ui(); }
    const r = asmCheck(list()); pick = sel = null; probe = false;
    if (r.danger) { const x = r.issues.find(i => i.danger); tell('💥 ' + x.sym + ' ' + x.why + ' ' + x.fix, 'bad'); spark(); return ui(); }
    on = true; res = r; man = false; tell(); log = []; if (!r.dead) { say('=== Климат-контроль ESP8266 + DHT11 + Blynk ==='); say('Охлаждение: ВЫКЛ (безопасный старт)'); say('Жду Wi-Fi и сервер Blynk…'); } ui();
  }
  function online(kind) { net = kind; busy = false; man = false; say('[WiFi] подключено'); say('[Blynk] Ready (fra1.blynk.cloud)'); say('Blynk подключён: синхронизация V2, V3; сброс V4 в 0'); tell(); poll(); }
  function link() { if (!on || net || busy) return; if (res.dead) { tell('Плата не стартует: ' + res.issues[0].why); return ui(); } busy = true; ui(); setTimeout(() => { if (on && busy) online('sim'); }, 1100); }
  function setFan(v) { relay = !!v && !!res && res.coil; }
  function poll() {                       // один опрос датчика и отправка в Blynk
    if (!on || !net || !res) return;
    if (!res.sensor) { say('Ошибка чтения DHT11 (NaN)'); if (auto) cmd = false; else cmd = man; setFan(cmd); return ui(); }
    const next = auto ? climDecide(cmd, T, thr, 1) : man;
    if (next !== cmd) { cmd = next; say(auto ? (next ? '>>> АВТО: T >= порога, охлаждение ВКЛЮЧЕНО' : '>>> АВТО: T <= порог - гистерезис, охлаждение ВЫКЛЮЧЕНО') : '>>> РУЧНОЙ (V4): ' + (next ? 'ВКЛ' : 'ВЫКЛ')); if (res.ok) { if (auto && next) tasks.heat = 1; else if (auto && tasks.heat) tasks.cool = 1; else if (!auto && next) tasks.man = 1; } }
    setFan(cmd); say('T(V0): ' + T.toFixed(1) + ' | V2: ' + thr.toFixed(1) + ' | V3: ' + (auto ? 'АВТО' : 'РУЧНОЙ') + ' | V1: ' + (cmd ? 'ВКЛ' : 'ВЫКЛ')); finish(); ui();
  }
  function finish() { if (won || !(tasks.heat && tasks.cool && tasks.man && tasks.thr)) return; won = true; try { if (parent !== window) parent.postMessage({ asm3d: 'win' }, '*'); } catch (e) {} }
  function fromApp(k, v) {                // команда с пульта
    if (!net) { tell('Пульт не в сети: сначала подключите плату к Blynk.'); return ui(); }
    if (k === 'V2') { if (v === thr) return; thr = v; say('Новый порог температуры (V2): ' + v.toFixed(1) + ' C'); if (res.ok) tasks.thr = 1; } else if (k === 'V3') { auto = v; say('Режим управления (V3): ' + (v ? 'АВТО' : 'РУЧНОЙ')); } else { man = v; say('Ручной сигнал (V4): ' + (v ? 'ВКЛ' : 'ВЫКЛ') + (auto ? ' (игнорируется: АВТО)' : '')); }
    if (real) { real.hold = Date.now() + 4000; push({ [k]: typeof v === 'boolean' ? +v : v }); } poll();
  }
  /* Настоящий Blynk: официальный Device HTTPS API. Токен живёт только в памяти этой страницы и уходит только на *.blynk.cloud */
  const api = (p, q) => fetch('https://' + real.host + '/external/api/' + p + '?token=' + encodeURIComponent(real.tok) + q, { referrerPolicy: 'no-referrer', cache: 'no-store' }).then(async r => { const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} if (!r.ok) throw new Error(j && j.error ? j.error.message : 'HTTP ' + r.status); return j; });
  const push = o => { const me = real; return api('batch/update', Object.entries(o).map(([k, v]) => '&' + k + '=' + v).join('')).catch(e => { if (real === me) lost(e); }); };
  function lost(e) { clearInterval(real.t); real = null; net = ''; busy = false; relay = cmd = false; tell('Blynk: ' + (/Invalid token/.test(e.message) ? 'неверный токен.' : /Wrong pin|dataStream/i.test(e.message) ? 'в шаблоне нет нужных потоков V0–V4.' : 'нет связи (' + e.message + ').'), 'bad'); ui(); }
  function take(j) { const o = {}; Object.keys(j || {}).forEach(k => { o[k.toUpperCase()] = Number(Array.isArray(j[k]) ? j[k][0] : j[k]); }); if (o.V2 >= 20 && o.V2 <= 35 && o.V2 !== thr) { thr = o.V2; say('Новый порог из Blynk (V2): ' + thr.toFixed(1)); if (res.ok && net) tasks.thr = 1; } if (o.V3 === 0 || o.V3 === 1) { if (auto !== !!o.V3) say('Режим из Blynk (V3): ' + (o.V3 ? 'АВТО' : 'РУЧНОЙ')); auto = !!o.V3; } if (o.V4 === 0 || o.V4 === 1) man = !!o.V4; }
  async function linkReal() {
    const tok = $('tok').value.trim(), host = $('host').value.trim().toLowerCase(); if (!on || res.dead) { tell('Сначала соберите схему и включите питание.'); return ui(); }
    if (net) { tell('Уже подключено. Чтобы сменить Blynk, отключите питание.'); return ui(); }
    if (!/^([a-z0-9-]+\.)?blynk\.cloud$/.test(host)) { tell('Адрес сервера должен заканчиваться на blynk.cloud.', 'bad'); return ui(); } if (!/^[\w-]{16,64}$/.test(tok)) { tell('Токен не похож на Auth Token из Blynk.', 'bad'); return ui(); }
    real = { tok, host, hold: 0, sent: '' }; const me = real; busy = true; ui();
    try { const j = await api('get', '&V2&V3'); if (real !== me || !on) return; take(j); await api('batch/update', '&V4=0'); if (real !== me || !on) return; $('tok').value = ''; online('real'); real.t = setInterval(sync, 3000); sync(); } catch (e) { if (real === me) lost(e); }
  }
  async function sync() {
    if (!real || real.run) return; const me = real; me.run = true;
    try { if (res && res.sensor) { const s = '&V0=' + T.toFixed(1) + '&V1=' + (+relay); if (s !== me.sent) { me.sent = s; await api('batch/update', s); } } if (real === me && Date.now() > me.hold) { const j = await api('get', '&V2&V3&V4'); if (real === me && Date.now() > me.hold) { take(j); poll(); } } } catch (e) { if (real === me) lost(e); } me.run = false;
  }

  /* ---------- Экран ---------- */
  const set = (n, h) => { if (n._h !== h) { n._h = h; n.innerHTML = h; } }, e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), btn = (a, t, c) => '<button data-a="' + a + '" class="' + (c || '') + '">' + t + '</button>';
  const TASKS = [['heat', 'Нагрейте датчик до порога: вентилятор включится сам'], ['cool', 'Остудите на 1° ниже порога: вентилятор остановится'], ['man', 'В пульте Blynk: V3 → РУЧНОЙ, затем V4 → ВКЛ'], ['thr', 'Измените порог V2 в пульте Blynk']];
  function ui() {
    const st = step(), miss = ORDER.find(k => !parts[k]), S = mode === 'guide' && !miss ? ASM_STEPS[st] : null, used = new Set(list().flat());
    Object.entries(pins).forEach(([id, p]) => { p.hint = !!S && !on && (isEnd(id, S[0]) || isEnd(id, S[1])); p.m.color.set(id === pick ? '#2c6bdc' : p.hint ? '#ff8a1f' : used.has(id) ? '#fff6dd' : COL.gold); if (!p.hint) p.g.scale.setScalar(id === pick ? 1.5 : 1); });
    wires.forEach((w, i) => { w.m.emissive.set(i === sel ? '#b87400' : '#000'); });
    const lit = on && res && !res.dead; const L = (o, v, c) => { if (o) { o.material.color.set(v ? c : '#5c6875'); o.material.emissive.set(v ? c : '#000'); } }; L(led.p, lit, '#ff4433'); L(led.w, net, '#3ddc74'); L(led.r, relay, '#ffd93d');
    let c = '', b = '';
    const card = (t, p) => '<b>' + t + '</b><p>' + p + '</p>';
    if (won) { c = card('🎉 Климат-контроль работает!', 'Вы собрали схему, подключили её к Blynk и управляли вентилятором с пульта.'); }
    else if (miss) { c = card('📦 Детали: ' + ORDER.filter(k => parts[k]).length + ' из 4', 'Ставим: ' + ASM_PARTS[miss].n + ' — ' + ASM_PARTS[miss].d + '.'); }
    else if (!on && mode === 'guide' && S) c = card('🔗 Провод ' + (st + 1) + ' из ' + ASM_STEPS.length + '. ' + S[2], S[3] + ' <i>Нажмите на два оранжевых вывода.</i>');
    else if (!on) c = mode === 'guide' || st < 0 ? card('⚡ Схема собрана', 'Включайте питание. Потом плату нужно подключить к Blynk.') : card('🧩 Соберите схему сами', 'Нажимайте на выводы попарно. Нажмите на провод, чтобы выбрать его и снять.');
    else if (!net) c = card('📶 Подключите плату к Blynk', busy ? 'Соединяюсь с Wi-Fi и сервером…' : 'Плата ждёт связи с облаком. Возьмите учебный Blynk или свой по токену: кнопка «📱 Пульт».');
    else if (res.ok) c = '<b>📱 Плата в сети. Проверьте систему</b><ul>' + TASKS.map(t => '<li class="' + (tasks[t[0]] ? 'ok' : '') + '">' + (tasks[t[0]] ? '✓ ' : '○ ') + t[1] + '</li>').join('') + '</ul>';
    else c = '<b>Не всё работает</b><ul>' + [...new Set(res.issues.map(x => x.sym))].map(s => '<li>' + e(s) + '</li>').join('') + '</ul><p>Отключите питание и найдите причину.</p>';
    if (msg) c += '<p class="m ' + msg.c + '">' + e(msg.t) + '</p>';
    if (probe && !on) { const I = asmCheck(list()).issues; c += I.length ? '<ul class="m warn">' + I.map(x => '<li>' + e((x.danger ? '⛔ ' : '') + x.why + ' ' + x.fix) + '</li>').join('') + '</ul>' : '<p class="m ok">🔎 Все цепи верны.</p>'; }
    set($('card'), c);
    if (won) b += btn('free', '🧩 Соберу сам', 'p') + btn('guide', '↺ По шагам');
    else if (miss) b += btn('part', '📦 Поставить: ' + ASM_PARTS[miss].n.replace(/^(Плата|Датчик|Модуль) /, ''), 'p') + btn('all', 'Выложить всё');
    else if (!on && S) b += btn('auto', '👉 Показать этот провод', 'p');
    if (!miss) { if (on && !net && !busy) b += btn('link', '📶 Подключить к Blynk', 'p'); if (on || !S) b += btn('power', on ? '⏹ Питание' : '⚡ Включить питание', on || won ? '' : 'p'); }
    if (!on && wires.length) b += btn('undo', '↩'); if (sel != null) b += btn('del', '✂️ Снять провод'); if (!miss && !on && mode === 'free') b += btn('probe', '🔎 Прозвонить');
    if (!miss) b += btn('phone', '📱 Пульт', $('bl').classList.contains('on') ? 'on' : ''); if (!won) b += btn(mode === 'guide' ? 'free' : 'guide', mode === 'guide' ? '🧩 Сам' : '📘 По шагам');
    b += AR ? btn('turn', '⟳') + btn('plus', '＋') + btn('minus', '－') : btn('view', '🎥'); if (cfg.close) b += (AR ? btn('shot', '📸') : '') + btn('close', '✕');
    set($('hud'), b); $('temp').style.display = on && !(res && res.dead) ? 'flex' : 'none'; $('tv').textContent = climF(T) + '°';
    $('net').textContent = net === 'real' ? '● мой Blynk' : net ? '● online' : '○ offline'; $('net').className = net ? 'on' : ''; const live = net && res && res.sensor;
    $('v0').textContent = live ? climF(T) + '°' : '--'; $('v1').textContent = net ? (relay ? 'ВКЛ' : 'ВЫКЛ') : '--'; $('v1').className = relay ? 'on' : ''; if (document.activeElement !== $('v2') || !$('v2')._d) $('v2').value = thr; $('v2t').textContent = climF(thr) + '°';
    $('v3').textContent = auto ? 'АВТО' : 'РУЧНОЙ'; $('v3').setAttribute('aria-checked', auto); $('v4').textContent = man ? 'ВКЛ' : 'ВЫКЛ'; $('v4').setAttribute('aria-checked', man); $('lg').textContent = log.slice(-7).join('\n'); screen();
  }
  function reset(m) { while (wires.length) dropWire(0); off(); mode = m; pick = null; probe = won = false; tasks = {}; T = 24; $('ts').value = 24; thr = 26; auto = true; man = false; log = []; tell(); if (m === 'free') ORDER.forEach(k => place(k)); ui(); }
  function spark() { const p = pins['b.VU'].g.position, L = Array.from({ length: 16 }, () => { const s = new THREE.Mesh(new THREE.SphereGeometry(.018, 6, 6), new THREE.MeshBasicMaterial({ color: '#ffb02e' })); s.position.copy(p); s.userData.v = new THREE.Vector3(Math.random() - .5, Math.random() * .9 + .3, Math.random() - .5); world.add(s); return s; }); let t = 0; anim.push(dt => { t += dt; L.forEach(s => { s.userData.v.y -= 2.2 * dt; s.position.addScaledVector(s.userData.v, dt * 1.3); s.scale.setScalar(Math.max(.01, 1 - t)); }); if (t < 1) return true; L.forEach(s => world.remove(s)); return false; }); }

  let arScale = innerHeight > innerWidth ? .6 : 1;
  document.addEventListener('click', ev => {
    const n = ev.target.closest('[data-a]'); if (!n) return; const a = n.dataset.a;
    if (a === 'part') { place(ORDER.find(k => !parts[k])); tell(); ui(); } else if (a === 'all') { ORDER.forEach(k => place(k)); tell(); ui(); }
    else if (a === 'auto') { const i = step(); if (i >= 0) { const g = ASM_GOOD[i]; connect(g[0], g[1]); } } else if (a === 'power') power(); else if (a === 'link') link(); else if (a === 'real') linkReal();
    else if (a === 'undo') { dropWire(wires.length - 1); probe = false; tell(); ui(); } else if (a === 'del') { dropWire(sel); probe = false; ui(); } else if (a === 'probe') { probe = !probe; tell(); ui(); }
    else if (a === 'phone') { $('bl').classList.toggle('on'); ui(); } else if (a === 'free' || a === 'guide') reset(a); else if (a === 'v3') fromApp('V3', !auto); else if (a === 'v4') fromApp('V4', !man);
    else if (a === 'plus' || a === 'minus') { arScale = Math.max(.4, Math.min(2.2, arScale * (a === 'plus' ? 1.15 : 1 / 1.15))); world.scale.setScalar(arScale * .75); } else if (a === 'turn') world.rotation.y += Math.PI / 4; else if (a === 'view') home(); else if (a === 'close') parent.arStop(); else if (a === 'shot') parent.arShot();
  });
  $('ts').oninput = () => { T = +$('ts').value; $('tv').textContent = climF(T) + '°'; screen(); }; $('v2').oninput = () => { $('v2')._d = 1; $('v2t').textContent = climF(+$('v2').value) + '°'; }; $('v2').onchange = () => { $('v2')._d = 0; const v = +$('v2').value; fromApp('V2', v); };

  /* ---------- Нажатие: ближайший вывод или провод на экране ---------- */
  function hit(cx, cy, cam, cv) {
    const r = cv.getBoundingClientRect(), v = new THREE.Vector3(), at = p => { v.copy(p).applyMatrix4(world.matrixWorld).project(cam); return v.z > 1 ? 1e9 : Math.hypot(r.left + (v.x + 1) / 2 * r.width - cx, r.top + (1 - v.y) / 2 * r.height - cy); };
    world.updateMatrixWorld(true); let best = null, bd = 28; Object.entries(pins).forEach(([id, p]) => { const d = at(p.g.position.clone().setY(p.g.position.y + .04)); if (d < bd) { bd = d; best = id; } }); if (best) return tapPin(best);
    if (on) return; let wi = null; bd = 16; wires.forEach((w, i) => w.pts.forEach(p => { const d = at(p); if (d < bd) { bd = d; wi = i; } })); if (wi != null) { sel = sel === wi ? null : wi; pick = null; return ui(); } if (pick || sel != null) { pick = sel = null; ui(); }
  }

  /* ---------- Кадр ---------- */
  let last = 0, home = () => {};
  function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; clock += dt; for (let i = anim.length - 1; i >= 0; i--) if (!anim[i](dt)) anim.splice(i, 1);
    const k = 1.25 + Math.sin(clock * 6) * .3; Object.values(pins).forEach(p => { if (p.hint) p.g.scale.setScalar(k); });
    const run = on && !!res && !res.dead && (relay ? res.fanOn : res.fanOff); if (blades && run) blades.rotation.z -= dt * 16;
    if (parts.f) parts.f.userData.air.forEach(a => { const o = (a.userData.o + clock * .8) % 1; a.position.z = .06 + o * .45; a.material.opacity = run ? (1 - o) * .8 : 0; });
    const live = on && !!res && !res.dead; wires.forEach(w => { const act = live && (/^f|NO|COM/.test(w.a + ' ' + w.b) ? run : true); w.dots.forEach(d => { d.visible = act; if (act) d.position.copy(w.c.getPoint((d.userData.f + clock * .55) % 1)); }); });
  }
  setInterval(poll, 1500);
  window.__asm3d = { state: () => ({ parts: Object.keys(parts), wires: list(), on, net, relay, T, thr, auto, man, tasks, won, spin: on && !!res && (relay ? res.fanOn : res.fanOff) }), at: null };

  const spot = (id, c, el) => { world.updateMatrixWorld(true); const r = el.getBoundingClientRect(), v = pins[id].g.position.clone().setY(pins[id].g.position.y + .04).applyMatrix4(world.matrixWorld).project(c); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; };
  if (AR) {
    const sc = document.querySelector('a-scene'), mk = $('mk'), pill = $('pill');
    window.__asm3d.at = id => spot(id, sc.camera, sc.canvas);
    const go = () => { world.scale.setScalar(arScale * .75); $('root').object3D.add(world); const lp = t => { frame(t); requestAnimationFrame(lp); }; requestAnimationFrame(lp); ui(); };
    if (sc.hasLoaded) go(); else sc.addEventListener('loaded', go);
    pill.textContent = 'Наведите камеру на маркер Hiro'; mk.addEventListener('markerFound', () => { pill.textContent = '✓ Маркер найден'; pill.className = 'ok'; }); mk.addEventListener('markerLost', () => { pill.textContent = 'Маркер потерян: наведите камеру снова'; pill.className = ''; });
    document.addEventListener('pointerup', ev => { if (ev.target.closest('#card,#hud,#bl,#temp') || !mk.object3D.visible || !sc.camera) return; hit(ev.clientX, ev.clientY, sc.camera, sc.canvas); });
    return;
  }
  const cv = $('cv'), ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#dfe7ef'); scene.add(world); scene.add(new THREE.HemisphereLight('#ffffff', '#cfc4ab', .62)); const sun = new THREE.DirectionalLight('#fff4e0', .5); sun.position.set(-1.6, 3.4, 1.8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: .5, far: 8 }); sun.shadow.bias = -.001; sun.shadow.normalBias = .02; scene.add(sun);
  const table = add(scene, new THREE.CircleGeometry(6, 48), mat('#cbd6e0', { roughness: 1 }), 0, -.045, 0); table.rotation.x = -Math.PI / 2;
  const cam = new THREE.PerspectiveCamera(38, 1, .05, 30), o = { a: 0, e: 0, r: 3, x: 0, z: 0 };
  function aim() { cam.position.set(o.x + o.r * Math.cos(o.e) * Math.sin(o.a), o.r * Math.sin(o.e), o.z + o.r * Math.cos(o.e) * Math.cos(o.a)); cam.lookAt(o.x, .05, o.z); }
  home = () => { const t = Math.tan(cam.fov * Math.PI / 360), a = cam.aspect; o.a = tall ? 0 : -.12; o.e = tall ? 1.15 : .98; o.r = Math.max(deskW / (2 * t * a) * 1.24, deskD * Math.sin(o.e) / (2 * t) * (tall ? 1.42 : 1.5)); o.x = 0; o.z = tall ? .06 : .04; aim(); };
  function size() { const w = innerWidth, h = innerHeight; if (!w || !h) return; ren.setSize(w, h, false); const first = !size.ok; cam.aspect = w / h; cam.updateProjectionMatrix(); size.ok = 1; if (first || !size.moved) home(); } size(); addEventListener('resize', size);
  const P = new Map(); let mv = 0, pd = 0;
  cv.addEventListener('pointerdown', ev => { P.set(ev.pointerId, [ev.clientX, ev.clientY]); if (P.size === 1) mv = 0; else { mv = 99; const q = [...P.values()]; pd = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); } try { cv.setPointerCapture(ev.pointerId); } catch (x) {} });
  cv.addEventListener('pointermove', ev => { const p = P.get(ev.pointerId); if (!p) return; const dx = ev.clientX - p[0], dy = ev.clientY - p[1]; p[0] = ev.clientX; p[1] = ev.clientY; mv += Math.abs(dx) + Math.abs(dy); if (mv < 7) return; size.moved = 1;
    if (P.size > 1) { const q = [...P.values()], d = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); if (pd) o.r = Math.max(.8, Math.min(7, o.r * pd / d)); pd = d; const s = o.r * .0008; o.x -= (dx * Math.cos(o.a) + dy * Math.sin(o.a)) * s; o.z -= (dy * Math.cos(o.a) - dx * Math.sin(o.a)) * s; } else { o.a -= dx * .006; o.e = Math.max(.15, Math.min(1.5, o.e + dy * .006)); } aim(); });
  const up = ev => { if (P.delete(ev.pointerId) && ev.type === 'pointerup' && mv < 7) hit(ev.clientX, ev.clientY, cam, cv); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', ev => { ev.preventDefault(); size.moved = 1; o.r = Math.max(.8, Math.min(7, o.r * (1 + Math.sign(ev.deltaY) * .09))); aim(); }, { passive: false });
  let slow = 0, pt = 0;                    // слабый компьютер: убираем тени и лишние пиксели
  window.__asm3d.at = id => spot(id, cam, cv);
  const lp = t => { if (pt && slow < 40) { slow = t - pt > 55 ? slow + 1 : Math.max(0, slow - 1); if (slow === 40) { sun.castShadow = false; ren.setPixelRatio(Math.min(1, devicePixelRatio || 1) * .75); size(); } } pt = t; frame(t); ren.render(scene, cam); requestAnimationFrame(lp); }; requestAnimationFrame(lp); ui();
}

/* Страница симулятора: mode 'view' — 3D без камеры, 'ar' — на маркере Hiro */
function asm3dPage(cfg) {
  const ar = cfg.mode === 'ar', js = v => JSON.stringify(v).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><meta name="referrer" content="no-referrer">
<title>3D-симулятор сборки: климат-контроль и Blynk</title>
<style>
html,body{margin:0;height:100%;overflow:hidden;font:15px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1b2430}*{box-sizing:border-box}
#cv,a-scene{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}button{font:600 14px system-ui,sans-serif;cursor:pointer}
#card{position:fixed;left:10px;top:max(10px,env(safe-area-inset-top));width:min(430px,calc(100% - 20px));max-height:44vh;overflow:auto;background:rgba(255,255,255,.95);padding:10px 14px;border-radius:14px;box-shadow:0 4px 18px rgba(0,0,0,.18);z-index:99990;font-size:14px}
#card p{margin:4px 0 0}#card i{font-style:normal;color:#52627a}#card ul{margin:5px 0 0;padding:0;list-style:none;display:grid;gap:3px}#card .ok{color:#1c7a3d;font-weight:600}.m{padding:7px 10px;border-radius:9px;margin-top:7px!important}.m.warn{background:#fff3d6}.m.bad{background:#fde3e0}.m.ok{background:#e0f5e6}
#bot{position:fixed;left:10px;right:10px;bottom:max(10px,env(safe-area-inset-bottom));z-index:99991;display:grid;gap:8px;pointer-events:none}#bot>*{pointer-events:auto}
#hud{display:flex;flex-wrap:wrap;gap:6px;pointer-events:none}#hud button{pointer-events:auto;min-height:42px;padding:9px 13px;border:0;border-radius:12px;background:rgba(255,255,255,.95);color:#1b2430;box-shadow:0 2px 10px rgba(0,0,0,.2)}#hud .p{background:#2f55c8;color:#fff}#hud .on{outline:3px solid #24c48e}
#temp{display:none;align-items:center;gap:10px;max-width:430px;background:rgba(255,255,255,.95);padding:8px 14px;border-radius:12px;box-shadow:0 2px 10px rgba(0,0,0,.2);font-size:14px}#temp input{flex:1;min-width:0;accent-color:#d9602b}
#bl{display:none;position:fixed;right:10px;top:max(10px,env(safe-area-inset-top));width:250px;max-height:calc(100% - 80px);overflow:auto;background:#131b28;color:#e9eef6;border:4px solid #29364a;border-radius:22px;padding:13px;z-index:99992;font-size:13px;opacity:.985}#bl.on{display:grid;gap:9px}
#bl header{display:flex;justify-content:space-between;align-items:center}#bl header b{font-size:19px;color:#24c48e}#net{color:#98a5b7}#net.on{color:#5fe09a}#v0{font:800 34px system-ui;text-align:center}#bl small{color:#a9b6c8;display:block;text-align:center}
.r{display:flex;justify-content:space-between;align-items:center;gap:8px}.r button{min-width:92px;min-height:36px;border-radius:99px;border:1px solid #42526a;background:#222e40;color:#fff}.r button[aria-checked=true]{background:#2fa866;color:#06180e}#v1{font-weight:800;padding:4px 12px;border-radius:9px;background:#222e40}#v1.on{background:#1d6fe0}#v2{width:100%;accent-color:#24c48e}
#lg{margin:0;padding:8px;background:#0b111b;border-radius:9px;font:11px/1.5 ui-monospace,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;min-height:60px}#bl details{border-top:1px solid #29364a;padding-top:8px}#bl summary{cursor:pointer;font-weight:600}#bl details p{margin:6px 0;color:#b4c0d0}#bl details input{width:100%;margin-top:6px;padding:8px;border-radius:8px;border:1px solid #42526a;background:#0b111b;color:#fff;font-size:16px}#bl details button{width:100%;margin-top:8px;min-height:38px;border:0;border-radius:10px;background:#24c48e;color:#06180e}
#pill{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(max(14px,env(safe-area-inset-bottom)) + 160px);padding:6px 14px;border-radius:99px;background:rgba(15,23,42,.78);color:#fff;font-size:13px;z-index:99980;pointer-events:none;white-space:nowrap}#pill.ok{background:rgba(22,163,74,.9)}
@media(max-width:600px){#card{font-size:13px;padding:9px 12px;max-height:38vh}#hud button{padding:8px 10px;font-size:13px}#bl{top:auto;bottom:calc(max(10px,env(safe-area-inset-bottom)) + 160px);width:min(270px,calc(100% - 20px));max-height:58vh}}
</style>
${ar ? AR_JS.map(u => `<script src="${u}"><\/script>`).join('\n') : '<script src="https://cdn.jsdelivr.net/npm/three@0.137.5/build/three.min.js"><\/script>'}
</head><body>
${ar ? `<a-scene embedded arjs="sourceType:webcam;debugUIEnabled:false;" vr-mode-ui="enabled:false" renderer="logarithmicDepthBuffer:true;precision:medium;">
  <a-marker id="mk" preset="hiro" smooth="true" smoothCount="6"><a-entity id="root"></a-entity></a-marker><a-entity camera></a-entity><a-entity light="type:ambient;color:#fff;intensity:.6"></a-entity><a-entity light="type:directional;color:#fff4e0;intensity:.5" position="-1.6 3.4 1.8"></a-entity>
</a-scene><div id="pill"></div>` : '<canvas id="cv" aria-label="Монтажный стол в 3D"></canvas>'}
<div id="card" role="status"></div>
<div id="bot"><label id="temp">🌡 У датчика <input id="ts" type="range" min="18" max="34" step="0.5" value="24" aria-label="Температура у датчика"><b id="tv"></b></label><div id="hud"></div></div>
<section id="bl" aria-label="Пульт Blynk"><header><b>Blynk</b><span id="net"></span></header>
  <div><div id="v0"></div><small>V0 · температура</small></div><div class="r"><span>V1 · Охлаждение</span><span id="v1"></span></div>
  <label><span class="r"><span>V2 · Порог</span><b id="v2t"></b></span><input id="v2" type="range" min="20" max="35" step="0.5"></label>
  <div class="r"><span>V3 · Режим</span><button id="v3" data-a="v3" role="switch"></button></div><div class="r"><span>V4 · Вентилятор</span><button id="v4" data-a="v4" role="switch"></button></div>
  <pre id="lg" aria-label="Монитор порта"></pre>
  <details><summary>🔗 Подключить мой Blynk</summary><p>Симулятор займёт место платы: будет писать V0 и V1, читать V2–V4 и при старте сбросит V4. Настоящую плату на это время отключите.</p>
    <input id="tok" type="password" autocomplete="off" spellcheck="false" placeholder="Auth Token" aria-label="Auth Token"><input id="host" value="fra1.blynk.cloud" spellcheck="false" aria-label="Сервер Blynk"><button data-a="real">Подключить</button><p>Токен не сохраняется и отправляется только на сервер Blynk.</p></details></section>
<script>
var CFG=${js({ mode: cfg.mode, close: !!cfg.close })};
const ASM_PARTS=${js(ASM_PARTS)},ASM_NAME=${js(ASM_NAME)},ASM_STEPS=${js(ASM_STEPS)},ASM_GOOD=${js(ASM_GOOD)};
const asmName=${asmName.toString()},climF=${climF.toString()};
${asmNet.toString()}
${asmCheck.toString()}
${climDecide.toString()}
(${asm3dRuntime.toString()})(CFG);
<\/script></body></html>`;
}

/* Полноэкранный 3D-режим без камеры; закрывается той же arStop() */
function asm3dOpen() {
  arStop(); arFrame = document.createElement('iframe'); arFrame.title = '3D-симулятор сборки'; arFrame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:99999;background:#dfe7ef';
  arFrame.srcdoc = asm3dPage({ mode: 'view', close: true }); document.body.appendChild(arFrame);
}
WIDGETS.assembly3d = el => {
  el.innerHTML = `<div class="a3"><iframe title="3D-симулятор сборки" loading="lazy"></iframe><div class="row tight a3-b"><button class="btn p" data-a3="full">⛶ На весь экран</button><button class="btn" data-a3="ar">📱 Поставить на стол в AR</button><span class="muted">Крутите стол мышью или пальцем, приближайте колёсиком или щипком.</span></div></div>`;
  el.querySelector('iframe').srcdoc = asm3dPage({ mode: 'view' });
  el.onclick = e => { const b = e.target.closest('[data-a3]'); if (!b) return; if (b.dataset.a3 === 'full') return asm3dOpen(); closeModal(); arSelect('assembly'); go('ar'); };
  return () => { el.onclick = null; el.innerHTML = ''; };
};
window.addEventListener('message', e => { if (e.data && e.data.asm3d === 'win' && [...document.querySelectorAll('iframe')].some(f => f.contentWindow === e.source)) store.set('eh_asm', Object.assign({ fix: {} }, store.get('eh_asm', {}) || {}, { d3: 1 })); });
