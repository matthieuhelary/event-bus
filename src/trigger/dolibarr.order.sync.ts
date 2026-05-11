import { logger, schemaTask } from "@trigger.dev/sdk";
import { z } from "zod";
import { normalizeOrder, enrichWithExpedition, enrichWithSalesperson } from "@platform/adapters-dolibarr";
import { dolibarrClient, pipelineConfig } from "../container";

const STAKINI_URL = process.env.STAKINI_URL;
if (!STAKINI_URL) throw new Error("STAKINI_URL env var is not set");

export const dolibarrOrderSync = schemaTask({
  id: "dolibarr-order-sync",
  schema: z.object({
    id:        z.number(),
    entity_id: z.number(),
  }),
  retry: {
    maxAttempts: 5,
    factor: 1.8,
    minTimeoutInMs: 1_000,
    maxTimeoutInMs: 30_000,
  },
  run: async (payload) => {
    const { id, entity_id } = payload;
    const entityStr = String(entity_id);

    logger.log("Fetching order", { id, entity_id });
    const raw = await dolibarrClient.getOrder(id, entityStr);
    logger.log("Order fetched", { ref: raw.ref });

    let order = normalizeOrder(raw, entityStr, pipelineConfig);

    const shippingLinks = (raw.linkedObjectsIds as Record<string, Record<string, unknown>> | undefined)?.shipping ?? {};
    // Takes the first expedition ID — Dolibarr orders typically have one
    const expeditionId  = Number(Object.values(shippingLinks)[0]) || undefined;

    if (expeditionId) {
      logger.log("Fetching expedition", { expeditionId });
      const expedition = await dolibarrClient.getExpedition(expeditionId, entityStr);
      order = enrichWithExpedition(order, expedition, pipelineConfig);
      logger.log("Expedition merged", { ref: expedition.ref });
    }

    const salespersonId = Number(raw.user_author_id) || undefined;
    if (salespersonId) {
      logger.log("Fetching salesperson", { salespersonId });
      const user = await dolibarrClient.getUser(salespersonId);
      order = enrichWithSalesperson(order, user);
      logger.log("Salesperson merged", { externalId: order.salesperson.externalId });
    }

    logger.log("Posting to Stakini", { externalId: order.externalId });
    const res = await fetch(`${STAKINI_URL}/orders`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(order),
    });

    if (!res.ok) {
      throw new Error(`Stakini POST failed: ${res.status} ${res.statusText}`);
    }

    const itemCount = order.shipments.reduce((s, sh) => s + sh.items.length, 0);
    logger.log("Order synced", { externalId: order.externalId });
    return { externalId: order.externalId, items: itemCount };
  },
});
