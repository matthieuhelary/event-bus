import { carriers }      from "./carriers";
import { warehouses }    from "./warehouses";
import { shops }         from "./shops";
import { salespersons }  from "./salespersons";
import { paymentTerms }  from "./payment-terms";
import { deliveryModes } from "./delivery-modes";
import { vatRates }      from "./vat-rates";
import { statuses }      from "./statuses";
import type { StatusesConfig } from "./statuses";

export type { CarrierConfig }      from "./carriers";
export type { WarehouseConfig }    from "./warehouses";
export type { ShopConfig }         from "./shops";
export type { SalespersonConfig }  from "./salespersons";
export type { PaymentTermConfig }  from "./payment-terms";
export type { DeliveryModeConfig } from "./delivery-modes";
export type { VatRateConfig }      from "./vat-rates";
export type { StatusEntry, StatusesConfig } from "./statuses";

export interface PipelineConfig {
  carriers:     typeof carriers;
  warehouses:   typeof warehouses;
  shops:        typeof shops;
  salespersons: typeof salespersons;
  paymentTerms: typeof paymentTerms;
  deliveryModes:typeof deliveryModes;
  vatRates:     typeof vatRates;
  statuses:     StatusesConfig;
}

export const pipelineConfig: PipelineConfig = {
  carriers,
  warehouses,
  shops,
  salespersons,
  paymentTerms,
  deliveryModes,
  vatRates,
  statuses,
};
