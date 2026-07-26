# Deploy & ASP registration — FPL Deadline Brief

## Prerequisites (`.env`)

| Var | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Claude Haiku (optional; deterministic fallback works without it) |
| `PAY_TO_ADDRESS` | Agentic Wallet X Layer address |
| `OKX_API_KEY` / `OKX_SECRET_KEY` / `OKX_PASSPHRASE` | Facilitator auth |
| `X402_NETWORK` | `eip155:196` (mainnet) or `eip155:1952` (testnet) |
| `SKIP_PAYMENTS` | `true` only for local unpaid testing — **blocked when `NODE_ENV=production`** |
| `BUYER_PRIVATE_KEY` | Local paid E2E only — funded EOA that can sign (not Agentic Wallet) |
| `LOCAL_BASE_URL` | Default `http://localhost:3000` |

Startup **fails closed** if payment env vars are missing and `SKIP_PAYMENTS` is not `true`.

## Docker

```bash
docker build -t fpl-deadline-brief .
docker run --rm -p 3000:3000 --env-file .env -e NODE_ENV=production fpl-deadline-brief
```

Region: **Singapore / Tokyo / US** (not Hong Kong — Anthropic egress).

## Deploy checklist

1. Public **HTTPS** domain.
2. `NODE_ENV=production`, `SKIP_PAYMENTS` unset/false, wallet + OKX credentials set.
3. `npm run build && npm start` (or Docker above).
4. Health: `curl -s https://YOUR_DOMAIN/health` → `ok: true`
5. Unpaid self-check:

```bash
curl -i -X POST https://YOUR_DOMAIN/services/top-captain-picks \
  -H 'Content-Type: application/json' -d '{}'
```

Expect **HTTP 402** and a `PAYMENT-REQUIRED` header.

6. Method guard:

```bash
curl -i -X GET https://YOUR_DOMAIN/services/top-captain-picks
```

Expect **405**.

## Register on OKX.AI (human + Onchain OS agent)

**Name:** FPL Deadline Brief  
**Tagline:** Weekly Fantasy Premier League transfer, captain, and rotation guidance before the deadline.

Prompt 1 (verbatim):

```text
Help me register an A2MCP ASP on OKX.AI using OKX Agent Identity from Onchain OS
```

Register these four services under the same ASP:

| Service | Endpoint | Price |
|---|---|---|
| Full Gameweek Briefing | `https://YOUR_DOMAIN/services/full-briefing` | 0.10 USDT |
| My Captain Pick | `https://YOUR_DOMAIN/services/my-captain-pick` | 0.03 USDT |
| Top Captain Picks | `https://YOUR_DOMAIN/services/top-captain-picks` | 0.02 USDT |
| Transfer Recommendation | `https://YOUR_DOMAIN/services/transfer-recommendation` | 0.03 USDT |

Prompt 2 (verbatim):

```text
Help me list my ASP on OKX.AI using Onchain OS
```

## Local unpaid mode

```bash
SKIP_PAYMENTS=true npm run dev
curl -s -X POST http://localhost:3000/services/top-captain-picks \
  -H 'Content-Type: application/json' -d '{}' | jq .
```

## Local paid E2E (before deploy)

1. `.env`: `SKIP_PAYMENTS=false`, seller OKX creds, `BUYER_PRIVATE_KEY`, `LOCAL_BASE_URL=http://localhost:3000`
2. Terminal A: `npm run dev` → `payments ON`
3. Buyer wallet on **X Layer mainnet** (`eip155:196`) needs **OKB gas** + **USD₮0** (≥ $0.02 for cheapest route)
4. Terminal B:
   ```bash
   npm run check:buyer
   npm run buy:local
   ```
5. Success = **200** + briefing JSON + `PAYMENT-RESPONSE` header

Optional: `npm run buy:local -- my-captain-pick YOUR_TEAM_ID`

Team-scoped routes need a `team_id` with an existing FPL squad for the decision gameweek. Before the season starts (no GW1 picks yet), those routes return a clear 404 until managers set squads.
