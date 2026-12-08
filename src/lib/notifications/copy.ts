import {
  NotificationCopy,
  NotificationLocale,
  NotificationRole,
  NotificationType,
  normalizeNotificationType,
} from "./types";
import { stripTrailingPeriod } from "@/lib/text";
import { pledgeWording } from "@/lib/pledgeWording";

const fallbackLocale: NotificationLocale = "en";

const copyByLocale: Record<NotificationLocale, Record<NotificationType, NotificationCopy>> = {
  en: {
    accepted: {
      title: "Agreement accepted",
      body: "The other party accepted the agreement.",
      ctaLabel: "Open",
    },
    invite: {
      title: "New agreement invitation",
      body: "Confirm only if you’re ready to take responsibility",
      ctaLabel: "Review",
    },
    invite_followup: {
      title: "Agreement confirmed",
      body: "Responsibility is now active",
      ctaLabel: "Open",
    },
    invite_declined: {
      title: "Invite declined",
      body: "The invite was declined. No action needed.",
      ctaLabel: "",
    },
    invite_ignored: {
      title: "Invite awaiting response",
      body: "The invite still has no response. No action needed.",
      ctaLabel: "",
    },
    due_soon: {
      title: "Deadline approaching",
      body: "The due date is within 24 hours. Check the agreement details and plan completion.",
      ctaLabel: "View",
    },
    overdue: {
      title: "Agreement is overdue",
      body: "The due date has passed. Review the agreement and mark it completed if it’s done",
      ctaLabel: "Open",
    },
    marked_completed: {
      title: "Action needed",
      body: "Agreement marked completed. Confirm or dispute.",
      ctaLabel: "Review",
    },
    confirmed: {
      title: "Outcome confirmed",
      body: "The other party confirmed completion. Review the outcome details.",
      ctaLabel: "View",
    },
    disputed: {
      title: "Outcome disputed",
      body: "The deal was marked as not delivered",
      ctaLabel: "View",
    },
    public_agreement_accepted: {
      title: "Public agreement accepted",
      body: "The public agreement was accepted by the responsible side",
      ctaLabel: "Open",
    },
    public_agreement_completed: {
      title: "Agreement marked as completed",
      body: "The responsible side marked the agreement as completed",
      ctaLabel: "Open",
    },
    public_agreement_fulfilled: {
      title: "Agreement fulfilled",
      body: "The agreement was fulfilled",
      ctaLabel: "Open",
    },
    public_agreement_disputed: {
      title: "Agreement disputed",
      body: "The agreement was disputed",
      ctaLabel: "Open",
    },
    public_agreement_updated: {
      title: "New public update added",
      body: "Check the latest public update in this agreement",
      ctaLabel: "Open",
    },
    public_agreement_deadline: {
      title: "Agreement deadline reached",
      body: "The agreement deadline has been reached",
      ctaLabel: "Open",
    },
    agreement_updated: {
      title: "New agreement update",
      body: "The other side added an update to this agreement",
      ctaLabel: "Open",
    },
    // Deadline reminders name the promise ({title}); a date is left out, since the server does not
    // know the reader's time zone.
    reminder_halfway: {
      title: "Halfway there",
      body: "Half the time for “{title}” has passed. How's it going?",
      ctaLabel: "Open promise",
    },
    reminder_due_week: {
      title: "One week left",
      body: "“{title}” is due in a week",
      ctaLabel: "Open promise",
    },
    reminder_due_24h: {
      title: "Due in less than a day",
      body: "“{title}” is due within a day. Already done? Mark it.",
      ctaLabel: "Open promise",
    },
    deadline_passed: {
      title: "Deadline passed",
      body: "The deadline for “{title}” has passed. If you've kept it, mark it done.",
      ctaLabel: "Open promise",
    },
    deadline_passed_3d: {
      title: "Still open",
      body: "3 days past the deadline for “{title}”. If you've kept it, mark it done.",
      ctaLabel: "Open promise",
    },
    deadline_passed_7d: {
      title: "Last reminder",
      body: "A week past the deadline for “{title}”. Dreddi won't remind you again.",
      ctaLabel: "Open promise",
    },
    outcome_check: {
      title: "Was it kept?",
      body: "The deadline for “{title}” has passed. Tell Dreddi if the promise was kept.",
      ctaLabel: "Answer",
    },
    not_accepted_reminder: {
      title: "Not accepted yet",
      body: "“{title}” is due within a day, but the other side hasn't accepted it. Send them the link again.",
      ctaLabel: "Send the link",
    },
    reminder_deadline: {
      title: "Deadline passed",
      body: "The deadline has passed. Review the agreement and complete the needed actions",
      ctaLabel: "Open",
    },
    manual_reminder: {
      title: "Agreement reminder",
      body: "Review the agreement and mark it completed if it’s done",
      ctaLabel: "Open",
    },
    reminder_overdue: {
      title: "Agreement is overdue",
      body: "The due date has passed. Review the agreement and mark it completed if it’s done",
      ctaLabel: "Open",
    },
    reminder_manual: {
      title: "Reminder",
      body: "The other side sent a reminder. Open the agreement and take the next step.",
      ctaLabel: "Open",
    },
    completion_waiting: {
      title: "Action needed",
      body: "Agreement marked completed. Confirm or dispute.",
      ctaLabel: "Review",
    },
    completion_followup: {
      title: "Outcome confirmed",
      body: "The other party confirmed completion. Review the outcome details.",
      ctaLabel: "View",
    },
    dispute: {
      title: "Outcome disputed",
      body: "The deal was marked as not delivered",
      ctaLabel: "View",
    },
    invite_withdrawn: {
      title: "Agreement withdrawn",
      body: "The agreement was withdrawn by the creator before acceptance.",
      ctaLabel: "View",
    },
    counter_condition_proposed: {
      title: "Counter-obligation proposed",
      body: "Review and confirm or cancel the agreement.",
      ctaLabel: "Review",
    },
    counter_condition_confirmed: {
      title: "Counter-obligation confirmed",
      body: "The agreement is now active.",
      ctaLabel: "Open",
    },
    counter_condition_rejected: {
      title: "Agreement cancelled",
      body: "The creator did not accept your obligation.",
      ctaLabel: "Open",
    },
    completion_final_notice: {
      title: "Final reminder",
      body: "If you don't confirm or dispute by {date}, the promise will be counted as kept",
      ctaLabel: "Review",
    },
    completion_auto_confirmed: {
      title: "Promise counted as kept",
      body: "The promise was counted as kept without your answer",
      ctaLabel: "View",
    },
    dispute_wording: {
      title: "Who's right?",
      body: "{nickname} suggests a different wording",
      ctaLabel: "Open",
    },
    dispute_verdict: {
      title: "Who's right?",
      body: "Dreddi gave a verdict on «{question}»",
      ctaLabel: "Open",
    },
    dispute_reply: {
      title: "Who's right?",
      body: "{nickname} disagrees with the verdict and sent a reply",
      ctaLabel: "Open",
    },
    dispute_reviewed: {
      title: "Who's right?",
      body: "Dreddi reviewed the verdict after the replies",
      ctaLabel: "Open",
    },
    admin_new_feedback: {
      title: "New feedback submitted",
      body: "A user submitted new feedback.",
      ctaLabel: "Open",
    },
  },
  uk: {
    accepted: {
      title: "Домовленість прийнято",
      body: "Інша сторона прийняла домовленість.",
      ctaLabel: "Відкрити",
    },
    invite: {
      title: "Запрошення до домовленості",
      body: "Підтверджуйте лише якщо готові взяти відповідальність",
      ctaLabel: "Переглянути",
    },
    invite_followup: {
      title: "Домовленість підтверджено",
      body: "Відповідальність активна",
      ctaLabel: "Відкрити",
    },
    invite_declined: {
      title: "Запрошення відхилено",
      body: "Запрошення було відхилено. Дій не потрібно.",
      ctaLabel: "",
    },
    invite_ignored: {
      title: "Запрошення без відповіді",
      body: "Запрошення досі без відповіді. Дій не потрібно.",
      ctaLabel: "",
    },
    due_soon: {
      title: "Наближається дедлайн",
      body: "Дедлайн уже в межах 24 годин. Перегляньте деталі угоди та сплануйте завершення.",
      ctaLabel: "Переглянути",
    },
    overdue: {
      title: "Дедлайн минув",
      body: "Термін минув. Перегляньте угоду та позначте виконаною, якщо все завершено",
      ctaLabel: "Відкрити",
    },
    marked_completed: {
      title: "Потрібна дія",
      body: "Домовленість позначено виконаною. Підтвердіть або оскаржте.",
      ctaLabel: "Перевірити",
    },
    confirmed: {
      title: "Результат підтверджено",
      body: "Інша сторона підтвердила виконання. Перегляньте деталі результату.",
      ctaLabel: "Переглянути",
    },
    disputed: {
      title: "Результат оскаржено",
      body: "Угоду позначено як не виконану",
      ctaLabel: "Переглянути",
    },
    public_agreement_accepted: {
      title: "Публічну угоду прийнято",
      body: "Публічну угоду прийнято відповідальною стороною",
      ctaLabel: "Відкрити",
    },
    public_agreement_completed: {
      title: "Угоду позначено як виконану",
      body: "Відповідальна сторона позначила угоду як виконану",
      ctaLabel: "Відкрити",
    },
    public_agreement_fulfilled: {
      title: "Угоду дотримано",
      body: "Угоду дотримано",
      ctaLabel: "Відкрити",
    },
    public_agreement_disputed: {
      title: "Угоду оскаржено",
      body: "Угоду оскаржено",
      ctaLabel: "Відкрити",
    },
    public_agreement_updated: {
      title: "Додано нове публічне оновлення",
      body: "Перегляньте останнє публічне оновлення в цій угоді",
      ctaLabel: "Відкрити",
    },
    public_agreement_deadline: {
      title: "Дедлайн угоди досягнуто",
      body: "Дедлайн угоди досягнуто",
      ctaLabel: "Відкрити",
    },
    agreement_updated: {
      title: "Нове оновлення угоди",
      body: "Інша сторона додала оновлення до цієї угоди",
      ctaLabel: "Відкрити",
    },
    reminder_halfway: {
      title: "Пройшла половина строку",
      body: "Обіцянка «{title}»: половина часу позаду. Як просувається?",
      ctaLabel: "Відкрити обіцянку",
    },
    reminder_due_week: {
      title: "До дедлайну тиждень",
      body: "Обіцянка «{title}» має бути виконана за тиждень",
      ctaLabel: "Відкрити обіцянку",
    },
    reminder_due_24h: {
      title: "До дедлайну менше доби",
      body: "Обіцянка «{title}» має бути виконана протягом доби. Вже виконали? Позначте це.",
      ctaLabel: "Відкрити обіцянку",
    },
    deadline_passed: {
      title: "Дедлайн минув",
      body: "Строк обіцянки «{title}» минув. Якщо ви її виконали, позначте це.",
      ctaLabel: "Відкрити обіцянку",
    },
    deadline_passed_3d: {
      title: "Обіцянка досі відкрита",
      body: "Минуло 3 дні після дедлайну «{title}». Якщо ви її виконали, позначте це.",
      ctaLabel: "Відкрити обіцянку",
    },
    deadline_passed_7d: {
      title: "Останнє нагадування",
      body: "Минув тиждень після дедлайну «{title}». Більше Дредді не нагадуватиме.",
      ctaLabel: "Відкрити обіцянку",
    },
    outcome_check: {
      title: "Обіцянку виконали?",
      body: "Дедлайн «{title}» минув. Скажіть Дредді, чи слово дотримано.",
      ctaLabel: "Відповісти",
    },
    not_accepted_reminder: {
      title: "Обіцянку ще не прийняли",
      body: "До дедлайну «{title}» менше доби, а інша сторона ще не прийняла обіцянку. Надішліть їй посилання ще раз.",
      ctaLabel: "Надіслати посилання",
    },
    reminder_deadline: {
      title: "Дедлайн минув",
      body: "Термін виконання вже минув. Перегляньте угоду та виконайте потрібні дії",
      ctaLabel: "Відкрити",
    },
    manual_reminder: {
      title: "Нагадування про угоду",
      body: "Перегляньте угоду та позначте виконаною, якщо все завершено",
      ctaLabel: "Відкрити",
    },
    reminder_overdue: {
      title: "Дедлайн минув",
      body: "Термін минув. Перегляньте угоду та позначте виконаною, якщо все завершено",
      ctaLabel: "Відкрити",
    },
    reminder_manual: {
      title: "Нагадування",
      body: "Інша сторона надіслала нагадування. Відкрийте угоду та виконайте наступну дію.",
      ctaLabel: "Відкрити",
    },
    completion_waiting: {
      title: "Потрібна дія",
      body: "Домовленість позначено виконаною. Підтвердіть або оскаржте.",
      ctaLabel: "Перевірити",
    },
    completion_followup: {
      title: "Результат підтверджено",
      body: "Інша сторона підтвердила виконання. Перегляньте деталі результату.",
      ctaLabel: "Переглянути",
    },
    dispute: {
      title: "Результат оскаржено",
      body: "Угоду позначено як не виконану",
      ctaLabel: "Переглянути",
    },
    invite_withdrawn: {
      title: "Угоду відкликано",
      body: "Угоду відкликав ініціатор до прийняття.",
      ctaLabel: "Переглянути",
    },
    counter_condition_proposed: {
      title: "Запропоновано зустрічне зобов'язання",
      body: "Перегляньте та підтвердіть або скасуйте угоду.",
      ctaLabel: "Переглянути",
    },
    counter_condition_confirmed: {
      title: "Зустрічне зобов'язання підтверджено",
      body: "Угода тепер активна.",
      ctaLabel: "Відкрити",
    },
    counter_condition_rejected: {
      title: "Домовленість скасовано",
      body: "Автор не прийняв ваше зобов'язання.",
      ctaLabel: "Відкрити",
    },
    completion_final_notice: {
      title: "Останнє нагадування",
      body: "Якщо не підтвердите або не оскаржите до {date}, обіцянку буде зараховано",
      ctaLabel: "Перевірити",
    },
    completion_auto_confirmed: {
      title: "Обіцянку зараховано",
      body: "Обіцянку зараховано без вашої відповіді",
      ctaLabel: "Переглянути",
    },
    dispute_wording: {
      title: "Хто правий?",
      body: "{nickname} пропонує інше формулювання питання",
      ctaLabel: "Відкрити",
    },
    dispute_verdict: {
      title: "Хто правий?",
      body: "Дредді виніс вердикт у суперечці «{question}»",
      ctaLabel: "Відкрити",
    },
    dispute_reply: {
      title: "Хто правий?",
      body: "{nickname} не згоден з вердиктом і надіслав репліку",
      ctaLabel: "Відкрити",
    },
    dispute_reviewed: {
      title: "Хто правий?",
      body: "Дредді переглянув вердикт після реплік",
      ctaLabel: "Відкрити",
    },
    admin_new_feedback: {
      title: "Новий фідбек",
      body: "Користувач залишив новий фідбек.",
      ctaLabel: "Відкрити",
    },
  },
};

const roleOverrides: Record<NotificationLocale, Partial<Record<NotificationType, Partial<Record<NotificationRole, NotificationCopy>>>>> = {
  en: {
    invite_followup: {
      creator: {
        title: "Agreement accepted",
        body: "The other side accepted the invite",
        ctaLabel: "Open",
      },
    },
    overdue: {
      creator: {
        title: "Agreement overdue",
        body: "An agreement you’re waiting for is overdue",
        ctaLabel: "Open",
      },
    },
    completion_auto_confirmed: {
      executor: {
        title: "Promise counted as kept",
        body: "Promise counted as kept: the other side didn't answer in 14 days",
        ctaLabel: "View",
      },
    },
  },
  uk: {
    invite_followup: {
      creator: {
        title: "Домовленість прийнято",
        body: "Інша сторона прийняла запрошення",
        ctaLabel: "Відкрити",
      },
    },
    overdue: {
      creator: {
        title: "Домовленість прострочена",
        body: "Домовленість, на яку ви очікуєте, прострочена",
        ctaLabel: "Відкрити",
      },
    },
    completion_auto_confirmed: {
      executor: {
        title: "Обіцянку зараховано",
        body: "Обіцянку зараховано: інша сторона не відповіла за 14 днів",
        ctaLabel: "Переглянути",
      },
    },
  },
};

const followupOverrides: Record<NotificationLocale, {
  invite: string;
  completion24: string;
  completion72: string;
}> = {
  en: {
    invite: "Still pending. Confirm or decline.",
    completion24: "Pending confirmation. Someone’s reputation depends on it.",
    completion72: "Still pending. Please confirm or dispute.",
  },
  uk: {
    invite: "Все ще очікує. Підтвердьте або відхиліть.",
    completion24: "Очікує підтвердження. Від цього залежить чиясь репутація.",
    completion72: "Все ще очікує. Підтвердіть або оскаржте.",
  },
};

export type NotificationCopyOptions = {
  locale: NotificationLocale;
  type: NotificationType;
  role?: NotificationRole;
  followup?: "invite" | "completion24" | "completion72";
  delta?: number | null;
  // Fills {date} in the text, in the reader's language (Kyiv time).
  date?: string | null;
  // Fills other {name} placeholders as given.
  params?: Record<string, string>;
};

export const getNotificationCopy = ({
  locale,
  type,
  role,
  followup,
  delta,
  date,
  params,
}: NotificationCopyOptions) => {
  const normalizedType = normalizeNotificationType(type);
  const baseLocale = copyByLocale[locale] ? locale : fallbackLocale;
  const base = copyByLocale[baseLocale][normalizedType];
  const roleOverride = role ? roleOverrides[baseLocale]?.[normalizedType]?.[role] : undefined;

  let body = roleOverride?.body ?? base.body;
  const title = roleOverride?.title ?? base.title;
  const ctaLabel = roleOverride?.ctaLabel ?? base.ctaLabel;

  if (normalizedType === "invite" && followup === "invite") {
    body = followupOverrides[baseLocale].invite;
  }

  if (normalizedType === "completion_waiting" && followup === "completion24") {
    body = followupOverrides[baseLocale].completion24;
  }

  if (normalizedType === "completion_waiting" && followup === "completion72") {
    body = followupOverrides[baseLocale].completion72;
  }

  if (normalizedType === "completion_followup" && typeof delta === "number") {
    const formatted = delta >= 0 ? `+${delta}` : `${delta}`;
    body = baseLocale === "uk"
      ? `Репутацію оновлено: ${formatted}`
      : `Reputation updated: ${formatted}`;
  }

  if (date && body.includes("{date}")) {
    const formatted = new Intl.DateTimeFormat(baseLocale === "uk" ? "uk-UA" : "en-US", {
      timeZone: "Europe/Kyiv",
      day: "numeric",
      month: "long",
    }).format(new Date(date));
    body = body.replace("{date}", formatted);
  }

  // Params go in after the wording swap: they carry what people typed (a promise title), which
  // must reach the reader as written, «deal» included.
  let finalBody = stripTrailingPeriod(pledgeWording(body));
  for (const [key, value] of Object.entries(params ?? {})) finalBody = finalBody.split(`{${key}}`).join(value);

  return {
    title: stripTrailingPeriod(pledgeWording(title)),
    body: finalBody,
    ctaLabel,
  };
};
