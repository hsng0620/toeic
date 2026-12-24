import { IMPORTANCE_LABEL, importanceStars, posList, type Word } from '../data/vocab';
import { prepCollocation, splitExample, type ExampleSegment } from '../lib/highlight';
import { speak, speechSupported } from '../lib/speech';
import { IconSpeaker } from './Icons';

const POS_FULL: Record<string, string> = {
  n: '명사',
  v: '동사',
  adj: '형용사',
  adv: '부사',
  phr: '숙어',
  prep: '전치사',
  conj: '접속사',
  pron: '대명사',
  aux: '조동사',
  int: '감탄사',
  num: '수사',
};

export function Example({ word }: { word: Word }) {
  // 콜로케이션 조각들은 하나의 표시로 묶는다
  const groups: { colloc: boolean; segs: ExampleSegment[] }[] = [];
  for (const seg of splitExample(word.example, word.word, word.collocations)) {
    const last = groups[groups.length - 1];
    if (last && last.colloc && seg.colloc) last.segs.push(seg);
    else groups.push({ colloc: seg.colloc, segs: [seg] });
  }
  const render = (segs: ExampleSegment[]) =>
    segs.map((seg, i) => (seg.hit ? <strong key={i}>{seg.text}</strong> : <span key={i}>{seg.text}</span>));
  return (
    <>
      {groups.map((g, i) =>
        g.colloc ? (
          <mark className="ex-colloc" key={i}>
            {render(g.segs)}
          </mark>
        ) : (
          <span key={i}>{render(g.segs)}</span>
        ),
      )}
    </>
  );
}

/** 콜로케이션 목록: "표제어 + 전치사" 형태를 앞에 */
function sortedCollocations(word: Word): { en: string; ko?: string }[] {
  const list = word.collocations.map((en, i) => ({ en, ko: word.collocationsKo?.[i], prep: !!prepCollocation(en, word.word) }));
  return [...list.filter((c) => c.prep), ...list.filter((c) => !c.prep)];
}

/** 카드 뒷면: 뜻, 품사, 유의어, 콜로케이션, 예문 */
export function WordDetail({ word }: { word: Word }) {
  return (
    <div className="detail">
      <p className="detail-meaning">
        <span className="pos-tag">{posList(word.pos).map((p) => POS_FULL[p] ?? p).join('·')}</span>
        {word.meaning}
      </p>
      {word.imp && (
        <p className={`imp-line imp-${word.imp}`}>
          중요도 <span className="imp-stars">{importanceStars(word.imp)}</span> {IMPORTANCE_LABEL[word.imp]}
        </p>
      )}
      {word.note && (
        <section className="detail-row">
          <h4>메모</h4>
          <p className="detail-note">{word.note}</p>
        </section>
      )}
      {word.synonyms.length > 0 && (
        <section className="detail-row">
          <h4>유의어</h4>
          <div className="chips">
            {word.synonyms.map((s) => (
              <span className="chip" key={s}>
                {s}
              </span>
            ))}
          </div>
        </section>
      )}
      {word.collocations.length > 0 && (
        <section className="detail-row">
          <h4>콜로케이션</h4>
          <ul className="colloc">
            {sortedCollocations(word).map((c) => (
              <li key={c.en}>
                <span lang="en">{c.en}</span>
                {c.ko && <span className="colloc-ko">{c.ko}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {word.example && (
        <section className="detail-row">
          <h4>예문</h4>
          <div className="example-row">
            <p className="example" lang="en">
              <Example word={word} />
            </p>
            {speechSupported && (
              <button className="speak-btn small" onClick={() => speak(word.example)} aria-label="예문 듣기">
                <IconSpeaker />
              </button>
            )}
          </div>
          {word.exampleKo && <p className="example-ko">{word.exampleKo}</p>}
        </section>
      )}
    </div>
  );
}
