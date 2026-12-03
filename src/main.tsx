import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { isScope, stateOptions, trainingQuestions, type Lang, type Question, type Scope } from './questions';
import './style.css';

const text = {
  de: {
    mode: 'Training',
    exam: 'Prüfung',
    modeLabel: 'Modus',
    title: 'Bereite dich auf den Einbürgerungstest vor',
    intro: 'Wähle eine Antwort und sieh sofort das Ergebnis.',
    scope: 'Fragenkatalog',
    states: 'Bundesländer · 310 Fragen je Auswahl',
    all: 'Gesamter Katalog · 460 Fragen',
    question: 'Frage',
    correct: 'Richtig',
    wrong: 'Falsch',
    language: 'Sprache',
    rightAnswer: '✓ Richtig!',
    wrongAnswer: '✕ Leider falsch. Die richtige Antwort ist grün markiert.',
    back: '← Zurück',
    next: 'Weiter →',
    reset: 'Zurücksetzen',
    confirmReset: 'Fortschritt zurücksetzen?',
    completed: 'Training abgeschlossen',
    restart: 'Neu starten',
    image: 'Abbildung zur Frage',
    source: 'BAMF-Fragenkatalog',
    translation: 'Russische Übersetzung',
  },
  ru: {
    mode: 'Тренировка',
    exam: 'Экзамен',
    modeLabel: 'Режим',
    title: 'Подготовка к Einbürgerungstest',
    intro: 'Выбери ответ и сразу узнай результат.',
    scope: 'Набор вопросов',
    states: 'Федеральные земли · по 310 вопросов',
    all: 'Весь каталог · 460 вопросов',
    question: 'Вопрос',
    correct: 'Правильно',
    wrong: 'Неправильно',
    language: 'Язык',
    rightAnswer: '✓ Правильно!',
    wrongAnswer: '✕ Неправильно. Верный ответ выделен зелёным.',
    back: '← Назад',
    next: 'Далее →',
    reset: 'Сбросить',
    confirmReset: 'Сбросить прогресс?',
    completed: 'Тренировка завершена',
    restart: 'Начать заново',
    image: 'Иллюстрация к вопросу',
    source: 'Каталог вопросов BAMF',
    translation: 'Русский перевод',
  },
};

type Attempt = { index: number; answers: Record<string, number> };
const emptyAttempt: Attempt = { index: 0, answers: {} };

type TrainingAttempt = Attempt & { ids: string[] };

function sample<T>(items: readonly T[], count = items.length): T[] {
  const pool = [...items];
  for (let index = 0; index < count; index++) {
    const other = index + Math.floor(Math.random() * (pool.length - index));
    [pool[index], pool[other]] = [pool[other], pool[index]];
  }
  return pool.slice(0, count);
}

function startTraining(scope: Scope): TrainingAttempt {
  return { ...emptyAttempt, ids: sample(trainingQuestions[scope].map(question => question.id)) };
}

function loadAttempt(scope: Scope): TrainingAttempt {
  const questions = trainingQuestions[scope];
  try {
    const saved = JSON.parse(localStorage.getItem(`training-v1-${scope}`) ?? 'null') as Partial<TrainingAttempt> | null;
    if (typeof saved?.index !== 'number' || !Number.isInteger(saved.index) || !saved.answers) return startTraining(scope);

    const answers: Attempt['answers'] = {};
    for (const question of questions) {
      const choice = saved.answers[question.id];
      if (Number.isInteger(choice) && choice >= 0 && choice < question.options.de.length) {
        answers[question.id] = choice;
      }
    }

    const originalIds = questions.map(question => question.id);
    const availableIds = new Set(originalIds);
    let ids: string[];
    let index = Math.max(0, saved.index);
    if (Array.isArray(saved.ids) && saved.ids.length === originalIds.length &&
        new Set(saved.ids).size === originalIds.length && saved.ids.every(id => availableIds.has(id))) {
      ids = saved.ids;
    } else {
      const answered = originalIds.filter(id => answers[id] !== undefined);
      if (answered.length === 0) return startTraining(scope);
      const remaining = originalIds.filter(id => answers[id] === undefined);
      const firstUnanswered = remaining[0];
      const lastAvailable = firstUnanswered === undefined ? originalIds.length - 1 : originalIds.indexOf(firstUnanswered);
      const current = originalIds[Math.min(index, lastAvailable)];
      ids = answers[current] === undefined
        ? [...answered, current, ...sample(remaining.filter(id => id !== current))]
        : [...answered, ...sample(remaining)];
      index = ids.indexOf(current);
    }

    const firstUnanswered = ids.findIndex(id => answers[id] === undefined);
    const lastAvailable = firstUnanswered === -1 ? ids.length - 1 : firstUnanswered;
    return { ids, index: Math.min(index, lastAvailable), answers };
  } catch {
    return startTraining(scope);
  }
}

function LanguageSwitch({ lang, setLang }: { lang: Lang; setLang: (lang: Lang) => void }) {
  return (
    <div className="question-language">
      <div className="switch" role="group" aria-label={text[lang].language}>
        <button className={lang === 'de' ? 'active' : ''} aria-pressed={lang === 'de'} onClick={() => setLang('de')}>DE</button>
        <button className={lang === 'ru' ? 'active' : ''} aria-pressed={lang === 'ru'} onClick={() => setLang('ru')}>RU</button>
      </div>
    </div>
  );
}

function Training({ scope, lang, setLang }: { scope: Scope; lang: Lang; setLang: (lang: Lang) => void }) {
  const [attempt, setAttempt] = useState(() => loadAttempt(scope));
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const labels = text[lang];
  const questions = trainingQuestions[scope];
  const { ids, index, answers } = attempt;
  const question = questions.find(item => item.id === ids[index])!;
  const selected = answers[question.id];
  const answered = selected !== undefined;
  const correct = questions.filter(item => answers[item.id] === item.correctIndex).length;
  const answeredCount = Object.keys(answers).length;
  const complete = answeredCount === questions.length;

  useEffect(() => {
    localStorage.setItem(`training-v1-${scope}`, JSON.stringify(attempt));
  }, [attempt, scope]);

  useEffect(() => {
    if (moveFocus.current) {
      moveFocus.current = false;
      heading.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: 'start' });
    }
  }, [attempt, complete]);

  function choose(choice: number) {
    if (answered) return;
    if (answeredCount + 1 === questions.length) moveFocus.current = true;
    setAttempt(current => ({ ...current, answers: { ...current.answers, [question.id]: choice } }));
  }

  function goTo(index: number) {
    moveFocus.current = true;
    setAttempt(current => ({ ...current, index }));
  }

  function restart() {
    moveFocus.current = true;
    setAttempt(startTraining(scope));
  }

  return (
    <>
      <section className="panel" ref={panel} aria-labelledby="training-heading">
        {complete ? (
          <>
            <h2 id="training-heading" ref={heading} tabIndex={-1}>{labels.completed}</h2>
            <LanguageSwitch lang={lang} setLang={setLang} />
            <p className="result-score">
              <strong>{correct} / {questions.length}</strong>
              <span>{labels.correct}</span>
            </p>
            <p className="result-detail">{labels.wrong} <b>{questions.length - correct}</b></p>
            <div className="actions">
              <button className="primary" onClick={restart}>{labels.restart}</button>
            </div>
          </>
        ) : (
          <>
            <div className="stats">
              <span>{labels.question} <b>{index + 1} / {questions.length}</b></span>
              <span>{labels.correct} <b>{correct}</b></span>
            </div>
            <div className="progress" aria-hidden="true">
              <div style={{ width: `${answeredCount / questions.length * 100}%` }} />
            </div>
            {question.state && <p className="question-state">{question.state[lang]}</p>}
            <h2 id="training-heading" ref={heading} tabIndex={-1}>{question.question[lang]}</h2>
            <LanguageSwitch lang={lang} setLang={setLang} />
            <QuestionChoices question={question} lang={lang} selected={selected} graded={answered} onChoose={choose} />
            {answered && (
              <div className={`feedback ${selected === question.correctIndex ? 'success' : 'error'}`} role="status">
                {selected === question.correctIndex ? labels.rightAnswer : labels.wrongAnswer}
              </div>
            )}
            <div className="actions question-actions">
              <button className="secondary" onClick={() => goTo(index - 1)} disabled={index === 0}>{labels.back}</button>
              <button className="primary" onClick={() => goTo(index + 1)} disabled={!answered}>{labels.next}</button>
              <button className="reset-button" disabled={answeredCount === 0} onClick={() => {
                if (window.confirm(labels.confirmReset)) restart();
              }}>{labels.reset}</button>
            </div>
          </>
        )}
      </section>
    </>
  );
}

function Sources({ lang }: { lang: Lang }) {
  const labels = text[lang];
  return (
    <footer>
      <div className="sources">
        <a href="https://www.bamf.de/SharedDocs/Anlagen/DE/Integration/Einbuergerung/gesamtfragenkatalog-lebenindeutschland.pdf?__blob=publicationFile">{labels.source} · 07.05.2025</a>
        <span>{labels.translation}: <a href="https://github.com/abdullahbutt/leben-in-deutschland-test">Abdullah Butt</a> · <a href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a> · {lang === 'de' ? 'bearbeitet' : 'адаптирован'}</span>
      </div>
    </footer>
  );
}

function QuestionImage({ question, lang, lazy = false }: { question: Question; lang: Lang; lazy?: boolean }) {
  if (!question.image) return null;
  return (
    <figure className="question-image">
      <img src={question.image} alt={text[lang].image} loading={lazy ? 'lazy' : undefined} />
      {question.imageCredit && <figcaption>{question.imageCredit}</figcaption>}
    </figure>
  );
}

function QuestionChoices({ question, lang, selected, graded = false, onChoose }: {
  question: Question;
  lang: Lang;
  selected?: number;
  graded?: boolean;
  onChoose: (choice: number) => void;
}) {
  return (
    <div lang={lang}>
      <QuestionImage question={question} lang={lang} />
      <div className="options">
        {question.options[lang].map((option, choice) => {
          const picked = choice === selected;
          const good = graded && choice === question.correctIndex;
          const bad = graded && picked && !good;
          const variant = good ? ' good' : bad ? ' bad' : picked ? ' selected' : '';
          return (
            <button key={choice} disabled={graded} aria-pressed={graded ? undefined : picked}
              onClick={() => onChoose(choice)} className={`option${variant}`}>
              <span className="letter">{String.fromCharCode(65 + choice)}</span>
              <span>{option}</span>
              {good && <b className="mark">✓</b>}
              {bad && <b className="mark">✕</b>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const examText = {
  de: {
    title: 'Probeprüfung · Berlin',
    instructions: '30 allgemeine Fragen und 3 zu Berlin. Du hast 60 Minuten und brauchst 17 richtige Antworten. Die Fragen sind auf Deutsch.',
    start: 'Prüfung starten',
    finish: 'Abgeben',
    confirmFinish: 'Einige Fragen sind noch offen. Prüfung trotzdem abgeben?',
    passed: 'Probeprüfung bestanden',
    failed: 'Probeprüfung nicht bestanden',
    timeout: 'Die Zeit ist abgelaufen.',
    unanswered: 'Unbeantwortet',
    answered: 'Beantwortet',
    remaining: 'Restzeit',
    another: 'Neue Prüfung starten',
    review: 'Fehler ansehen',
    yourAnswer: 'Deine Antwort',
    correctAnswer: 'Richtige Antwort',
  },
  ru: {
    title: 'Пробный экзамен · Берлин',
    instructions: '30 общих вопросов и 3 по Берлину. На экзамен даётся 60 минут. Для сдачи нужно 17 правильных ответов. Вопросы на немецком.',
    start: 'Начать экзамен',
    finish: 'Сдать экзамен',
    confirmFinish: 'Есть вопросы без ответа. Всё равно завершить экзамен?',
    passed: 'Пробный экзамен сдан',
    failed: 'Пробный экзамен не сдан',
    timeout: 'Время вышло.',
    unanswered: 'Без ответа',
    answered: 'Отвечено',
    remaining: 'Осталось времени',
    another: 'Начать новый экзамен',
    review: 'Разобрать ошибки',
    yourAnswer: 'Твой ответ',
    correctAnswer: 'Правильный ответ',
  },
};

const examStorage = 'berlin-exam-v1';
const examDuration = 60 * 60 * 1000;
const examPassingScore = 17;
const examQuestionCount = 33;
const berlinPool = trainingQuestions.berlin;
const questionsById = new Map(berlinPool.map(question => [question.id, question]));

type ExamAttempt = Attempt & { ids: string[]; deadline: number; submitted: boolean };

function loadExam(): ExamAttempt | null {
  try {
    const saved = JSON.parse(localStorage.getItem(examStorage) ?? 'null') as ExamAttempt | null;
    if (!saved || !Array.isArray(saved.ids) || saved.ids.length !== examQuestionCount ||
        new Set(saved.ids).size !== examQuestionCount || !saved.ids.every(id => questionsById.has(id)) ||
        !Number.isFinite(saved.deadline) || !Number.isInteger(saved.index) || typeof saved.submitted !== 'boolean') return null;
    const answers: Attempt['answers'] = {};
    for (const id of saved.ids) {
      const choice = saved.answers?.[id];
      if (Number.isInteger(choice) && choice >= 0 && choice < 4) answers[id] = choice;
    }
    return { ...saved, index: Math.min(Math.max(0, saved.index), examQuestionCount - 1), answers };
  } catch {
    return null;
  }
}

type ReviewItem = { question: Question; number: number; selected: number | undefined };

function ExamReview({ items, lang }: { items: ReviewItem[]; lang: Lang }) {
  if (items.length === 0) return null;
  const exam = examText[lang];
  return (
    <details className="exam-review">
      <summary>{exam.review} ({items.length})</summary>
      <ol className="review-list">
        {items.map(({ question, number, selected }) => (
          <li className="review-item" key={question.id} value={number}>
            <h3>{text[lang].question} {number}. {question.question[lang]}</h3>
            <QuestionImage question={question} lang={lang} lazy />
            <dl className="review-answers">
              <div className={selected === undefined ? 'review-skipped' : 'review-wrong'}>
                <dt>{exam.yourAnswer}</dt>
                <dd>{selected === undefined ? exam.unanswered : `${'ABCD'[selected]}. ${question.options[lang][selected]}`}</dd>
              </div>
              <div className="review-correct">
                <dt>{exam.correctAnswer}</dt>
                <dd>{'ABCD'[question.correctIndex]}. {question.options[lang][question.correctIndex]}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>
    </details>
  );
}

function Exam({ lang, setLang }: { lang: Lang; setLang: (lang: Lang) => void }) {
  const [attempt, setAttempt] = useState(loadExam);
  const [now, setNow] = useState(Date.now);
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const labels = text[lang];
  const exam = examText[lang];
  const timedOut = !!attempt && !attempt.submitted && now >= attempt.deadline;
  const finished = !!attempt && (attempt.submitted || timedOut);
  const index = attempt?.index;
  const deadline = attempt?.deadline;

  useEffect(() => {
    if (attempt) localStorage.setItem(examStorage, JSON.stringify(attempt));
  }, [attempt]);

  useEffect(() => {
    if (deadline === undefined || finished) return;
    const update = () => {
      const currentTime = Date.now();
      if (currentTime >= deadline) moveFocus.current = true;
      setNow(currentTime);
    };
    update();
    const timer = window.setInterval(update, 250);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [deadline, finished]);

  useEffect(() => {
    if (moveFocus.current) {
      moveFocus.current = false;
      heading.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: 'start' });
    }
  }, [deadline, finished, index]);

  function start() {
    const started = Date.now();
    moveFocus.current = true;
    setNow(started);
    setAttempt({
      ...emptyAttempt,
      ids: [...sample(berlinPool.filter(question => !question.state), 30),
        ...sample(berlinPool.filter(question => question.state), 3)].map(question => question.id),
      deadline: started + examDuration,
      submitted: false,
    });
  }

  function choose(id: string, choice: number) {
    const now = Date.now();
    setNow(now);
    setAttempt(current => current && !current.submitted && now < current.deadline
      ? { ...current, answers: { ...current.answers, [id]: choice } }
      : current);
  }

  function goTo(index: number) {
    moveFocus.current = true;
    setAttempt(current => current && { ...current, index });
  }

  function finish() {
    if (!attempt) return;
    if (Object.keys(attempt.answers).length < examQuestionCount && !window.confirm(exam.confirmFinish)) return;
    const submittedAt = Date.now();
    moveFocus.current = true;
    setNow(submittedAt);
    if (submittedAt < attempt.deadline) setAttempt({ ...attempt, submitted: true });
  }

  if (!attempt) return (
    <section className="panel" ref={panel}>
      <h2>{exam.title}</h2>
      <LanguageSwitch lang={lang} setLang={setLang} />
      <p className="result-detail">{exam.instructions}</p>
      <div className="actions"><button className="primary" onClick={start}>{exam.start}</button></div>
    </section>
  );

  const answeredCount = Object.keys(attempt.answers).length;
  if (finished) {
    const review = attempt.ids
      .map((id, index) => ({ question: questionsById.get(id)!, number: index + 1, selected: attempt.answers[id] }))
      .filter(({ question, selected }) => selected !== question.correctIndex);
    const correct = examQuestionCount - review.length;
    return (
      <section className="panel" ref={panel}>
        <h2 ref={heading} tabIndex={-1}>{correct >= examPassingScore ? exam.passed : exam.failed}</h2>
        <LanguageSwitch lang={lang} setLang={setLang} />
        {timedOut && <p className="result-detail">{exam.timeout}</p>}
        <p className="result-score"><strong>{correct} / {examQuestionCount}</strong><span>{labels.correct}</span></p>
        <p className="result-detail">{labels.wrong} <b>{answeredCount - correct}</b> · {exam.unanswered} <b>{examQuestionCount - answeredCount}</b></p>
        <div className="actions"><button className="primary" onClick={start}>{exam.another}</button></div>
        <ExamReview items={review} lang={lang} />
      </section>
    );
  }

  const question = questionsById.get(attempt.ids[attempt.index])!;
  const seconds = Math.max(0, Math.ceil((attempt.deadline - now) / 1000));
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const last = attempt.index === examQuestionCount - 1;
  return (
    <section className="panel" ref={panel}>
      <div className="stats">
        <span>{labels.question} <b>{attempt.index + 1} / {examQuestionCount}</b></span>
        <span role="timer">{exam.remaining} <b className="exam-time">{time}</b></span>
      </div>
      <div className="exam-answered">{exam.answered} {answeredCount} / {examQuestionCount}</div>
      <div className="progress" aria-hidden="true"><div style={{ width: `${answeredCount / examQuestionCount * 100}%` }} /></div>
      <h2 ref={heading} className="exam-question" tabIndex={-1} lang="de">{question.question.de}</h2>
      <QuestionChoices question={question} lang="de" selected={attempt.answers[question.id]} onChoose={choice => choose(question.id, choice)} />
      <div className="actions question-actions">
        <button className="secondary" onClick={() => goTo(attempt.index - 1)} disabled={attempt.index === 0}>{labels.back}</button>
        <button className="primary" onClick={last ? finish : () => goTo(attempt.index + 1)}>{last ? exam.finish : labels.next}</button>
      </div>
    </section>
  );
}

function App() {
  const [lang, setLang] = useState<Lang>(() => localStorage.getItem('language') === 'ru' ? 'ru' : 'de');
  const [mode, setMode] = useState(() => localStorage.getItem('site-mode') === 'exam' ? 'exam' : 'training');
  const [scope, setScope] = useState<Scope>(() => {
    const saved = localStorage.getItem('training-scope');
    return isScope(saved) ? saved : 'berlin';
  });
  const labels = text[lang];

  useEffect(() => {
    localStorage.setItem('language', lang);
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => localStorage.setItem('training-scope', scope), [scope]);
  useEffect(() => localStorage.setItem('site-mode', mode), [mode]);

  return (
    <main className="shell">
      <header>
        <div className="brand">
          <span className="flag">🇩🇪</span>
          <div><strong>Einbürgerungstest</strong><small>Deutschland · RU/DE</small></div>
        </div>
      </header>
      <section className="hero">
        <h1>{labels.title}</h1>
        <div className="mode-switch" role="group" aria-label={labels.modeLabel}>
          <button className="secondary" aria-pressed={mode === 'training'} onClick={() => setMode('training')}>{labels.mode}</button>
          <button className="secondary" aria-pressed={mode === 'exam'} onClick={() => setMode('exam')}>{labels.exam}</button>
        </div>
        {mode === 'training' && <p>{labels.intro}</p>}
        {mode === 'training' && <label className="catalog-scope">
          <span>{labels.scope}</span>
          <select value={scope} onChange={event => {
            const selected = event.target.value;
            if (isScope(selected)) setScope(selected);
          }}>
            <optgroup label={labels.states}>
              {stateOptions.map(({ id, name }) => <option key={id} value={id}>{name[lang]}</option>)}
            </optgroup>
            <option value="all">{labels.all}</option>
          </select>
        </label>}
      </section>
      {mode === 'training'
        ? <Training key={scope} scope={scope} lang={lang} setLang={setLang} />
        : <Exam lang={lang} setLang={setLang} />}
      <Sources lang={lang} />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
