import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allExamples, POS_LABEL, posLabel, posList, rotatingExample, type Word } from './vocab';

describe('품사 표시', () => {
  it('품사가 여러 개면 순서대로 이어 보여 준다', () => {
    expect(posLabel('n')).toBe('명');
    expect(posLabel('n,v')).toBe('명·동');
    expect(posList('adj, adv')).toEqual(['adj', 'adv']);
  });

  it('단어장 데이터의 품사는 모두 알려진 품사다', () => {
    for (const file of ['toeic_vocab_chapters.json', 'yellow_vocab_chapters.json']) {
      const data = JSON.parse(readFileSync(new URL(`../../public/data/${file}`, import.meta.url), 'utf8'));
      const unknown = data.words.filter((w: { pos: string }) => posList(w.pos).some((p) => !(p in POS_LABEL)));
      expect(unknown.map((w: { word: string }) => w.word)).toEqual([]);
    }
  });
});

describe('문장 제시 예문', () => {
  const word = {
    id: 1,
    word: 'hire',
    pos: 'v',
    meaning: '고용하다',
    synonyms: [],
    collocations: [],
    example: 'We plan to hire five new engineers.',
    exampleKo: '엔지니어 5명을 새로 고용할 계획이다.',
    examples: [{ en: 'We are hiring part-time staff.', ko: '시간제 직원을 고용하고 있다.' }, { en: 'They hired a consultant.' }],
    source: 'yellow',
    level: 1,
    chapter: 1,
  } satisfies Word;

  it('기본 예문 다음에 추가 예문', () => {
    expect(allExamples(word).map((e) => e.en)).toEqual([word.example, word.examples[0].en, word.examples[1].en]);
  });

  it('본 횟수에 따라 돌아가며 고른다', () => {
    expect([0, 1, 2, 3, 4].map((n) => rotatingExample(word, n)?.index)).toEqual([0, 1, 2, 0, 1]);
    expect(rotatingExample({ ...word, examples: undefined }, 5)?.example.en).toBe(word.example);
    expect(rotatingExample({ ...word, example: '', examples: undefined }, 0)).toBeUndefined();
  });
});
