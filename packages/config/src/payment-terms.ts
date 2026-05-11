export interface PaymentTermConfig {
  erpId: string;
  erp: string;
}

export const paymentTerms: Record<string, PaymentTermConfig> = {
  prepaid:      { erpId: "1", erp: "a_la_commande" },
  net_30:       { erpId: "2", erp: "30_jours" },
  end_of_month: { erpId: "3", erp: "fin_de_mois" },
};
