export type FormatDueDateOptions = {
  includeYear?: boolean;
  includeTime?: boolean;
  // 12-hour time («1:30 AM»). Only the homepage demo asks for it in English so far; the product keeps 24-hour.
  hour12?: boolean;
};

export const formatDueDate = (
  value: string | null,
  locale: string,
  options: FormatDueDateOptions = {}
) => {
  if (!value) return null;

  const { includeYear = true, includeTime = false, hour12 = false } = options;

  const dateOptions: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
  };

  if (includeYear) {
    dateOptions.year = "numeric";
  }

  try {
    const date = new Date(value);
    const dateText = new Intl.DateTimeFormat(locale, dateOptions).format(date);
    if (!includeTime) {
      return dateText;
    }
    const timeText = new Intl.DateTimeFormat(locale, {
      hour: hour12 ? "numeric" : "2-digit",
      minute: "2-digit",
      hour12,
    }).format(date);
    return `${dateText}, ${timeText}`;
  } catch {
    return value;
  }
};
