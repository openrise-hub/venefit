import { generatePlanDates, LB_PER_KG, type WeightUnit } from '../../shared/domain';
import { getIntlLocale, type Locale } from './i18n';

export { generatePlanDates as generateReplicatedDates };

export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getUpcomingDateISO(daysAhead = 28): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return formatDateISO(date);
}

export function formatDisplayDate(dateStr: string, locale?: Locale): string {
  if (!dateStr) return '';
  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  if (!yearStr || !monthStr || !dayStr) return dateStr;
  const date = new Date(Number.parseInt(yearStr, 10), Number.parseInt(monthStr, 10) - 1, Number.parseInt(dayStr, 10));
  return date.toLocaleDateString(getIntlLocale(locale), { weekday: 'short', day: 'numeric', month: 'short' });
}

export function getWeekDays(
  centerDateStr: string,
  locale?: Locale
): Array<{ dateStr: string; dayName: string; dayNum: number; isToday: boolean }> {
  const centerDate = new Date(`${centerDateStr}T00:00:00`);
  const dayOfWeek = centerDate.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(centerDate);
  monday.setDate(centerDate.getDate() + diffToMonday);

  const todayStr = formatDateISO(new Date());
  const intlLocale = getIntlLocale(locale);
  const week = [];

  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const dStr = formatDateISO(d);
    const dayNameShort = d.toLocaleDateString(intlLocale, { weekday: 'short' });
    week.push({
      dateStr: dStr,
      dayName: dayNameShort.charAt(0).toUpperCase() + dayNameShort.slice(1).replace(/\.$/, ''),
      dayNum: d.getDate(),
      isToday: dStr === todayStr
    });
  }

  return week;
}

export const getWeekDates = getWeekDays;

export function convertWeight(val: string | number, fromUnit: WeightUnit, toUnit: WeightUnit): string {
  if (!val || Number.isNaN(Number(val))) return '';
  const num = Number.parseFloat(String(val));
  if (fromUnit === toUnit) return String(num);
  if (fromUnit === 'kg' && toUnit === 'lb') return (num * LB_PER_KG).toFixed(1);
  return (num / LB_PER_KG).toFixed(1);
}

export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function calculatePlanDates({
  durationWeeks,
  startDayId = 1,
  startedBefore = false,
  referenceDate = new Date()
}: {
  durationWeeks: number;
  startDayId?: number;
  startedBefore?: boolean;
  referenceDate?: Date;
}): { startDateStr: string; endDateStr: string; startDate: Date; endDate: Date } {
  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);
  const todayDay = today.getDay();

  const startDate = new Date(today);
  if (startedBefore) {
    const daysSinceMonday = todayDay === 0 ? 6 : todayDay - 1;
    const targetOffset = startDayId === 0 ? 6 : startDayId - 1;
    startDate.setDate(today.getDate() - daysSinceMonday + targetOffset);
  } else {
    const daysToAdd = (startDayId - todayDay + 7) % 7;
    startDate.setDate(today.getDate() + daysToAdd);
  }

  const weeks = Math.max(1, durationWeeks);
  const endDate = new Date(startDate);
  endDate.setDate(startDate.getDate() + (weeks * 7 - 1));

  return {
    startDate,
    endDate,
    startDateStr: formatDateISO(startDate),
    endDateStr: formatDateISO(endDate)
  };
}
