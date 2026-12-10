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
  // «vote» (from 2026-12-09): no verdict in the video, it ends on «А ти як думаєш? dreddi.com/vote», where the
  // verdict is, so the viewer has a reason to go. Default: the verdict is shown.
  // «full» (from 2026-12-10): the verdict is shown, then the end card sends to dreddi.com/vote for the full one.
  ending?: "verdict" | "vote" | "full";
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
  {
    id: "dishes",
    question: "Ben cooked dinner. Who does the dishes?",
    nicknameA: "Ben",
    nicknameB: "Chloe",
    femaleB: true,
    positionA: "I spent two hours cooking. It's only fair that you do the dishes.",
    positionB: "I didn't ask for a dinner with ten pots. Whoever makes the mess cleans it up.",
    ending: "vote",
  },
  {
    id: "dishes-uk",
    lang: "uk",
    question: "Хто миє посуд, якщо вечерю готував Сашко?",
    nicknameA: "Сашко",
    nicknameB: "Ліна",
    femaleB: true,
    positionA: "Я дві години готував. Справедливо, що посуд миєш ти.",
    positionB: "Я не просила вечерю на десять каструль. Посуд миє той, хто набруднив.",
    ending: "vote",
  },
  {
    id: "split-bill-uk",
    lang: "uk",
    question: "Вечеря з друзями: ділити рахунок порівну чи кожен платить за своє?",
    nicknameA: "Дмитро",
    nicknameB: "Оксана",
    femaleB: true,
    positionA: "Ділити порівну простіше, і друзі не рахують кожну гривню.",
    positionB: "Я взяла салат і воду, а вони стейки і вино. Чому я маю за це платити?",
  },
  {
    id: "after-six",
    question: "Is eating after 6 pm bad for you?",
    nicknameA: "Mark",
    nicknameB: "Emily",
    femaleB: true,
    positionA: "Everything you eat after 6 turns into fat. In the evening your body stops burning energy.",
    positionB: "What matters is how much you eat in a day, not what time it is.",
    ending: "vote",
  },
  {
    id: "after-six-uk",
    lang: "uk",
    question: "Чи шкідливо їсти після шостої вечора?",
    nicknameA: "Олег",
    nicknameB: "Іра",
    femaleB: true,
    positionA: "Після шостої все йде в жир. Увечері організм уже не витрачає енергію.",
    positionB: "Важить, скільки ти з'їв за день, а не о котрій годині.",
    ending: "vote",
  },
  {
    id: "new-year",
    question: "Last New Year's was at Jake's parents'. Where this year?",
    nicknameA: "Emma",
    nicknameB: "Jake",
    femaleA: true,
    positionA: "We spent last New Year's with your parents. This year it's my parents' turn.",
    positionB: "My whole family gets together at my parents'. Yours are four hours away.",
    ending: "vote",
  },
  {
    id: "new-year-uk",
    lang: "uk",
    question: "Де зустрічати Новий рік, якщо минулого разу були в батьків Макса?",
    nicknameA: "Оля",
    nicknameB: "Макс",
    femaleA: true,
    positionA: "Минулого року ми були в твоїх. Цього року черга моїх, це чесно.",
    positionB: "У моїх збирається вся родина. А до твоїх чотири години їхати.",
    ending: "vote",
  },
  {
    id: "christmas-tree",
    question: "Real Christmas tree or fake: which is greener?",
    nicknameA: "Emma",
    nicknameB: "Jake",
    femaleA: true,
    positionA: "Real trees are grown on farms, and new ones are planted to replace the ones cut down.",
    positionB: "You buy a fake tree once and it lasts for years.",
    ending: "full",
  },
  {
    id: "christmas-tree-uk",
    lang: "uk",
    question: "Жива ялинка чи штучна: що екологічніше?",
    nicknameA: "Оля",
    nicknameB: "Макс",
    femaleA: true,
    positionA: "Живі ялинки вирощують на фермах, і замість зрізаних садять нові.",
    positionB: "Штучну купуєш один раз, і вона служить роками.",
    ending: "full",
  },
];
