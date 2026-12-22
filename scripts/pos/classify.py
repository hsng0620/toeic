"""한국어 뜻 → 품사 판별 (Kiwi), 예문 속 표제어 품사 판별 (spaCy)"""
import re
from functools import lru_cache

from kiwipiepy import Kiwi

_kiwi = Kiwi()


def segments(meaning):
    m = re.sub(r'\([^)]*\)', ' ', meaning)
    m = re.sub(r'\[[^\]]*\]', ' ', m)
    m = m.replace('~', ' ').replace('…', ' ')
    return [s.strip(' .') for s in re.split(r'[,;/·]|\.\s', m) if s.strip(' .')]


@lru_cache(maxsize=None)
def seg_pos(seg):
    s = seg.strip()
    if not s:
        return None
    if s.endswith('의') and not s.endswith('동의') and not s.endswith('주의') and not s.endswith('회의'):
        return 'adj'
    toks = [t for t in _kiwi.tokenize(s) if not t.tag.startswith('S')]
    if not toks:
        return None
    last = toks[-1]
    if last.form in ('ᆷ', '음', '기') and last.tag in ('EF', 'ETN', 'EC'):
        return 'n'
    if last.tag in ('ETM', 'JKG'):
        return 'adj'
    if last.form == '다' and last.tag in ('EF', 'EC'):
        prev = toks[-2] if len(toks) > 1 else None
        if prev and prev.tag == 'VCP':
            before = toks[-3] if len(toks) > 2 else None
            if before and before.form == '적':
                return 'adj'
        return 'v'
    if last.tag == 'EC' and last.form in ('게', '히', '이', '도록', '듯이', '어', '아', '여', '면서', '고'):
        # ~하여, ~에 대하여 같은 연결형은 부사/전치사적
        return 'adv'
    if last.tag in ('MAG', 'MAJ'):
        return 'adv'
    if last.tag == 'JKB':
        return 'adv'
    if last.tag in ('XSA', 'VA'):
        return 'adj'
    if last.tag in ('VV', 'XSV', 'VX'):
        return 'v'
    if last.tag.startswith('N') or last.tag in ('XSN', 'XR', 'SL', 'SN', 'XPN', 'IC', 'JKS', 'JKO', 'JX'):
        return 'n'
    return None


def meaning_pos(meaning):
    out = []
    for s in segments(meaning):
        p = seg_pos(s)
        if p and p not in out:
            out.append(p)
    return out


_nlp = None


def nlp():
    global _nlp
    if _nlp is None:
        import spacy
        _nlp = spacy.load('en_core_web_sm')
    return _nlp


SPACY = {'NOUN': 'n', 'PROPN': 'n', 'VERB': 'v', 'AUX': 'v', 'ADJ': 'adj', 'ADV': 'adv',
         'ADP': 'prep', 'SCONJ': 'conj', 'CCONJ': 'conj'}


def _forms(word):
    w = word.lower()
    f = {w, w + 's', w + 'es', w + 'd', w + 'ed', w + 'ing', w + 'er', w + 'est'}
    if w.endswith('e'):
        f |= {w[:-1] + 'ing', w[:-1] + 'ed'}
    if w.endswith('y'):
        f |= {w[:-1] + 'ies', w[:-1] + 'ied'}
    if len(w) > 2 and w[-1] not in 'aeiouwxy' and w[-2] in 'aeiou':
        f |= {w + w[-1] + 'ed', w + w[-1] + 'ing'}
    return f


def example_pos(word, sentence):
    """예문에서 표제어 첫 등장의 품사. 못 찾으면 None"""
    if not sentence or ' ' in word:
        return None
    doc = nlp()(sentence)
    w = word.lower()
    forms = _forms(w)
    for t in doc:
        if t.lower_ == w or t.lemma_.lower() == w or t.lower_ in forms:
            p = SPACY.get(t.pos_)
            # -ed/-ing 형용사가 수동태·진행형으로 태깅되는 경우
            if p == 'v' and t.lower_ == w and w.endswith(('ed', 'ing')):
                return 'adj?'
            # 동명사로 쓰인 -ing 명사
            if p == 'v' and t.lower_ == w and w.endswith('ing'):
                return 'n?'
            return p
    return None
