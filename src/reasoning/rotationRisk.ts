import type { AggregatedSquad } from "./squadAggregator.js";
import type { RotationRisk } from "../types.js";

/** Block D — rotation / availability risk flags for starters. */
export function computeRotationRisks(squad: AggregatedSquad): RotationRisk[] {
  const risks: RotationRisk[] = [];
  for (const p of squad.starters) {
    const chanceRisk =
      p.chanceOfPlayingNext !== null && p.chanceOfPlayingNext < 100;
    const newsRisk = Boolean(p.news && p.news.trim().length > 0);
    const statusRisk = p.status !== "a";

    if (!chanceRisk && !newsRisk && !statusRisk) continue;

    let flag = p.news?.trim() || "";
    if (!flag && chanceRisk) {
      flag = `${p.chanceOfPlayingNext}% chance of playing next round`;
    }
    if (!flag && statusRisk) {
      flag = `Availability status: ${p.status}`;
    }
    risks.push({
      name: p.name,
      flag,
      elementId: p.elementId,
    });
  }
  return risks;
}
