/** The two clients a contractor issues protocols to. */
export const COMPANY_IDS = ["rtb", "adlook"] as const;
export type CompanyId = (typeof COMPANY_IDS)[number];

export const COMPANIES: Record<CompanyId, { label: string; filePrefix: string }> = {
  rtb: { label: "RTB House", filePrefix: "RTB" },
  adlook: { label: "Adlook", filePrefix: "Adlook" },
};

/** Which profile field holds the monthly amount for each company. */
export const AMOUNT_FIELD = { rtb: "monthlyAmount", adlook: "adlookMonthlyAmount" } as const;
