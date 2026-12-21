import { describe, expect, it } from 'vitest';
import { findCollocation, splitExample, splitHighlight } from './highlight';

const hit = (sentence: string, word: string) =>
  splitHighlight(sentence, word)
    .filter((s) => s.hit)
    .map((s) => s.text)
    .join('');

describe('splitHighlight', () => {
  it('활용형을 찾는다', () => {
    expect(hit('The factory ceased operations last year.', 'cease')).toBe('ceased');
    expect(hit('The baby cried all night.', 'cry')).toBe('cried');
    expect(hit('He applied for the job.', 'apply')).toBe('applied');
    expect(hit('He finally gave in to their demands.', 'give in')).toBe('gave in');
    expect(hit('I think you misunderstood me.', 'misunderstand')).toBe('misunderstood');
    expect(hit('Books are arranged on the shelves.', 'shelf')).toBe('shelves');
  });

  it('구동사 사이의 목적어를 허용한다', () => {
    expect(hit('Let me think it over.', 'think over')).toBe('think it over');
  });

  it('짧은 단어의 오탐을 막는다', () => {
    expect(hit('That was a good idea.', 'go')).toBe('');
  });

  it('찾지 못하면 원문 그대로 반환한다', () => {
    expect(splitHighlight('Hello world.', 'acquire')).toEqual([{ text: 'Hello world.', hit: false }]);
  });
});

const col = (sentence: string, word: string, collocs: string[]) => {
  const f = findCollocation(sentence, collocs, word);
  return f ? sentence.slice(f.index, f.end) : '';
};

describe('예문 속 콜로케이션 (표제어 + 전치사)', () => {
  it('전치사까지만 찾고 활용형·사이에 낀 단어를 허용한다', () => {
    expect(col('Please refrain from using your phones.', 'refrain', ['refrain from smoking'])).toBe('refrain from');
    expect(col('She was impressed with his work.', 'impressed', ['be impressed with'])).toBe('was impressed with');
    expect(col('Employees must comply with the dress code.', 'comply', ['comply with rules'])).toBe('comply with');
    expect(col('Interns work under the supervision of a manager.', 'supervision', ['under the supervision of'])).toBe(
      'under the supervision of',
    );
    expect(col('Please check the document for errors.', 'check', ['check sth for'])).toBe('check the document for');
    expect(col('The elevator is out of order.', 'elevator', ['elevator out of order'])).toBe('elevator is out of');
  });

  it('자리 표시(sb, sth, A)를 지나 전치사를 찾는다', () => {
    expect(col('The manager briefed the team on the project.', 'brief', ['brief sb on sth'])).toBe('briefed the team on');
    expect(col('We attribute our success to teamwork.', 'attribute', ['attribute A to B'])).toBe('attribute our success to');
  });

  it('전치사가 뒤에 오지 않는 콜로케이션은 표시하지 않는다', () => {
    expect(col('The factory passed the safety inspection.', 'inspection', ['safety inspection', 'pass an inspection'])).toBe('');
    expect(col('We made a reservation for two.', 'reservation', ['make a reservation'])).toBe('');
    expect(col('On average, people sleep seven hours.', 'average', ['on average'])).toBe('');
  });

  it('표제어와 함께 조각을 나눈다', () => {
    const segs = splitExample('Please refrain from using phones.', 'refrain', ['refrain from']);
    expect(segs).toEqual([
      { text: 'Please ', hit: false, colloc: false },
      { text: 'refrain', hit: true, colloc: true },
      { text: ' from', hit: false, colloc: true },
      { text: ' using phones.', hit: false, colloc: false },
    ]);
  });
});
