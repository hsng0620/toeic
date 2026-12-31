import type { BookInfo } from '../apps';
import { APP } from '../app/config';

export type Pos = 'n' | 'v' | 'adj' | 'adv' | 'phr' | 'prep' | 'conj' | 'pron' | 'aux' | 'int' | 'num';

export interface ExampleSentence {
  en: string;
  ko?: string;
}

export interface Word {
  id: number;
  word: string;
  pos: Pos | string;
  meaning: string;
  synonyms: string[];
  collocations: string[];
  example: string;
  /** 발음기호 (IPA, 미국식) */
  ipa?: string;
  /** 예문 해석 */
  exampleKo?: string;
  /** 콜로케이션 뜻 (collocations와 같은 순서) */
  collocationsKo?: string[];
  /** 토익 850 목표 기준 중요도: 3 최우선, 2 중요, 1 참고 */
  imp?: number;
  /** 메모 (파생어, 발음 메모 등) */
  note?: string;
  /** 문장 제시 모드에서 돌아가며 보여 줄 추가 예문 (example 다음 순서) */
  examples?: ExampleSentence[];
  source: string;
  level: number;
  chapter: number;
}

export interface Level {
  level: number;
  name: string;
  /** 목표 점수를 위한 핵심 레벨인지 (아니면 선택 학습) */
  core?: boolean;
}

export interface Chapter {
  id: number;
  level: number;
  levelName: string;
  title: string;
  count: number;
}

export interface VocabData {
  version: number;
  levels: Level[];
  chapters: Chapter[];
  words: Word[];
}

export type { BookInfo };

/** 이 앱의 단어장 목록 (src/apps.ts) */
export const BOOKS: BookInfo[] = APP.books;

export const bookById = (id: string | undefined): BookInfo => BOOKS.find((b) => b.id === id) ?? BOOKS[0];

export interface Vocab extends VocabData {
  book: BookInfo;
  wordById: Map<number, Word>;
  chapterById: Map<number, Chapter>;
  /** 챕터 id → 단어 id 목록 (데이터 순서) */
  wordIdsByChapter: Map<number, number[]>;
}

export const POS_LABEL: Record<string, string> = {
  n: '명',
  v: '동',
  adj: '형',
  adv: '부',
  phr: '숙',
  prep: '전',
  conj: '접',
  pron: '대',
  aux: '조',
  int: '감',
  num: '수',
};

/** 단어의 예문 전체: 기본 예문 + 추가 예문 */
export function allExamples(w: Word): ExampleSentence[] {
  const list: ExampleSentence[] = w.example ? [{ en: w.example, ko: w.exampleKo }] : [];
  return [...list, ...(w.examples ?? []).filter((e) => e.en)];
}

/** 몇 번째로 보는지(seen)에 따라 돌아가며 고른 예문. 예문이 없으면 undefined */
export function rotatingExample(w: Word, seen: number): { example: ExampleSentence; index: number } | undefined {
  const list = allExamples(w);
  if (!list.length) return undefined;
  const index = ((Math.floor(seen) % list.length) + list.length) % list.length;
  return { example: list[index], index };
}

/** 품사가 여러 개면 쉼표로 이어 저장한다 ('n,v' → 명·동) */
export const posList = (pos: string) => pos.split(',').map((p) => p.trim()).filter(Boolean);
export const posLabel = (pos: string) => posList(pos).map((p) => POS_LABEL[p] ?? p).join('·');

export const IMPORTANCE_LABEL: Record<number, string> = { 3: '최우선', 2: '중요', 1: '참고' };

/** 중요도를 별로 표시 (★★★) */
export const importanceStars = (imp?: number) => (imp ? '★'.repeat(imp) : '');

export function buildVocab(data: VocabData, book: BookInfo = BOOKS[0]): Vocab {
  const wordById = new Map<number, Word>();
  const wordIdsByChapter = new Map<number, number[]>();
  for (const w of data.words) {
    wordById.set(w.id, w);
    const list = wordIdsByChapter.get(w.chapter);
    if (list) list.push(w.id);
    else wordIdsByChapter.set(w.chapter, [w.id]);
  }
  const chapters = data.chapters.slice().sort((a, b) => a.id - b.id);
  // 단어 수는 실제 데이터 기준
  for (const c of chapters) c.count = wordIdsByChapter.get(c.id)?.length ?? 0;
  return {
    ...data,
    book,
    chapters,
    wordById,
    chapterById: new Map(chapters.map((c) => [c.id, c])),
    wordIdsByChapter,
  };
}

const cache = new Map<string, Promise<Vocab>>();

export function loadVocab(book: BookInfo = BOOKS[0]): Promise<Vocab> {
  let p = cache.get(book.id);
  if (!p) {
    p = (async () => {
      const res = await fetch(`${import.meta.env.BASE_URL}data/${book.file}`);
      if (!res.ok) throw new Error(`단어 데이터를 불러오지 못했습니다 (${res.status})`);
      const data = (await res.json()) as VocabData;
      if (!Array.isArray(data.words) || !Array.isArray(data.chapters)) throw new Error('단어 데이터 형식이 올바르지 않습니다');
      return buildVocab(data, book);
    })();
    // 실패하면 다시 시도할 수 있게 캐시에서 뺀다
    p.catch(() => cache.delete(book.id));
    cache.set(book.id, p);
  }
  return p;
}
