/* EduHub Studio · 19i. ПРАКТИКУМ PYTHON: задачи с автопроверкой прямо в браузере */
/* =========================================================
   19i. ПРАКТИКУМ PYTHON (WIDGETS.pylab) — раздел «Python тіліндегі циклдер»
   Код ученика выполняет Skulpt (lib/skulpt, лицензия MIT/PSF) в iframe с sandbox="allow-scripts": доступа к сайту и аккаунту у него нет.
   Содержание уроков — window.PYCYC из content-python.js; у записи каталога r.py = { n: номер урока, test: id входного теста }.
   Прогресс: eh_lab[id] = { d: {задание: 1}, … }, код: eh_code[id] = { задание: текст } — оба ключа синхронизируются с аккаунтом.
   ========================================================= */
let PY_SRC = null;
const pySrc = () => PY_SRC || (PY_SRC = Promise.all(['skulpt.min.js', 'skulpt-stdlib.js'].map(f => fetch('lib/skulpt/' + f).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })))
  .then(a => a.join('\n;\n').replace(/<\/script/gi, '<\\/script')).catch(e => { PY_SRC = null; throw e; }));
function pyBox() {
  let fr = null, ready = null, seq = 0, chain = Promise.resolve();
  const inner = `const errKk=e=>{const s=String(e),ln=(s.match(/on line (\\d+)/)||[])[1],at=ln?' ('+ln+'-жол)':'';
if(/TimeLimit|exceeded/i.test(s))return 'Бағдарлама тым ұзақ жұмыс істеді. Шексіз цикл болуы мүмкін: шарттағы айнымалы өзгере ме?';
if(/EOF|енгізу/.test(s))return 'input() енгізілген сандардан көп шақырылды. Циклдің қайталау санын тексер.';
if(/Indentation|indent/i.test(s))return 'Шегініс қатесі'+at+'. Цикл денесі 4 бос орынға шегінуі керек.';
if(/SyntaxError|bad input|bad token/i.test(s))return 'Синтаксистік қате'+at+'. Қос нүктені, жақшаны және шегіністі тексер.';
if(/NameError/.test(s))return 'Белгісіз атау'+at+'. Айнымалыға бастапқы мән берілген бе? '+(s.split(':')[1]||'');return s};
async function run(src,input){let out='';const q=input===''?[]:input.split('\\n');
Sk.configure({output:t=>{out+=t;if(out.length>20000)throw new Error('TimeLimit')},read:f=>{const b=Sk.builtinFiles&&Sk.builtinFiles.files[f];if(b===undefined)throw new Error('Файл жоқ: '+f);return b},
inputfun:()=>{if(!q.length)throw new Error('енгізу аяқталды');return q.shift()},inputfunTakesPrompt:true,__future__:Sk.python3,execLimit:2500,killableWhile:true,killableFor:true});
try{await Sk.misceval.asyncToPromise(()=>Sk.importMainWithBody('<stdin>',false,src,true));return{out}}catch(e){return{out,err:errKk(e)}}}
addEventListener('message',async e=>{if(e.source!==parent||!e.data||!e.data.id)return;const r=await run(e.data.src,e.data.input);parent.postMessage(Object.assign({id:e.data.id},r),'*')});
parent.postMessage({ready:typeof Sk!=='undefined'},'*');`;
  const kill = () => { if (fr) fr.remove(); fr = null; ready = null; };
  const boot = () => ready || (ready = new Promise((ok, no) => {
    fr = document.createElement('iframe'); fr.setAttribute('sandbox', 'allow-scripts'); fr.style.display = 'none'; const f = fr;
    const t = setTimeout(() => end(false), 30000);
    const end = good => { clearTimeout(t); removeEventListener('message', on); if (good) ok(); else { kill(); no(new Error('Python жүктелмеді. Интернетті тексеріп, қайталап көр.')); } };
    const on = e => { if (e.source === f.contentWindow && e.data && 'ready' in e.data) end(e.data.ready); };
    addEventListener('message', on);
    /* Библиотеку загружает страница и вставляет текстом: из песочницы часть браузеров не даёт загрузить файлы, а так работает и без интернета (кэш) */
    pySrc().then(js => { if (fr !== f) return; f.srcdoc = `<!DOCTYPE html><meta charset="utf-8"><script>${js}<\/script><script>${inner}<\/script>`; document.body.appendChild(f); }).catch(() => end(false));
  }));
  const once = async (src, input) => {
    try { await boot(); } catch (e) { return { out: '', err: e.message }; }
    return new Promise(ok => {
      const id = ++seq, w = fr.contentWindow, end = r => { clearTimeout(t); removeEventListener('message', on); ok(r); };
      const on = e => { if (e.source === w && e.data && e.data.id === id) end(e.data); };
      const t = setTimeout(() => { kill(); end({ out: '', err: 'Бағдарлама тым ұзақ жұмыс істеді. Шексіз цикл болуы мүмкін.' }); }, 9000);
      addEventListener('message', on); w.postMessage({ id, src, input }, '*');
    });
  };
  return { run: (src, input) => (chain = chain.then(() => once(src, input))), kill };
}
const pyNorm = s => String(s).replace(/\s+$/, '').split('\n').map(l => l.trimEnd()).join('\n').trim();
/* Маршрут урока по лучшему результату входного теста */
const pyRoute = s => window.PYCYC.routes[s >= 5 ? 0 : s >= 3 ? 1 : 2];
function pyEditor(ed, cb) {
  let escd = false; ed.oninput = cb;
  ed.onkeydown = e => {
    if (e.key === 'Escape') { if (!escd) { escd = true; e.stopPropagation(); } return; }      // Esc, затем Tab — выйти из редактора с клавиатуры
    if (e.key === 'Tab' && !escd && !e.shiftKey) { e.preventDefault(); ed.setRangeText('    ', ed.selectionStart, ed.selectionEnd, 'end'); cb(); }
    else if (e.key === 'Enter' && !e.ctrlKey) { e.preventDefault(); const ln = ed.value.slice(0, ed.selectionStart).split('\n').pop(); ed.setRangeText('\n' + ln.match(/^ */)[0] + (/:\s*$/.test(ln) ? '    ' : ''), ed.selectionStart, ed.selectionEnd, 'end'); cb(); }
    escd = false;
  };
}
WIDGETS.pylab = (el, r) => {
  /* Старая страница из кэша браузера без 19j-code-review.js: просим обновить, а не ломаемся */
  if (typeof crSend === 'undefined') { el.innerHTML = '<div class="py-msg mid">Сайт жаңарды. Бетті жаңарт: <button class="btn sm p" data-py-reload>↻ Жаңарту</button></div>'; el.querySelector('[data-py-reload]').onclick = () => location.reload(); return; }
  const l = window.PYCYC.lessons[r.py.n - 1], six = r.py.n === 6, box = pyBox(), $q = s => el.querySelector(s), $a = s => [...el.querySelectorAll(s)];
  const st = Object.assign({ d: {} }, labState(r)), save = () => labSave(r, st);
  const code = () => (store.get('eh_code', {}) || {})[r.id] || {}, setCode = (k, v) => { const all = store.get('eh_code', {}) || {}, c = Object.assign({}, all[r.id]); if (v == null) delete c[k]; else c[k] = v; all[r.id] = c; store.set('eh_code', all); };
  const T = six ? [['plan', 'Жоба жоспары'], ['proj', 'Код алаңы'], ['gal', 'Код галереясы'], ['exit', 'Шығу билеті']]
    : [['p', 'Кодты құрастыр'], ['t', 'Трассировка'], ['pair', 'Жұптық есеп'], ['bug', 'Қатені тап'], ...l.tasks.map(t => [t.id, t.level]), ['exit', 'Шығу билеті']];
  const nDone = () => T.filter(t => st.d[t[0]]).length;
  const best = (store.get('eh_quiz', {}) || {})[r.py.test], rt = best != null ? pyRoute(best) : null;
  let cur = st.cur && T.some(t => t[0] === st.cur) ? st.cur : T[0][0];
  const msg = (kind, html) => { const m = $q('.py-res'); if (m) m.innerHTML = html ? `<div class="py-msg ${kind}">${html}</div>` : ''; };
  const crTasks = six ? [{ k: 'proj', title: 'Мини-жоба' }] : [{ k: 'pair', title: l.pair.title + ' (жұптық)' }, { k: 'bug', title: 'Қатені тап' }, ...l.tasks.map(t => ({ k: t.id, title: `${t.title} (${t.level})` }))];
  const send = () => {
    if (six && (code().proj || '').trim()) crTry(st, 'proj', code().proj, 0, 0);
    const p = st.plan || {}, plan = six && p.t ? `Жоба: ${p.t}\n${window.PYCYC.planFields.map(f => `${f[1]}: ${p[f[0]] || '–'}`).join('\n')}` : '';
    return crSend(r, `${nDone()}/${T.length}`, crReport(crTasks, st, plan));
  };
  const done = k => { const first = !st.d[k]; st.d[k] = 1; save(); head(); if (first && nDone() === T.length) { toast('🎉 Практикум толық орындалды!'); logAct('🐍', `Практикум «${loc(r.t)}»`); send(); } };
  el.innerHTML = `<div class="py"><div class="py-head"></div><div class="py-tabs" role="tablist" aria-label="Тапсырмалар"></div><div class="py-body"></div></div>`;
  const head = () => {
    $q('.py-head').innerHTML = `${rt ? `<div class="py-msg ${rt.k}"><b>${best}/6. ${esc(rt.t)} маршрут.</b> ${esc(rt.d)}</div>` : '<div class="py-msg">Алдымен осы сабақтың кіріс тестін тапсыр: маршрутың осында көрінеді.</div>'}
      <div class="py-bar"><b>Орындалды: ${nDone()} / ${T.length}</b><div class="bar"><i style="width:${nDone() / T.length * 100}%"></i></div>${OPEN_CTX && CLS.data && !CLS.data.isOwner ? '<button class="btn sm p" data-py-send>Нәтижені мұғалімге жіберу</button>' : ''}</div>`;
    $q('.py-tabs').innerHTML = T.map(([k, h]) => `<button role="tab" aria-selected="${k === cur}" class="${k === cur ? 'on' : ''} ${st.d[k] ? 'ok' : ''}" data-py-tab="${esc(k)}">${st.d[k] ? '✓ ' : ''}${esc(h)}</button>`).join('');
  };
  const pre = c => `<pre class="code"><code>${esc(c)}</code></pre>`;
  const coder = (k, h, sub, text, src, tests, hint, list) => {
    const saved = code()[k];
    $q('.py-body').innerHTML = `<h3>${esc(h)}</h3><p class="muted">${esc(sub)}</p><p>${esc(text)}</p>
      <div class="py-two"><div><label class="f" for="py-ed">Код</label><textarea id="py-ed" class="code-ed" rows="12" spellcheck="false" autocapitalize="off" autocomplete="off">${esc(saved != null ? saved : src)}</textarea></div>
      <div><label class="f" for="py-in">Енгізілетін мәндер (әрқайсысы жаңа жолда)</label><textarea id="py-in" class="py-in" rows="3" spellcheck="false">${esc(tests ? tests[0][0] : '')}</textarea><b class="f">Экран</b><pre class="run-out" aria-live="polite"></pre></div></div>
      <div class="row tight py-acts"><button class="btn" data-run>▶ Іске қосу</button>${tests ? '<button class="btn p" data-chk>✓ Тексеру</button>' : ''}<button class="btn" data-rev>✨ ЖИ талдауы</button>${tests ? '<button class="btn" data-hint></button>' : ''}<button class="btn ghost" data-rst>↺ Бастапқы код</button></div><div class="py-res" role="status">${st.d[k] ? '<div class="py-msg ok">Бұл тапсырма орындалған.</div>' : ''}</div>
      <div class="py-ai" role="status"></div><div class="py-hist"></div>
      ${hint ? `<details class="spoiler"><summary>Көмек керек</summary><p>${esc(hint)}</p></details>` : ''}`;
    const ed = $q('#py-ed'), out = $q('.run-out'); pyEditor(ed, () => setCode(k, ed.value));
    const work = async (b, fn) => { b.disabled = true; try { await fn(); } finally { b.disabled = false; } };
    const run = () => work($q('[data-run]'), async () => { out.textContent = 'Орындалып жатыр…'; const v = await box.run(ed.value, $q('#py-in') ? $q('#py-in').value.trimEnd() : ''); out.textContent = v.out + (v.err ? '\n⚠ ' + v.err : '') || '(ештеңе шықпады)'; if (!tests && !v.err && v.out.trim()) done(k); });
    $q('[data-run]').onclick = run; ed.addEventListener('keydown', e => { if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); run(); } });
    $q('[data-rst]').onclick = () => { ed.value = src; setCode(k, null); };
    /* Все тесты; зависший код останавливает проверку, остальные тесты считаются непройденными */
    const alive = () => document.body.contains(ed), info = { title: h, text }, ai = html => { if (alive()) $q('.py-ai').innerHTML = html; };
    const hist = () => { if (alive()) $q('.py-hist').innerHTML = crHist((st.tr || {})[k], (st.tc || {})[k]); };
    const check = async () => {
      const s = ed.value, fails = []; let p = 0;
      for (let i = 0; i < (tests || []).length; i++) {
        const [inp, exp] = tests[i], v = await box.run(s, inp);
        if (/жүктелмеді/.test(v.err || '')) throw new Error(v.err);
        if (v.err || pyNorm(v.out) !== pyNorm(exp)) { fails.push({ i, inp, exp, out: v.out, err: v.err }); if (/тым ұзақ/.test(v.err || '')) break; } else p++;
      }
      const n = (tests || []).length, t = crTry(st, k, s, p, n); save(); hist(); return { p, n, fails, t, src: s };
    };
    const showCheck = q => {
      if (!alive()) return;
      if (q.fails.length) { const f = q.fails[0]; return msg('no', `<b>${f.i + 1}-тест өтпеді (${q.p}/${q.n}).</b> ${f.err ? esc(f.err) : ''}${f.inp ? `<br>Енгізілді: <code>${esc(f.inp.replace(/\n/g, ', '))}</code>` : ''}<div class="py-two"><div><b>Күтілген нәтиже</b>${pre(f.exp)}</div><div><b>Сенің нәтижең</b>${pre(f.out.slice(0, 600) || '(бос)')}</div></div>`); }
      msg('ok', `<b>Барлық тест өтті (${q.n}/${q.n}).</b>${list ? `<br>Жасырынған қателер:<ul>${list.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}`);
    };
    const test = async () => { if (!tests) return check(); msg('', 'Тексеріліп жатыр…'); try { const q = await check(); if (!q.fails.length) done(k); showCheck(q); return q; } catch (e) { if (alive()) msg('no', esc(e.message)); return null; } };
    if (tests) $q('[data-chk]').onclick = e => work(e.currentTarget, async () => { ai(''); await test(); });
    $q('[data-rev]').onclick = e => work(e.currentTarget, async () => {
      if (!ed.value.trim() || ed.value.trim() === src.trim()) return ai('<div class="py-msg">Алдымен өз кодыңды жаз.</div>');
      ai(''); const q = await test(); if (!q) return;
      if (q.t.r && q.t.r.test === (q.n ? Math.round(q.p / q.n * 100) : null)) return ai(crHTML(q.t.r));      // тот же код: разбор уже есть, лимит ИИ не тратится
      ai('<div class="py-msg">✨ ЖИ кодты қарап жатыр…</div>');
      try { q.t.r = await crReview(info, q.src, q); save(); hist(); ai(crHTML(q.t.r)); }
      catch (er) { ai(`<div class="py-msg mid">${esc(crWhy(er))}${q.n ? ` Автотест нәтижесі: <b>${q.p}/${q.n}</b>.` : ''}</div>`); }
    });
    const hints = () => ((st.hn || {})[k] || []), hb = $q('[data-hint]'), hLbl = () => { if (hb) { hb.textContent = `💡 ЖИ кеңесі (${hints().length}/${CR_HINTS})`; } };
    const showHints = () => ai(`<div class="py-msg"><b>💡 ЖИ кеңесі</b><ol>${hints().map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>`);
    if (hb) hb.onclick = () => work(hb, async () => {
      if (hints().length >= CR_HINTS) { showHints(); return toast('Бұл тапсырмаға кеңестер бітті'); }
      ai(''); const q = await test(); if (!q) return; if (!q.fails.length) return ai('<div class="py-msg ok">Барлық тест өтті, кеңес қажет емес. Енді «ЖИ талдауын» байқап көр.</div>');
      ai('<div class="py-msg">💡 ЖИ ойланып жатыр…</div>');
      try { const t = await crHint(info, q.src, q, hints()); st.hn = st.hn || {}; st.hn[k] = [...hints(), t]; save(); hLbl(); showHints(); }
      catch (er) { ai(`<div class="py-msg mid">${esc(crWhy(er))}${hint ? ' «Көмек керек» бөлімін аш.' : ''}</div>`); }
    });
    $q('.py-hist').onclick = e => { const b = e.target.closest('[data-cr-back]'); if (!b) return; ed.value = st.tr[k][+b.dataset.crBack].c; setCode(k, ed.value); ed.focus(); };
    hLbl(); hist();
  };
  const V = {
    p() {
      const p = l.parsons, all = [...p.lines, ...p.extra].map((t, i) => ({ t, i })); let ans = [];
      let pool = all.map((s, i) => [(i * 7 + 3) % 11 + i / 100, s]).sort((a, b) => a[0] - b[0]).map(s => s[1]);
      $q('.py-body').innerHTML = `<h3>Кодты құрастыр</h3><p>${esc(p.text)} Жолды басып, екінші терезеге көшір. Қайтару үшін қайта бас.</p><div class="py-two"><div><b class="f">Жолдар</b><div class="py-pool"></div></div><div><b class="f">Сенің бағдарламаң</b><div class="py-pool py-ans"></div></div></div><div class="row tight py-acts"><button class="btn p" data-chk>✓ Тексеру</button></div><div class="py-res" role="status"></div>`;
      const [A, B] = $a('.py-pool');
      const draw = () => [[A, pool, ans], [B, ans, pool]].forEach(([n, a, b]) => { n.innerHTML = a.length ? a.map((s, k) => `<button data-k="${k}">${esc(s.t)}</button>`).join('') : '<small class="muted">Жолдар осында жиналады</small>'; n.querySelectorAll('button').forEach(e => e.onclick = () => { b.push(a.splice(+e.dataset.k, 1)[0]); draw(); }); });
      draw();
      $q('[data-chk]').onclick = () => {
        const a = ans.map(s => s.t), f = s => p.free ? [...s.slice(0, 2).sort(), ...s.slice(2)].join('\n') : s.join('\n');
        if (f(a) === f(p.lines)) { done('p'); return msg('ok', 'Дұрыс! Бағдарлама толық жиналды.'); }
        msg('no', a.length > p.lines.length ? 'Артық жол бар.' : a.length < p.lines.length ? 'Жолдар жетіспейді.' : `${p.lines.findIndex((s, k) => s !== a[k]) + 1}-жолды қайта қара.`);
      };
    },
    t() {
      const t = l.trace;
      $q('.py-body').innerHTML = `<h3>Трассировка кестесі</h3><p>Циклдің әр қадамы аяқталған сәттегі мәндерді жаз.</p><div class="py-two"><div class="md">${pre(t.code)}</div><div class="tbl"><table class="py-tr"><thead><tr><th>Қадам</th>${t.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((w, i) => `<tr><td>${i + 1}</td>${w.map((_, j) => `<td><input data-r="${i}" data-c="${j}" aria-label="${i + 1}-қадам, ${esc(t.cols[j])}" autocomplete="off"></td>`).join('')}</tr>`).join('')}</tbody></table></div></div><div class="row tight py-acts"><button class="btn p" data-chk>✓ Тексеру</button></div><div class="py-res" role="status"></div>`;
      $q('[data-chk]').onclick = () => { let bad = 0; $a('.py-tr input').forEach(e => { const ok = e.value.trim().replace(/[–—]/g, '-') === t.rows[e.dataset.r][e.dataset.c]; bad += !ok; e.className = ok ? 'ok' : 'no'; });
        if (bad) return msg('no', `${bad} ұяшық қате немесе бос. Қызыл ұяшықтарды қайта есепте.`); done('t'); msg('ok', 'Барлығы дұрыс!'); };
    },
    pair() { const t = l.pair; coder('pair', t.title, 'Жұппен бағдарламалау: «Жүргізуші» код тереді, «Штурман» бағыттайды', t.text, t.starter, t.tests, t.hint); },
    bug() { const t = l.bug; coder('bug', 'Қатені тап', `${t.count} қате жасырынған`, t.text, t.code, t.tests, '', t.list); },
    exit() {
      $q('.py-body').innerHTML = `<h3>Шығу билеті</h3><p>Сабақ соңында екі сұраққа өз бетіңше жауап бер.</p>${l.exit.map((s, i) => `<div class="py-ex md"><p><b>${i + 1}. ${esc(s[0])}</b></p>${pre(s[1])}<label class="f" for="py-x${i}">Жауабың</label><input id="py-x${i}" inputmode="numeric" autocomplete="off" style="max-width:180px"><div class="py-why"></div></div>`).join('')}<div class="row tight py-acts"><button class="btn p" data-chk>✓ Тексеру</button></div>`;
      $q('[data-chk]').onclick = () => { if (l.exit.some((_, i) => !$q('#py-x' + i).value.trim())) return toast('Екі сұраққа да жауап бер'); 
        l.exit.forEach((s, i) => { const ok = $q('#py-x' + i).value.trim() === s[2]; $a('.py-why')[i].innerHTML = `<div class="py-msg ${ok ? 'ok' : 'no'}">${ok ? 'Дұрыс.' : `Дұрыс жауап: ${esc(s[2])}.`} ${esc(s[3])}</div>`; }); done('exit'); };
    },
    plan() {
      const P = window.PYCYC.projects, F = window.PYCYC.planFields; st.plan = st.plan || {};
      $q('.py-body').innerHTML = `<h3>Жоба конструкторы</h3><p>Жұбыңмен бірге тақырып таңдап, жоспарды толтыр. Сабақта бірден код жазуға кірісесіңдер.</p><div class="py-prj">${P.map((p, i) => `<button data-i="${i}"><b>${esc(p.t)}</b><span>${esc(p.d)}</span><small>Міндетті: ${esc(p.base)}. Қосымша: ${esc(p.plus)}.</small></button>`).join('')}</div>${F.map(f => `<div class="field"><label class="f" for="py-f-${f[0]}">${esc(f[1])}</label><textarea id="py-f-${f[0]}" data-f="${f[0]}" rows="2">${esc(st.plan[f[0]] || '')}</textarea></div>`).join('')}<div class="row tight py-acts"><button class="btn p" data-copy>📋 Жоспарды көшіру</button></div><div class="py-res" role="status"></div>`;
      const mark = () => $a('.py-prj button').forEach(b => { const on = st.plan.t === P[b.dataset.i].t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      const upd = () => { save(); if (st.plan.t && F.every(f => (st.plan[f[0]] || '').trim())) done('plan'); };
      mark(); $a('.py-prj button').forEach(b => b.onclick = () => { st.plan.t = P[b.dataset.i].t; mark(); upd(); });
      $a('[data-f]').forEach(t => t.onchange = () => { st.plan[t.dataset.f] = t.value; upd(); });
      $q('[data-copy]').onclick = () => copyText(`Жоба: ${st.plan.t || '(таңдалмаған)'}\n\n` + F.map(f => `${f[1]}\n${st.plan[f[0]] || '–'}`).join('\n\n'), 'Жоспар көшірілді');
    },
    proj() {
      coder('proj', 'Код алаңы', 'Кодты осында немесе Google Colab-та жаз', 'Мұнда input() мәндерін алдын ала енгізесің. Дайын кодты көшіріп, сыныптағы «Мини-жобаны тапсыру» тапсырмасына сал.', '# Жобаның атауы:\n# Авторлары:\n\n', null, '');
      $q('.py-acts').insertAdjacentHTML('beforeend', '<button class="btn" data-copy>📋 Кодты көшіру</button>'); $q('[data-copy]').onclick = () => copyText($q('#py-ed').value, 'Код көшірілді');
    },
    gal() {
      const C = window.PYCYC.checks; st.gal = st.gal || {};
      $q('.py-body').innerHTML = `<h3>Код галереясы: басқа жұпты тексер</h3><p>Көрші жұптың бағдарламасын іске қосып, әр тармақты тексер. Содан кейін бір мақтау, бір ұсыныс айт.</p><div class="py-chk">${C.map((c, i) => `<label><input type="checkbox" data-g="${i}" ${st.gal[i] ? 'checked' : ''}> ${esc(c)}</label>`).join('')}</div><div class="field"><label class="f" for="py-gn">Бір мақтау және бір ұсыныс</label><textarea id="py-gn" rows="3">${esc(st.gal.note || '')}</textarea></div><div class="row tight py-acts"><button class="btn p" data-chk>✓ Пікірді сақтау</button></div><div class="py-res" role="status"></div>`;
      $a('[data-g]').forEach(c => c.onchange = () => { st.gal[c.dataset.g] = c.checked ? 1 : 0; save(); });
      $q('[data-chk]').onclick = () => { st.gal.note = $q('#py-gn').value.trim(); save(); if (!st.gal.note) return msg('no', 'Пікіріңді жаз.'); done('gal'); msg('ok', 'Пікір сақталды.'); };
    }
  };
  const show = k => { cur = k; st.cur = k; save(); head(); if (V[k]) V[k](); else { const t = l.tasks.find(s => s.id === k); coder(k, t.title, t.level + ' деңгей', t.text, t.starter, t.tests, t.hint); } };
  el.addEventListener('click', e => { const b = e.target.closest('[data-py-tab]'); if (b) { show(b.dataset.pyTab); const n = $q('.py-tabs .on'); if (n) n.focus(); } if (e.target.closest('[data-py-send]')) send(); });
  show(cur);
  return () => box.kill();
};
