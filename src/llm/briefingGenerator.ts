import Anthropic from "@anthropic-ai/sdk";
import type {
  CaptainCandidate,
  CaptainPickResult,
  RotationRisk,
  TransferSuggestion,
} from "../types.js";

const BRAND = "FPL Deadline Brief";

function getClient(): Anthropic {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    throw new Error("ANTHROPIC_API_KEY is not set");
  }
  return new Anthropic({ apiKey: key });
}

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced?.[1]?.trim() ?? text.trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error("LLM response did not contain JSON");
  }
  return JSON.parse(raw.slice(start, end + 1));
}

async function callHaiku(system: string, user: string): Promise<unknown> {
  const client = getClient();
  const msg = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 1024,
    system,
    messages: [{ role: "user", content: user }],
  });
  const block = msg.content.find((c) => c.type === "text");
  if (!block || block.type !== "text") {
    throw new Error("Empty LLM response");
  }
  return extractJson(block.text);
}

const SYSTEM_BASE = `You are the reasoning voice of ${BRAND}, a Fantasy Premier League decision assistant.
Return ONLY valid JSON matching the schema described. No markdown outside JSON.
Write concise, defensible reasons grounded ONLY in the provided data — do not invent injuries or fixtures.
share_card_text must start with "${BRAND}" and be a short copy-pasteable mini-league chat line that mentions Fantasy Premier League context lightly when natural.
necessity must be one of: critical, recommended, optional.
confidence must be one of: high, medium, low.`;

export interface FullBriefingPayload {
  gameweek: number;
  transfer: TransferSuggestion;
  captain: CaptainPickResult;
  rotationRisks: RotationRisk[];
}

export interface MyCaptainPayload {
  gameweek: number;
  captain: CaptainPickResult;
}

export interface TopCaptainPayload {
  gameweek: number;
  ranked: CaptainCandidate[];
  result: CaptainPickResult;
}

export interface TransferPayload {
  gameweek: number;
  transfer: TransferSuggestion;
}

export async function generateFullBriefing(data: FullBriefingPayload) {
  const user = `Service: Full Gameweek Briefing
Gameweek: ${data.gameweek}

Transfer (pre-ranked by necessity):
${JSON.stringify({
  necessity: data.transfer.necessity,
  out: { name: data.transfer.out.name, reason: data.transfer.outReason, price: data.transfer.out.price, status: data.transfer.out.status, fixtures: data.transfer.out.fixtureRun.labels.slice(0, 3) },
  in: { name: data.transfer.in.name, reason: data.transfer.inReason, price: data.transfer.in.price, fixtures: data.transfer.in.fixtureRun.labels.slice(0, 3) },
  cost_delta: data.transfer.costDelta,
}, null, 2)}

Captain (scored):
${JSON.stringify({
  pick: data.captain.pick,
  backup: data.captain.backup,
  confidence: data.captain.confidence,
}, null, 2)}

Rotation risks:
${JSON.stringify(data.rotationRisks, null, 2)}

Return JSON:
{
  "gameweek": number,
  "transfer_recommendation": {
    "out": { "name": string, "reason": string },
    "in": { "name": string, "reason": string },
    "cost_delta": number,
    "necessity": "critical"|"recommended"|"optional"
  },
  "captain": {
    "pick": { "name": string, "reason": string, "confidence": "high"|"medium"|"low" },
    "backup": { "name": string, "reason": string }
  },
  "rotation_risks": [{ "name": string, "flag": string }],
  "share_card_text": string
}`;

  return callHaiku(SYSTEM_BASE, user);
}

export async function generateMyCaptainPick(data: MyCaptainPayload) {
  const user = `Service: My Captain Pick (personalized Fantasy Premier League squad)
Gameweek: ${data.gameweek}
Captain data:
${JSON.stringify(data.captain, null, 2)}

Return JSON:
{
  "gameweek": number,
  "captain": {
    "pick": { "name": string, "reason": string, "confidence": "high"|"medium"|"low" },
    "backup": { "name": string, "reason": string }
  },
  "share_card_text": string
}`;
  return callHaiku(SYSTEM_BASE, user);
}

export async function generateTopCaptainPicks(data: TopCaptainPayload) {
  const user = `Service: Top Captain Picks (league-wide Fantasy Premier League — no personal squad)
Gameweek: ${data.gameweek}
Ranked candidates:
${JSON.stringify(data.ranked, null, 2)}
Top/backup scores:
${JSON.stringify(data.result, null, 2)}

Return JSON:
{
  "gameweek": number,
  "top_picks": [
    { "name": string, "reason": string, "ownership_pct": number }
  ],
  "share_card_text": string
}
Include 3 top_picks when possible.`;
  return callHaiku(SYSTEM_BASE, user);
}

export async function generateTransferRecommendation(data: TransferPayload) {
  const user = `Service: Transfer Recommendation (Fantasy Premier League)
Gameweek: ${data.gameweek}
Transfer (pre-ranked by necessity):
${JSON.stringify({
  necessity: data.transfer.necessity,
  out: { name: data.transfer.out.name, reason: data.transfer.outReason, price: data.transfer.out.price, status: data.transfer.out.status, fixtures: data.transfer.out.fixtureRun.labels.slice(0, 3) },
  in: { name: data.transfer.in.name, reason: data.transfer.inReason, price: data.transfer.in.price, fixtures: data.transfer.in.fixtureRun.labels.slice(0, 3) },
  cost_delta: data.transfer.costDelta,
}, null, 2)}

Return JSON:
{
  "gameweek": number,
  "transfer_recommendation": {
    "out": { "name": string, "reason": string },
    "in": { "name": string, "reason": string },
    "cost_delta": number,
    "necessity": "critical"|"recommended"|"optional"
  },
  "share_card_text": string
}`;
  return callHaiku(SYSTEM_BASE, user);
}

/** Deterministic fallback if Anthropic key missing or LLM fails. */
export function fallbackFullBriefing(data: FullBriefingPayload) {
  const t = data.transfer;
  const c = data.captain;
  return {
    gameweek: data.gameweek,
    transfer_recommendation: {
      out: { name: t.out.name, reason: t.outReason },
      in: { name: t.in.name, reason: t.inReason },
      cost_delta: t.costDelta,
      necessity: t.necessity,
    },
    captain: {
      pick: {
        name: c.pick.name,
        reason: `ep_next ${c.pick.epNext.toFixed(1)}, form ${c.pick.form.toFixed(1)}, FDR ${c.pick.fixtureDifficulty ?? "n/a"}`,
        confidence: c.confidence,
      },
      backup: {
        name: c.backup.name,
        reason: `ep_next ${c.backup.epNext.toFixed(1)}, form ${c.backup.form.toFixed(1)}`,
      },
    },
    rotation_risks: data.rotationRisks.map((r) => ({
      name: r.name,
      flag: r.flag,
    })),
    share_card_text: `${BRAND} | Fantasy Premier League GW${data.gameweek}: Captain ${c.pick.name} (${c.confidence}). Transfer ${t.out.name} → ${t.in.name} [${t.necessity}].`,
  };
}

export function fallbackMyCaptain(data: MyCaptainPayload) {
  const c = data.captain;
  return {
    gameweek: data.gameweek,
    captain: {
      pick: {
        name: c.pick.name,
        reason: `ep_next ${c.pick.epNext.toFixed(1)}, form ${c.pick.form.toFixed(1)}`,
        confidence: c.confidence,
      },
      backup: {
        name: c.backup.name,
        reason: `ep_next ${c.backup.epNext.toFixed(1)}`,
      },
    },
    share_card_text: `${BRAND} | Fantasy Premier League GW${data.gameweek}: Captain ${c.pick.name} (${c.confidence}), backup ${c.backup.name}.`,
  };
}

export function fallbackTopCaptain(data: TopCaptainPayload) {
  return {
    gameweek: data.gameweek,
    top_picks: data.ranked.slice(0, 3).map((p) => ({
      name: p.name,
      reason: `ep_next ${p.epNext.toFixed(1)}, form ${p.form.toFixed(1)}, FDR ${p.fixtureDifficulty ?? "n/a"}`,
      ownership_pct: p.ownershipPct,
    })),
    share_card_text: `${BRAND} | Fantasy Premier League GW${data.gameweek} top captains: ${data.ranked
      .slice(0, 3)
      .map((p) => p.name)
      .join(", ")}.`,
  };
}

export function fallbackTransfer(data: TransferPayload) {
  const t = data.transfer;
  return {
    gameweek: data.gameweek,
    transfer_recommendation: {
      out: { name: t.out.name, reason: t.outReason },
      in: { name: t.in.name, reason: t.inReason },
      cost_delta: t.costDelta,
      necessity: t.necessity,
    },
    share_card_text: `${BRAND} | Fantasy Premier League GW${data.gameweek}: ${t.out.name} → ${t.in.name} [${t.necessity}], Δ£${t.costDelta}.`,
  };
}

export async function withLlmOrFallback<T>(
  llm: () => Promise<unknown>,
  fallback: () => T,
): Promise<T> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return fallback();
  }
  try {
    return (await llm()) as T;
  } catch (err) {
    console.error("[briefingGenerator] LLM failed, using fallback:", err);
    return fallback();
  }
}
