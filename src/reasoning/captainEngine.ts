import type { AggregatedSquad } from "./squadAggregator.js";
import type {
  CaptainCandidate,
  CaptainPickResult,
  FplElement,
} from "../types.js";

function ownership(el: FplElement): number {
  return parseFloat(el.selected_by_percent) || 0;
}

function epNext(el: FplElement): number {
  return parseFloat(el.ep_next ?? "0") || 0;
}

function form(el: FplElement): number {
  return parseFloat(el.form) || 0;
}

export function scoreCaptainCandidate(
  el: FplElement,
  fixtureDifficulty: number | null,
  teamShort: string,
): CaptainCandidate {
  const chance = el.chance_of_playing_next_round;
  const chanceFactor =
    chance === null ? 0.85 : Math.max(0, Math.min(100, chance)) / 100;
  const fdr = fixtureDifficulty ?? 3;
  const fixtureScore = (6 - fdr) / 5;
  const ep = epNext(el);
  const f = form(el);
  const score =
    ep * 0.45 + f * 0.25 + fixtureScore * 4 * 0.2 + chanceFactor * 5 * 0.1;

  return {
    elementId: el.id,
    name: el.web_name,
    teamShort,
    ownershipPct: ownership(el),
    epNext: ep,
    form: f,
    chanceOfPlayingNext: chance,
    fixtureDifficulty,
    score,
    status: el.status,
    news: el.news ?? "",
  };
}

function confidenceFromGap(
  top: CaptainCandidate,
  second: CaptainCandidate,
): "high" | "medium" | "low" {
  const gap = top.score - second.score;
  if (top.chanceOfPlayingNext !== null && top.chanceOfPlayingNext < 75) {
    return "low";
  }
  if (gap >= 1.5) return "high";
  if (gap >= 0.6) return "medium";
  return "low";
}

export function pickCaptainFromCandidates(
  candidates: CaptainCandidate[],
): CaptainPickResult {
  if (candidates.length < 2) {
    throw new Error("Need at least two captain candidates");
  }
  const ranked = [...candidates].sort((a, b) => b.score - a.score);
  const pick = ranked[0]!;
  const backup = ranked[1]!;
  return {
    pick,
    backup,
    confidence: confidenceFromGap(pick, backup),
  };
}

/** Block C — personalized captain from starters. */
export function computePersonalizedCaptain(
  squad: AggregatedSquad,
): CaptainPickResult {
  const byId = new Map(squad.bootstrap.elements.map((e) => [e.id, e]));
  const candidates: CaptainCandidate[] = [];

  for (const starter of squad.starters) {
    const el = byId.get(starter.elementId);
    if (!el) continue;
    if (el.status === "u" || el.status === "i" || el.status === "s") continue;
    const fdr = starter.fixtureRun.nextDifficulties[0] ?? null;
    candidates.push(scoreCaptainCandidate(el, fdr, starter.teamShort));
  }

  if (candidates.length < 2) {
    for (const p of squad.players) {
      const el = byId.get(p.elementId);
      if (!el) continue;
      const fdr = p.fixtureRun.nextDifficulties[0] ?? null;
      candidates.push(scoreCaptainCandidate(el, fdr, p.teamShort));
    }
  }

  return pickCaptainFromCandidates(candidates);
}
