// Invented disputes for the reels, in the style of "who's right" stories. Never real users' disputes.

export type ReelDispute = {
  id: string;
  lang?: "uk" | "en"; // default en
  question: string;
  nicknameA: string;
  nicknameB: string;
  positionA: string;
  positionB: string;
  // Ukrainian past forms and «правий/права» follow gender, which a name does not tell: set it here.
  femaleA?: boolean;
  femaleB?: boolean;
};

export const DISPUTES: ReelDispute[] = [
  {
    id: "plane-seat",
    question: "Is it rude to recline your seat on a plane?",
    nicknameA: "Jake",
    nicknameB: "Mia",
    positionA: "I paid for the seat. The button is there for a reason, so I can use it.",
    positionB: "On a short flight, while I'm eating? At least ask the person behind you first.",
  },
  {
    id: "split-bill",
    question: "Dinner with friends: split the bill evenly or pay for what you ordered?",
    nicknameA: "Chris",
    nicknameB: "Emma",
    positionA: "Splitting evenly is easier and friends don't count every dollar.",
    positionB: "I had a salad and water, they had steaks and wine. Why should I pay for that?",
  },
  {
    id: "great-wall",
    question: "Can you see the Great Wall of China from space with the naked eye?",
    nicknameA: "Tom",
    nicknameB: "Sara",
    positionA: "Of course. It's the only man-made thing visible from space, everybody knows that.",
    positionB: "It's a myth. The wall is narrow and the same color as the ground around it.",
  },
  {
    id: "hot-dog",
    question: "Is a hot dog a sandwich?",
    nicknameA: "Mike",
    nicknameB: "Lily",
    positionA: "Meat inside bread. That's literally what a sandwich is.",
    positionB: "Nobody walks into a restaurant and orders a sandwich expecting a hot dog.",
  },
  {
    id: "hot-dog-uk",
    lang: "uk",
    question: "Хот-дог це сендвіч?",
    nicknameA: "Максим",
    nicknameB: "Оля",
    femaleB: true,
    positionA: "М'ясо всередині хліба. Це буквально і є сендвіч.",
    positionB: "Ніхто не замовляє в ресторані сендвіч, щоб отримати хот-дог.",
  },
  {
    id: "plane-seat-uk",
    lang: "uk",
    question: "Чи неввічливо відкидати спинку крісла в літаку?",
    nicknameA: "Андрій",
    nicknameB: "Катя",
    femaleB: true,
    positionA: "Я заплатив за місце. Кнопка там не просто так, тож я можу нею користуватися.",
    positionB: "На короткому рейсі, поки я їм? Хоча б спитай того, хто сидить позаду.",
  },
  {
    id: "great-wall-uk",
    lang: "uk",
    question: "Чи видно Велику китайську стіну з космосу неозброєним оком?",
    nicknameA: "Тарас",
    nicknameB: "Соня",
    femaleB: true,
    positionA: "Звісно. Це єдина споруда, яку видно з космосу, це всі знають.",
    positionB: "Це міф. Стіна вузька і такого ж кольору, як земля навколо.",
  },
];
