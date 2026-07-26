import { Router } from "express";
import { aggregateSquad } from "../reasoning/squadAggregator.js";
import { computeTransferRecommendation } from "../reasoning/transferEngine.js";
import { computePersonalizedCaptain } from "../reasoning/captainEngine.js";
import { computeRotationRisks } from "../reasoning/rotationRisk.js";
import {
  fallbackFullBriefing,
  generateFullBriefing,
  withLlmOrFallback,
} from "../llm/briefingGenerator.js";
import {
  handleRouteError,
  parseOptionalGameweek,
  parseTeamId,
  requirePost,
} from "./helpers.js";

export const fullBriefingRouter = Router();

fullBriefingRouter.all("/", requirePost);
fullBriefingRouter.post("/", async (req, res) => {
  try {
    const teamId = parseTeamId(req.body);
    const gameweek = parseOptionalGameweek(req.body);
    const squad = await aggregateSquad(teamId, gameweek);
    const transfer = computeTransferRecommendation(squad);
    const captain = computePersonalizedCaptain(squad);
    const rotationRisks = computeRotationRisks(squad);
    const payload = {
      gameweek: squad.decisionGameweek,
      transfer,
      captain,
      rotationRisks,
    };
    const result = await withLlmOrFallback(
      () => generateFullBriefing(payload),
      () => fallbackFullBriefing(payload),
    );
    res.json(result);
  } catch (err) {
    handleRouteError(err, res);
  }
});
