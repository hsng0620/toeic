"""회독 영단어(중학생용 기초 단어) 데이터 만들기: scripts/voca/lv*.tsv → voca/public/data/basic_vocab_chapters.json

사용법
    pip install cmudict
    python3 scripts/voca/build.py            # 단어 데이터 만들기
    python3 scripts/voca/build.py --order    # (선택) 레벨 안의 단어를 자주 쓰는 순서로 다시 정렬 (pip install wordfreq)

- lv1.tsv 초등 필수 단어, lv2.tsv 중학 기본 단어, lv3.tsv 중학 필수 단어, lv4.tsv 중학 필수 숙어
- 한 줄: 단어<TAB>품사<TAB>뜻<TAB>예문<TAB>예문 해석<TAB>(발음기호, 생략 가능)
  품사: n 명사, v 동사, adj 형용사, adv 부사, prep 전치사, conj 접속사, pron 대명사, aux 조동사, int 감탄사, num 수사, phr 숙어
  품사가 여러 개면 쉼표로 (n,v), 뜻도 같은 순서로 ; 로 나눈다
- 파일 안의 순서가 학습 순서. 레벨마다 Day를 새로 시작하고 하루 PER_DAY 단어씩 나눈다
- 발음기호를 비워 두면 CMU 발음 사전으로 만든다 (뜻에 따라 발음이 다른 단어는 직접 적는다: live 살다 → lɪv)
- 단어 id는 ids.json에 고정해 두어, 단어를 고치거나 순서를 바꿔도 학습 기록(틀린 횟수)이 다른 단어로 옮겨 가지 않게 한다
"""
import json
import re
import sys
import zlib
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / 'voca/public/data/basic_vocab_chapters.json'
IDS = HERE / 'ids.json'
sys.path.insert(0, str(HERE.parent / 'yellow'))
from ipa import phrase_ipa  # noqa: E402

PER_DAY = 25
LEVELS = [
    (1, '초등 필수 단어', 'lv1.tsv'),
    (2, '중학 기본 단어', 'lv2.tsv'),
    (3, '중학 필수 단어', 'lv3.tsv'),
    (4, '중학 필수 숙어', 'lv4.tsv'),
]
POS = {'n', 'v', 'adj', 'adv', 'prep', 'conj', 'pron', 'aux', 'int', 'num', 'phr'}


# 사전의 ER(ər) 뒤에 강세 모음이 오면 r은 다음 음절 첫소리 (around ərˈaʊnd → əˈraʊnd)
ER_ONSET = re.compile(r'ər([ˈˌ])(?=[aeiouæɑɔʊɪʌəɝ])')


def word_ipa(word):
    """발음기호. 숙어의 자리 표시(A, B, ~)는 ~로 둔다"""
    parts = []
    for tok in word.split():
        if tok in ('~', 'A', 'B'):
            parts.append('~')
            continue
        ipa = phrase_ipa(tok)
        if not ipa:
            return None
        parts.append(ER_ONSET.sub(r'ə\1r', ipa))
    return ' '.join(parts)


def read_rows(path):
    header, rows = [], []
    for n, line in enumerate(path.read_text(encoding='utf-8').splitlines(), 1):
        if not line.strip():
            continue
        if line.startswith('#'):
            header.append(line)
            continue
        f = line.split('\t')
        if len(f) not in (5, 6) or not all(x.strip() for x in f[:5]):
            raise SystemExit(f'{path.name}:{n}: 칸 수가 맞지 않음 → {line}')
        bad = [p for p in f[1].split(',') if p not in POS]
        if bad:
            raise SystemExit(f'{path.name}:{n}: 알 수 없는 품사 {bad}')
        rows.append(f)
    return header, rows


def reorder():
    """레벨 안의 단어를 영어에서 자주 쓰는 순서로 정렬해서 파일에 다시 쓴다"""
    from wordfreq import zipf_frequency

    for _, _, name in LEVELS:
        path = HERE / name
        header, rows = read_rows(path)
        rows.sort(key=lambda f: -zipf_frequency(f[0], 'en'))
        path.write_text('\n'.join(header + ['\t'.join(f) for f in rows]) + '\n', encoding='utf-8')
        print(f'{name}: {len(rows)}개 정렬')


def build():
    ids = json.loads(IDS.read_text(encoding='utf-8')) if IDS.exists() else {}
    next_id = max(ids.values(), default=0) + 1
    levels, chapters, words = [], [], []
    seen = set()
    no_ipa = []
    chapter = 0
    for level, name, file in LEVELS:
        _, rows = read_rows(HERE / file)
        levels.append({'level': level, 'name': name, 'core': True})
        for i, f in enumerate(rows):
            word, pos, meaning, example, example_ko = (x.strip() for x in f[:5])
            key = f'{word}|{pos}'
            if key in seen:
                raise SystemExit(f'{file}: 같은 단어·품사가 두 번 있음 → {word} ({pos})')
            seen.add(key)
            if key not in ids:
                ids[key] = next_id
                next_id += 1
            if i % PER_DAY == 0:
                chapter += 1
                chapters.append({'id': chapter, 'level': level, 'levelName': name, 'title': f'Day {chapter}', 'count': 0})
            chapters[-1]['count'] += 1
            ipa = f[5].strip() if len(f) > 5 and f[5].strip() else word_ipa(word)
            if not ipa:
                no_ipa.append(word)
            w = {
                'id': ids[key],
                'word': word,
                'pos': pos,
                'meaning': meaning,
                'synonyms': [],
                'collocations': [],
                'example': example,
                'exampleKo': example_ko,
                'source': 'voca',
                'level': level,
                'chapter': chapter,
            }
            if ipa:
                w['ipa'] = ipa
            words.append(w)

    # 챕터 구성이 바뀌면 version이 바뀌어 앱이 예전 챕터 기록(회독 수, 진행 중 학습)을 정리한다
    layout = ';'.join(f"{w['chapter']}:{w['id']}" for w in words)
    version = zlib.crc32(layout.encode()) & 0x7FFFFFFF
    data = {'version': version, 'levels': levels, 'chapters': chapters, 'words': words}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    IDS.write_text(json.dumps(ids, ensure_ascii=False, indent=0, sort_keys=True) + '\n', encoding='utf-8')

    for lv in levels:
        chs = [c for c in chapters if c['level'] == lv['level']]
        n = sum(c['count'] for c in chs)
        print(f"Lv.{lv['level']} {lv['name']}: {n}개, Day {chs[0]['id']}–{chs[-1]['id']}")
    print(f'전체 {len(words)}개, {len(chapters)}일 → {OUT.relative_to(ROOT)}')
    if no_ipa:
        print(f'발음기호 없음 {len(no_ipa)}개: {", ".join(no_ipa)}')


if __name__ == '__main__':
    if '--order' in sys.argv:
        reorder()
    build()
