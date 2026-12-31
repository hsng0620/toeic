// 같은 코드로 앱 두 개를 만든다.
//  - toeic: 회독 TOEIC (기본, `npm run dev` / `vite build`)
//  - voca:  회독 영단어, 중학생용 기초 영단어 (`npm run dev:voca` / `vite build --mode voca`)
// vite.config.ts(빌드 설정)와 앱 코드(src/app/config.ts)가 함께 쓰므로 순수 데이터만 둔다.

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

export type AppId = 'toeic' | 'voca';

/** 공부 방법 안내 (학생용) */
export interface StudyGuide {
  /** 홈 화면 '공부 규칙' 카드: 규칙과 짧은 설명 */
  rules: { text: string; sub?: string }[];
  /** 문제 카드를 이 시간(초) 넘게 보고만 있으면 "너무 오래 생각하지 말기" 안내 */
  thinkLimitSec?: number;
  /** '모르겠음' 뒤 상세 설명에 보여 줄 발음 연습 안내. 있으면 그때 발음도 한 번 더 들려준다 */
  pronounceTip?: string;
}

export interface AppDef {
  id: AppId;
  /** 앱 이름 (홈 제목, 홈 화면 아이콘 이름) */
  name: string;
  description: string;
  /** localStorage 키와 백업 파일 이름 앞부분. 같은 주소(github.io)에서 두 앱의 기록이 섞이지 않게 다르게 둔다 */
  storage: string;
  /** 배포 경로: 기본 경로(/toeic/) 아래 하위 폴더. 빈 값이면 기본 경로 */
  subPath: string;
  /** 아이콘과 단어 데이터가 있는 public 폴더 */
  publicDir: string;
  /** PWA 테마 색 (아이콘 배경과 같은 색) */
  themeColor: string;
  books: BookInfo[];
  guide?: StudyGuide;
  /** 처음 설치했을 때의 설정 (설정 화면에서 바꿀 수 있음) */
  settings?: { autoSpeak?: boolean; knownRevealMs?: number; sentenceBooks?: string[] };
}

export const APPS: Record<AppId, AppDef> = {
  toeic: {
    id: 'toeic',
    name: '회독 TOEIC',
    description: '회독식 토익 영단어 암기',
    storage: 'hoedok',
    subPath: '',
    publicDir: 'public',
    themeColor: '#4f46e5',
    books: [
      { id: 'main', name: '기본 단어장', tag: '', file: 'toeic_vocab_chapters.json', prefix: '' },
      { id: 'yb', name: '노랭이', tag: '노랭이', file: 'yellow_vocab_chapters.json', prefix: 'yb:' },
    ],
    // 노랭이는 단어를 예문 속에서 보여 준다 (설정에서 끌 수 있음)
    settings: { sentenceBooks: ['yb'] },
  },
  voca: {
    id: 'voca',
    name: '회독 영단어',
    description: '회독식 기초 영단어 암기 (초등 필수 → 중학 필수 → 숙어)',
    storage: 'voca',
    subPath: 'voca/',
    publicDir: 'voca/public',
    themeColor: '#0284c7',
    books: [{ id: 'main', name: '기초 영단어', tag: '', file: 'basic_vocab_chapters.json', prefix: '' }],
    guide: {
      rules: [
        { text: '3초 안에 뜻이 안 떠오르면 바로 모르겠음', sub: '너무 오래 생각하지 않기' },
        { text: '발음을 듣고 소리 내어 따라 말하기', sub: '뜻만 말고 발음까지 외우기' },
        { text: '조금이라도 헷갈리면 모르겠음', sub: '솔직하게 눌러야 다시 나와서 외워져요' },
        { text: '모르는 단어가 하나도 없을 때까지 끝까지', sub: '하루 1 Day씩 꾸준히' },
      ],
      thinkLimitSec: 3,
      pronounceTip: '발음을 듣고 소리 내어 3번 따라 말해 보세요',
    },
    // 발음까지 외우도록 카드가 나올 때마다 발음, 알고있음 뒤에는 뜻을 조금 더 오래 보여 줌
    settings: { autoSpeak: true, knownRevealMs: 1200 },
  },
};

export const appById = (id: string | undefined): AppDef => (id && id in APPS ? APPS[id as AppId] : APPS.toeic);
