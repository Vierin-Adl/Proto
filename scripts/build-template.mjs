/**
 * Builds a clean template from an original protocol, one per company.
 *
 *   node scripts/build-template.mjs [original.pdf] [output.pdf]
 *
 * All variable text (dates, both parties, amount, hours) is REMOVED from the
 * page's drawing instructions, not painted over, so the published template
 * carries no personal data. Annotations, metadata and thumbnails are dropped.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { PDFArray, PDFDocument, PDFName, decodePDFRawStream } from "pdf-lib";

const input = process.argv[2] ?? "private/original.pdf";
const output_ = process.argv[3] ?? "public/template/rtb.pdf";
const source = await PDFDocument.load(readFileSync(input), { updateMetadata: false });
const page = source.getPage(0);
const { context } = source;

const fonts = page.node.Resources().lookup(PDFName.of("Font"));
const contents = page.node.Contents();
const streams = contents instanceof PDFArray ? contents.asArray().map((ref) => context.lookup(ref)) : [contents];
const content = streams.map((s) => Buffer.from(decodePDFRawStream(s).decode()).toString("latin1")).join("\n");

const streamText = (ref) => Buffer.from(decodePDFRawStream(context.lookup(ref)).decode()).toString("latin1");
const hexToString = (hex) =>
  String.fromCharCode(...hex.match(/.{4}/g).map((unit) => parseInt(unit, 16)));

function readFont(name) {
  const font = fonts.lookup(PDFName.of(name));
  const unicode = new Map();
  const cmap = streamText(font.get(PDFName.of("ToUnicode")));
  for (const [, block] of cmap.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
    for (const [, code, value] of block.matchAll(/<(\w+)>\s*<(\w+)>/g))
      unicode.set(parseInt(code, 16), hexToString(value));
  for (const [, block] of cmap.matchAll(/beginbfrange([\s\S]*?)endbfrange/g))
    for (const [, from, to, value] of block.matchAll(/<(\w+)>\s*<(\w+)>\s*<(\w+)>/g))
      for (let code = parseInt(from, 16), i = 0; code <= parseInt(to, 16); code++, i++)
        unicode.set(code, String.fromCharCode(parseInt(value, 16) + i));

  const descendant = font.lookup(PDFName.of("DescendantFonts")).lookup(0);
  const defaultWidth = descendant.lookup(PDFName.of("DW"))?.asNumber() ?? 1000;
  const widths = new Map();
  const w = descendant.lookup(PDFName.of("W"));
  for (let i = 0; w && i < w.size(); ) {
    const first = w.lookup(i).asNumber();
    const next = w.lookup(i + 1);
    if (next instanceof PDFArray) {
      for (let j = 0; j < next.size(); j++) widths.set(first + j, next.lookup(j).asNumber());
      i += 2;
    } else {
      for (let code = first; code <= next.asNumber(); code++) widths.set(code, w.lookup(i + 2).asNumber());
      i += 3;
    }
  }
  return { unicode, width: (code) => widths.get(code) ?? defaultWidth };
}

// Decode every text-showing operator so ranges can be located by the fixed labels.
const tokens = /\/(C2_\d+) [\d.]+ Tf|<([0-9A-Fa-f]*)>\s*Tj|\[((?:<[0-9A-Fa-f]*>|[-\d.\s])*)\]\s*TJ/g;
const cache = new Map();
const runs = [];
let font;
let text = "";
for (const match of content.matchAll(tokens)) {
  if (match[1]) {
    font = cache.get(match[1]) ?? readFont(match[1]);
    cache.set(match[1], font);
    continue;
  }
  const hex = match[2] ?? [...match[3].matchAll(/<(\w*)>/g)].map((m) => m[1]).join("");
  const codes = (hex.match(/.{4}/g) ?? []).map((unit) => parseInt(unit, 16));
  const decoded = codes.map((code) => font.unicode.get(code) ?? "?").join("");
  runs.push({ index: match.index, length: match[0].length, start: text.length, font, codes });
  text += decoded;
}

const plain = text.replaceAll("\u00a0", " ");
function after(label, from = 0) {
  const at = plain.indexOf(label, from);
  if (at < 0) throw new Error(`Template label not found: ${label}`);
  return at + label.length;
}
const before = (label, from = 0) => after(label, from) - label.length;

const contractDate = after("dnia");
const client = after("Zleceniodawca:", contractDate);
const clientEnd = before("Zleceniobiorca:", client);
const contractor = clientEnd + "Zleceniobiorca:".length;
const contractorEnd = before("Uwagi:", contractor);
const dynamic = before("Wynagrodzenie", contractorEnd);
const dynamicEnd = before("\u2026", dynamic);
const removed = [
  [0, before("PROTOK")], // city and issue date
  [contractDate, client - "Zleceniodawca:".length],
  [client, clientEnd],
  [contractor, contractorEnd],
  [dynamic, dynamicEnd],
];

// Replace removed glyphs with an equal horizontal advance so kept text does not move.
let output = "";
let cursor = 0;
for (const run of runs) {
  if (!removed.some(([from, to]) => run.start >= from && run.start < to)) continue;
  const advance = run.codes.reduce((sum, code) => sum + run.font.width(code), 0);
  output += content.slice(cursor, run.index) + `[${-advance}] TJ`;
  cursor = run.index + run.length;
}
output += content.slice(cursor);

// Drop fonts that no longer draw anything.
const kept = new Set();
let current;
for (const match of output.matchAll(/\/(C2_\d+) [\d.]+ Tf|<[0-9A-Fa-f]+>/g)) {
  if (match[1]) current = match[1];
  else kept.add(current);
}
output = output.replace(/\/(C2_\d+) ([\d.]+) Tf/g, (all, name, size) =>
  kept.has(name) ? all : `/C2_0 ${size} Tf`,
);
for (const key of fonts.keys()) if (!kept.has(key.decodeText())) fonts.delete(key);

page.node.set(PDFName.of("Contents"), context.register(context.flateStream(output)));
for (const key of page.node.keys())
  if (!["Type", "Parent", "MediaBox", "Resources", "Contents"].includes(key.decodeText())) page.node.delete(key);

// Copying into a new document leaves behind everything the page no longer references.
const clean = await PDFDocument.create();
const [copy] = await clean.copyPages(source, [0]);
clean.addPage(copy);
clean.setTitle("Protokół z wykonania usługi");
clean.setProducer("RTB Protocol Generator");
clean.setCreator("RTB Protocol Generator");
clean.setCreationDate(new Date(0));
clean.setModificationDate(new Date(0));
const bytes = await clean.save();
writeFileSync(output_, bytes);
console.log(`Template written (${bytes.length} bytes).`);
