import { getBootstrapStatic, getFixturesForRange, resolveGameweek } from "../data/fplClient.js";
import { buildFixtureRun } from "./squadAggregator.js";
import {
  pickCaptainFromCandidates,
  scoreCaptainCandidate,
} from "./captainEngine.js";
import type { CaptainCandidate, CaptainPickResult } from "../types.js";

const TOP_N_POOL = 40;

/**
 * Block C-general — league-wide captain picks (no team_id / squad).
 * Pool: top owned + high ep_next players, then score like personalized captain.
 */
export async function computeGeneralCaptainPicks(
  requestedGameweek?: number,
  topCount = 3,
): Promise<{ gameweek: number; result: CaptainPickResult; ranked: CaptainCandidate[] }> {
  const bootstrap = await getBootstrapStatic();
  const gameweek = resolveGameweek(bootstrap, requestedGameweek);
  const fixturesByGw = await getFixturesForRange(gameweek, 5);
  const teamShortById = new Map(
    bootstrap.teams.map((t) => [t.id, t.short_name]),
  );

  const available = bootstrap.elements.filter((el) => {
    if (el.status === "u" || el.status === "i" || el.status === "s") return false;
    if (el.chance_of_playing_next_round !== null && el.chance_of_playing_next_round < 50) {
      return false;
    }
    return true;
  });

  const byOwnership = [...available].sort(
    (a, b) =>
      (parseFloat(b.selected_by_percent) || 0) -
      (parseFloat(a.selected_by_percent) || 0),
  );
  const byEp = [...available].sort(
    (a, b) =>
      (parseFloat(b.ep_next ?? "0") || 0) - (parseFloat(a.ep_next ?? "0") || 0),
  );

  const poolIds = new Set<number>();
  for (const el of byOwnership.slice(0, TOP_N_POOL)) poolIds.add(el.id);
  for (const el of byEp.slice(0, TOP_N_POOL)) poolIds.add(el.id);

  const candidates: CaptainCandidate[] = [];
  for (const id of poolIds) {
    const el = available.find((e) => e.id === id);
    if (!el) continue;
    const run = buildFixtureRun(el.team, gameweek, fixturesByGw, 5, teamShortById);
    const fdr = run.nextDifficulties[0] ?? null;
    candidates.push(
      scoreCaptainCandidate(el, fdr, teamShortById.get(el.team) ?? "???"),
    );
  }

  const result = pickCaptainFromCandidates(candidates);
  const ranked = [...candidates].sort((a, b) => b.score - a.score).slice(0, topCount);
  return { gameweek, result, ranked };
}
