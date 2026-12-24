import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { splitHighlight } from '../lib/highlight';
import { POS_LABEL, posList, type VocabData } from './vocab';

// 회독 영단어(중학생용) 단어 데이터 점검: scripts/voca/build.py가 만든 파일
const data = JSON.parse(
  readFileSync(new URL('../../voca/public/data/basic_vocab_chapters.json', import.meta.url), 'utf8'),
) as VocabData;

describe('회독 영단어 데이터', () => {
  it('품사는 모두 알려진 품사다', () => {
    const unknown = data.words.filter((w) => posList(w.pos).some((p) => !(p in POS_LABEL)));
    expect(unknown.map((w) => w.word)).toEqual([]);
  });

  it('단어 id가 겹치지 않고, 모든 단어가 있는 챕터에 들어 있다', () => {
    expect(new Set(data.words.map((w) => w.id)).size).toBe(data.words.length);
    const chapters = new Set(data.chapters.map((c) => c.id));
    expect(data.words.filter((w) => !chapters.has(w.chapter)).map((w) => w.word)).toEqual([]);
  });

  it('예문마다 표제어(활용형 포함)가 들어 있어 굵게 표시된다', () => {
    const missing = data.words
      .filter((w) => !splitHighlight(w.example, w.word).some((s) => s.hit))
      .map((w) => `${w.word}: ${w.example}`);
    expect(missing).toEqual([]);
  });

  it('예문 해석과 발음기호가 모두 있다', () => {
    expect(data.words.filter((w) => !w.exampleKo || !w.ipa).map((w) => w.word)).toEqual([]);
  });
});
