"""노랭이 엑셀(Day/단어/뜻) → public/data/yellow_vocab_chapters.json

사용법: python3 scripts/yellow/build.py <노랭이.xlsx>
- 기본 단어장(toeic_vocab_chapters.json)에 같은 단어가 있으면 발음기호·예문·해석·중요도를 가져온다
- 없는 단어는 extra.tsv(직접 작성한 예문)와 CMU 사전 발음기호를 쓴다
"""
import json
import re
import sys
from pathlib import Path

import openpyxl

sys.path.insert(0, str(Path(__file__).parent))
from ipa import phrase_ipa  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
MAIN = ROOT / 'public/data/toeic_vocab_chapters.json'
OUT = ROOT / 'public/data/yellow_vocab_chapters.json'
EXTRA = Path(__file__).parent / 'extra.tsv'
POS = Path(__file__).parent / 'pos.tsv'
EXAMPLES = Path(__file__).parent / 'examples.tsv'
COLLOC = Path(__file__).parent / 'colloc.tsv'
ID_BASE = 100000  # 기본 단어장과 겹치지 않는 단어 id

# 엑셀 오타 수정
FIX = {
    'lagislation': 'legislation', 'corporatiion': 'corporation', 'epuipment': 'equipment',
    'curteous': 'courteous', 'tighly': 'tightly', 'conviniently': 'conveniently',
    'incrative': 'lucrative', 'distributuion': 'distribution', 'symtom': 'symptom',
    'complicate': 'complicated',
}
# (Day, 단어) 별 수정: 뜻과 단어가 맞지 않는 경우
FIX_AT = {('day6', 'information'): 'informative'}

LATIN = re.compile(r'[A-Za-z]{2,}')


def clean_meaning(cell):
    notes = []
    lines = []
    for line in str(cell).replace('\r', '').split('\n'):
        def take(m):
            inner = m.group(1).strip()
            # 파생어 메모: (prevent 예방하다) 처럼 영어 단어로 시작하는 괄호
            if LATIN.search(inner) and re.match(r'[A-Za-z]', inner):
                notes.append(inner)
                return ' '
            return m.group(0)
        line = re.sub(r'\(([^()]*)\)', take, line).strip()
        if line:
            lines.append(line)
    # 줄바꿈은 뜻 구분: 앞 줄이 쉼표로 끝나면 이어 쓰고 아니면 ; 로 나눈다
    m = ''
    for line in lines:
        if m:
            m += ' ' if m.rstrip()[-1] in ',;' else '; '
        m += line
    m = re.sub(r'\s+', ' ', m).strip()
    m = re.sub(r'\s*([,;])\s*', r'\1 ', m).strip()
    m = re.sub(r'[\s,;.]+$', '', m)
    m = m.replace(' / ', ' ').replace('/ ', ' ')
    return m, notes


def clean_memo(cell):
    if cell is None:
        return None
    s = str(cell).strip()
    if s in ('', '@', '.'):
        return None
    if s.startswith('(') and s.endswith(')'):
        s = s[1:-1].strip()
    if LATIN.search(s):
        return s
    return f'발음: {s}'


def jong(ch):
    code = ord(ch) - 0xAC00
    return code % 28 if 0 <= code < 11172 else -1


def guess_pos(word, meaning):
    if ' ' in word:
        return 'phr'
    first = re.split(r'[,;]', re.sub(r'\([^)]*\)', '', meaning))[0].strip()
    if not first:
        return 'n'
    last = first[-1]
    if last == '다':
        return 'v'
    if word.endswith('ly') and last in '게히로이도':
        return 'adv'
    if last in '의는' or jong(last) == 4:  # ㄴ 받침 (관형형)
        return 'adj'
    if last in '게히' :
        return 'adv'
    return 'n'


def pick_pos(word, meaning, base, ex, fixed=None):
    if fixed:
        return fixed
    if ex and ex.get('pos'):
        return ex['pos']
    guess = guess_pos(word, meaning)
    # 뜻이 '~다'로 시작하면 동사, 아니면 기본 단어장 품사
    if not base or (guess == 'v' and not word.endswith('ly')):
        return guess
    return base['pos']


def load_extra():
    extra = {}
    if EXTRA.exists():
        for line in EXTRA.read_text(encoding='utf-8').splitlines():
            if not line.strip() or line.startswith('#'):
                continue
            parts = line.split('\t')
            word, pos, example, example_ko, ipa = (parts + [''] * 5)[:5]
            extra[word.strip().lower()] = {
                'pos': pos.strip(), 'example': example.strip(), 'exampleKo': example_ko.strip(), 'ipa': ipa.strip(),
            }
    return extra


def load_pos():
    out = {}
    if POS.exists():
        for line in POS.read_text(encoding='utf-8').splitlines():
            if not line.strip() or line.startswith('#'):
                continue
            word, pos = (line.split('\t') + [''])[:2]
            out[word.strip().lower()] = pos.strip()
    return out


def load_examples():
    """문장 제시 모드에서 돌아가며 보여 줄 추가 예문: 단어 → [{en, ko}]"""
    out = {}
    if EXAMPLES.exists():
        for line in EXAMPLES.read_text(encoding='utf-8').splitlines():
            if not line.strip() or line.startswith('#'):
                continue
            word, en, ko = (line.split('\t') + ['', ''])[:3]
            if en.strip():
                out.setdefault(word.strip().lower(), []).append({'en': en.strip(), 'ko': ko.strip()})
    return out


def load_colloc():
    out = {}
    if COLLOC.exists():
        for line in COLLOC.read_text(encoding='utf-8').splitlines():
            if not line.strip() or line.startswith('#'):
                continue
            word, en, ko = (line.split('\t') + ['', ''])[:3]
            en = [x.strip() for x in en.split('|') if x.strip()]
            ko = [x.strip() for x in ko.split('|')]
            out[word.strip().lower()] = (en, (ko + [''] * len(en))[: len(en)])
    return out


def main(xlsx):
    wb = openpyxl.load_workbook(xlsx, read_only=True)
    rows = [r for r in wb['Sheet1'].iter_rows(values_only=True)][1:]
    rows = [r for r in rows if r[0] and r[1]]

    main_words = {}
    for w in json.loads(MAIN.read_text(encoding='utf-8'))['words']:
        main_words.setdefault(w['word'].lower(), w)
    extra = load_extra()
    colloc = load_colloc()
    fixed_pos = load_pos()
    more_examples = load_examples()

    words = []
    missing = []
    report = []
    for i, r in enumerate(rows):
        day = str(r[0]).strip().lower()
        chapter = int(day.replace('day', ''))
        raw = str(r[1]).strip()
        word = FIX_AT.get((day, raw.lower()), FIX.get(raw.lower(), raw))
        meaning, notes = clean_meaning(r[2] or '')
        memo = clean_memo(r[4] if len(r) > 4 else None)
        if memo:
            notes.append(memo)
        base = main_words.get(word.lower())
        ex = extra.get(f'{word.lower()}@{chapter}') or extra.get(word.lower())
        w = {
            'id': ID_BASE + i + 1,
            'word': word,
            'pos': pick_pos(word, meaning, base, ex, fixed_pos.get(f'{word.lower()}@{chapter}') or fixed_pos.get(word.lower())),
            'meaning': meaning,
            'synonyms': base['synonyms'] if base else [],
            'collocations': base['collocations'] if base else [],
            'example': (ex or {}).get('example') or (base['example'] if base else ''),
            'source': 'yellow',
            'level': 1,
            'chapter': chapter,
        }
        if base:
            w['ipa'] = base.get('ipa')
            for k in ('exampleKo', 'collocationsKo', 'imp'):
                if base.get(k) is not None:
                    w[k] = base[k]
            if ex and ex.get('example'):
                # 뜻이 다른 예문으로 바꿨으면 그 뜻에 맞지 않는 유의어는 뺀다
                w['exampleKo'] = ex['exampleKo']
                w['synonyms'] = []
        else:
            w['ipa'] = phrase_ipa(word)
            if ex and ex.get('exampleKo'):
                w['exampleKo'] = ex['exampleKo']
            w['imp'] = 2
            if not ex:
                missing.append((chapter, word, w['pos'], meaning))
        report.append((chapter, word, w['pos'], base['pos'] if base else '', meaning, base['meaning'] if base else '', w['example']))
        # colloc.tsv에 있으면 그것을 쓴다 (기본 단어장에 없는 단어, 또는 노랭이 뜻과 품사가 다른 단어)
        c = colloc.get(f'{word.lower()}@{chapter}') or colloc.get(word.lower())
        if c:
            w['collocations'], w['collocationsKo'] = c
        if ex and ex.get('ipa'):
            w['ipa'] = ex['ipa']
        if not w.get('ipa'):
            w.pop('ipa', None)
        more = more_examples.get(f'{word.lower()}@{chapter}') or more_examples.get(word.lower())
        if more:
            w['examples'] = [e for e in more if e['en'] != w['example']]
        if notes:
            w['note'] = ' · '.join(notes)
        words.append(w)

    days = sorted({w['chapter'] for w in words})
    data = {
        'version': 1,
        'levels': [{'level': 1, 'name': '노랭이 전면개정판', 'core': True}],
        'chapters': [
            {'id': d, 'level': 1, 'levelName': '노랭이 전면개정판', 'title': f'Day {d}', 'count': sum(1 for w in words if w['chapter'] == d)}
            for d in days
        ],
        'words': words,
    }
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    matched = sum(1 for w in words if w['source'] == 'yellow' and w['word'].lower() in main_words)
    print(f'{len(words)}단어, {len(days)}일, 기본 단어장과 일치 {matched}, 예문 없음 {len(missing)}, 발음기호 없음 {sum(1 for w in words if "ipa" not in w)}')
    for m in missing:
        print('MISSING', *m, sep='\t')
    if '--report' in sys.argv:
        for r in report:
            if r[3] and r[2] != r[3]:
                print('POS', *r, sep='\t')
    for w in words:
        if 'ipa' not in w:
            print('NOIPA', w['word'])


if __name__ == '__main__':
    main(sys.argv[1])
