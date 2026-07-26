# FPL Deadline Brief

Weekly **Fantasy Premier League** transfer, captain, and rotation guidance before the deadline.

One OKX.AI ASP · four A2MCP (x402) services under a single Express process · seller-side payments only.

## Services

| Endpoint | Price | Input |
|---|---|---|
| `POST /services/full-briefing` | $0.10 | `team_id`, optional `gameweek` |
| `POST /services/my-captain-pick` | $0.03 | `team_id`, optional `gameweek` |
| `POST /services/top-captain-picks` | $0.02 | optional `gameweek` only |
| `POST /services/transfer-recommendation` | $0.03 | `team_id`, optional `gameweek` |

Default `gameweek` = FPL **next** event. Non-POST methods return **405**.

## Quick start

```bash
cp .env.example .env
# Fill seller creds for paid mode, or SKIP_PAYMENTS=true for unpaid local testing

npm install
npm run smoke:fpl
npm run smoke:fpl -- <your_fpl_team_id>
npm run dev
```

```bash
curl -s http://localhost:3000/health | jq .
curl -s -X POST http://localhost:3000/services/top-captain-picks \
  -H 'Content-Type: application/json' -d '{}' | jq .
```

With payments enabled, unpaid calls return **HTTP 402** + `PAYMENT-REQUIRED`. Local paid E2E: see [DEPLOY.md](./DEPLOY.md).

## Production notes

- Missing payment env vars **fail startup** (unless `SKIP_PAYMENTS=true`, which is blocked when `NODE_ENV=production`).
- Deploy region: **Singapore / Tokyo / US** (not Hong Kong — Anthropic egress).
- HTTPS required for OKX ASP review.
- Docker: `docker build -t fpl-deadline-brief .` then run with env vars injected (never bake `.env` into the image).

## ASP registration

1. `Help me register an A2MCP ASP on OKX.AI using OKX Agent Identity from Onchain OS`
2. Register each of the four endpoints with its price under the same ASP.
3. `Help me list my ASP on OKX.AI using Onchain OS`

**Listing copy**
- Name: **FPL Deadline Brief**
- Tagline: Weekly Fantasy Premier League transfer, captain, and rotation guidance before the deadline.

More detail: [DEPLOY.md](./DEPLOY.md)
