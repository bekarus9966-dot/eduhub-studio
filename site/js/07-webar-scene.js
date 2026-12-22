/* EduHub Studio · КОД СЦЕНЫ: выполняется ВНУТРИ iframe / скачанной страницы. */
/* =========================================================
   КОД СЦЕНЫ: выполняется ВНУТРИ iframe / скачанной страницы.
   Функция самодостаточна (не использует переменные сайта) — её исходник
   подставляется в страницу целиком через toString().
   cfg = { model, marker, title, hint, q, color, prim, buttons[], standalone }
   ========================================================= */
function arRuntime(cfg) {
  'use strict';
  var THREE = AFRAME.THREE;
  var root = document.getElementById('root'), card = document.getElementById('card'), hud = document.getElementById('hud'), pill = document.getElementById('pill');
  var st = { paused: false, wire: false, ci: 0, vi: 0, scale: 1, tinted: false };
  var COLORS = ['#e8793a', '#2e86de', '#27ae60', '#8e44ad', '#e84393', '#f1c40f'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* --- Компонент «spin»: плавное вращение вокруг оси (останавливается кнопкой «Пауза») --- */
  AFRAME.registerComponent('spin', {
    schema: { speed: { default: 30 }, axis: { default: 'y' } },
    tick: function (t, dt) {
      if (st.paused || !dt) return;
      var r = THREE.MathUtils.degToRad(this.data.speed * dt / 1000), o = this.el.object3D;
      if (this.data.axis === 'x') o.rotation.x += r; else if (this.data.axis === 'z') o.rotation.z += r; else o.rotation.y += r;
    }
  });
  /* --- Компонент «bond»: цилиндр между двумя точками (связи молекул, рёбра ДНК, оси) --- */
  AFRAME.registerComponent('bond', {
    schema: { a: { type: 'vec3' }, b: { type: 'vec3' }, r: { default: 0.03 }, color: { default: '#cccccc' } },
    init: function () {
      var d = this.data, A = new THREE.Vector3(d.a.x, d.a.y, d.a.z), B = new THREE.Vector3(d.b.x, d.b.y, d.b.z), dir = B.clone().sub(A), len = dir.length();
      var m = new THREE.Mesh(new THREE.CylinderGeometry(d.r, d.r, len, 12), new THREE.MeshStandardMaterial({ color: d.color }));
      m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      this.el.setObject3D('mesh', m);
    },
    remove: function () { this.el.removeObject3D('mesh'); }
  });
  /* --- Компонент «follow»: точка бежит по заранее посчитанной траектории (график функции) --- */
  AFRAME.registerComponent('follow', {
    tick: function (t) { var p = this.el.__pts; if (st.paused || !p) return; var q = p[Math.floor((t / 55) % p.length)]; this.el.object3D.position.set(q[0], q[1], q[2]); }
  });

  /* --- Помощники построения --- */
  var holder = document.createElement('a-entity'); holder.setAttribute('position', '0 0.55 0'); root.appendChild(holder);
  function mk(tag, attrs, parent) { var e = document.createElement(tag); for (var k in attrs) { if (attrs[k] !== '' && attrs[k] != null) e.setAttribute(k, attrs[k]); } (parent || holder).appendChild(e); return e; }
  function clear() { while (holder.firstChild) holder.removeChild(holder.firstChild); holder.setAttribute('scale', '1 1 1'); }
  function p3(x, y, z) { return x.toFixed(3) + ' ' + y.toFixed(3) + ' ' + z.toFixed(3); }
  function bond(a, b, color, r, parent) { return mk('a-entity', { bond: 'a:' + p3(a[0], a[1], a[2]) + '; b:' + p3(b[0], b[1], b[2]) + '; r:' + (r || 0.03) + '; color:' + color }, parent); }
  function rnd(seed) { var x = Math.sin(seed * 999.7) * 10000; return x - Math.floor(x); }

  /* ================= МОДЕЛЬ 1. АТОМ ================= */
  var ATOMS = [{ n: 'Водород', s: 'H', p: 1, nn: 0, sh: [1] }, { n: 'Гелий', s: 'He', p: 2, nn: 2, sh: [2] }, { n: 'Углерод', s: 'C', p: 6, nn: 6, sh: [2, 4] }, { n: 'Кислород', s: 'O', p: 8, nn: 8, sh: [2, 6] }, { n: 'Неон', s: 'Ne', p: 10, nn: 10, sh: [2, 8] }];
  function buildAtom(v) {
    var a = ATOMS[v]; clear(); var A = a.p + a.nn, R = 0.045 * Math.cbrt(A) + 0.02;
    for (var i = 0; i < A; i++) { // нуклоны — случайные точки внутри маленького шара
      var th = 2 * Math.PI * rnd(i + 1), ph = Math.acos(2 * rnd(i + 50) - 1), r = R * Math.cbrt(rnd(i + 100));
      mk('a-sphere', { position: p3(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)), radius: 0.05, color: i < a.p ? '#c0392b' : '#95a5a6', 'class': i < a.p ? 'tint' : '' });
    }
    a.sh.forEach(function (n, s) { // электронные оболочки: кольцо + электроны на орбите
      var rad = 0.36 + s * 0.24, g = mk('a-entity', { rotation: '0 0 ' + (s * 55) });
      mk('a-torus', { radius: rad, 'radius-tubular': 0.004, rotation: '90 0 0', material: 'color:#9aa5b1;opacity:0.6;transparent:true' }, g);
      for (var j = 0; j < n; j++) { var o = mk('a-entity', { rotation: '0 ' + (360 / n * j) + ' 0', spin: 'speed:' + (70 - s * 18) + ';axis:y' }, g); mk('a-sphere', { position: rad + ' 0 0', radius: 0.045, color: '#2e86de' }, o); }
    });
    return { title: a.n + ' (' + a.s + ')', text: 'Z = ' + a.p + ': ' + a.p + ' протонов (красные), ' + a.nn + ' нейтронов (серые) и ' + a.p + ' электронов на оболочках: ' + a.sh.join(' + ') + '.', q: 'Почему электроны не «падают» на ядро? Чем атомы разных элементов отличаются друг от друга?' };
  }

  /* ================= МОДЕЛЬ 2. СОЛНЕЧНАЯ СИСТЕМА ================= */
  var PL = [['Меркурий', 0.04, 0.3, '#b1b1b1', 95], ['Венера', 0.065, 0.44, '#e8c07a', 72], ['Земля', 0.07, 0.6, '#3b82f6', 56], ['Марс', 0.055, 0.75, '#d9552b', 42], ['Юпитер', 0.13, 0.97, '#d9a36b', 24]];
  function buildSolar() {
    clear(); holder.setAttribute('scale', '0.72 0.72 0.72');
    mk('a-sphere', { radius: 0.2, material: 'shader:flat;color:#ffcc33', 'class': 'tint' });
    PL.forEach(function (p, i) {
      mk('a-ring', { 'radius-inner': p[2] - 0.004, 'radius-outer': p[2] + 0.004, rotation: '-90 0 0', material: 'color:#8893a0;opacity:0.5;transparent:true;side:double' });
      var piv = mk('a-entity', { rotation: '0 ' + (i * 70) + ' 0', spin: 'speed:' + p[4] + ';axis:y' }), pl = mk('a-sphere', { position: p[2] + ' 0 0', radius: p[1], color: p[3] }, piv);
      if (i === 2) { var mo = mk('a-entity', { spin: 'speed:180;axis:y' }, pl); mk('a-sphere', { position: '0.13 0 0', radius: 0.022, color: '#d0d0d0' }, mo); }
    });
    return { title: 'Солнечная система', text: 'От Солнца: Меркурий (серый), Венера (жёлтая), Земля (синяя, с Луной), Марс (красный), Юпитер (бежевый). Размеры и расстояния показаны не в масштабе.', q: 'Почему у ближних к Солнцу планет «год» короче? Какая планета самая большая?' };
  }

  /* ================= МОДЕЛЬ 3. ГЕОМЕТРИЧЕСКИЕ ТЕЛА ================= */
  var SOLG = { box: 'primitive:box;width:0.6;height:0.6;depth:0.6', tetrahedron: 'primitive:tetrahedron;radius:0.46', octahedron: 'primitive:octahedron;radius:0.46', dodecahedron: 'primitive:dodecahedron;radius:0.42', icosahedron: 'primitive:icosahedron;radius:0.45',
    cone: 'primitive:cone;radiusBottom:0.35;radiusTop:0;height:0.7', cylinder: 'primitive:cylinder;radius:0.3;height:0.7', sphere: 'primitive:sphere;radius:0.4', torus: 'primitive:torus;radius:0.3;radiusTubular:0.1' };
  var SOL = [['Куб (гексаэдр)', 'box', 6, 12, 8, 'Все грани — квадраты.'], ['Тетраэдр', 'tetrahedron', 4, 6, 4, 'Все грани — правильные треугольники.'], ['Октаэдр', 'octahedron', 8, 12, 6, 'Двойственный кубу.'], ['Додекаэдр', 'dodecahedron', 12, 30, 20, 'Грани — правильные пятиугольники.'], ['Икосаэдр', 'icosahedron', 20, 30, 12, 'Грани — правильные треугольники.'],
    ['Конус', 'cone', 0, 0, 0, 'Основание-круг и боковая поверхность; одна вершина.'], ['Цилиндр', 'cylinder', 0, 0, 0, 'Два круглых основания и боковая поверхность.'], ['Шар (сфера)', 'sphere', 0, 0, 0, 'Все точки поверхности равноудалены от центра.'], ['Тор', 'torus', 0, 0, 0, 'Поверхность «бублика»; эйлерова характеристика равна 0.']];
  function buildSolids(v) {
    var s = SOL[v]; clear();
    mk('a-entity', { geometry: SOLG[s[1]], material: 'color:#e8793a;metalness:0.1;roughness:0.55', 'class': 'tint', spin: 'speed:22;axis:y' });
    if (s[2]) return { title: s[0], text: 'Граней F = ' + s[2] + ', рёбер E = ' + s[3] + ', вершин V = ' + s[4] + '. Проверка: V − E + F = ' + s[4] + ' − ' + s[3] + ' + ' + s[2] + ' = ' + (s[4] - s[3] + s[2]) + ' (формула Эйлера). ' + s[5], q: 'Посчитайте грани, рёбра и вершины сами. Сходится ли формула Эйлера?' };
    return { title: s[0], text: s[5] + ' Это не многогранник.', q: 'Чем это тело отличается от многогранников? Из каких поверхностей оно состоит?' };
  }

  /* ================= МОДЕЛЬ 4. ГЛОБУС ================= */
  var EARTH = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r150/examples/textures/planets/earth_atmos_2048.jpg', earthOk = null;
  (function () { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { earthOk = true; if (cfg.model === 'globe') render(); }; im.onerror = function () { earthOk = false; }; im.src = EARTH; })();
  var GL = [['Земля', 'Земля вращается вокруг оси с запада на восток; наклон оси ≈ 23,4° вызывает смену времён года.', 'Почему на экваторе тепло, а у полюсов холодно?'], ['Параллели и меридианы', 'Параллели — окружности, параллельные экватору; меридианы идут от полюса к полюсу. Вместе они задают географические координаты: широту и долготу.', 'Найдите Казахстан. Какая широта (≈ 44,8° с. ш.) и долгота (≈ 65,5° в. д.) у Кызылорды?'], ['Ось и экватор', 'Ось — воображаемая линия через полюса (красная). Экватор (жёлтый) — параллель 0°, он делит Землю на Северное и Южное полушария.', 'Сколько градусов от экватора до полюса?']];
  function buildGlobe(v) {
    clear(); var tilt = mk('a-entity', { rotation: '0 0 23.4' }), sp = mk('a-entity', { spin: 'speed:18;axis:y' }, tilt);
    mk('a-sphere', { radius: 0.42, 'segments-width': 48, 'segments-height': 32, material: earthOk ? 'src:' + EARTH + ';roughness:0.9' : 'color:#2e86de', 'class': earthOk ? '' : 'tint' }, sp);
    if (v >= 1) mk('a-sphere', { radius: 0.426, 'segments-width': 24, 'segments-height': 12, material: 'wireframe:true;color:#ffffff;opacity:0.55;transparent:true', 'class': 'tint' }, sp);
    if (v >= 2) { bond([0, -0.68, 0], [0, 0.68, 0], '#e74c3c', 0.012, sp); mk('a-torus', { radius: 0.43, 'radius-tubular': 0.008, rotation: '90 0 0', material: 'color:#f1c40f' }, sp); }
    return { title: GL[v][0], text: GL[v][1], q: GL[v][2] };
  }

  /* ================= МОДЕЛЬ 5. МОЛЕКУЛЫ ================= */
  var EL = { H: ['#f4f4f4', 0.1], C: ['#3d3d3d', 0.15], O: ['#e74c3c', 0.17], N: ['#3b6fe0', 0.16] }, T = 0.42 / Math.sqrt(3);
  var MOL = [
    { n: 'Вода H₂O', a: [['O', 0, 0, 0], ['H', 0.277, -0.214, 0], ['H', -0.277, -0.214, 0]], b: [[0, 1], [0, 2]], t: 'Угол H–O–H ≈ 104,5°. Две неподелённые электронные пары отталкивают связи, поэтому молекула угловая и полярная — отсюда уникальные свойства воды.', q: 'Почему молекула воды угловая, а не линейная?' },
    { n: 'Углекислый газ CO₂', a: [['C', 0, 0, 0], ['O', 0.4, 0, 0], ['O', -0.4, 0, 0]], b: [[0, 1], [0, 2]], t: 'Угол O=C=O = 180°: молекула линейная, две двойные связи. Дипольные моменты связей компенсируют друг друга — молекула неполярна.', q: 'Почему CO₂ линейная, хотя вода — угловая?' },
    { n: 'Метан CH₄', a: [['C', 0, 0, 0], ['H', T, T, T], ['H', T, -T, -T], ['H', -T, T, -T], ['H', -T, -T, T]], b: [[0, 1], [0, 2], [0, 3], [0, 4]], t: 'Тетраэдр: угол H–C–H ≈ 109,5°. Четыре связи максимально удалены друг от друга.', q: 'Почему четыре связи расположены именно под углом 109,5°?' },
    { n: 'Аммиак NH₃', a: [['N', 0, 0.1, 0], ['H', 0.3, -0.1, 0], ['H', -0.15, -0.1, 0.26], ['H', -0.15, -0.1, -0.26]], b: [[0, 1], [0, 2], [0, 3]], t: 'Тригональная пирамида: угол H–N–H ≈ 107°. У азота есть одна неподелённая электронная пара.', q: 'Чем форма аммиака отличается от метана?' }];
  function buildMol(v) {
    var m = MOL[v]; clear(); var g = mk('a-entity', { spin: 'speed:24;axis:y' });
    m.b.forEach(function (x) { var A = m.a[x[0]], B = m.a[x[1]]; bond([A[1], A[2], A[3]], [B[1], B[2], B[3]], '#b8c0c8', 0.028, g); });
    m.a.forEach(function (a, i) { mk('a-sphere', { position: p3(a[1], a[2], a[3]), radius: EL[a[0]][1], color: EL[a[0]][0], 'class': i === 0 ? 'tint' : '' }, g); });
    return { title: m.n, text: m.t + ' Цвета: H — белый, C — тёмно-серый, N — синий, O — красный.', q: m.q };
  }

  /* ================= МОДЕЛЬ 6. ДНК ================= */
  function buildDNA() {
    clear(); var g = mk('a-entity', { spin: 'speed:20;axis:y', position: '0 -0.48 0' }), seq = 'ATGCCGTAGCTAATCG', CC = { A: '#e67e22', T: '#27ae60', G: '#2e86de', C: '#9b59b6' }, CM = { A: 'T', T: 'A', G: 'C', C: 'G' }, prev1 = null, prev2 = null;
    for (var i = 0; i < 16; i++) {
      var a = i * 36 * Math.PI / 180, y = i * 0.062, R = 0.22, P1 = [R * Math.cos(a), y, R * Math.sin(a)], P2 = [-P1[0], y, -P1[2]], M = [0, y, 0], b1 = seq[i], b2 = CM[b1];
      bond(P1, M, CC[b1], 0.02, g); bond(M, P2, CC[b2], 0.02, g);
      mk('a-sphere', { position: p3(P1[0], P1[1], P1[2]), radius: 0.04, color: '#d0d7de', 'class': 'tint' }, g); mk('a-sphere', { position: p3(P2[0], P2[1], P2[2]), radius: 0.04, color: '#d0d7de', 'class': 'tint' }, g);
      if (prev1) { bond(prev1, P1, '#cfd8dc', 0.012, g); bond(prev2, P2, '#cfd8dc', 0.012, g); } prev1 = P1; prev2 = P2;
    }
    return { title: 'Двойная спираль ДНК', text: 'Две антипараллельные цепи; основания спариваются комплементарно: A–T (оранжевый–зелёный, 2 водородные связи) и G–C (синий–фиолетовый, 3 связи). Один виток ≈ 10 пар; здесь 16 пар (≈ 1,6 витка).', q: 'Если одна цепь …ATGC…, какой будет комплементарная?' };
  }

  /* ================= МОДЕЛЬ 7. ГРАФИК ФУНКЦИИ ================= */
  var FUN = [['y = sin x', Math.sin, Math.PI, 'Периодическая (период 2π), нечётная, значения от −1 до 1. Нули в точках kπ.'], ['y = x²', function (x) { return x * x; }, 1, 'Парабола: чётная функция, ветви вверх, вершина в начале координат.'], ['y = |x|', Math.abs, 1, 'Модуль: чётная функция, график — «галочка» с вершиной в нуле.'], ['y = cos x', Math.cos, Math.PI, 'Чётная, период 2π; график sin x, сдвинутый на π/2 влево.'], ['y = x³', function (x) { return x * x * x; }, 1, 'Кубическая парабола: нечётная, возрастающая, проходит через начало координат.']];
  function buildGraph(v) {
    var f = FUN[v]; clear();
    bond([-0.8, 0, 0], [0.8, 0, 0], '#e74c3c', 0.008); bond([0, -0.6, 0], [0, 0.6, 0], '#27ae60', 0.008);
    mk('a-cone', { position: '0.82 0 0', rotation: '0 0 -90', 'radius-bottom': 0.03, 'radius-top': 0, height: 0.09, color: '#e74c3c' }); mk('a-cone', { position: '0 0.62 0', 'radius-bottom': 0.03, 'radius-top': 0, height: 0.09, color: '#27ae60' });
    var pts = []; for (var i = 0; i <= 60; i++) { var x = -f[2] + 2 * f[2] * i / 60, X = x / f[2] * 0.7, Y = f[1](x) * 0.45; pts.push([X, Y, 0]); if (i % 2 === 0) mk('a-sphere', { position: p3(X, Y, 0), radius: 0.014, color: '#e8793a', 'class': 'tint' }); }
    var tr = mk('a-sphere', { radius: 0.035, color: '#c0392b', follow: '' }); tr.__pts = pts;
    return { title: f[0], text: f[3] + ' Красная ось — x, зелёная — y; красная точка бежит по графику.', q: 'Является ли функция чётной или нечётной? В каких точках график пересекает оси?' };
  }

  /* ================= «Свой примитив» (для генератора) ================= */
  function buildCustom() {
    clear(); var pr = cfg.prim || 'sphere';
    mk('a-entity', { geometry: SOLG[pr] || SOLG.sphere, material: 'color:' + (cfg.color || '#e8793a') + ';metalness:0.1;roughness:0.55', 'class': 'tint', spin: 'speed:25;axis:y' });
    return { title: cfg.title || 'Учебный объект', text: cfg.hint || '', q: cfg.q || '' };
  }

  var MODELS = { atom: { n: ATOMS.length, build: buildAtom, label: 'Следующий элемент' }, solar: { n: 1, build: buildSolar }, solids: { n: SOL.length, build: buildSolids, label: 'Следующее тело' }, globe: { n: 3, build: buildGlobe, label: 'Следующий режим' },
    molecule: { n: MOL.length, build: buildMol, label: 'Следующая молекула' }, dna: { n: 1, build: buildDNA }, graph: { n: FUN.length, build: buildGraph, label: 'Следующая функция' }, custom: { n: 1, build: buildCustom } };
  var M = MODELS[cfg.model] || MODELS.atom, info = null;

  /* --- Кнопки HUD, подсказка, цвета --- */
  function tint() { var c = COLORS[st.ci]; root.querySelectorAll('.tint').forEach(function (e) { e.setAttribute('material', 'color', c); }); }
  function wire() { root.object3D.traverse(function (o) { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { m.wireframe = st.wire; }); } }); }
  function showCard(open) {
    var note = (cfg.hint && cfg.model !== 'custom') ? '<p class="note">📝 ' + esc(cfg.hint) + '</p>' : '';
    card.innerHTML = '<b>' + esc((cfg.title && cfg.model !== 'custom') ? cfg.title : info.title) + '</b><p>' + esc(info.text) + '</p>' + note + (info.q || cfg.q ? '<p class="q">❓ ' + esc(cfg.q || info.q) + '</p>' : '');
    if (open !== undefined) card.style.display = open ? 'block' : 'none';
  }
  function render() { info = M.build(st.vi); showCard(); setTimeout(function () { if (st.tinted) tint(); if (st.wire) wire(); }, 120); }
  var BTN = { color: ['🎨 Цвет', function () { st.ci = (st.ci + 1) % COLORS.length; st.tinted = true; tint(); }], wire: ['▦ Каркас', function () { st.wire = !st.wire; wire(); }],
    pause: ['⏸ Пауза', function (b) { st.paused = !st.paused; b.textContent = st.paused ? '▶ Пуск' : '⏸ Пауза'; }],
    plus: ['＋', function () { st.scale = Math.min(2, st.scale * 1.15); root.setAttribute('scale', st.scale + ' ' + st.scale + ' ' + st.scale); }], minus: ['－', function () { st.scale = Math.max(0.5, st.scale / 1.15); root.setAttribute('scale', st.scale + ' ' + st.scale + ' ' + st.scale); }],
    variant: [M.label || '', function () { st.vi = (st.vi + 1) % M.n; render(); card.style.display = 'block'; }], hint: ['💡 Подсказка', function () { card.style.display = card.style.display === 'block' ? 'none' : 'block'; }] };
  function addBtn(id, fn) { var b = document.createElement('button'); b.textContent = BTN[id][0]; b.onclick = function () { (fn || BTN[id][1])(b); }; hud.appendChild(b); return b; }
  var want = cfg.buttons || ['color', 'wire', 'pause', 'scale', 'hint'];
  if (!cfg.standalone) { var cb = document.createElement('button'); cb.textContent = '✕ Закрыть'; cb.onclick = function () { parent.arStop(); }; hud.appendChild(cb); }
  if (M.n > 1) addBtn('variant');
  ['color', 'wire', 'pause'].forEach(function (k) { if (want.indexOf(k) >= 0) addBtn(k); });
  if (want.indexOf('scale') >= 0) { addBtn('plus'); addBtn('minus'); }
  if (want.indexOf('hint') >= 0) addBtn('hint');
  if (!cfg.standalone) { var sb = document.createElement('button'); sb.textContent = '📸'; sb.onclick = function () { parent.arShot(); }; hud.appendChild(sb); }

  /* --- Индикатор «маркер найден / не найден» --- */
  var mk0 = document.getElementById('mk'); pill.textContent = 'Наведите камеру на маркер Hiro';
  mk0.addEventListener('markerFound', function () { pill.textContent = '✓ Маркер найден'; pill.className = 'ok'; if (!card.dataset.shown) { card.dataset.shown = 1; card.style.display = 'block'; } });
  mk0.addEventListener('markerLost', function () { pill.textContent = 'Маркер потерян — наведите камеру снова'; pill.className = ''; });

  render(); /* строим выбранную модель */
}

/* ---- Страница для iframe / скачивания ---- */
function arPage(cfg) {
  if (cfg.model === 'assembly') return asm3dPage({ mode: 'ar', close: !cfg.standalone });   // сборка схемы — отдельная сцена (19h)
  const js = JSON.stringify(cfg, null, 2).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>WebAR — ${esc(cfg.title || (AR_MODELS.find(m => m.id === cfg.model) || {}).name || 'учебная сцена')}</title>
<style>
html,body{margin:0;overflow:hidden;height:100%;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a-scene{width:100%;height:100%}
#hud{position:fixed;left:10px;right:10px;bottom:max(14px,env(safe-area-inset-bottom));display:flex;gap:6px;flex-wrap:wrap;z-index:99999}
#hud button{font:600 15px system-ui,sans-serif;padding:10px 14px;min-height:44px;border:0;border-radius:12px;background:rgba(255,255,255,.93);color:#1b2430;box-shadow:0 2px 10px rgba(0,0,0,.3)}
#card{display:none;position:fixed;left:10px;right:10px;top:max(10px,env(safe-area-inset-top));max-height:42vh;overflow:auto;background:rgba(255,255,255,.96);color:#1b2430;padding:12px 14px;border-radius:14px;font-size:14px;line-height:1.45;z-index:99999;box-shadow:0 4px 18px rgba(0,0,0,.35)}
#card p{margin:6px 0 0}#card .q{font-weight:600;color:#1d4ed8}#card .note{color:#475569}
#pill{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(max(14px,env(safe-area-inset-bottom)) + 62px);padding:6px 14px;border-radius:99px;background:rgba(15,23,42,.78);color:#fff;font-size:13px;z-index:99998;pointer-events:none}
#pill.ok{background:rgba(22,163,74,.9)}
</style>
<!-- Библиотеки A-Frame и AR.js подключены по HTTPS, чтобы не было блокировок Mixed Content -->
<script src="${AR_JS[0]}"><\/script>
<script src="${AR_JS[1]}"><\/script>
</head><body>
<a-scene embedded arjs="sourceType:webcam;debugUIEnabled:false;" vr-mode-ui="enabled:false" renderer="logarithmicDepthBuffer:true;precision:medium;">
  <!-- МАРКЕР: preset="hiro" — стандартный маркер Hiro. Для своего маркера замените на:
       <a-marker id="mk" type="pattern" url="ваш-маркер.patt"> -->
  <a-marker id="mk" preset="hiro">
    <!-- СЮДА строится 3D-модель (см. код ниже: функции build…). Масштаб и положение — в атрибутах holder -->
    <a-entity id="root"></a-entity>
  </a-marker>
  <a-entity camera></a-entity>
</a-scene>
<div id="pill"></div><div id="card"></div><div id="hud"></div>
<script>
// ==================== НАСТРОЙКИ СЦЕНЫ (меняйте здесь) ====================
// model   — какая модель показывается: atom, solar, solids, globe, molecule, dna, graph, custom
// title   — заголовок учебной подсказки (пусто = стандартный)
// hint    — ТЕКСТ УЧЕБНОЙ ПОДСКАЗКИ (для model:"custom" — основной текст; для остальных — заметка преподавателя)
// q       — вопрос или задание для обучающегося
// prim    — 3D-примитив для model:"custom": sphere, box, cone, cylinder, torus, dodecahedron
// color   — цвет примитива (HEX)
// buttons — какие кнопки управления показывать: color, wire, pause, scale, hint
var CFG = ${js};

// ==================== КОД СЦЕНЫ (менять не обязательно) ====================
// Каждая модель — функция build…: чтобы ЗАМЕНИТЬ МОДЕЛЬ, измените её содержимое
// или подключите свою glTF-модель: mk('a-entity', {'gltf-model': 'model.glb', scale: '0.5 0.5 0.5'}).
// Логика кнопок описана в объекте BTN (там можно изменить действие каждой кнопки).
(${arRuntime.toString()})(CFG);
<\/script>
</body></html>`;
}
