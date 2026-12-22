import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { POS_LABEL, posLabel, posList } from './vocab';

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
