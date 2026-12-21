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

const col = (sentence: string, collocs: string[]) => {
  const f = findCollocation(sentence, collocs);
  return f ? sentence.slice(f.index, f.end) : '';
};

describe('예문 속 콜로케이션', () => {
  it('활용형·관사 차이·사이에 낀 단어를 허용한다', () => {
    expect(col('The factory passed the safety inspection.', ['pass an inspection'])).toBe('passed the safety inspection');
    expect(col('Please refrain from using your phones.', ['refrain from'])).toBe('refrain from');
    expect(col('We made a reservation for two.', ['make a reservation'])).toBe('made a reservation');
    expect(col('She was impressed with his work.', ['be impressed with'])).toBe('was impressed with');
    expect(col('Please fill out the registration form.', ['fill out/in a form'])).toBe('fill out the registration form');
  });

  it('관사가 빠져도 찾고, 목적어가 다르면 동사+전치사만 찾는다', () => {
    expect(col("It's easy to form bad habits.", ['form a habit'])).toBe('form bad habits');
    expect(col('Employees must comply with the dress code.', ['comply with rules'])).toBe('comply with');
    expect(col('According to the report, sales rose.', ['according to a survey'])).toBe('According to');
    expect(col('The plan lacks detail.', ['lack experience'])).toBe('');
  });

  it('자리 표시(~, sb, sth)는 아무 단어나 허용한다', () => {
    expect(col('The manager briefed the team on the project.', ['brief sb on sth'])).toBe('briefed the team on');
    expect(col('We attribute our success to teamwork.', ['attribute A to B'])).toBe('attribute our success to');
  });

  it('없으면 찾지 않고, 표제어와 함께 조각을 나눈다', () => {
    expect(col('Safety is our first priority.', ['top priority'])).toBe('');
    const segs = splitExample('The factory passed the safety inspection.', 'inspection', ['safety inspection']);
    expect(segs).toEqual([
      { text: 'The factory passed the ', hit: false, colloc: false },
      { text: 'safety ', hit: false, colloc: true },
      { text: 'inspection', hit: true, colloc: true },
      { text: '.', hit: false, colloc: false },
    ]);
  });
});
