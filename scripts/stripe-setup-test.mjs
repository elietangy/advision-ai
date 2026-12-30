import fs from "node:fs";
import path from "node:path";
import Stripe from "stripe";

const envPath = path.join(process.cwd(), ".env.local");
const envText = fs.readFileSync(envPath, "utf8");
const secretMatch = envText.match(/^STRIPE_SECRET_KEY=(.+)$/m);
const secretKey = secretMatch?.[1]?.trim().replace(/^['"]|['"]$/g, "");

if (!secretKey) {
  console.error("STRIPE_SECRET_KEY absente dans .env.local.");
  process.exit(1);
}
if (!secretKey.startsWith("sk_test_")) {
  console.error("Sécurité : ce script ne s'exécute qu'avec une clé Stripe TEST (sk_test_...).");
  process.exit(1);
}

const stripe = new Stripe(secretKey);

async function ensurePrice({ lookupKey, productName, unitAmountEurCents, recurring }) {
  const existing = await stripe.prices.list({ lookup_keys: [lookupKey], limit: 1 });
  if (existing.data.length > 0) {
    return existing.data[0].id;
  }

  const product = await stripe.products.create({ name: productName });
  const price = await stripe.prices.create({
    product: product.id,
    currency: "eur",
    unit_amount: unitAmountEurCents,
    lookup_key: lookupKey,
    ...(recurring ? { recurring: { interval: "month" } } : {}),
  });
  return price.id;
}

const priceIds = {
  STRIPE_PRICE_PRO_MONTHLY: await ensurePrice({
    lookupKey: "advision_pro_monthly",
    productName: "AdVision AI — Pro (150 crédits/mois)",
    unitAmountEurCents: 2900,
    recurring: true,
  }),
  STRIPE_PRICE_BUSINESS_MONTHLY: await ensurePrice({
    lookupKey: "advision_business_monthly",
    productName: "AdVision AI — Business (500 crédits/mois)",
    unitAmountEurCents: 7900,
    recurring: true,
  }),
  STRIPE_PRICE_PACK_25: await ensurePrice({
    lookupKey: "advision_pack_25",
    productName: "AdVision AI — Pack 25 crédits (~5 vidéos)",
    unitAmountEurCents: 900,
    recurring: false,
  }),
  STRIPE_PRICE_PACK_100: await ensurePrice({
    lookupKey: "advision_pack_100",
    productName: "AdVision AI — Pack 100 crédits (~20 vidéos)",
    unitAmountEurCents: 2900,
    recurring: false,
  }),
};

let updatedEnv = envText;
for (const [key, val] of Object.entries(priceIds)) {
  const re = new RegExp(`^${key}=.*$`, "m");
  if (re.test(updatedEnv)) {
    updatedEnv = updatedEnv.replace(re, `${key}=${val}`);
  } else {
    updatedEnv += `\n${key}=${val}`;
  }
}
fs.writeFileSync(envPath, updatedEnv);

console.log("STRIPE_TEST_PRICES_OK");
for (const [key, val] of Object.entries(priceIds)) {
  console.log(`${key}=${val}`);
}
