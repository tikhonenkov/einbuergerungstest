import catalog from './catalog.json';

export type Lang = 'de' | 'ru';
type State = keyof typeof catalog.states;
export type Scope = State | 'all';
type Localized<T> = Record<Lang, T>;

export type Question = {
  id: string;
  question: Localized<string>;
  options: Localized<string[]>;
  correctIndex: number;
  image?: string;
  imageCredit?: string;
  state?: Localized<string>;
};

const general: Question[] = catalog.general;

export const stateOptions = (Object.keys(catalog.states) as State[]).map(id => ({
  id,
  name: catalog.states[id].name,
}));

const regionalQuestions = stateOptions.map(({ id, name }) => ({
  id,
  questions: catalog.states[id].questions.map(question => ({ ...question, state: name })),
}));

export const trainingQuestions = {
  ...Object.fromEntries(regionalQuestions.map(({ id, questions }) => [id, [...general, ...questions]])),
  all: [...general, ...regionalQuestions.flatMap(region => region.questions)],
} as Record<Scope, Question[]>;

export function isScope(value: string | null): value is Scope {
  return value !== null && Object.hasOwn(trainingQuestions, value);
}
