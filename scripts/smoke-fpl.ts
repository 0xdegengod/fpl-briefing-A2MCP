/**
 * Smoke-test FPL data + reasoning blocks (no LLM / payments required).
 * Usage: npx tsx scripts/smoke-fpl.ts [team_id]
 */
import {
  getBootstrapStatic,
  resolveGameweek,
} from "../src/data/fplClient.js";
import { computeGeneralCaptainPicks } from "../src/reasoning/captainEngineGeneral.js";
import { aggregateSquad } from "../src/reasoning/squadAggregator.js";
import { computePersonalizedCaptain } from "../src/reasoning/captainEngine.js";
import { computeTransferRecommendation } from "../src/reasoning/transferEngine.js";
import { computeRotationRisks } from "../src/reasoning/rotationRisk.js";

async function main() {
  const teamIdArg = process.argv[2];
  const teamId = teamIdArg ? Number(teamIdArg) : undefined;

  console.log("Fetching bootstrap-static...");
  const boot = await getBootstrapStatic();
  const gw = resolveGameweek(boot);
  console.log(
    `OK — ${boot.elements.length} players, ${boot.teams.length} teams, next/decision GW=${gw}`,
  );

  console.log("\nTop Captain Picks (general)...");
  const general = await computeGeneralCaptainPicks(gw);
  console.log(
    general.ranked.slice(0, 3).map((p) => ({
      name: p.name,
      score: p.score.toFixed(2),
      ownership: p.ownershipPct,
      ep: p.epNext,
    })),
  );

  if (!teamId) {
    console.log(
      "\nPass a team_id to also smoke personalized squad/transfer/captain, e.g.:",
    );
    console.log("  npm run smoke:fpl -- 1234567");
    return;
  }

  console.log(`\nAggregating squad for team_id=${teamId}...`);
  const squad = await aggregateSquad(teamId, gw);
  console.log(
    `Squad: ${squad.players.length} players, bank £${squad.bank}m, decision GW ${squad.decisionGameweek} (picks from GW ${squad.picksGameweek})`,
  );

  const captain = computePersonalizedCaptain(squad);
  console.log("Captain:", {
    pick: captain.pick.name,
    backup: captain.backup.name,
    confidence: captain.confidence,
  });

  const transfer = computeTransferRecommendation(squad);
  console.log("Transfer:", {
    out: transfer.out.name,
    in: transfer.in.name,
    necessity: transfer.necessity,
    costDelta: transfer.costDelta,
  });

  const risks = computeRotationRisks(squad);
  console.log("Rotation risks:", risks.length ? risks : "(none)");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
