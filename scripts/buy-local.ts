/**
 * Local paid E2E buyer — signs x402 payment and calls localhost seller.
 *
 * Usage:
 *   npm run dev                    # seller, SKIP_PAYMENTS=false
 *   npm run check:buyer            # show buyer address + X Layer balances
 *   npm run buy:local              # cheapest route (top-captain-picks, $0.02)
 *   npm run buy:local -- full-briefing 1234567
 *
 * Requires in .env:
 *   BUYER_PRIVATE_KEY, LOCAL_BASE_URL, X402_NETWORK
 * Seller must have SKIP_PAYMENTS=false and OKX facilitator creds set.
 */
import "dotenv/config";
import { wrapFetchWithPaymentFromConfig } from "@okxweb3/x402-fetch";
import { ExactEvmScheme, toClientEvmSigner } from "@okxweb3/x402-evm";
import { privateKeyToAccount } from "viem/accounts";
import type { Network } from "@okxweb3/x402-core/types";

const ROUTES = {
  "top-captain-picks": {
    path: "/services/top-captain-picks",
    body: {},
  },
  "my-captain-pick": {
    path: "/services/my-captain-pick",
    body: (teamId: number) => ({ team_id: teamId }),
  },
  "transfer-recommendation": {
    path: "/services/transfer-recommendation",
    body: (teamId: number) => ({ team_id: teamId }),
  },
  "full-briefing": {
    path: "/services/full-briefing",
    body: (teamId: number) => ({ team_id: teamId }),
  },
} as const;

type RouteName = keyof typeof ROUTES;

function requireEnv(name: string): string {
  const v = process.env[name]?.trim();
  if (!v) throw new Error(`${name} is not set in .env`);
  return v;
}

async function main() {
  const pkRaw = requireEnv("BUYER_PRIVATE_KEY");
  const pk = (pkRaw.startsWith("0x") ? pkRaw : `0x${pkRaw}`) as `0x${string}`;
  const baseUrl = (process.env.LOCAL_BASE_URL || "http://localhost:3000").replace(
    /\/$/,
    "",
  );
  const network = (process.env.X402_NETWORK || "eip155:196") as Network;

  const routeArg = (process.argv[2] || "top-captain-picks") as RouteName;
  const teamIdArg = process.argv[3];
  const route = ROUTES[routeArg];
  if (!route) {
    throw new Error(
      `Unknown route "${routeArg}". Use: ${Object.keys(ROUTES).join(", ")}`,
    );
  }

  let body: Record<string, unknown> = {};
  if (routeArg !== "top-captain-picks") {
    const teamId = Number(teamIdArg);
    if (!Number.isFinite(teamId) || teamId <= 0) {
      throw new Error(
        `Route "${routeArg}" needs team_id: npm run buy:local -- ${routeArg} <team_id>`,
      );
    }
    body =
      typeof route.body === "function" ? route.body(teamId) : route.body;
  }

  const account = privateKeyToAccount(pk);
  const signer = toClientEvmSigner(account);
  const fetchWithPayment = wrapFetchWithPaymentFromConfig(fetch, {
    schemes: [{ network, client: new ExactEvmScheme(signer) }],
  });

  const url = `${baseUrl}${route.path}`;
  console.log(`Buyer: ${account.address}`);
  console.log(`POST ${url}`);
  console.log(`Network: ${network}`);
  console.log(`Body:`, body);

  const res = await fetchWithPayment(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  console.log(`Status: ${res.status}`);
  const paymentResponse = res.headers.get("PAYMENT-RESPONSE");
  if (paymentResponse) {
    console.log("PAYMENT-RESPONSE: present (settlement proof)");
  }

  const text = await res.text();
  try {
    console.log(JSON.stringify(JSON.parse(text), null, 2));
  } catch {
    console.log(text);
  }

  if (!res.ok) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
