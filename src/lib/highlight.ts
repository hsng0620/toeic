// 예문 속 표제어(활용형 포함)를 찾아 굵게 표시하기 위한 분할 함수

const IRREGULAR: Record<string, string[]> = {
  be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'],
  have: ['has', 'had', 'having'],
  do: ['does', 'did', 'done', 'doing'],
  go: ['goes', 'went', 'gone', 'going'],
  give: ['gave', 'given'],
  grow: ['grew', 'grown'],
  come: ['came'],
  take: ['took', 'taken'],
  make: ['made'],
  get: ['got', 'gotten', 'getting'],
  put: ['putting'],
  run: ['ran', 'running'],
  bring: ['brought'],
  buy: ['bought'],
  think: ['thought'],
  catch: ['caught'],
  teach: ['taught'],
  seek: ['sought'],
  fight: ['fought'],
  find: ['found'],
  hold: ['held'],
  keep: ['kept'],
  sleep: ['slept'],
  leave: ['left'],
  feel: ['felt'],
  meet: ['met'],
  send: ['sent'],
  spend: ['spent'],
  lend: ['lent'],
  build: ['built'],
  lose: ['lost'],
  pay: ['paid'],
  say: ['said'],
  lay: ['laid'],
  lie: ['lay', 'lain', 'lying'],
  tell: ['told'],
  sell: ['sold'],
  stand: ['stood'],
  understand: ['understood'],
  win: ['won'],
  sit: ['sat'],
  see: ['saw', 'seen'],
  write: ['wrote', 'written'],
  ride: ['rode', 'ridden'],
  rise: ['rose', 'risen'],
  arise: ['arose', 'arisen'],
  drive: ['drove', 'driven'],
  speak: ['spoke', 'spoken'],
  break: ['broke', 'broken'],
  choose: ['chose', 'chosen'],
  wake: ['woke', 'woken'],
  steal: ['stole', 'stolen'],
  freeze: ['froze', 'frozen'],
  forget: ['forgot', 'forgotten'],
  begin: ['began', 'begun'],
  drink: ['drank', 'drunk'],
  swim: ['swam', 'swum'],
  sing: ['sang', 'sung'],
  ring: ['rang', 'rung'],
  sink: ['sank', 'sunk'],
  shrink: ['shrank', 'shrunk'],
  eat: ['ate', 'eaten'],
  fall: ['fell', 'fallen'],
  draw: ['drew', 'drawn'],
  throw: ['threw', 'thrown'],
  know: ['knew', 'known'],
  blow: ['blew', 'blown'],
  fly: ['flew', 'flown'],
  show: ['shown'],
  wear: ['wore', 'worn'],
  tear: ['tore', 'torn'],
  bear: ['bore', 'borne'],
  swear: ['swore', 'sworn'],
  hide: ['hid', 'hidden'],
  bite: ['bit', 'bitten'],
  shake: ['shook', 'shaken'],
  mistake: ['mistook', 'mistaken'],
  undertake: ['undertook', 'undertaken'],
  overtake: ['overtook', 'overtaken'],
  forgive: ['forgave', 'forgiven'],
  become: ['became'],
  overcome: ['overcame'],
  feed: ['fed'],
  lead: ['led'],
  mislead: ['misled'],
  flee: ['fled'],
  hear: ['heard'],
  mean: ['meant'],
  deal: ['dealt'],
  shoot: ['shot'],
  light: ['lit'],
  slide: ['slid'],
  stick: ['stuck'],
  strike: ['struck'],
  swing: ['swung'],
  hang: ['hung'],
  dig: ['dug'],
  spin: ['spun'],
  bind: ['bound'],
  wind: ['wound'],
  grind: ['ground'],
  forbid: ['forbade', 'forbidden'],
  withdraw: ['withdrew', 'withdrawn'],
  cling: ['clung'],
  leaf: ['leaves'],
  shelf: ['shelves'],
  half: ['halves'],
  life: ['lives'],
  knife: ['knives'],
  wife: ['wives'],
  thief: ['thieves'],
  child: ['children'],
  person: ['people'],
  man: ['men'],
  woman: ['women'],
  foot: ['feet'],
  tooth: ['teeth'],
  mouse: ['mice'],
  good: ['better', 'best'],
  bad: ['worse', 'worst'],
};

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function irregularForms(t: string): string[] {
  if (IRREGULAR[t]) return IRREGULAR[t];
  // misunderstand → misunderstood, withhold → withheld
  for (const base of Object.keys(IRREGULAR)) {
    if (base.length >= 3 && t.length > base.length && t.endsWith(base)) {
      const prefix = t.slice(0, t.length - base.length);
      return IRREGULAR[base].map((f) => prefix + f);
    }
  }
  return [];
}

function tokenPattern(token: string): string {
  const t = token.toLowerCase();
  const alts = irregularForms(t).map(esc);
  if (!/^[a-z]+$/.test(t)) return [`${esc(t)}s?`, ...alts].join('|');
  if (t.length <= 3) {
    // 짧은 단어는 흔한 어미만 허용 (go → good 같은 오탐 방지)
    const last = t[t.length - 1];
    if (last === 'y') alts.push(`${t.slice(0, -1)}i(?:ed|es)`);
    alts.push(`${t}(?:s|es|d|ed|ing|n|ne|${last}ed|${last}ing|${last}er)?`);
  } else if (t.endsWith('y')) {
    alts.push(`${t.slice(0, -1)}(?:y|i)[a-z]*`);
  } else if (t.endsWith('e')) {
    alts.push(`${t.slice(0, -1)}[a-z]*`);
  } else {
    alts.push(`${t}[a-z]*`);
  }
  return alts.join('|');
}

export function headwordRegex(word: string): RegExp | null {
  const raw = word
    .replace(/\(.*?\)/g, ' ')
    .replace(/\//g, ' ')
    .replace(/~/g, ' ~ ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  // 숙어의 자리 표시(both A and B, do one's best, so ~ that)는 빼고, 그 자리에 다른 말이 들어갈 수 있게 한다
  const tokens: { tok: string; wide: boolean }[] = [];
  let wide = false;
  for (const tok of raw) {
    if (raw.length > 1 && isPlaceholder(tok)) {
      wide = tokens.length > 0;
      continue;
    }
    tokens.push({ tok, wide });
    wide = false;
  }
  if (tokens.length === 0) return null;
  const parts = tokens.map(({ tok }, i) => {
    if (i === 0) return `(?:${tokenPattern(tok)})`;
    // 마지막 단어는 복수형 허용 (fossil fuels)
    return i === tokens.length - 1 ? `${esc(tok.toLowerCase())}(?:s|es)?` : esc(tok.toLowerCase());
  });
  // 구동사는 사이에 목적어가 끼어들 수 있다 (see her off, think it over). 자리 표시가 있던 곳은 더 넓게
  const wideGap = "\\s+(?:[A-Za-z'-]+\\s+){0,4}?";
  const gap = "\\s+(?:[A-Za-z']+\\s+){0,2}?";
  let body = parts[0];
  for (let i = 1; i < parts.length; i++) body += (tokens[i].wide ? wideGap : i === 1 ? gap : '\\s+') + parts[i];
  // 단어 경계: 영문자가 아닌 곳
  return new RegExp(`(?<![A-Za-zÀ-ÿ])${body}(?![A-Za-zÀ-ÿ])`, 'i');
}

export interface Segment {
  text: string;
  hit: boolean;
}

export function splitHighlight(sentence: string, word: string): Segment[] {
  const re = headwordRegex(word);
  const m = re ? re.exec(sentence) : null;
  if (!m) return [{ text: sentence, hit: false }];
  const out: Segment[] = [];
  if (m.index > 0) out.push({ text: sentence.slice(0, m.index), hit: false });
  out.push({ text: m[0], hit: true });
  const end = m.index + m[0].length;
  if (end < sentence.length) out.push({ text: sentence.slice(end), hit: false });
  return out;
}

// ---------- 예문 속 콜로케이션 ----------

const ARTICLES = new Set(['a', 'an', 'the']);
/** 자리 표시 단어: 아무 단어(들)나 올 수 있다 */
const PLACEHOLDERS = new Set(['sb', 'sth', 'somebody', 'something', 'someone', "one's", 'oneself']);

const PREPOSITIONS = new Set([
  'with', 'to', 'for', 'on', 'in', 'of', 'from', 'about', 'at', 'by', 'into', 'onto', 'over', 'out', 'up', 'off',
  'away', 'toward', 'towards', 'against', 'between', 'among', 'through', 'within', 'without', 'under', 'behind',
  'beyond', 'during', 'upon', 'until', 'after', 'before', 'across', 'around', 'along', 'than',
]);

const isPlaceholder = (tok: string) => tok === '~' || tok === 'A' || tok === 'B' || PLACEHOLDERS.has(tok.toLowerCase());

/** 콜로케이션 단어 목록 (괄호·대체어 제거) */
function collocTokens(colloc: string): string[] {
  return colloc
    .replace(/\(.*?\)/g, ' ')
    .replace(/\/\S+/g, ' ') // fill out/in → fill out
    .replace(/~/g, ' ~ ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/** 콜로케이션을 예문에서 찾는 정규식. 활용형, 관사 차이, 사이에 낀 단어(최대 2개)를 허용 */
export function collocationRegex(colloc: string): RegExp | null {
  return tokensRegex(collocTokens(colloc));
}

function tokensRegex(raw: string[]): RegExp | null {
  const parts: string[] = [];
  for (const tok of raw) {
    const t = tok.toLowerCase();
    // 대문자 A, B는 "attribute A to B" 같은 자리 표시 (소문자 a는 관사)
    if (isPlaceholder(tok)) {
      parts.push('');
      continue;
    }
    // 관사는 예문에서 빠지거나 바뀔 수 있으므로 단어 사이 간격으로 처리
    if (ARTICLES.has(t)) continue;
    parts.push(`(?:${tokenPattern(t)})`);
  }
  // 자리 표시는 앞뒤 단어 사이 간격을 넓히는 것으로 처리
  const words = parts.filter((p) => p !== '');
  if (words.length < 2) return null; // 한 단어짜리는 표제어 강조로 충분
  let body = '';
  let gapWords = 2;
  for (const p of parts) {
    if (p === '') {
      if (body) gapWords = 4;
      continue;
    }
    body += body ? `\\s+(?:[A-Za-z'-]+\\s+){0,${gapWords}}?${p}` : p;
    gapWords = 2;
  }
  return new RegExp(`(?<![A-Za-zÀ-ÿ])${body}(?![A-Za-zÀ-ÿ])`, 'i');
}

export interface ExampleSegment {
  text: string;
  /** 표제어 */
  hit: boolean;
  /** 콜로케이션 부분 */
  colloc: boolean;
}

/**
 * 표제어 바로 뒤에 전치사가 오는 콜로케이션이면 전치사까지의 단어 목록 (refrain from smoking → refrain from).
 * 표제어와 전치사 사이의 자리 표시(sb, sth, A)는 허용 (attribute A to B → attribute A to). 아니면 null
 */
export function prepCollocation(colloc: string, word: string): string[] | null {
  const head = word.trim().toLowerCase();
  if (!head || /\s/.test(head)) return null; // 숙어 표제어는 제외
  const headRe = new RegExp(`^(?:${tokenPattern(head)})$`, 'i');
  const toks = collocTokens(colloc);
  const i = toks.findIndex((t) => headRe.test(t));
  if (i < 0) return null;
  let j = i + 1;
  while (j < toks.length && (isPlaceholder(toks[j]) || ARTICLES.has(toks[j].toLowerCase()))) j++;
  if (j >= toks.length || !PREPOSITIONS.has(toks[j].toLowerCase())) return null;
  // out of, up to 처럼 이어지는 전치사까지
  while (j + 1 < toks.length && PREPOSITIONS.has(toks[j + 1].toLowerCase())) j++;
  return toks.slice(0, j + 1);
}

/** 예문에서 처음 찾은 "표제어 + 전치사" 콜로케이션의 위치 (전치사까지만) */
export function findCollocation(
  sentence: string,
  collocations: string[],
  word: string,
): { index: number; end: number; colloc: string } | null {
  for (const c of collocations) {
    const toks = prepCollocation(c, word);
    const m = toks ? tokensRegex(toks)?.exec(sentence) : null;
    if (m) return { index: m.index, end: m.index + m[0].length, colloc: c };
  }
  return null;
}

/** 예문을 표제어·콜로케이션 표시가 붙은 조각으로 나눈다 */
export function splitExample(sentence: string, word: string, collocations: string[] = []): ExampleSegment[] {
  const re = headwordRegex(word);
  const hm = re ? re.exec(sentence) : null;
  const head = hm ? { index: hm.index, end: hm.index + hm[0].length } : null;
  const col = findCollocation(sentence, collocations, word);
  const cuts = new Set([0, sentence.length]);
  for (const r of [head, col]) {
    if (r) {
      cuts.add(r.index);
      cuts.add(r.end);
    }
  }
  const points = [...cuts].sort((a, b) => a - b);
  const out: ExampleSegment[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [s, e] = [points[i], points[i + 1]];
    if (s === e) continue;
    const seg = {
      text: sentence.slice(s, e),
      hit: !!head && s >= head.index && e <= head.end,
      colloc: !!col && s >= col.index && e <= col.end,
    };
    const prev = out[out.length - 1];
    if (prev && prev.hit === seg.hit && prev.colloc === seg.colloc) prev.text += seg.text;
    else out.push(seg);
  }
  return out;
}
