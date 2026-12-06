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

// Invented promises between two people for the «promise to a friend» reels (FriendPromise.tsx).
// I create the promise, the friend accepts the invite, Dreddi reminds him, he marks it done and I confirm.
// The other side confirms it was kept, not Dreddi: a reel never shows Dreddi checking the money.
export type FriendPromiseReel = {
  id: string;
  lang?: "uk" | "en"; // default en
  friend: string;
  chatPromise: string; // the promise as he writes it in the chat
  chatNoise: { me?: boolean; text?: string; image?: boolean }[]; // what buries it
  title: string; // the promise as it is written on Dreddi
  deadline: string;
  dayBefore: string;
  reminder: string; // the notification the day before
  report: string; // he marks it done
  reply: string; // what I answer before confirming
  reputation: string; // e.g. "Alex's reputation ↑"
};

export const FRIEND_PROMISES: FriendPromiseReel[] = [
  {
    id: "friend-500",
    friend: "Alex",
    chatPromise: "I'll pay you back the $500 by the 30th 👍",
    chatNoise: [{ text: "😂😂 look at this" }, { image: true }, { me: true, text: "lmao" }, { text: "did you see the game??" }, { image: true }, { me: true, text: "who's coming Saturday?" }, { text: "🔥🔥🔥" }],
    title: "Pay back $500",
    deadline: "Nov 30",
    dayBefore: "Nov 29",
    reminder: "Deadline tomorrow: pay back $500",
    report: "Sent it.",
    reply: "Got it 👍",
    reputation: "Alex's reputation ↑",
  },
  {
    id: "friend-500-uk",
    lang: "uk",
    friend: "Макс",
    chatPromise: "Віддам 20к до 30-го 👍",
    chatNoise: [{ text: "😂😂 глянь" }, { image: true }, { me: true, text: "ахаха" }, { text: "бачив матч??" }, { image: true }, { me: true, text: "хто в суботу?" }, { text: "🔥🔥🔥" }],
    title: "Повернути 20\u00a0000\u00a0грн",
    deadline: "30 листопада",
    dayBefore: "29 листопада",
    reminder: "Завтра дедлайн: повернути 20\u00a0000\u00a0грн",
    report: "Скинув.",
    reply: "Отримав 👍",
    reputation: "репутація Макса ↑",
  },
];
