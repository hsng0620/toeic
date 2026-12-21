"""CMU 발음 사전(ARPAbet) → 미국식 IPA (강세 표시 포함)"""
import cmudict

_CMU = None

V = {
    'AA': 'ɑ', 'AE': 'æ', 'AH': 'ʌ', 'AO': 'ɔ', 'AW': 'aʊ', 'AY': 'aɪ', 'EH': 'e', 'ER': 'ɝ',
    'EY': 'eɪ', 'IH': 'ɪ', 'IY': 'i', 'OW': 'oʊ', 'OY': 'ɔɪ', 'UH': 'ʊ', 'UW': 'u',
}
C = {
    'B': 'b', 'CH': 'tʃ', 'D': 'd', 'DH': 'ð', 'F': 'f', 'G': 'g', 'HH': 'h', 'JH': 'dʒ', 'K': 'k',
    'L': 'l', 'M': 'm', 'N': 'n', 'NG': 'ŋ', 'P': 'p', 'R': 'r', 'S': 's', 'SH': 'ʃ', 'T': 't',
    'TH': 'θ', 'V': 'v', 'W': 'w', 'Y': 'j', 'Z': 'z', 'ZH': 'ʒ',
}
# 음절 첫소리로 올 수 있는 자음 묶음 (강세 기호 위치 결정용)
ONSETS = {(c,) for c in C if c != 'NG'} | {
    tuple(x.split()) for x in [
        'P L', 'P R', 'P Y', 'B L', 'B R', 'B Y', 'T R', 'T W', 'D R', 'D W', 'K L', 'K R', 'K W', 'K Y',
        'G L', 'G R', 'G W', 'F L', 'F R', 'F Y', 'TH R', 'TH W', 'SH R', 'S P', 'S T', 'S K', 'S M',
        'S N', 'S W', 'S L', 'S P L', 'S P R', 'S T R', 'S K R', 'S K W', 'S P Y', 'S K Y',
        'M Y', 'N Y', 'V Y', 'HH Y', 'L Y',
    ]
}


def _cmu():
    global _CMU
    if _CMU is None:
        _CMU = cmudict.dict()
    return _CMU


def arpabet_to_ipa(phones):
    ph = [(p[:-1], int(p[-1])) if p[-1].isdigit() else (p, None) for p in phones]
    out = []
    marks = {}
    # 강세 모음 앞의 최대 첫소리 위치에 강세 기호
    for vi, (p, s) in enumerate(ph):
        if s in (1, 2):
            j = vi
            while j - 1 >= 0 and ph[j - 1][1] is None and tuple(q for q, _ in ph[j - 1:vi]) in ONSETS:
                j -= 1
            marks[j] = 'ˈ' if s == 1 else 'ˌ'
    for i, (p, s) in enumerate(ph):
        # 모음이 하나뿐인 단어는 강세 기호를 붙이지 않는다
        if i in marks and sum(1 for _, x in ph if x is not None) > 1:
            out.append(marks[i])
        if s is None:
            out.append(C[p])
        elif p == 'AH':
            out.append('ʌ' if s in (1, 2) else 'ə')
        elif p == 'ER':
            out.append('ɝ' if s in (1, 2) else 'ər')
        else:
            out.append(V[p])
    return ''.join(out)


def word_ipa(word):
    d = _cmu()
    w = word.lower()
    if w in d:
        return arpabet_to_ipa(d[w][0])
    return None


def phrase_ipa(text):
    parts = []
    for tok in text.replace('-', ' ').split():
        if '/' in tok:
            alts = [word_ipa(t) for t in tok.split('/')]
            if None in alts:
                return None
            parts.append('/'.join(alts))
            continue
        ipa = word_ipa(tok)
        if ipa is None:
            return None
        parts.append(ipa)
    return ' '.join(parts)
