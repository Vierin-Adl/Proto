const UNITS = ["", "jeden", "dwa", "trzy", "cztery", "pięć", "sześć", "siedem", "osiem", "dziewięć"];
const TEENS = ["dziesięć", "jedenaście", "dwanaście", "trzynaście", "czternaście", "piętnaście", "szesnaście", "siedemnaście", "osiemnaście", "dziewiętnaście"];
const TENS = ["", "", "dwadzieścia", "trzydzieści", "czterdzieści", "pięćdziesiąt", "sześćdziesiąt", "siedemdziesiąt", "osiemdziesiąt", "dziewięćdziesiąt"];
const HUNDREDS = ["", "sto", "dwieście", "trzysta", "czterysta", "pięćset", "sześćset", "siedemset", "osiemset", "dziewięćset"];

type Forms = [one: string, few: string, many: string];
const SCALES: (Forms | null)[] = [
  null,
  ["tysiąc", "tysiące", "tysięcy"],
  ["milion", "miliony", "milionów"],
];

export const MAX_AMOUNT = 999_999_999.99;

function plural(n: number, [one, few, many]: Forms): string {
  if (n === 1) return one;
  const last = n % 10;
  const lastTwo = n % 100;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
}

function triple(n: number): string[] {
  const rest = n % 100;
  const words = [HUNDREDS[Math.floor(n / 100)]];
  if (rest >= 10 && rest < 20) words.push(TEENS[rest - 10]);
  else words.push(TENS[Math.floor(rest / 10)], UNITS[rest % 10]);
  return words.filter(Boolean);
}

export function integerToPolishWords(value: number): string {
  if (value === 0) return "zero";
  const words: string[] = [];
  for (let scale = SCALES.length - 1; scale >= 0; scale--) {
    const group = Math.floor(value / 1000 ** scale) % 1000;
    if (!group) continue;
    // "jeden tysiąc" (not just "tysiąc") matches the wording of the original protocol.
    words.push(...triple(group));
    const forms = SCALES[scale];
    if (forms) words.push(plural(group, forms));
  }
  return words.join(" ");
}

function split(amount: number): [zloty: number, grosze: number] {
  const total = Math.round(amount * 100);
  return [Math.floor(total / 100), total % 100];
}

/** e.g. 1000 -> "jeden tysiąc złotych 00/100" */
export function amountInWords(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0 || amount > MAX_AMOUNT) return "";
  const [zloty, grosze] = split(amount);
  const currency = plural(zloty, ["złoty", "złote", "złotych"]);
  return `${integerToPolishWords(zloty)} ${currency} ${String(grosze).padStart(2, "0")}/100`;
}

/** e.g. 1000 -> "1000", 1234.5 -> "1234,50" */
export function formatAmount(amount: number): string {
  const [zloty, grosze] = split(amount);
  return grosze ? `${zloty},${String(grosze).padStart(2, "0")}` : String(zloty);
}

/** As printed on the protocol: thousands are spaced from five digits up, e.g. "23 450". */
export function formatDocumentAmount(amount: number): string {
  const [zloty, decimals] = formatAmount(amount).split(",");
  const grouped = zloty.length > 4 ? zloty.replace(/\B(?=(\d{3})+$)/g, " ") : zloty;
  // The originals write 2105,5 rather than 2105,50.
  return decimals ? `${grouped},${decimals.replace(/0$/, "")}` : grouped;
}
