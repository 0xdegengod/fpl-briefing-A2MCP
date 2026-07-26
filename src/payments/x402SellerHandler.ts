import type { Express, RequestHandler } from "express";
import {
  paymentMiddleware,
  x402ResourceServer,
  type Network,
} from "@okxweb3/x402-express";
import type { RoutesConfig } from "@okxweb3/x402-core/server";
import { ExactEvmScheme } from "@okxweb3/x402-evm/exact/server";
import { OKXFacilitatorClient } from "@okxweb3/x402-core";

export const SERVICE_PRICES = {
  "POST /services/full-briefing": {
    price: "$0.10" as const,
    description:
      "FPL Deadline Brief — Full Fantasy Premier League gameweek briefing (transfer, captain, rotation risks)",
  },
  "POST /services/my-captain-pick": {
    price: "$0.03" as const,
    description:
      "FPL Deadline Brief — Personalized Fantasy Premier League captain pick for your squad",
  },
  "POST /services/top-captain-picks": {
    price: "$0.02" as const,
    description:
      "FPL Deadline Brief — League-wide Fantasy Premier League top captain picks (no team_id)",
  },
  "POST /services/transfer-recommendation": {
    price: "$0.03" as const,
    description:
      "FPL Deadline Brief — Fantasy Premier League transfer recommendation ranked by necessity",
  },
} as const;

/**
 * Seller-side x402 via OKX Payment SDK.
 * Issues 402 + PAYMENT-REQUIRED when unpaid; verifies via OKX facilitator when paid.
 * No buyer signing logic lives here.
 *
 * Fail-closed: missing payment config throws (unless SKIP_PAYMENTS=true for local unpaid).
 * SKIP_PAYMENTS is rejected when NODE_ENV=production.
 */
export function createPaymentMiddleware(): RequestHandler | null {
  if (process.env.SKIP_PAYMENTS === "true") {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "SKIP_PAYMENTS=true is not allowed when NODE_ENV=production",
      );
    }
    console.warn(
      "[x402] SKIP_PAYMENTS=true — payment middleware disabled (local unpaid mode)",
    );
    return null;
  }

  const payTo = process.env.PAY_TO_ADDRESS?.trim();
  const apiKey = process.env.OKX_API_KEY?.trim();
  const secretKey = process.env.OKX_SECRET_KEY?.trim();
  const passphrase = process.env.OKX_PASSPHRASE?.trim();
  const network = (process.env.X402_NETWORK || "eip155:196") as Network;

  const missing = [
    !payTo && "PAY_TO_ADDRESS",
    !apiKey && "OKX_API_KEY",
    !secretKey && "OKX_SECRET_KEY",
    !passphrase && "OKX_PASSPHRASE",
  ].filter(Boolean);

  if (missing.length > 0) {
    throw new Error(
      `Missing payment config: ${missing.join(", ")}. Set them in .env, or use SKIP_PAYMENTS=true for local unpaid testing.`,
    );
  }

  const facilitatorClient = new OKXFacilitatorClient({
    apiKey: apiKey!,
    secretKey: secretKey!,
    passphrase: passphrase!,
    ...(process.env.OKX_BASE_URL
      ? { baseUrl: process.env.OKX_BASE_URL }
      : {}),
  });

  const resourceServer = new x402ResourceServer(facilitatorClient);
  resourceServer.register(network, new ExactEvmScheme());

  const routes: RoutesConfig = {};
  for (const [path, meta] of Object.entries(SERVICE_PRICES)) {
    routes[path] = {
      accepts: [
        {
          scheme: "exact",
          network,
          payTo: payTo!,
          price: meta.price,
        },
      ],
      description: meta.description,
      mimeType: "application/json",
    };
  }

  return paymentMiddleware(routes, resourceServer);
}

export function attachPayments(app: Express): boolean {
  const mw = createPaymentMiddleware();
  if (!mw) return false;
  app.use(mw);
  console.log("[x402] Payment middleware attached for 4 services");
  return true;
}
