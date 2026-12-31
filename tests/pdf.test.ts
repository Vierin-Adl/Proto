import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { protocolFilename } from "@/lib/pdf/filename";
import { generateProtocol, type ProtocolData } from "@/lib/pdf/generate";
import { sample } from "./sample";

const load = (company: string) => ({
  template: readFileSync(`public/template/${company}.pdf`),
  font: readFileSync("public/fonts/LiberationSans-Regular.ttf"),
});
const assets = load("rtb");
const adlook = load("adlook");

async function read(bytes: Uint8Array) {
  const doc = await getDocument({ data: new Uint8Array(bytes) }).promise;
  const page = await doc.getPage(1);
  const items = (await page.getTextContent()).items.flatMap((i) =>
    "str" in i && i.str.trim() ? [{ str: i.str, x: i.transform[4], y: i.transform[5], width: i.width }] : []);
  return {
    pages: doc.numPages,
    annotations: await page.getAnnotations(),
    items,
    // Lines in reading order, whitespace normalised.
    text: [...items]
      .sort((a, b) => (Math.abs(a.y - b.y) > 1 ? b.y - a.y : a.x - b.x))
      .map((i) => i.str).join(" ").replace(/\s+/g, " "),
  };
}

describe("PDF", () => {
  it.each(["rtb", "adlook"])("the %s template contains only fixed wording", async (company) => {
    const template = await read(load(company).template);
    expect(template.annotations).toEqual([]);
    expect(template.text).not.toMatch(/\d/);
  });

  it("lays out the Adlook protocol with its additional payments", async () => {
    const data: ProtocolData = { ...sample.data, company: "adlook", amount: 23450, extras: [350, 2105.5] };
    const { text, items } = await read(await generateProtocol(data, adlook));
    expect(text).toContain("wynosi 23 450zł (słownie: dwadzieścia trzy tysiące czterysta pięćdziesiąt złotych 00/100) złotych netto.");
    expect(text).toContain("wyniosła: 160. Dodatkowe uwagi: dodatkowe wynagrodzenie zgodnie z umową wyniosło 350 zł");
    expect(text).toContain("wyniosło 2105,5 zł (słownie: dwa tysiące sto pięć złotych 50/100) złotych netto.");
    expect(items.find((i) => i.str === "Dodatkowe uwagi:")!.y).toBeCloseTo(301.06, 1);
  });

  it("fits three large additional payments above the signatures", async () => {
    const extras = [44_444.44, 77_777.77, 99_999.99];
    for (const [company, template] of [["rtb", assets], ["adlook", adlook]] as const) {
      const { items } = await read(await generateProtocol({ ...sample.data, company, amount: 77_777.77, extras }, template));
      const body = items.filter((i) => i.y < 400 && i.y > 175);
      expect(Math.min(...body.map((i) => i.y))).toBeGreaterThanOrEqual(188);
    }
  });

  it("refuses text that would run into the signatures", async () => {
    const huge = 777_777_777.77;
    const data: ProtocolData = { ...sample.data, company: "adlook", amount: huge, extras: [huge, huge, huge] };
    await expect(generateProtocol(data, adlook)).rejects.toThrow(/does not fit/);
  });

  it("fills every dynamic field with Polish characters intact", async () => {
    const out = await read(await generateProtocol(sample.data, assets));
    expect(out.pages).toBe(1);
    for (const part of [
      "Warszawa, 30.10.2026", "01.07.2024", "RTB House Services Sp. z o.o.", "NIP: 527-282-32-15",
      "Zażółć Gęślą-Jaźń", "ul. Świętokrzyska 1/2", "00-001 Łódź", "NIP: 1234563218",
      "od 01.10.2026 do 30.10.2026 zgodnie z umową wynosi 1000zł (słownie: jeden tysiąc złotych 00/100) złotych netto.",
      "okresie wyniosła: 160", "W imieniu Zleceniodawcy",
    ]) expect(out.text).toContain(part);
  });

  it("breaks the paragraph where the original does", async () => {
    const { items } = await read(await generateProtocol(sample.data, assets));
    expect(items.find((i) => i.str.startsWith("Wynagrodzenie"))!.str).toMatch(/zgodnie z$/);
    expect(items.find((i) => i.str.startsWith("Liczba"))!.y).toBeCloseTo(354.56, 1);
  });

  it("keeps long values inside the page and below one another", async () => {
    const long: ProtocolData = {
      ...sample.data, amount: 987_654_321.99,
      contractor: { ...sample.data.contractor, fullName: "Bardzo Długie Nazwisko ".repeat(5) },
    };
    const { items } = await read(await generateProtocol(long, assets));
    for (const item of items) expect(item.x + item.width).toBeLessThan(530);
    const hours = items.find((i) => i.str.startsWith("Liczba"))!;
    const paragraph = items.filter((i) => i.y < 395 && i.y > hours.y);
    expect(Math.min(...paragraph.map((i) => i.y)) - hours.y).toBeGreaterThan(20);
  });

  it("names the file", () => expect([protocolFilename("rtb", 2027, 1), protocolFilename("adlook", 2027, 1)])
    .toEqual(["Protokół RTB 01.2027.pdf", "Protokół Adlook 01.2027.pdf"]));
});
