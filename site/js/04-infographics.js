/* EduHub Studio · 4. МОДУЛЬ «ИНФОГРАФИКА-СТУДИЯ» (шаблоны и редактор из ИнфоУрока) */
/* =========================================================
   4. МОДУЛЬ «ИНФОГРАФИКА-СТУДИЯ» (шаблоны и редактор из ИнфоУрока)
   Правки текста — прямо на листе (contenteditable); данные шаблона — обычный JSON.
   ========================================================= */
const INFS = { cat: 'all', q: '', sel: null };
const PALS = INF.pals, FONTS = INF.fonts, FMTS = INF.fmts, PRESETS = INF.presets;

/* ---------- Цветовые помощники: смешиваем цвета в JS, чтобы PNG/печать работали везде ---------- */
const h2r = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); };
const mix = (a, b, p) => { const A = h2r(a), B = h2r(b); return '#' + A.map((v, i) => Math.round(v * p / 100 + B[i] * (100 - p) / 100).toString(16).padStart(2, '0')).join(''); };
const rgba = (h, a) => { const c = h2r(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
const G = (o, p) => String(p).split('.').reduce((a, k) => a == null ? a : a[k], o);
const SETP = (o, p, v) => { const k = String(p).split('.'), last = k.pop(); k.reduce((a, x) => a[x], o)[last] = v; };

function paperStyle(w, noRatio) {
  const p = PALS[w.pal] || PALS[0], f = FONTS[w.font] || FONTS[0], fm = FMTS[w.fmt] || FMTS.p, a = p.a, b = p.b;
  return esc(`--ac:${a};--ac2:${b};--soft:${mix(a, '#ffffff', 14)};--soft2:${mix(b, '#ffffff', 16)};--bd:${mix(a, '#ffffff', 40)};--bd2:${mix(b, '#ffffff', 45)};--dk:${mix(a, '#000000', 65)};--dk2:${mix(b, '#000000', 65)};font-family:${f.v};max-width:${fm.w}px${noRatio ? '' : ';aspect-ratio:' + fm.r}`);
}

/* Рисует лист инфографики. ed=true — редактируемый режим (с кнопками удаления), false — только просмотр */
function infPaperHTML(w, ed) {
  const d = w.data, p = PALS[w.pal] || PALS[0], ac = p.a, ac2 = p.b;
  const E = path => `<span class="ed"${ed ? ' contenteditable="true" spellcheck="false"' : ''} data-p="${path}">${esc(G(d, path))}</span>`;
  const X = (path, sty) => ed ? `<button class="x" data-del="${path}" style="${sty || ''}" title="Удалить">×</button>` : '';
  const XS = (path, sty) => ed ? `<button class="x" data-delsub="${path}" style="${sty || 'top:0;right:0'};width:16px;height:16px;line-height:16px;font-size:11px">×</button>` : '';
  const AS = (path, sty) => ed ? `<button class="x" data-addsub="${path}" style="top:-8px;left:-8px;right:auto;background:var(--ac);${sty || ''}" title="Добавить пункт">＋</button>` : '';
  const sm = 'font-size:.78rem;color:#475569';
  let body = '';
  switch (w.type) {
    case 'compare': {
      const side = (arr, tk, bg, bd, dk, mark) => `<div class="box" style="background:var(${bg});border-color:var(${bd})"><div style="font-weight:700;margin-bottom:12px;color:var(${dk})">${E(tk)}</div><ul class="lst">${d[arr].map((s, i) => `<li class="dx">${X(arr + '.' + i, 'top:0;right:0')}<b style="color:var(${dk})">${mark}</b>${E(arr + '.' + i)}</li>`).join('')}</ul></div>`;
      body = `<div class="cmp">${side('left', 'leftTitle', '--soft', '--bd', '--dk', '✓')}${side('right', 'rightTitle', '--soft2', '--bd2', '--dk2', '✕')}</div>`; break;
    }
    case 'timeline':
      body = `<div class="tl">${d.items.map((it, i) => `<div class="dx">${X('items.' + i, 'top:0;right:0')}<span class="dot"></span><div style="font-size:.9rem;font-weight:700;color:var(--dk)">${E(`items.${i}.date`)}</div><div style="font-weight:600">${E(`items.${i}.title`)}</div><div style="font-size:.9rem;color:#64748b">${E(`items.${i}.text`)}</div></div>`).join('')}</div>`; break;
    case 'pyramid': {
      const n = d.levels.length;
      body = `<div style="max-width:560px;margin:0 auto">${d.levels.map((lv, i) => { const t = 9 + 41 * i / n, b = 9 + 41 * (i + 1) / n; return `<div style="height:56px;display:flex;align-items:center;justify-content:center;text-align:center;font-weight:600;font-size:.9rem;margin-bottom:2px;padding:0 8px;color:#1e293b;background:${mix(ac, '#ffffff', 100 - (i / Math.max(n - 1, 1)) * 55)};clip-path:polygon(${50 - t}% 0,${50 + t}% 0,${50 + b}% 100%,${50 - b}% 100%)">${E('levels.' + i)}</div>`; }).join('')}</div>`; break;
    }
    case 'process':
      body = `<div class="steps">${d.steps.map((s, i) => `<div class="step dx" style="background:var(--soft);border-color:var(--bd)">${X('steps.' + i)}<span class="n">${i + 1}</span>${i < d.steps.length - 1 ? '<span class="ar" style="color:var(--dk)">›</span>' : ''}<div style="font-weight:600">${E(`steps.${i}.title`)}</div><div style="margin-top:4px;font-size:.88rem;color:#475569">${E(`steps.${i}.text`)}</div></div>`).join('')}</div>`; break;
    case 'cycle': {
      const n = d.steps.length;
      body = `<div style="position:relative;width:100%;max-width:520px;min-width:320px;aspect-ratio:1;margin:0 auto"><svg viewBox="0 0 100 100" style="position:absolute;inset:0;width:100%;height:100%"><circle cx="50" cy="50" r="36" fill="none" stroke="${ac}" stroke-opacity=".5" stroke-width="1.2" stroke-dasharray="3 2"/></svg>
      <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center"><div style="width:28%;aspect-ratio:1;border-radius:50%;background:var(--soft);display:flex;align-items:center;justify-content:center;text-align:center;font-weight:700;font-size:.85rem;padding:8px;color:var(--dk)">${E('center')}</div></div>
      ${d.steps.map((s, i) => { const a = 2 * Math.PI * i / n - Math.PI / 2; return `<div class="dx" style="position:absolute;width:30%;transform:translate(-50%,-50%);text-align:center;left:${50 + 36 * Math.cos(a)}%;top:${50 + 36 * Math.sin(a)}%">${X('steps.' + i, 'top:0;right:0')}<span style="margin:0 auto 4px;width:28px;height:28px;border-radius:50%;background:var(--ac);color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center">${i + 1}</span><div style="font-size:.82rem;font-weight:600;line-height:1.2">${E(`steps.${i}.title`)}</div><div style="font-size:.72rem;color:#64748b;line-height:1.2">${E(`steps.${i}.text`)}</div></div>`; }).join('')}</div>`; break;
    }
    case 'stats':
      body = `<div class="cards">${d.cards.map((c, i) => `<div class="scard dx" style="background:var(--soft)">${X('cards.' + i)}<div class="v" style="color:var(--dk)">${E(`cards.${i}.value`)}</div><div style="margin-top:4px;font-size:.9rem;color:#475569">${E(`cards.${i}.label`)}</div></div>`).join('')}</div>`; break;
    case 'donut':
      body = `<div style="display:grid;gap:24px;grid-template-columns:repeat(auto-fit,minmax(130px,1fr))">${d.items.map((it, i) => { const v = Math.min(Math.max(parseFloat(it.value) || 0, 0), 100); return `<div class="dx" style="text-align:center">${X('items.' + i, 'top:0;right:8px')}<div style="position:relative;width:112px;height:112px;margin:0 auto"><svg viewBox="0 0 100 100" style="width:100%;height:100%;transform:rotate(-90deg)"><circle cx="50" cy="50" r="40" fill="none" stroke="#e8e8f0" stroke-width="12"/><circle cx="50" cy="50" r="40" fill="none" stroke="${ac}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${v * 2.513} 251.3"/></svg><div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:1.25rem;font-weight:700">${E(`items.${i}.value`)}%</div></div><div style="margin-top:8px;font-size:.9rem;color:#475569">${E(`items.${i}.label`)}</div></div>`; }).join('')}</div>`; break;
    case 'matrix': {
      const hd = (col, row, txt, vert) => `<div class="hd" style="grid-column:${col};grid-row:${row};background:var(--soft);color:var(--dk);${vert ? 'writing-mode:vertical-rl;transform:rotate(180deg)' : ''}">${E(txt)}</div>`;
      body = `<div class="mx">${hd(2, 1, 'colA')}${hd(3, 1, 'colB')}${hd(1, 2, 'rowA', 1)}${hd(1, 3, 'rowB', 1)}${d.quads.map((q, qi) => { const c = (qi === 0 || qi === 3) ? ac : ac2; return `<div class="q dx" style="grid-column:${qi % 2 + 2};grid-row:${Math.floor(qi / 2) + 2};background:${mix(c, '#ffffff', 16)};border-color:${mix(c, '#ffffff', 45)}">${AS(`quads.${qi}.items`)}<div style="font-weight:700">${E(`quads.${qi}.title`)}</div><ul class="lst" style="margin-top:8px;gap:4px">${q.items.map((t, ti) => `<li class="dx"><span>•</span>${E(`quads.${qi}.items.${ti}`)}${XS(`quads.${qi}.items.${ti}`)}</li>`).join('')}</ul></div>`; }).join('')}</div>`; break;
    }
    case 'mindmap': {
      const br = (b, i, right) => { const c = right ? ac2 : ac;
        return `<div class="dx" style="border-radius:14px;border:1px solid ${mix(c, '#ffffff', 45)};background:${mix(c, '#ffffff', right ? 16 : 14)};padding:10px;text-align:${right ? 'left' : 'right'}"><span style="position:absolute;top:50%;${right ? 'left' : 'right'}:-80px;width:80px;height:2px;background:${c};opacity:.6"></span>${X('branches.' + i)}${AS(`branches.${i}.items`, 'background:' + c)}<div style="font-weight:700;font-size:.9rem;color:${mix(c, '#000000', 65)}">${E(`branches.${i}.title`)}</div><ul class="lst" style="margin-top:4px;gap:2px;${sm}">${b.items.map((t, ti) => `<li class="dx" style="padding:0">${E(`branches.${i}.items.${ti}`)}${XS(`branches.${i}.items.${ti}`, right ? 'top:0;right:0' : 'top:0;left:-6px;right:auto')}</li>`).join('')}</ul></div>`; };
      const col = right => `<div style="display:flex;flex-direction:column;justify-content:center;gap:16px">${d.branches.map((b, i) => (i % 2 === (right ? 1 : 0)) ? br(b, i, right) : '').join('')}</div>`;
      body = `<div style="overflow-x:auto;padding:12px 8px"><div style="display:grid;align-items:stretch;column-gap:24px;min-width:560px;grid-template-columns:1fr 112px 1fr">${col(false)}<div style="position:relative;display:flex;align-items:center;justify-content:center"><div style="position:absolute;top:0;bottom:0;left:50%;width:2px;background:var(--ac);opacity:.35"></div><div style="position:relative;z-index:1;width:112px;height:112px;border-radius:50%;display:flex;align-items:center;justify-content:center;text-align:center;padding:8px;font-weight:700;font-size:.9rem;color:#0f172a;background:${mix(ac, '#ffffff', 80)}">${E('center')}</div></div>${col(true)}</div></div>`; break;
    }
    case 'venn': {
      const three = d.sets.length === 3, cols = [ac, ac2, mix(ac, ac2, 50)];
      const g = three ? [[0, 0], [38, 0], [19, 33]] : [[0, 0], [38, 0]], tg = three ? [[5, 24, 30], [65, 24, 30], [33, 80, 34]] : [[3, 50, 32], [65, 50, 32]];
      const small = 'text-align:center;font-size:.72rem;line-height:1.2;position:absolute;';
      body = `<div style="position:relative;width:100%;margin:0 auto;max-width:${three ? 520 : 620}px;aspect-ratio:${three ? '1/1' : '8/5'}">
      ${d.sets.map((s, i) => `<div style="position:absolute;border-radius:50%;aspect-ratio:1;left:${g[i][0]}%;top:${g[i][1]}%;width:62%;background:${rgba(cols[i], .38)};border:2px solid ${cols[i]}"></div>`).join('')}
      ${d.sets.map((s, i) => `<div class="dx" style="${small}left:${tg[i][0]}%;top:${tg[i][1]}%;width:${tg[i][2]}%;transform:translateY(-50%)">${AS(`sets.${i}.items`, 'left:calc(50% - 10px);top:-12px')}<div style="font-weight:700;font-size:.85rem">${E(`sets.${i}.name`)}</div><ul class="lst" style="gap:2px;margin-top:2px">${s.items.map((t, ti) => `<li class="dx" style="padding:0;justify-content:center">${E(`sets.${i}.items.${ti}`)}${XS(`sets.${i}.items.${ti}`, 'top:-4px;right:-10px')}</li>`).join('')}</ul></div>`).join('')}
      <div class="dx" style="${small}left:39%;top:${three ? 46 : 50}%;width:22%;transform:translateY(-50%)">${AS('common', 'left:calc(50% - 10px);top:-12px')}<div style="font-weight:700;font-size:.85rem;color:var(--dk)">${E('commonTitle')}</div><ul class="lst" style="gap:2px;margin-top:2px">${d.common.map((t, ti) => `<li class="dx" style="padding:0;justify-content:center">${E('common.' + ti)}${XS('common.' + ti, 'top:-4px;right:-10px')}</li>`).join('')}</ul></div></div>`; break;
    }
    case 'rubric': {
      const n = d.levels.length;
      body = `<div style="overflow-x:auto"><table class="rub" style="min-width:${150 + n * 130}px"><thead><tr><th style="text-align:left;color:var(--dk)">Критерии</th>${d.levels.map((l, i) => `<th class="dx" style="background:${mix(ac, '#ffffff', 88 - (i / Math.max(n - 1, 1)) * 66)};color:#1e293b">${ed ? `<button class="x" data-dellevel="${i}" title="Удалить уровень">×</button>` : ''}${E('levels.' + i)}${d.showPts ? `<div style="font-size:.75rem;font-weight:400;opacity:.8">${E('points.' + i)}</div>` : ''}</th>`).join('')}</tr></thead>
      <tbody>${d.rows.map((r, ri) => `<tr><td style="background:var(--soft);font-weight:600;padding-right:24px">${X('rows.' + ri, 'top:4px;right:4px')}${E(`rows.${ri}.name`)}</td>${r.cells.map((c, ci) => `<td>${E(`rows.${ri}.cells.${ci}`)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; break;
    }
  }
  return `<div class="paper" ${ed ? 'id="paper"' : ''} style="${paperStyle(w, !ed)}"><h2 class="ptitle">${E('title')}</h2><div class="rule"></div>${body}</div>`;
}

/* ---------- Галерея шаблонов и «Мои работы» ---------- */
function infFiltered() {
  const s = INFS.q.trim().toLowerCase();
  const src = INFS.cat === 'mine' ? S.works : INF.tpls.filter(t => INFS.cat === 'all' || t.cat === INFS.cat);
  return src.filter(t => !s || ((t.tname || '') + ' ' + (t.name || '') + ' ' + (t.desc || '') + ' ' + t.data.title).toLowerCase().includes(s));
}
function infGallery() {
  const l = infFiltered(), catName = id => (INF.cats.find(c => c.id === id) || {}).name;
  return `<div class="page-head"><div><div class="eyebrow">Модуль 2</div><h1>Шаблоны инфографики для урока</h1><p>Выберите шаблон, измените текст прямо на макете и сохраните в PNG, PDF, «Мои работы» или каталог ЦОР.</p></div></div>
  <input id="infQ" type="search" placeholder="Поиск шаблонов…" value="${esc(INFS.q)}" style="margin-bottom:14px">
  <div class="chips" style="margin-bottom:16px">${INF.cats.map(c => `<button class="chip ${INFS.cat === c.id ? 'on' : ''}" data-cat="${c.id}">${esc(c.name)}${c.id === 'mine' ? ' (' + S.works.length + ')' : ''}</button>`).join('')}</div>
  ${INFS.cat === 'mine' ? `<div class="row tight" style="margin-bottom:14px"><button class="btn sm" data-inf="exp">⬇ Экспорт «Моих работ» (JSON)</button><button class="btn sm" data-inf="imp">⬆ Импорт</button><input type="file" id="infFile" accept=".json,application/json" class="hide"></div>` : ''}
  <div class="grid">${l.map(t => `<div class="tpl" role="button" tabindex="0" data-open="${t.savedId || t.id}" data-mine="${t.savedId ? 1 : 0}"><div class="cover" style="background:linear-gradient(135deg,${t.c1},${t.c2})">${t.icon}</div><div class="body"><span class="tag">${t.savedId ? 'Моя работа · ' + new Date(t.ts).toLocaleDateString('ru-RU') : esc(catName(t.cat))}</span><b>${esc(t.savedId ? t.data.title : t.name)}</b><small>${esc(t.savedId ? t.tname : t.desc)}</small></div>${t.savedId ? `<button class="del" data-delwork="${t.savedId}" title="Удалить">🗑</button>` : ''}</div>`).join('')}</div>
  ${l.length ? '' : `<div class="empty">${INFS.cat === 'mine' ? 'Пока нет сохранённых работ. Откройте шаблон и нажмите «Сохранить».' : 'Ничего не найдено.'}</div>`}`;
}

/* ---------- Редактор ---------- */
function infToolbar(w) {
  const d = w.data, seg = (arr, cur, attr, lab) => `<div class="seg">${arr.map((x, i) => `<button class="${cur === i ? 'on' : ''}" ${attr}="${i}">${lab(x, i)}</button>`).join('')}</div>`;
  return `<div class="toolbar"><button class="btn sm" data-inf="back">← Галерея</button><button class="btn sm" data-inf="add">＋ Элемент</button><button class="btn sm" data-inf="remove">− Элемент</button>
  <span style="display:flex;gap:6px" title="Палитра">${PALS.map((p, i) => `<button class="swatch ${w.pal === i ? 'on' : ''}" data-pal="${i}" title="${p.n}" style="background:linear-gradient(135deg,${p.a} 50%,${p.b} 50%)"></button>`).join('')}</span>
  <div class="seg" title="Формат листа">${Object.entries(FMTS).map(([k, f]) => `<button class="${w.fmt === k ? 'on' : ''}" data-fmt="${k}">${f.n}</button>`).join('')}</div>
  <div class="seg" title="Шрифт">${FONTS.map((f, i) => `<button class="${w.font === i ? 'on' : ''}" data-font="${i}" style="font-family:${esc(f.v)}">Aa ${f.n}</button>`).join('')}</div>
  ${w.type === 'matrix' ? `<div class="seg" title="Готовые пресеты">${Object.entries(PRESETS).map(([k, p]) => `<button data-preset="${k}">${p.n}</button>`).join('')}</div>` : ''}
  ${w.type === 'rubric' ? `<div class="seg" title="Число уровней"><span style="padding:6px 9px;font-size:.78rem;color:var(--muted)">Уровней</span>${[2, 3, 4, 5, 6].map(n => `<button class="${d.levels.length === n ? 'on' : ''}" data-levels="${n}">${n}</button>`).join('')}</div><button class="btn sm" data-inf="addrow">＋ Критерий</button><button class="btn sm ${d.showPts ? 'p' : ''}" data-inf="pts">Баллы</button>` : ''}
  <button class="btn sm p" data-inf="ai" title="Заполнить блоки по теме через Gemini">✨ Сгенерировать блоки через Gemini</button>${INFS.undo ? '<button class="btn sm" data-inf="undo">↶ Вернуть</button>' : ''}
  <span class="sp"></span><button class="btn sm ok" data-inf="save">💾 Сохранить</button><button class="btn sm p" data-inf="cat">В каталог</button><button class="btn sm" data-inf="png" id="pngBtn">📷 PNG</button><button class="btn sm" data-inf="svg">SVG</button><button class="btn sm" data-inf="pdf">🖨 PDF</button></div>`;
}
function infEditor() {
  const w = INFS.sel;
  return `${infToolbar(w)}<p class="muted" style="font-size:.82rem;margin-bottom:8px">${esc(w.tname || w.name)} · Кликните по любому тексту на листе, чтобы изменить его. Enter — завершить ввод. Крестик появляется при наведении.</p><div class="paper-wrap">${infPaperHTML(w, true)}</div><style id="pageCss">@page{size:${(FMTS[w.fmt] || FMTS.p).pg};margin:0}</style>`;
}
function infRender() {
  const y = window.scrollY;
  $('s-inf').innerHTML = INFS.sel ? infEditor() : infGallery();
  window.scrollTo(0, y);
}
function infOpen(t, isWork) {
  const c = clone(t); c.tname = c.tname || c.name; c.pal = c.pal || 0;
  c.fmt = FMTS[c.fmt] ? c.fmt : (['rubric', 'compare', 'stats', 'donut', 'mindmap', 'matrix', 'venn', 'process'].includes(c.type) ? 'l' : 'p'); c.font = FONTS[c.font] ? c.font : 0;
  if (c.type === 'rubric') { const n = c.data.levels.length; if (!Array.isArray(c.data.points) || c.data.points.length !== n) c.data.points = c.data.levels.map((_, i) => (n - i) + ' б.'); if (c.data.showPts === undefined) c.data.showPts = false; }
  INFS.sel = c; INFS.undo = null; infRender(); window.scrollTo(0, 0);
}
const infMin = w => w.min || 2;
function infImport(arr) {
  let n = 0;
  for (const w of arr) {
    const k = w && w.data && INF.tpls.find(t => t.type === w.type);
    if (!k || typeof w.data.title !== 'string' || !k.keys.every(x => Array.isArray(w.data[x]))) continue;
    const id = String(w.savedId || '').replace(/[^\w-]/g, '') || ('w' + Date.now() + n), c = clone(k);
    c.data = clone(w.data); c.pal = PALS[w.pal] ? w.pal : 0; c.fmt = FMTS[w.fmt] ? w.fmt : 'p'; c.font = FONTS[w.font] ? w.font : 0; c.savedId = id; c.tname = k.name; c.ts = +w.ts || Date.now();
    S.works = [c, ...S.works.filter(x => x.savedId !== id)]; n++;
  }
  saveWorks(); toast(n ? 'Импортировано работ: ' + n : 'В файле нет подходящих работ'); if (CUR === 'inf') infRender();
}
function infSave(silent) {
  const w = INFS.sel, id = w.savedId || ('w' + Date.now()); w.savedId = id;
  const c = clone(w); c.ts = Date.now(); S.works = [c, ...S.works.filter(x => x.savedId !== id)];
  const ok = saveWorks(); if (!silent) toast(ok ? 'Сохранено в «Мои работы»' : 'Хранилище браузера недоступно — работа не сохранена');
}

/* ---------- Экспорт в PNG / SVG (лист «замораживается» вместе со стилями) ---------- */
async function infSnapshot() {
  const el = $('paper'); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  const r = el.getBoundingClientRect(), W = Math.round(r.width), H = Math.round(r.height), c = el.cloneNode(true);
  const walk = (s, d) => {
    const cs = getComputedStyle(s); let st = '';
    for (let i = 0; i < cs.length; i++) { const p = cs[i]; if (/^(transition|animation)/.test(p)) continue; st += p + ':' + cs.getPropertyValue(p) + ';'; }
    d.setAttribute('style', st); d.removeAttribute('contenteditable');
    const sk = [...s.children], dk = [...d.children];
    sk.forEach((x, i) => { if (x.classList.contains('x')) dk[i].remove(); else walk(x, dk[i]); });
  };
  walk(el, c);
  c.style.cssText += `;width:${W}px;height:${H}px;max-width:none;margin:0;border:0;border-radius:0;box-shadow:none;aspect-ratio:auto;box-sizing:border-box`;
  c.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="100%" height="100%">${new XMLSerializer().serializeToString(c)}</foreignObject></svg>`;
  return { svg, W, H };
}
const infName = () => ((INFS.sel.data.title || 'infographic').split(/[<>:"/|?*]/).join(' ').trim().slice(0, 80)) || 'infographic';
async function infPng() {
  const b = $('pngBtn'); b.disabled = true;
  try {
    const { svg, W, H } = await infSnapshot(), img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2;
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.scale(2, 2); cx.drawImage(img, 0, 0, W, H);
    const blob = await new Promise((ok, no) => cv.toBlob(x => x ? ok(x) : no(), 'image/png'));
    dl(infName() + '.png', blob); toast('PNG готов');
  } catch (e) { toast('Не удалось создать PNG — используйте «PDF»'); } finally { b.disabled = false; }
}
async function infSvg() { try { const { svg } = await infSnapshot(); dl(infName() + '.svg', svg, 'image/svg+xml'); toast('SVG готов'); } catch (e) { toast('Не удалось создать SVG'); } }

/* ---------- События студии (делегирование) ---------- */
const infRoot = $('s-inf');
infRoot.addEventListener('click', e => {
  const t = e.target, w = INFS.sel, q = s => t.closest(s);
  let b;
  if ((b = q('[data-delwork]'))) { e.stopPropagation(); S.works = S.works.filter(x => x.savedId !== b.dataset.delwork); saveWorks(); return infRender(); }
  if ((b = q('[data-cat]'))) { INFS.cat = b.dataset.cat; return infRender(); }
  if ((b = q('[data-open]'))) { const mine = b.dataset.mine === '1', id = b.dataset.open; return infOpen(mine ? S.works.find(x => x.savedId === id) : INF.tpls.find(x => String(x.id) === id)); }
  if (!w) { if ((b = q('[data-inf]'))) { if (b.dataset.inf === 'exp') { S.works.length ? dl('infourok-works.json', JSON.stringify({ app: 'infourok', v: 1, works: S.works }, null, 1), 'application/json') : toast('Нет работ для экспорта'); } if (b.dataset.inf === 'imp') $('infFile').click(); } return; }
  if ((b = q('[data-pal]'))) { w.pal = +b.dataset.pal; return infRender(); }
  if ((b = q('[data-fmt]'))) { w.fmt = b.dataset.fmt; return infRender(); }
  if ((b = q('[data-font]'))) { w.font = +b.dataset.font; return infRender(); }
  if ((b = q('[data-preset]'))) { w.data = clone(PRESETS[b.dataset.preset].d); toast('Пресет «' + PRESETS[b.dataset.preset].n + '» применён'); return infRender(); }
  if ((b = q('[data-levels]'))) { infResize(+b.dataset.levels); return infRender(); }
  if ((b = q('[data-dellevel]'))) { infDelLevel(+b.dataset.dellevel); return infRender(); }
  if ((b = q('[data-del]'))) { const k = b.dataset.del.split('.'), i = +k.pop(), a = G(w.data, k.join('.')), m = w.min || 2; if (a.length > m) { a.splice(i, 1); infRender(); } else toast('Минимум элементов: ' + m); return; }
  if ((b = q('[data-delsub]'))) { const k = b.dataset.delsub.split('.'), i = +k.pop(), a = G(w.data, k.join('.')); if (a.length > 1) { a.splice(i, 1); infRender(); } return; }
  if ((b = q('[data-addsub]'))) { const a = G(w.data, b.dataset.addsub); if (a.length < 6) { a.push('Пункт'); infRender(); } return; }
  if ((b = q('[data-inf]'))) {
    const act = b.dataset.inf, d = w.data;
    if (act === 'back') { INFS.sel = null; return infRender(); }
    if (act === 'add') { if (!w.keys.length) return toast('Добавляйте пункты кнопкой ＋ в углу блока'); const m = w.max || 10; for (const k of w.keys) if (d[k].length < m) d[k].push(clone(d[k][d[k].length - 1])); return infRender(); }
    if (act === 'remove') { if (!w.keys.length) return toast('Удаляйте пункты крестиком при наведении'); const m = w.min || 2; for (const k of w.keys) if (d[k].length > m) d[k].pop(); return infRender(); }
    if (act === 'addrow') { if (d.rows.length < 8) d.rows.push(clone(d.rows[d.rows.length - 1])); return infRender(); }
    if (act === 'pts') { d.showPts = !d.showPts; return infRender(); }
    if (act === 'save') return infSave();
    if (act === 'png') return infPng();
    if (act === 'svg') return infSvg();
    if (act === 'pdf') return window.print();
    if (act === 'cat') { infSave(true); const wk = clone(w); return catalogDialog({ title: w.data.title, fmt: 'infographic', disc: 'dped', lvl: 'pro', goal: 'Визуально структурировать учебный материал', desc: 'Шаблон: ' + (w.tname || w.name), tags: ['инфографика'], extra: { work: wk, link: { mod: 'inf', workId: w.savedId } } }); }
  }
});
infRoot.addEventListener('input', e => {
  if (e.target.id === 'infQ') { INFS.q = e.target.value; const pos = e.target.selectionStart; infRender(); const i = $('infQ'); i.focus(); i.setSelectionRange(pos, pos); return; }
  const el = e.target.closest('.ed[data-p]'); if (el && INFS.sel) SETP(INFS.sel.data, el.dataset.p, el.textContent);
});
infRoot.addEventListener('change', e => { if (e.target.id === 'infFile') { const f = e.target.files[0]; e.target.value = ''; if (!f) return; f.text().then(t => { try { const j = JSON.parse(t), a = Array.isArray(j) ? j : j.works; if (!Array.isArray(a)) throw 0; infImport(a); } catch (x) { toast('Не удалось прочитать файл'); } }); } });
infRoot.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('ed')) { e.preventDefault(); e.target.blur(); } });
infRoot.addEventListener('paste', e => { if (e.target.classList.contains('ed')) { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain')); } });
infRoot.addEventListener('focusout', e => { if (INFS.sel && INFS.sel.type === 'donut' && e.target.dataset && /\.value$/.test(e.target.dataset.p || '')) infRender(); });

/* ---------- Рубрикатор: число уровней ---------- */
const scaleNames = INF.scaleNames;
const isDefPts = d => d.points.every((v, i) => v === (d.levels.length - i) + ' б.');
function infResize(n) {
  const d = INFS.sel.data; n = Math.max(2, Math.min(6, n)); const def = isDefPts(d);
  while (d.levels.length < n) { const L = d.levels.length, at = L - 1; d.levels.splice(at, 0, scaleNames[L - 3] || ('Уровень ' + L)); d.points.splice(at, 0, '0'); d.rows.forEach(r => r.cells.splice(at, 0, 'Описание уровня')); }
  while (d.levels.length > n) { const at = d.levels.length - 2; d.levels.splice(at, 1); d.points.splice(at, 1); d.rows.forEach(r => r.cells.splice(at, 1)); }
  if (def) d.points = d.levels.map((_, i) => (n - i) + ' б.');
}
function infDelLevel(i) {
  const d = INFS.sel.data; if (d.levels.length <= 2) return toast('Минимум 2 уровня'); const def = isDefPts(d);
  d.levels.splice(i, 1); d.points.splice(i, 1); d.rows.forEach(r => r.cells.splice(i, 1));
  if (def) { const n = d.levels.length; d.points = d.levels.map((_, k) => (n - k) + ' б.'); }
}
