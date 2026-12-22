export type Pos = 'n' | 'v' | 'adj' | 'adv' | 'phr' | 'prep' | 'conj';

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

/** 단어장 */
export interface BookInfo {
  id: string;
  name: string;
  /** 기록 제목 앞에 붙이는 짧은 이름 (기본 단어장은 빈 값) */
  tag: string;
  file: string;
  /** 학습 기록 키 앞에 붙는 값. 기본 단어장은 빈 값 (예전 기록과 호환) */
  prefix: string;
}

export const BOOKS: BookInfo[] = [
  { id: 'main', name: '기본 단어장', tag: '', file: 'toeic_vocab_chapters.json', prefix: '' },
  { id: 'yb', name: '노랭이', tag: '노랭이', file: 'yellow_vocab_chapters.json', prefix: 'yb:' },
];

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
};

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
