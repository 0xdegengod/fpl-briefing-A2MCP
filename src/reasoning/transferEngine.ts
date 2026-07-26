import { buildFixtureRun } from "./squadAggregator.js";
import type { AggregatedSquad } from "./squadAggregator.js";
import type {
  FplElement,
  NecessityTier,
  SquadPlayer,
  TransferCandidate,
  TransferSuggestion,
} from "../types.js";

const HARD_FIXTURE_AVG = 3.5;
const FORM_DECLINE_THRESHOLD = 2.5;

function epNext(el: FplElement): number {
  return parseFloat(el.ep_next ?? "0") || 0;
}

function form(el: FplElement): number {
  return parseFloat(el.form) || 0;
}

function price(el: FplElement): number {
  return el.now_cost / 10;
}

function ownership(el: FplElement): number {
  return parseFloat(el.selected_by_percent) || 0;
}

function necessityForOut(player: SquadPlayer): {
  necessity: NecessityTier;
  reason: string;
  weight: number;
} {
  if (player.status !== "a") {
    const news = player.news || `Status: ${player.status}`;
    return {
      necessity: "critical",
      reason: news,
      weight: 100,
    };
  }
  if (
    player.chanceOfPlayingNext !== null &&
    player.chanceOfPlayingNext < 50
  ) {
    return {
      necessity: "critical",
      reason:
        player.news ||
        `Only ${player.chanceOfPlayingNext}% chance of playing next`,
      weight: 90,
    };
  }
  if (player.fixtureRun.avgNext3 >= HARD_FIXTURE_AVG) {
    return {
      necessity: "recommended",
      reason: `Hard fixture run (avg FDR ${player.fixtureRun.avgNext3.toFixed(1)} next 3)`,
      weight: 50 + player.fixtureRun.avgNext3 * 5,
    };
  }
  if (player.form < FORM_DECLINE_THRESHOLD && player.price >= 6.5) {
    return {
      necessity: "recommended",
      reason: `Form declining (${player.form.toFixed(1)}) relative to £${player.price.toFixed(1)}m price`,
      weight: 40 + (FORM_DECLINE_THRESHOLD - player.form) * 8,
    };
  }
  if (
    player.chanceOfPlayingNext !== null &&
    player.chanceOfPlayingNext < 100
  ) {
    return {
      necessity: "optional",
      reason:
        player.news ||
        `${player.chanceOfPlayingNext}% chance of playing — monitor`,
      weight: 25,
    };
  }
  return {
    necessity: "optional",
    reason: `Optional upgrade target — ep_next ${player.epNext.toFixed(1)}, form ${player.form.toFixed(1)}`,
    weight: Math.max(1, 15 - player.epNext),
  };
}

function candidateScore(el: FplElement, fixtureAvg3: number): number {
  const fdrScore = (6 - fixtureAvg3) / 5;
  return epNext(el) * 0.4 + form(el) * 0.3 + fdrScore * 5 * 0.3;
}

function findReplacements(
  out: SquadPlayer,
  squad: AggregatedSquad,
  budget: number,
): TransferCandidate[] {
  const owned = new Set(squad.players.map((p) => p.elementId));
  const teamShortById = new Map(
    squad.bootstrap.teams.map((t) => [t.id, t.short_name]),
  );

  const pool = squad.bootstrap.elements.filter((el) => {
    if (owned.has(el.id)) return false;
    if (el.element_type !== out.elementType) return false;
    if (price(el) > budget + 0.05) return false;
    if (el.status === "u" || el.status === "i" || el.status === "s") return false;
    if (el.minutes === 0 && epNext(el) <= 0) return false;
    return true;
  });

  const scored: TransferCandidate[] = pool.map((el) => {
    const fixtureRun = buildFixtureRun(
      el.team,
      squad.decisionGameweek,
      squad.fixturesByGw,
      5,
      teamShortById,
    );
    const score = candidateScore(el, fixtureRun.avgNext3);
    return {
      elementId: el.id,
      name: el.web_name,
      teamShort: teamShortById.get(el.team) ?? "???",
      elementType: el.element_type,
      price: price(el),
      form: form(el),
      epNext: epNext(el),
      ownershipPct: ownership(el),
      status: el.status,
      news: el.news ?? "",
      chanceOfPlayingNext: el.chance_of_playing_next_round,
      fixtureRun,
      score,
    };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .filter((c) => {
      return (
        c.score >
          out.epNext * 0.4 +
            out.form * 0.3 +
            ((6 - out.fixtureRun.avgNext3) / 5) * 5 * 0.3 -
            0.5 || out.status !== "a"
      );
    });
}

/** Block B — ranked transfer suggestion by necessity. */
export function computeTransferRecommendation(
  squad: AggregatedSquad,
): TransferSuggestion {
  const rankedOuts = squad.players
    .map((player) => {
      const nec = necessityForOut(player);
      return { player, ...nec };
    })
    .sort((a, b) => b.weight - a.weight);

  for (const candidate of rankedOuts) {
    const budget = candidate.player.price + squad.bank;
    const replacements = findReplacements(candidate.player, squad, budget);
    const bestIn = replacements[0];
    if (!bestIn) continue;

    return {
      out: candidate.player,
      in: bestIn,
      costDelta: Number((bestIn.price - candidate.player.price).toFixed(1)),
      necessity: candidate.necessity,
      outReason: `[${candidate.necessity}] ${candidate.reason}`,
      inReason: `Better blend of ep_next ${bestIn.epNext.toFixed(1)}, form ${bestIn.form.toFixed(1)}, FDR avg ${bestIn.fixtureRun.avgNext3.toFixed(1)}`,
      score: candidate.weight + bestIn.score,
    };
  }

  const weakest = [...squad.starters].sort((a, b) => a.epNext - b.epNext)[0]!;
  const budget = weakest.price + squad.bank;
  const replacements = findReplacements(weakest, squad, budget);
  const bestIn = replacements[0];
  if (!bestIn) {
    throw new Error("Unable to compute any transfer recommendation");
  }
  return {
    out: weakest,
    in: bestIn,
    costDelta: Number((bestIn.price - weakest.price).toFixed(1)),
    necessity: "optional",
    outReason: `[optional] Lowest ep_next starter (${weakest.epNext.toFixed(1)})`,
    inReason: `Affordable upgrade — ep_next ${bestIn.epNext.toFixed(1)}, form ${bestIn.form.toFixed(1)}`,
    score: bestIn.score,
  };
}
