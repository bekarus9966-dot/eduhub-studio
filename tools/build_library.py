"""Сборка библиотеки источников EduHub (site/lib/library.json).

В библиотеку попадают только источники, лицензия которых разрешает обработку ИИ:
  - статьи Википедии (CC BY-SA 4.0) — через официальный API, с номером версии статьи (постоянная ссылка);
  - официальные документы (стандарты, типовые программы) — их можно добавить из текстовых файлов (см. README).
НЕ добавляйте учебники издательств и OpenStax: их лицензии запрещают загрузку в ИИ без письменного разрешения.

Запуск из корня репозитория:  python tools/build_library.py
"""
import json, re, sys, html, time, os, datetime, urllib.request, urllib.parse

sys.stdout.reconfigure(encoding='utf-8')
UA = {'User-Agent': 'EduHubLibraryBuilder/1.0 (educational, non-commercial)'}
API = 'https://ru.wikipedia.org/w/api.php?'

GREEK = {'alpha': 'α', 'beta': 'β', 'gamma': 'γ', 'delta': 'δ', 'Delta': 'Δ', 'varepsilon': 'ε', 'epsilon': 'ε', 'rho': 'ρ',
         'sigma': 'σ', 'varphi': 'φ', 'phi': 'φ', 'mu': 'μ', 'tau': 'τ', 'lambda': 'λ', 'pi': 'π', 'omega': 'ω', 'Omega': 'Ω',
         'cdot': '·', 'times': '×', 'approx': '≈', 'ne': '≠', 'neq': '≠', 'leq': '≤', 'geq': '≥', 'le': '≤', 'ge': '≥',
         'infty': '∞', 'partial': '∂', 'sum': 'Σ', 'int': '∫', 'oint': '∮', 'pm': '±', 'propto': '∝', 'to': '→',
         'ldots': '…', 'dots': '…', 'cdots': '…', 'circ': '°', 'nabla': '∇', 'Phi': 'Φ', 'theta': 'θ', 'eta': 'η', 'chi': 'χ'}


def latex(t):
    """LaTeX из alttext формулы → читаемая строка: \\frac{U}{R} → (U)/(R)."""
    t = re.sub(r'\\(displaystyle|textstyle|left|right|quad|qquad|limits)', ' ', t)
    t = re.sub(r'\\[,;:! ]', ' ', t)
    t = re.sub(r'\\mathcal\s*\{?E\}?', 'ℰ', t)
    for _ in range(4):
        t = re.sub(r'\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}', lambda m: f'({m.group(1).strip()})/({m.group(2).strip()})', t)
    t = re.sub(r'\\sqrt\s*\{([^{}]*)\}', r'√(\1)', t)
    t = re.sub(r'\\(mathrm|text|mathbf|mathit|operatorname|vec|boldsymbol|overline|bar|hat)\s*\{([^{}]*)\}', r'\2', t)
    t = re.sub(r'\\([A-Za-z]+)', lambda m: GREEK.get(m.group(1), m.group(1)), t)
    t = t.replace('{', '').replace('}', '').replace('~', ' ')
    t = re.sub(r'\((\w)\)/\((\w)\)', r'\1/\2', t)          # (U)/(R) → U/R
    return re.sub(r'\s+', ' ', t).strip()


def mtext(e):
    """MathML → строка: дроби a/b, индексы x_1, степени x^2."""
    t, ch = e.tag.split('}')[-1], list(e)
    if t in ('annotation', 'annotation-xml'): return ''
    if t in ('mi', 'mn', 'mo', 'mtext', 'ms'): return (e.text or '').strip()
    if t == 'mspace': return ''
    wrap = lambda s: s if len(s) <= 1 or re.fullmatch(r'[\w.]+', s) else '(' + s + ')'
    if t == 'mfrac' and len(ch) == 2: return wrap(mtext(ch[0])) + '/' + wrap(mtext(ch[1]))
    if t == 'msub' and len(ch) == 2: return mtext(ch[0]) + mtext(ch[1]) if re.fullmatch(r'\d+', mtext(ch[1])) else mtext(ch[0]) + '_' + wrap(mtext(ch[1]))
    if t == 'msup' and len(ch) == 2: return mtext(ch[0]) + '^' + wrap(mtext(ch[1]))
    if t == 'msubsup' and len(ch) == 3: return mtext(ch[0]) + '_' + wrap(mtext(ch[1])) + '^' + wrap(mtext(ch[2]))
    if t in ('munder', 'munderover', 'mover') and ch: return ''.join(mtext(c) for c in ch)
    if t == 'msqrt': return '√(' + ''.join(mtext(c) for c in ch) + ')'
    if t == 'semantics': return mtext(ch[0]) if ch else ''
    return ''.join(mtext(c) for c in ch)


def math_to_text(m):
    x = re.sub(r'\sxmlns(:\w+)?="[^"]*"', '', m.group(0))
    x = re.sub(r'&(?!amp;|lt;|gt;|quot;|apos;)(\w+|#\d+|#x[\da-fA-F]+);', lambda e: html.unescape(e.group(0)), x)
    try:
        import xml.etree.ElementTree as ET
        return ' ' + re.sub(r'\s+', ' ', mtext(ET.fromstring(x))).strip() + ' '
    except Exception:
        a = re.search(r'alttext="([^"]*)"', m.group(0))
        return ' ' + (latex(html.unescape(a.group(1))) if a else '[формула]') + ' '


def html_to_text(h):
    h = re.sub(r'<math\b.*?</math>', math_to_text, h, flags=re.S)
    h = re.sub(r'<img[^>]*>', '', h)
    for tag in ('style', 'script', 'figure', 'sup', 'table'):
        h = re.sub(rf'<{tag}\b[^>]*>.*?</{tag}>', '', h, flags=re.S)
    h = re.sub(r'<div[^>]*class="[^"]*(navbox|reflist|thumb|hatnote|metadata|toc|references|noprint)[^"]*"[^>]*>.*?</div>', '', h, flags=re.S)
    h = re.sub(r'<h([2-4])[^>]*>(.*?)</h\1>',
               lambda m: '\n' + '=' * int(m.group(1)) + ' ' + re.sub(r'<[^>]+>', '', m.group(2)).strip() + ' ' + '=' * int(m.group(1)) + '\n', h, flags=re.S)
    h = re.sub(r'<li[^>]*>', '\n- ', h)
    h = re.sub(r'<dd[^>]*>', '\n', h)
    h = re.sub(r'</(p|li|dd|dl|ul|ol|div|h\d)>', '\n', h)
    t = html.unescape(re.sub(r'<[^>]+>', '', h))
    t = '\n'.join(re.sub(r'[ \t\u00a0]+', ' ', l).strip() for l in t.split('\n'))
    t = re.sub(r'\[\d+\]|\[источник не указан[^\]]*\]', '', t)
    return re.sub(r'\n{3,}', '\n\n', t).strip()


def wiki(title):
    q = urllib.parse.urlencode({'action': 'parse', 'page': title, 'prop': 'text|revid', 'redirects': 1,
                                'disableeditsection': 1, 'format': 'json', 'formatversion': 2})
    for attempt in range(4):
        try:
            p = json.load(urllib.request.urlopen(urllib.request.Request(API + q, headers=UA), timeout=30))['parse']
            return p['title'], html_to_text(p['text']), p['revid']
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 3: raise
            time.sleep(15 * (attempt + 1))


SKIP = re.compile(r'^(Примечания|Литература|Ссылки|См\. также|Источники|Комментарии)$', re.I)


def split_sections(text, limit=3500):
    parts, head, buf = [], 'Введение', []

    def flush():
        body = '\n'.join(buf).strip()
        if body and not SKIP.match(head):
            while len(body) > limit:                           # длинные разделы режем по абзацам
                cut = body.rfind('\n', 0, limit)
                cut = cut if cut > limit // 2 else limit
                parts.append((head, body[:cut].strip()))
                body = body[cut:].strip()
            parts.append((head, body))

    for line in text.split('\n'):
        m = re.match(r'^(=+)\s*(.*?)\s*=+$', line.strip())
        if m:
            flush(); buf.clear(); head = m.group(2)
        else:
            buf.append(line)
    flush()
    return [(h, b) for h, b in parts if len(b) > 80]


BOOKS = [{
    'id': 'wiki-phys-el', 'title': 'Электрический ток и цепи — подборка статей Википедии', 'disc': 'phys', 'levels': ['school', 'bach'],
    'kind': 'open', 'kindName': 'Открытая энциклопедия', 'publisher': 'Википедия (ru.wikipedia.org)', 'lang': 'ru',
    'license': 'CC BY-SA 4.0', 'licenseUrl': 'https://creativecommons.org/licenses/by-sa/4.0/deed.ru',
    'note': 'Энциклопедия, а не учебник: факты стоит сверять с учебником, рекомендованным для вашей программы.',
    'articles': ['Электрический ток', 'Сила тока', 'Электрическое напряжение', 'Электрическое сопротивление',
                 'Удельное электрическое сопротивление', 'Закон Ома', 'Последовательное и параллельное соединение',
                 'Электродвижущая сила', 'Закон Джоуля — Ленца', 'Электрическая мощность', 'Правила Кирхгофа']
}]

if __name__ == '__main__':
    out = []
    for B in BOOKS:
        secs, docs = [], []
        for a in B.pop('articles'):
            time.sleep(3)                                      # бережно к API Википедии
            try:
                title, text, rev = wiki(a)
            except Exception as e:
                print('!', a, e); continue
            url = 'https://ru.wikipedia.org/w/index.php?' + urllib.parse.urlencode({'title': title.replace(' ', '_'), 'oldid': rev})
            docs.append({'title': title, 'url': url, 'rev': rev})
            for i, (h, body) in enumerate(split_sections(text)):
                secs.append({'id': f'{len(docs)}.{i + 1}', 'doc': title, 'title': h, 'url': url, 'text': body})
            print(f'{title}: {len(text)} симв., версия {rev}')
        B['docs'], B['sections'] = docs, secs
        B['attribution'] = 'Тексты статей Википедии — авторы статей, лицензия CC BY-SA 4.0. Ссылки ведут на использованные версии статей.'
        out.append(B)
    os.makedirs('site/lib', exist_ok=True)
    json.dump({'v': 1, 'built': datetime.date.today().isoformat(), 'books': out},
              open('site/lib/library.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('Разделов:', sum(len(b['sections']) for b in out), ' Размер:', os.path.getsize('site/lib/library.json'))
