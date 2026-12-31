/**
 * Draws the variable text onto the cleaned original template.
 * Coordinates are the ones measured on the original document (PDF points, A4).
 * Liberation Sans has the same metrics as the Arial used there.
 */
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont } from "pdf-lib";
import { formatPl, type IsoDate } from "@/lib/dates/period";
import type { CompanyId } from "@/lib/companies";
import { amountInWords, formatDocumentAmount } from "@/lib/money/amount";

export interface ProtocolData {
  company: CompanyId;
  /** Additional remuneration, listed under "Dodatkowe uwagi". */
  extras: number[];
  issueCity: string;
  issueDate: IsoDate;
  contractDate: IsoDate;
  periodStart: IsoDate;
  periodEnd: IsoDate;
  amount: number;
  hours: number;
  contractor: { fullName: string; street: string; postalCode: string; city: string; nip: string };
  client: { name: string; street: string; postalCode: string; city: string; nip: string };
}

export interface ProtocolAssets {
  template: ArrayBuffer | Uint8Array;
  font: ArrayBuffer | Uint8Array;
}

const SIZE = 11;
const LEFT = 68.31;
const RIGHT_EDGE = 528.35;
const PARAGRAPH_WIDTH = 454; // reproduces the line breaks of the original
const LINE = 13.278;
const INK = rgb(0, 0, 0.039);
const INDENTED = 69.064;
/** Nothing may run into the signature lines below this height. */
const LOWEST_LINE = 188;
export const MAX_EXTRAS = 3;

/** Vertical positions measured on each company's original protocol. */
const LAYOUT: Record<CompanyId, { client: number[]; contractor: number[]; paragraph: number; hoursSuffix: string }> = {
  rtb: {
    client: [599.031, 585.697, 572.364, 559.03],
    contractor: [521.03, 507.696, 494.363, 481.029],
    paragraph: 393.807,
    hoursSuffix: "",
  },
  adlook: {
    client: [601.5, 587.5, 573.5, 559.5],
    contractor: [507.37, 494.03, 480.7, 467.36],
    paragraph: 380.14,
    hoursSuffix: ".",
  },
};

export function wrapText(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(next, size) > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return line ? [...lines, line] : lines;
}

export async function generateProtocol(data: ProtocolData, assets: ProtocolAssets): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(assets.template);
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(assets.font, { subset: true });
  const page = pdf.getPage(0);

  /** One line, shrunk if it would run past the right margin. */
  const draw = (value: string, x: number, y: number) => {
    const size = Math.min(SIZE, (SIZE * (RIGHT_EDGE - x)) / font.widthOfTextAtSize(value, SIZE));
    page.drawText(value, { x, y, size, font, color: INK });
  };

  const issue = `${data.issueCity}, ${formatPl(data.issueDate)}`;
  draw(issue, RIGHT_EDGE - font.widthOfTextAtSize(issue, SIZE), 762.281);
  draw(formatPl(data.contractDate), 162.94, 648.885);

  const layout = LAYOUT[data.company];
  const party = (p: ProtocolData["client"]) => [p.name, p.street, `${p.postalCode} ${p.city}`, `NIP: ${p.nip}`];
  party(data.client).forEach((line, i) => draw(line, LEFT, layout.client[i]));
  party({ ...data.contractor, name: data.contractor.fullName }).forEach((line, i) =>
    draw(line, LEFT, layout.contractor[i]),
  );

  /** Wraps the text from y downwards and returns the height of its last line. */
  const block = (text: string, x: number, y: number) => {
    const lines = wrapText(text, font, SIZE, PARAGRAPH_WIDTH);
    lines.forEach((line, i) => draw(line, x, y - i * LINE));
    return y - (lines.length - 1) * LINE;
  };
  const words = (amount: number) => `(słownie: ${amountInWords(amount)}) złotych netto.`;

  let y = block(
    `Wynagrodzenie za wykonane usługi za okres od ${formatPl(data.periodStart)} do ${formatPl(data.periodEnd)} ` +
      `zgodnie z umową wynosi ${formatDocumentAmount(data.amount)}zł ${words(data.amount)}`,
    LEFT,
    layout.paragraph,
  );
  y = block(
    `Liczba godzin świadczenia usług w powyższym okresie wyniosła: ${String(data.hours).replace(".", ",")}${layout.hoursSuffix}`,
    INDENTED,
    y - 25.972,
  );
  if (data.extras.length) {
    y = block("Dodatkowe uwagi:", INDENTED, y - 26.56);
    for (const extra of data.extras) {
      y = block(
        `dodatkowe wynagrodzenie zgodnie z umową wyniosło ${formatDocumentAmount(extra)} zł ${words(extra)}`,
        INDENTED,
        y - LINE,
      );
    }
  }
  if (y < LOWEST_LINE) throw new Error("The text does not fit on one page. Remove an additional payment.");

  pdf.setTitle(`Protokół z wykonania usługi ${data.periodEnd.slice(5, 7)}.${data.periodEnd.slice(0, 4)}`);
  pdf.setAuthor(data.contractor.fullName);
  return pdf.save();
}
