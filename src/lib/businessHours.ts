const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;
type DayKey = typeof DAYS[number];

interface DayHours {
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

type WeeklyHours = Partial<Record<DayKey, DayHours>>;

const isDayHours = (value: unknown): value is DayHours => {
  if (!value || typeof value !== "object") return false;
  const hours = value as Record<string, unknown>;
  return typeof hours.isOpen === "boolean"
    && typeof hours.openTime === "string"
    && typeof hours.closeTime === "string";
};

const minutesFromTime = (value: string): number | null => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

const getDayHours = (hours: unknown, day: DayKey): DayHours | null => {
  if (!hours || typeof hours !== "object" || Array.isArray(hours)) return null;
  const value = (hours as WeeklyHours)[day];
  return isDayHours(value) ? value : null;
};

export const isWithinOpeningHours = (date: Date, hours: unknown): boolean => {
  if (!Number.isFinite(date.getTime())) return false;

  const minute = date.getHours() * 60 + date.getMinutes();
  const dayIndex = date.getDay();
  const today = getDayHours(hours, DAYS[dayIndex]);

  if (today?.isOpen) {
    const opens = minutesFromTime(today.openTime);
    const closes = minutesFromTime(today.closeTime);
    if (opens !== null && closes !== null) {
      if (opens < closes && minute >= opens && minute < closes) return true;
      if (opens > closes && minute >= opens) return true;
    }
  }

  const previousDay = DAYS[(dayIndex + 6) % DAYS.length];
  const previous = getDayHours(hours, previousDay);
  if (previous?.isOpen && minute < (minutesFromTime(previous.closeTime) ?? 0)) {
    const opens = minutesFromTime(previous.openTime);
    const closes = minutesFromTime(previous.closeTime);
    if (opens !== null && closes !== null && opens > closes) return true;
  }

  return false;
};

export const isEstablishmentCurrentlyOpen = (
  manuallyOpen: boolean | null,
  hours: unknown,
  now: Date = new Date(),
): boolean => {
  if (manuallyOpen !== true) return false;

  const hasConfiguredHours = DAYS.some((day) => {
    const dayHours = getDayHours(hours, day);
    return dayHours
      && minutesFromTime(dayHours.openTime) !== null
      && minutesFromTime(dayHours.closeTime) !== null;
  });

  return !hasConfiguredHours || isWithinOpeningHours(now, hours);
};
