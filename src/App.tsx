import { useCallback, useEffect, useState } from 'react';
import { BOOKS, bookById, loadVocab, type Vocab } from './data/vocab';
import { useRoute } from './lib/router';
import { setMediaMode } from './lib/speech';
import { useProgress } from './app/useProgress';
import { applyLayout, currentLayout, deckPrefix, setCurrentBook, setProgress } from './storage/progress';
import { Complete } from './screens/Complete';
import { History } from './screens/History';
import { Home } from './screens/Home';
import { Settings } from './screens/Settings';
import { Study } from './screens/Study';
import { Test } from './screens/Test';
import { Weak } from './screens/Weak';

export function App() {
  const [vocab, setVocab] = useState<Vocab | null>(null);
  const [error, setError] = useState<string | null>(null);
  const route = useRoute();
  const progress = useProgress();
  const { settings } = progress;
  const book = bookById(progress.book);

  const load = useCallback(() => {
    setError(null);
    let alive = true;
    loadVocab(book)
      .then((v) => {
        if (!alive) return;
        // 화면을 그리기 전에 단어장을 정하고 챕터 구성 변경을 반영 (학습 화면이 만든 세션이 지워지지 않도록)
        setCurrentBook(v.book);
        setProgress((p) => applyLayout(p, v.version));
        setVocab(v);
      })
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : '단어 데이터를 불러오지 못했습니다'));
    return () => {
      alive = false;
    };
  }, [book]);

  useEffect(load, [load]);

  // 다른 단어장의 학습 주소로 들어오면 그 단어장으로 바꾼다
  const [page, param] = route;
  const routeBook = (page === 'study' || page === 'done') && param ? deckPrefix(param) : null;
  useEffect(() => {
    if (routeBook === null || routeBook === book.prefix) return;
    const target = BOOKS.find((b) => b.prefix === routeBook);
    if (target) setProgress((p) => ({ ...p, book: target.id }));
  }, [routeBook, book.prefix]);

  // 단어 데이터의 챕터 구성이 바뀌었으면 예전 챕터 기록을 정리
  const layout = vocab?.book.id === book.id ? currentLayout(progress) : undefined;

  // 무음 모드 발음 설정 반영
  useEffect(() => {
    setMediaMode(settings.speakInSilentMode);
  }, [settings.speakInSilentMode]);
  const vocabVersion = vocab?.book.id === book.id ? vocab.version : undefined;
  useEffect(() => {
    if (vocabVersion !== undefined && layout !== vocabVersion) setProgress((p) => applyLayout(p, vocabVersion));
  }, [layout, vocabVersion]);

  // 화면이 바뀌면 맨 위로
  const path = route.join('/');
  useEffect(() => {
    // 최신 Chrome은 scrollTo가 Promise를 돌려주므로 effect에서 반환하지 않는다
    window.scrollTo(0, 0);
  }, [path]);

  if (error) {
    return (
      <div className="screen center">
        <p>{error}</p>
        <button className="btn btn-primary" onClick={load}>
          다시 시도
        </button>
      </div>
    );
  }
  const routeMismatch = routeBook !== null && routeBook !== book.prefix;
  if (!vocab || vocab.book.id !== book.id || layout !== vocab.version || routeMismatch) {
    return <div className="screen center muted">단어 불러오는 중…</div>;
  }

  switch (page) {
    case 'study':
      return param ? <Study key={param} vocab={vocab} deck={param} /> : <Home vocab={vocab} />;
    case 'done':
      return param ? <Complete key={param} vocab={vocab} deck={param} /> : <Home vocab={vocab} />;
    case 'test':
      return <Test vocab={vocab} />;
    case 'history':
      return <History />;
    case 'weak':
      return <Weak vocab={vocab} />;
    case 'settings':
      return <Settings vocab={vocab} />;
    default:
      return <Home vocab={vocab} />;
  }
}
