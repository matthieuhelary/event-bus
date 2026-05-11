import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";
import { DolibarrClient, normalizeOrder, enrichWithExpedition, enrichWithSalesperson, pipelineConfig } from "@platform/adapters-dolibarr";
import { NormalizedOrderSchema } from "@platform/schema";
import type { NormalizedOrder } from "@platform/schema";

const SAMPLES_DIR = join(__dirname, "../docs/samples");

function writeSample(filename: string, data: unknown) {
  mkdirSync(SAMPLES_DIR, { recursive: true });
  const dest = join(SAMPLES_DIR, filename);
  writeFileSync(dest, JSON.stringify(data, null, 2));
  console.log(`   → wrote ${dest}`);
}

const BASE_URL  = process.env.DOLIBARR_PROD_BASE_URL!;
const USERNAME  = process.env.DOLIBARR_USERNAME!;
const PASSWORD  = process.env.DOLIBARR_PASSWORD!;
const ORDER_ID  = 325347;
const ENTITY_ID = "4";

if (!BASE_URL || !USERNAME || !PASSWORD) {
  console.error("Missing env vars: DOLIBARR_PROD_BASE_URL, DOLIBARR_USERNAME, DOLIBARR_PASSWORD");
  process.exit(1);
}

async function testLoginAuth() {
  console.log("\n=== Test 1: DolibarrClient (login auth) ===");
  const client = new DolibarrClient({ baseUrl: BASE_URL, username: USERNAME, password: PASSWORD });
  console.log(`Logging in as ${USERNAME}...`);
  const raw = await client.getOrder(ORDER_ID, ENTITY_ID);
  console.log(`✅ Got order ref: ${raw.ref}, statut: ${raw.statut}`);
  return { client, raw };
}

function testNormalization(raw: Record<string, unknown>): NormalizedOrder {
  console.log("\n=== Test 2: Normalization ===");
  const order = normalizeOrder(raw, ENTITY_ID, pipelineConfig);
  const result = NormalizedOrderSchema.safeParse(order);
  if (!result.success) {
    console.error("❌ Schema validation failed:");
    console.error(JSON.stringify(result.error.issues, null, 2));
    throw new Error("normalizeOrder produced invalid NormalizedOrder");
  }
  const itemCount = order.shipments.reduce((s, sh) => s + sh.items.length, 0);
  console.log(`✅ Normalized — externalId: ${order.externalId}, status: ${order.status}, shop: ${order.shop}, items: ${itemCount}`);
  writeSample("normalized-order.json", order);
  return order;
}

async function testExpeditionEnrichment(
  client: DolibarrClient,
  order: NormalizedOrder,
): Promise<NormalizedOrder> {
  if (!order.metadata.erpShipmentIds[0]) {
    console.log("\n=== Test 3: Expedition enrichment — skipped (no expedition) ===");
    return order;
  }
  const expeditionId = order.metadata.erpShipmentIds[0];
  console.log(`\n=== Test 3: Expedition enrichment (id ${expeditionId}) ===`);
  const expedition = await client.getExpedition(expeditionId, ENTITY_ID);
  const enriched   = enrichWithExpedition(order, expedition, pipelineConfig);
  const result     = NormalizedOrderSchema.safeParse(enriched);
  if (!result.success) {
    console.error("❌ Enriched order schema validation failed:");
    console.error(JSON.stringify(result.error.issues, null, 2));
    throw new Error("enrichWithExpedition produced invalid NormalizedOrder");
  }
  const sh = enriched.shipments[0];
  console.log(`✅ Expedition enriched`);
  console.log(`   ref:      ${sh.externalId}`);
  console.log(`   carrier:  ${sh.carrier.name} (${sh.carrier.code})`);
  console.log(`   tracking: ${sh.tracking.number}`);
  console.log(`   ship-to:  ${sh.shippingAddress.city}, ${sh.shippingAddress.countryCode}`);
  writeSample("enriched-order.json", enriched);
  return enriched;
}

async function testSalespersonEnrichment(
  client: DolibarrClient,
  order: NormalizedOrder,
  raw: Record<string, unknown>,
): Promise<NormalizedOrder> {
  const salespersonId = Number(raw.user_author_id) || undefined;
  if (!salespersonId) {
    console.log("\n=== Test 4: Salesperson enrichment — skipped (no user_author_id) ===");
    return order;
  }
  console.log(`\n=== Test 4: Salesperson enrichment (user id ${salespersonId}) ===`);
  const user    = await client.getUser(salespersonId);
  const enriched = enrichWithSalesperson(order, user);
  const result   = NormalizedOrderSchema.safeParse(enriched);
  if (!result.success) {
    console.error("❌ Salesperson-enriched order schema validation failed:");
    console.error(JSON.stringify(result.error.issues, null, 2));
    throw new Error("enrichWithSalesperson produced invalid NormalizedOrder");
  }
  console.log(`✅ Salesperson enriched`);
  console.log(`   ${enriched.salesperson.firstName} ${enriched.salesperson.lastName} <${enriched.salesperson.email}>`);
  writeSample("enriched-order-with-salesperson.json", enriched);
  return enriched;
}

async function main() {
  console.log(`Smoke test: order ${ORDER_ID}, entity ${ENTITY_ID}`);
  console.log(`Base URL: ${BASE_URL}`);
  try {
    const { client, raw } = await testLoginAuth();
    let order = testNormalization(raw);
    order     = await testExpeditionEnrichment(client, order);
    order     = await testSalespersonEnrichment(client, order, raw);
    console.log("\n✅ All tests passed");
  } catch (err) {
    console.error("\n❌ Smoke test failed:", err);
    process.exit(1);
  }
}

main();
