// Invented promises to oneself for the «promise to yourself» reels (SelfPromise.tsx). Never real users' promises.
// Dreddi takes a person at their word on a promise to themselves, so a reel never shows him demanding proof.

export type SelfPromiseReel = {
  id: string;
  lang?: "uk" | "en"; // default en
  hook: string; // what people say every January
  hookTail: string; // the punch under it
  title: string; // the promise as it is written on Dreddi
  deadline: string;
  report: string; // what the person tells Dreddi at the deadline
  dreddi: string; // Dreddi's answer before closing the promise
  checkedOn: string;
};

export const SELF_PROMISES: SelfPromiseReel[] = [
  {
    id: "self-weight",
    hook: "“I'll lose 20 lbs by March.”",
    hookTail: "Again?",
    title: "Lose 20 lbs",
    deadline: "March 1",
    report: "Down 21 lbs. Scale photo attached.",
    dreddi: "Done before the deadline. Promise kept.",
    checkedOn: "Mar 1",
  },
  {
    id: "self-weight-uk",
    lang: "uk",
    hook: "«Скину 10 кг до березня»",
    hookTail: "Знову?",
    title: "Скинути 10 кг",
    deadline: "1 березня",
    report: "Мінус 11 кг. Фото ваг додав.",
    dreddi: "Виконано до дедлайну. Обіцянку дотримано.",
    checkedOn: "1 березня",
  },
];
