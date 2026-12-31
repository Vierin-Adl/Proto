/** Polish statutory public holidays, computed for any year. Dates are UTC-based "YYYY-MM-DD". */
export type IsoDate = string;

export function toIso(year: number, month: number, day: number): IsoDate {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

/** Easter Sunday (Gregorian calendar, anonymous/Meeus algorithm). */
export function easterSunday(year: number): IsoDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return toIso(year, month, day);
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function polishHolidays(year: number): Map<IsoDate, string> {
  const easter = easterSunday(year);
  const holidays: [IsoDate, string][] = [
    [toIso(year, 1, 1), "Nowy Rok"],
    [easter, "Wielkanoc"],
    [addDays(easter, 1), "Poniedziałek Wielkanocny"],
    [toIso(year, 5, 1), "Święto Pracy"],
    [toIso(year, 5, 3), "Święto Konstytucji 3 Maja"],
    [addDays(easter, 49), "Zielone Świątki"],
    [addDays(easter, 60), "Boże Ciało"],
    [toIso(year, 8, 15), "Wniebowzięcie NMP"],
    [toIso(year, 11, 1), "Wszystkich Świętych"],
    [toIso(year, 11, 11), "Święto Niepodległości"],
    [toIso(year, 12, 25), "Boże Narodzenie (1. dzień)"],
    [toIso(year, 12, 26), "Boże Narodzenie (2. dzień)"],
  ];
  if (year >= 2011) holidays.push([toIso(year, 1, 6), "Trzech Króli"]);
  // Christmas Eve became a statutory day off in 2025.
  if (year >= 2025) holidays.push([toIso(year, 12, 24), "Wigilia"]);
  return new Map(holidays.sort(([a], [b]) => a.localeCompare(b)));
}
