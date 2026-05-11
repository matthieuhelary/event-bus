import { DolibarrClient, pipelineConfig } from "@platform/adapters-dolibarr";

export { pipelineConfig };

export const dolibarrClient = new DolibarrClient({
  baseUrl:  process.env.DOLIBARR_PROD_BASE_URL!,
  username: process.env.DOLIBARR_USERNAME!,
  password: process.env.DOLIBARR_PASSWORD!,
});
