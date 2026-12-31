import { allExamples, IMPORTANCE_LABEL, importanceStars, posList, type Word } from '../data/vocab';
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

/** 예문: 표제어는 굵게, "표제어 + 전치사" 콜로케이션은 표시. text를 주지 않으면 기본 예문 */
export function Example({ word, text = word.example }: { word: Word; text?: string }) {
  // 콜로케이션 조각들은 하나의 표시로 묶는다
  const groups: { colloc: boolean; segs: ExampleSegment[] }[] = [];
  for (const seg of splitExample(text, word.word, word.collocations)) {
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

/** 카드 뒷면: 뜻, 품사, 유의어, 콜로케이션, 예문. exampleIndex: 카드에 보여 준 예문 (맨 앞에 둔다) */
export function WordDetail({ word, exampleIndex = 0 }: { word: Word; exampleIndex?: number }) {
  const all = allExamples(word);
  const examples = all[exampleIndex] ? [all[exampleIndex], ...all.filter((_, i) => i !== exampleIndex)] : all;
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
      {examples.length > 0 && (
        <section className="detail-row">
          <h4>예문</h4>
          {examples.map((ex, i) => (
            <div className={i > 0 ? 'example-item more' : 'example-item'} key={ex.en}>
              <div className="example-row">
                <p className="example" lang="en">
                  <Example word={word} text={ex.en} />
                </p>
                {speechSupported && (
                  <button className="speak-btn small" onClick={() => speak(ex.en)} aria-label="예문 듣기">
                    <IconSpeaker />
                  </button>
                )}
              </div>
              {ex.ko && <p className="example-ko">{ex.ko}</p>}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
