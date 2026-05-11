export interface VatRateConfig {
  standard: number;
}

export const vatRates: Record<string, VatRateConfig> = {
  FR: { standard: 20 },
};
