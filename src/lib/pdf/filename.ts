export function protocolFilename(year: number, month: number): string {
  return `Protokół RTB ${String(month).padStart(2, "0")}.${year}.pdf`;
}
