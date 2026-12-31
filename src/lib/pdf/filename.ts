import { COMPANIES, type CompanyId } from "@/lib/companies";

export function protocolFilename(company: CompanyId, year: number, month: number): string {
  return `Protokół ${COMPANIES[company].filePrefix} ${String(month).padStart(2, "0")}.${year}.pdf`;
}
