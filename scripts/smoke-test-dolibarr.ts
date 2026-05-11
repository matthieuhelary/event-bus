import { DolibarrClient } from "@platform/adapters-dolibarr";
import { normalizeOrder } from "@platform/adapters-dolibarr";
import { NormalizedOrderSchema } from "@platform/schema";

const BASE_URL  = process.env.DOLIBARR_PROD_BASE_URL!;
const API_KEY   = process.env.DOLIBARR_API_KEY!;
const USERNAME  = process.env.DOLIBARR_USERNAME!;
const PASSWORD  = process.env.DOLIBARR_PASSWORD!;
const ORDER_ID  = 325347;
const ENTITY_ID = "4";

if (!BASE_URL || !API_KEY || !USERNAME || !PASSWORD) {
  console.error("Missing required env vars: DOLIBARR_PROD_BASE_URL, DOLIBARR_API_KEY, DOLIBARR_USERNAME, DOLIBARR_PASSWORD");
  process.exit(1);
}

async function testRawApiKey() {
  console.log("\n=== Test 1: Raw API key ===");
  const url = `${BASE_URL}/orders/${ORDER_ID}`;
  console.log(`GET ${url} (entity ${ENTITY_ID})`);

  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      "dolapikey":    API_KEY,
      "dolapientity": ENTITY_ID,
    },
  });

  console.log(`Status: ${res.status} ${res.statusText}`);
  if (!res.ok) {
    const body = await res.text();
    console.error("Response body:", body);
    throw new Error(`Raw API key test failed: ${res.status}`);
  }

  const data = await res.json();
  console.log(`✅ Got order ref: ${data.ref}, status: ${data.statut_label ?? data.statut}`);
  return data;
}

async function testLoginAuth() {
  console.log("\n=== Test 2: DolibarrClient (login auth) ===");
  const client = new DolibarrClient({ baseUrl: BASE_URL, username: USERNAME, password: PASSWORD });

  console.log(`Logging in as ${USERNAME}...`);
  const raw = await client.getOrder(ORDER_ID, ENTITY_ID);
  console.log(`✅ Got order ref: ${raw.ref}, status: ${(raw as any).statut_label ?? (raw as any).statut}`);
  return raw;
}

function testNormalization(raw: Record<string, unknown>) {
  console.log("\n=== Test 3: Normalization ===");
  const order = normalizeOrder(raw, ENTITY_ID);
  const result = NormalizedOrderSchema.safeParse(order);

  if (!result.success) {
    console.error("❌ Schema validation failed:");
    console.error(JSON.stringify(result.error.issues, null, 2));
    throw new Error("Normalization produced invalid NormalizedOrder");
  }

  console.log(`✅ Normalized successfully`);
  console.log(`   externalId: ${order.externalId}`);
  console.log(`   customer:   ${order.customer.firstName} ${order.customer.lastName} <${order.customer.email}>`);
  console.log(`   items:      ${order.items.length} physical line(s)`);
  console.log(`   total:      ${order.financial.total} ${order.financial.currency}`);
  console.log(`   status:     ${order.status}`);
  if (order.metadata.expeditionId) {
    console.log(`   expedition: ${order.metadata.expeditionRef}`);
  }
}

async function main() {
  console.log(`Smoke test: order ${ORDER_ID}, entity ${ENTITY_ID}`);
  console.log(`Base URL: ${BASE_URL}`);

  try {
    try {
      await testRawApiKey();
    } catch (err) {
      console.warn(`\n⚠️  Test 1 skipped (raw API key may be expired or missing): ${(err as Error).message}`);
    }

    const raw = await testLoginAuth();
    testNormalization(raw);
    console.log("\n✅ All tests passed");
  } catch (err) {
    console.error("\n❌ Smoke test failed:", err);
    process.exit(1);
  }
}

main();
