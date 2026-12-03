/* EduHub Studio · 3. СОХРАНЕНИЕ В КАТАЛОГ (общий диалог для всех студий) */
/* =========================================================
   3. СОХРАНЕНИЕ В КАТАЛОГ (общий диалог для всех студий)
   ========================================================= */
function catalogDialog(o) {
  if (!ME) return authOpen('login', tr('a_need_cat'));
  const opt = (key, val) => Object.entries(TAX[key]).map(([k, l]) => `<option value="${k}" ${k === val ? 'selected' : ''}>${esc(l[S.lang] || l.ru)}</option>`).join('');
  openModal(`${dlgHead('Сохранить в каталог ЦОР')}<form class="dlg-body" id="cdForm">
    <div class="field"><label class="f">Название *</label><input id="cd-t" value="${esc(o.title || '')}" data-autofocus></div>
    <div class="row"><div class="field"><label class="f">Предмет</label><select id="cd-d">${opt('disc', o.disc || 'dped')}</select></div>
      <div class="field"><label class="f">Уровень</label><select id="cd-l">${opt('lvl', o.lvl || 'pro')}</select></div></div>
    <div class="field"><label class="f">Образовательная цель</label><input id="cd-g" value="${esc(o.goal || '')}"></div>
    <div class="field"><label class="f">Описание</label><textarea id="cd-x" rows="2">${esc(o.desc || '')}</textarea></div>
    <div class="field"><label class="f">Теги (через запятую)</label><input id="cd-tg" value="${esc((o.tags || []).join(', '))}"></div>
    <div class="row tight" style="justify-content:flex-end"><button type="button" class="btn" data-close>Отмена</button><button class="btn p" type="submit">Сохранить</button></div></form>`);
  $('cdForm').onsubmit = e => {
    e.preventDefault(); const t = $('cd-t').value.trim(); if (!t) return $('cd-t').focus();
    const r = addResource(Object.assign({ t: { ru: t }, d: { ru: $('cd-x').value.trim() }, g: { ru: $('cd-g').value.trim() }, disc: $('cd-d').value, lvl: $('cd-l').value, fmt: o.fmt,
      tags: $('cd-tg').value.split(',').map(s => s.trim()).filter(Boolean) }, o.extra || {}));
    closeModal(); toast('Добавлено в каталог ЦОР'); return r;
  };
}
