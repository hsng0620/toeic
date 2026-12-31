import { APP, storageKey } from '../app/config';
import { parseSession, type Session } from '../core/session';

export interface Settings {
  shuffle: boolean;
  autoSpeak: boolean;
  /** 뜻을 안 보고 "알고있음"을 눌렀을 때 뜻을 보여주는 시간(ms). 0이면 바로 넘어감 */
  knownRevealMs: number;
  /** 무음 모드에서도 발음 (iOS, 미디어 채널 사용) */
  speakInSilentMode: boolean;
  /** 자주 틀리는 단어를 이 날짜(YYYY-MM-DD) 이후에 틀린 것만 모은다. 빈 값이면 전체 */
  weakSince: string;
  /** 단어를 예문 속에서 보여 주는 단어장 id 목록 (Day 회독만. 테스트와 자주 틀리는 단어는 단어만) */
  sentenceBooks: string[];
}

export interface DeckRecord {
  /** 회독 수 (완주 횟수) */
  readCount: number;
  lastStudiedAt?: number;
  /** 표시 이름 (테스트처럼 범위를 고르는 학습) */
  label?: string;
  /** 진행 중인 세션 */
  session?: Session;
}

export interface WordStat {
  /** "모르겠음" 누적 횟수 */
  miss: number;
  /** 마지막으로 본 날짜 (YYYY-MM-DD) */
  lastSeen?: string;
  /** 날짜별 "모르겠음" 횟수. 이 기능 전에 쌓인 횟수는 miss에만 있다 */
  missDays?: Record<string, number>;
  /** 날짜별 기록 전에 쌓인 횟수를 마지막으로 본 날짜 (근사용, 처음 기록할 때 고정) */
  legacySeen?: string;
  /** 답한 횟수 (문장 제시 모드에서 예문을 돌아가며 고르는 데 쓴다) */
  seen?: number;
}

/** 하루 학습량 */
export interface DayStat {
  /** 답한 카드 수 (같은 단어를 여러 번 봐도 각각 센다) */
  answers: number;
  /** 학습 시간(ms) */
  ms: number;
}

/** 회독 완료 기록 */
export interface HistoryEntry {
  deck: string;
  /** 완료 당시 이름 (예: "Day 3") */
  title: string;
  finishedAt: number;
  elapsedMs: number;
  rounds: number;
  total: number;
  firstTryKnown: number;
  readCount: number;
  /** 테스트였는지 */
  once?: boolean;
}

/** 완료 기록 최대 개수 */
export const MAX_HISTORY = 3000;

export interface Progress {
  version: 1;
  /** 키: "ch-12" (챕터), "weak" (자주 틀리는 단어), "test". 기본 단어장이 아니면 앞에 "yb:" 같은 단어장 표시 */
  decks: Record<string, DeckRecord>;
  words: Record<string, WordStat>;
  lastDeck?: string;
  /** 챕터 구성(기본 단어장 데이터 version). 구성이 바뀌면 챕터 기록을 초기화한다 */
  layout?: number;
  /** 다른 단어장의 챕터 구성 (단어장 id → version) */
  layouts?: Record<string, number>;
  /** 지금 보고 있는 단어장 id (없으면 기본 단어장) */
  book?: string;
  /** 날짜(YYYY-MM-DD)별 학습량 */
  daily: Record<string, DayStat>;
  /** 회독 완료 기록 (오래된 순) */
  history: HistoryEntry[];
  settings: Settings;
}

export interface CompletionResult {
  deck: string;
  wordIds: number[];
  elapsedMs: number;
  rounds: number;
  total: number;
  firstTryKnown: number;
  missed: { wordId: number; count: number }[];
  finishedAt: number;
  readCount: number;
  /** 테스트(한 번씩만 보기)였는지 */
  once?: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  shuffle: true,
  autoSpeak: false,
  knownRevealMs: 800,
  weakSince: '',
  speakInSilentMode: true,
  sentenceBooks: [],
  // 앱마다 다른 기본값 (회독 영단어: 자동 발음 켜짐)
  ...APP.settings,
};

export const emptyProgress = (): Progress => ({
  version: 1,
  decks: {},
  words: {},
  daily: {},
  history: [],
  settings: { ...DEFAULT_SETTINGS },
});

// ---------- 덱 키 (지금 단어장 기준) ----------
// 화면은 한 번에 한 단어장만 다루므로, 단어장을 불러올 때 정한 접두어로 덱 키를 만든다.

let book = { id: 'main', prefix: '' };

/** 지금 단어장 지정 (단어 데이터를 불러온 뒤, 화면을 그리기 전에 호출) */
export function setCurrentBook(b: { id: string; prefix: string }) {
  book = { id: b.id, prefix: b.prefix };
}

export const chapterDeck = (chapterId: number) => `${book.prefix}ch-${chapterId}`;
export const weakDeck = () => `${book.prefix}weak`;
export const testDeck = () => `${book.prefix}test`;

/** 덱 키의 단어장 접두어 ("yb:ch-3" → "yb:", "ch-3" → "") */
export const deckPrefix = (deck: string) => /^[a-z]+:/.exec(deck)?.[0] ?? '';

/** 지금 단어장의 덱인지 */
export const isCurrentBookDeck = (deck: string) => deckPrefix(deck) === book.prefix;

/** 지금 단어장의 챕터 덱이면 챕터 번호 */
export const deckChapterId = (deck: string): number | null => {
  if (!isCurrentBookDeck(deck)) return null;
  const m = /^ch-(\d+)$/.exec(deck.slice(book.prefix.length));
  return m ? Number(m[1]) : null;
};

/** 지금 단어장의 마지막 학습 덱 (다른 단어장을 마지막에 했으면 이 단어장에서 가장 최근 덱) */
export function currentLastDeck(p: Progress): string | undefined {
  if (p.lastDeck && isCurrentBookDeck(p.lastDeck)) return p.lastDeck;
  return Object.entries(p.decks)
    .filter(([deck, d]) => isCurrentBookDeck(deck) && d.lastStudiedAt)
    .sort((a, b) => (b[1].lastStudiedAt ?? 0) - (a[1].lastStudiedAt ?? 0))[0]?.[0];
}

/** 지금 단어장의 챕터 구성 version */
export const currentLayout = (p: Progress) => (book.id === 'main' ? p.layout : p.layouts?.[book.id]);

export function todayString(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ---------- 검증 ----------

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** 저장된/불러온 데이터를 검증하며 Progress로 변환. 형식이 아니면 null */
export function parseProgress(raw: unknown): Progress | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o.version !== 1 || typeof o.decks !== 'object' || typeof o.words !== 'object' || !o.decks || !o.words) return null;

  const decks: Record<string, DeckRecord> = {};
  for (const [key, v] of Object.entries(o.decks as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue;
    const d = v as Record<string, unknown>;
    const rec: DeckRecord = { readCount: Math.max(0, Math.floor(num(d.readCount, 0))) };
    if (typeof d.lastStudiedAt === 'number') rec.lastStudiedAt = d.lastStudiedAt;
    if (typeof d.label === 'string') rec.label = d.label;
    const session = d.session ? parseSession(d.session) : null;
    if (session) rec.session = session;
    decks[key] = rec;
  }

  const words: Record<string, WordStat> = {};
  for (const [key, v] of Object.entries(o.words as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue;
    const w = v as Record<string, unknown>;
    const stat: WordStat = { miss: Math.max(0, Math.floor(num(w.miss, 0))) };
    if (typeof w.lastSeen === 'string') stat.lastSeen = w.lastSeen;
    if (typeof w.legacySeen === 'string') stat.legacySeen = w.legacySeen;
    if (typeof w.seen === 'number' && w.seen > 0) stat.seen = Math.floor(w.seen);
    if (w.missDays && typeof w.missDays === 'object') {
      const md: Record<string, number> = {};
      for (const [day, n] of Object.entries(w.missDays as Record<string, unknown>)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(day) && typeof n === 'number' && n > 0) md[day] = Math.floor(n);
      }
      if (Object.keys(md).length) stat.missDays = md;
    }
    words[key] = stat;
  }

  const daily: Record<string, DayStat> = {};
  if (o.daily && typeof o.daily === 'object') {
    for (const [day, v] of Object.entries(o.daily as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !v || typeof v !== 'object') continue;
      const x = v as Record<string, unknown>;
      daily[day] = { answers: Math.max(0, Math.floor(num(x.answers, 0))), ms: Math.max(0, num(x.ms, 0)) };
    }
  }

  const history: HistoryEntry[] = [];
  if (Array.isArray(o.history)) {
    for (const v of o.history as Record<string, unknown>[]) {
      if (!v || typeof v.deck !== 'string' || typeof v.finishedAt !== 'number') continue;
      history.push({
        deck: v.deck,
        title: typeof v.title === 'string' ? v.title : v.deck,
        finishedAt: v.finishedAt,
        elapsedMs: Math.max(0, num(v.elapsedMs, 0)),
        rounds: Math.max(1, Math.floor(num(v.rounds, 1))),
        total: Math.max(0, Math.floor(num(v.total, 0))),
        firstTryKnown: Math.max(0, Math.floor(num(v.firstTryKnown, 0))),
        readCount: Math.max(1, Math.floor(num(v.readCount, 1))),
        ...(v.once === true ? { once: true } : {}),
      });
    }
  }

  const s = (o.settings ?? {}) as Record<string, unknown>;
  const settings: Settings = {
    shuffle: typeof s.shuffle === 'boolean' ? s.shuffle : DEFAULT_SETTINGS.shuffle,
    autoSpeak: typeof s.autoSpeak === 'boolean' ? s.autoSpeak : DEFAULT_SETTINGS.autoSpeak,
    knownRevealMs: Math.max(0, Math.min(5000, num(s.knownRevealMs, DEFAULT_SETTINGS.knownRevealMs))),
    speakInSilentMode: typeof s.speakInSilentMode === 'boolean' ? s.speakInSilentMode : DEFAULT_SETTINGS.speakInSilentMode,
    weakSince: typeof s.weakSince === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.weakSince) ? s.weakSince : '',
    sentenceBooks: Array.isArray(s.sentenceBooks)
      ? s.sentenceBooks.filter((b): b is string => typeof b === 'string')
      : [...DEFAULT_SETTINGS.sentenceBooks],
  };

  return {
    version: 1,
    decks,
    words,
    lastDeck: typeof o.lastDeck === 'string' ? o.lastDeck : undefined,
    layout: typeof o.layout === 'number' ? o.layout : undefined,
    ...(o.layouts && typeof o.layouts === 'object'
      ? {
          layouts: Object.fromEntries(
            Object.entries(o.layouts as Record<string, unknown>).filter(([, v]) => typeof v === 'number') as [string, number][],
          ),
        }
      : {}),
    ...(typeof o.book === 'string' ? { book: o.book } : {}),
    daily,
    history: history.slice(-MAX_HISTORY),
    settings,
  };
}

/** 하루 학습량 기록. 되돌리기는 count를 -1로 */
export function logAnswer(p: Progress, ms: number, count = 1, day = todayString()): Progress {
  const cur = p.daily[day] ?? { answers: 0, ms: 0 };
  return {
    ...p,
    daily: { ...p.daily, [day]: { answers: Math.max(0, cur.answers + count), ms: cur.ms + Math.max(0, ms) } },
  };
}

export function logCompletion(p: Progress, entry: HistoryEntry): Progress {
  return { ...p, history: [...p.history, entry].slice(-MAX_HISTORY) };
}

/**
 * 챕터 구성이 바뀌었으면 챕터별 기록(회독 수, 진행 중 학습)을 지운다.
 * 단어별 기록(틀린 횟수)과 자주 틀리는 단어 학습, 설정은 그대로 둔다.
 */
export function applyLayout(p: Progress, layout: number): Progress {
  if (currentLayout(p) === layout) return p;
  // 지금 단어장의 챕터 기록만 지운다 (다른 단어장 기록은 그대로)
  const decks: Record<string, DeckRecord> = {};
  for (const [key, rec] of Object.entries(p.decks)) {
    if (deckChapterId(key) === null) decks[key] = rec;
  }
  const lastDeck = p.lastDeck && deckChapterId(p.lastDeck) === null ? p.lastDeck : undefined;
  const next = { ...p, decks, lastDeck };
  return book.id === 'main' ? { ...next, layout } : { ...next, layouts: { ...p.layouts, [book.id]: layout } };
}

// ---------- localStorage (실패해도 앱은 동작) ----------

// 앱마다 앞부분이 다르다 (회독 TOEIC: "hoedok:", 회독 영단어: "voca:")
const KEY = storageKey('progress:v1');
const RESULT_KEY = storageKey('lastResult');

export function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeRemove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* 무시 */
  }
}

function readProgress(): Progress {
  const raw = safeGet(KEY);
  if (!raw) return emptyProgress();
  try {
    return parseProgress(JSON.parse(raw)) ?? emptyProgress();
  } catch {
    return emptyProgress();
  }
}

// ---------- 스토어 ----------

let state: Progress | null = null;
const listeners = new Set<() => void>();

export function getProgress(): Progress {
  if (!state) state = readProgress();
  return state;
}

export function setProgress(next: Progress | ((p: Progress) => Progress)) {
  state = typeof next === 'function' ? next(getProgress()) : next;
  safeSet(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}

export function subscribeProgress(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

// ---------- 갱신 헬퍼 (순수 함수) ----------

export function updateDeck(p: Progress, deck: string, f: (d: DeckRecord) => DeckRecord): Progress {
  const cur = p.decks[deck] ?? { readCount: 0 };
  return { ...p, decks: { ...p.decks, [deck]: f(cur) } };
}

export function bumpWord(p: Progress, wordId: number, missDelta: number, today = todayString()): Progress {
  const cur = p.words[wordId] ?? { miss: 0 };
  const next: WordStat = { ...cur, miss: Math.max(0, cur.miss + missDelta), lastSeen: today };
  // 날짜별 기록 이전의 틀린 횟수가 있으면, 그 횟수의 기준 날짜를 처음 한 번만 고정해 둔다
  const dated = Object.values(cur.missDays ?? {}).reduce((a, b) => a + b, 0);
  if (cur.legacySeen === undefined && cur.miss > dated) next.legacySeen = cur.lastSeen ?? '';
  if (missDelta !== 0) {
    const md = { ...cur.missDays };
    const n = (md[today] ?? 0) + missDelta;
    if (n > 0) md[today] = n;
    else delete md[today];
    if (Object.keys(md).length) next.missDays = md;
    else delete next.missDays;
  }
  return { ...p, words: { ...p.words, [wordId]: next } };
}

/** 답한 횟수 +delta (되돌리기는 -1) */
export function bumpSeen(p: Progress, wordId: number, delta: number): Progress {
  const cur = p.words[wordId] ?? { miss: 0 };
  const seen = Math.max(0, (cur.seen ?? 0) + delta);
  const next: WordStat = { ...cur };
  if (seen > 0) next.seen = seen;
  else delete next.seen;
  return { ...p, words: { ...p.words, [wordId]: next } };
}

/**
 * since(YYYY-MM-DD) 이후에 "모르겠음"을 누른 횟수.
 * 날짜별 기록이 생기기 전의 횟수는 마지막으로 본 날짜에 틀린 것으로 본다 (근사).
 */
export function missesSince(stat: WordStat, since: string): number {
  if (!since) return stat.miss;
  const md = stat.missDays ?? {};
  let dated = 0;
  let recent = 0;
  for (const [day, n] of Object.entries(md)) {
    dated += n;
    if (day >= since) recent += n;
  }
  const legacy = Math.max(0, stat.miss - dated);
  if (legacy > 0 && (stat.legacySeen ?? stat.lastSeen ?? '') >= since) recent += legacy;
  return recent;
}

export function resetDeck(p: Progress, deck: string, wordIds: number[]): Progress {
  const decks = { ...p.decks };
  delete decks[deck];
  const words = { ...p.words };
  for (const id of wordIds) delete words[id];
  return { ...p, decks, words, lastDeck: p.lastDeck === deck ? undefined : p.lastDeck };
}

// ---------- 완료 결과 ----------

let lastResult: CompletionResult | null = null;

export function saveResult(r: CompletionResult) {
  lastResult = r;
  safeSet(RESULT_KEY, JSON.stringify(r));
}

export function loadResult(): CompletionResult | null {
  if (lastResult) return lastResult;
  const raw = safeGet(RESULT_KEY);
  if (!raw) return null;
  try {
    const r = JSON.parse(raw) as CompletionResult;
    return typeof r?.deck === 'string' && Array.isArray(r.missed) && Array.isArray(r.wordIds) ? r : null;
  } catch {
    return null;
  }
}

export function clearResult() {
  lastResult = null;
  safeRemove(RESULT_KEY);
}

// ---------- 내보내기 / 불러오기 ----------

export function exportJson(p: Progress): string {
  return JSON.stringify({ app: APP.storage, exportedAt: new Date().toISOString(), ...p }, null, 2);
}

/** 백업 파일을 읽는다. 다른 앱(예: 회독 TOEIC ↔ 회독 영단어)의 백업이면 null */
export function importJson(text: string): Progress | null {
  try {
    const raw = JSON.parse(text);
    if (raw && typeof raw === 'object' && 'app' in raw && raw.app !== APP.storage) return null;
    return parseProgress(raw);
  } catch {
    return null;
  }
}
