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
  chatNoise: { me?: boolean; from?: string; text?: string; image?: boolean | string }[]; // what buries it; image: a file in public/ or a placeholder
  chatTitle?: string; // a group chat: its name above, sender names on others' messages
  chatMembers?: string; // e.g. "4 учасники"
  // Ending, if set: at the deadline Dreddi asks me «was it kept?» (outcome_check) and I confirm, instead of my reply.
  outcomeCheck?: { title: string; body: string; button: string };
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
  {
    id: "friend-move",
    friend: "Alex",
    chatPromise: "I'll be there Saturday at 10 with the truck to help you move 💪",
    chatTitle: "Moving 🚚",
    chatMembers: "4 members",
    chatNoise: [{ from: "Sam", text: "😂😂 look at this" }, { from: "Sam", image: "memes/cat-scream.jpg" }, { me: true, text: "lmao" }, { from: "Kate", text: "anyone watched the new season?" }, { from: "Kate", image: "memes/pug-blanket.jpg" }, { me: true, text: "coffee Saturday?" }, { from: "Sam", text: "🔥🔥🔥" }],
    title: "Help with the move",
    deadline: "Sat, 10:00 AM",
    dayBefore: "Friday",
    // As the site sends it since 2026-12-07 (reminder_due_24h).
    reminder: "Due in less than a day: “Help with the move”",
    report: "Downstairs, come on out 🚚",
    reply: "Coming!",
    // As the site sends it since 2026-12-07; «Confirm completion» is the button on the promise page.
    outcomeCheck: { title: "Was it kept?", body: "The deadline for “Help with the move” has passed. Tell Dreddi if the promise was kept.", button: "Confirm completion" },
    reputation: "Alex's reputation ↑",
  },
  {
    id: "friend-move-uk",
    lang: "uk",
    friend: "Макс",
    chatPromise: "В суботу о 10 буду з машиною, допоможу з переїздом 💪",
    chatTitle: "Переїзд 🚚",
    chatMembers: "4 учасники",
    chatNoise: [{ from: "Сашко", text: "😂😂 глянь" }, { from: "Сашко", image: "memes/cat-scream.jpg" }, { me: true, text: "ахаха" }, { from: "Іра", text: "хто дивився новий сезон?" }, { from: "Іра", image: "memes/pug-blanket.jpg" }, { me: true, text: "хто в суботу на каву?" }, { from: "Сашко", text: "🔥🔥🔥" }],
    title: "Допомогти з переїздом",
    deadline: "субота, 10:00",
    dayBefore: "п'ятниця",
    reminder: "До дедлайну менше доби: «Допомогти з переїздом»",
    report: "Під'їхав, виходь 🚚",
    reply: "Біжу!",
    outcomeCheck: { title: "Обіцянку виконали?", body: "Дедлайн «Допомогти з переїздом» минув. Скажіть Дредді, чи слово дотримано.", button: "Підтвердити виконання" },
    reputation: "репутація Макса ↑",
  },
];
