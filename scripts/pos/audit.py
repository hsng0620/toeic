"""품사 점검: 뜻(한국어)의 품사, 예문 속 표제어의 품사가 품사 표시와 맞는지 확인

pip install kiwipiepy spacy && pip install <en_core_web_sm 휠>
python3 scripts/pos/audit.py   # 어긋나는 단어를 출력 (영어 품사 태깅 오탐이 섞여 있으니 직접 확인)
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from classify import example_pos, meaning_pos  # noqa: E402

DATA = Path(__file__).resolve().parents[2] / 'public' / 'data'

for name in ['toeic_vocab_chapters', 'yellow_vocab_chapters']:
    words = json.loads((DATA / f'{name}.json').read_text(encoding='utf-8'))['words']
    print('=====', name)
    for w in words:
        tags = w['pos'].split(',')
        if ' ' in w['word'] or any(t in ('phr', 'prep', 'conj') for t in tags):
            continue
        mp = meaning_pos(w['meaning'])
        ep = example_pos(w['word'], w.get('example', ''))
        tag_bad = mp and not set(tags) <= set(mp) and not (len(tags) == 1 and tags[0] in mp)
        multi = len(mp) > 1 and len(tags) == 1
        ex_bad = ep and not ep.endswith('?') and ep not in tags
        if tag_bad or multi or ex_bad:
            flag = ''.join(['T' if tag_bad else '-', 'M' if multi else '-', 'E' if ex_bad else '-'])
            print(flag, w['word'], w['pos'], ','.join(mp), ep, '|', w['meaning'], '|', w.get('example', ''), sep='\t')
