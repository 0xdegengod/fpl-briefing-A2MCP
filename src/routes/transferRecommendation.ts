import { Router } from "express";
import { aggregateSquad } from "../reasoning/squadAggregator.js";
import { computeTransferRecommendation } from "../reasoning/transferEngine.js";
import {
  fallbackTransfer,
  generateTransferRecommendation,
  withLlmOrFallback,
} from "../llm/briefingGenerator.js";
import {
  handleRouteError,
  parseOptionalGameweek,
  parseTeamId,
  requirePost,
} from "./helpers.js";

export const transferRecommendationRouter = Router();

transferRecommendationRouter.all("/", requirePost);
transferRecommendationRouter.post("/", async (req, res) => {
  try {
    const teamId = parseTeamId(req.body);
    const gameweek = parseOptionalGameweek(req.body);
    const squad = await aggregateSquad(teamId, gameweek);
    const transfer = computeTransferRecommendation(squad);
    const payload = { gameweek: squad.decisionGameweek, transfer };
    const result = await withLlmOrFallback(
      () => generateTransferRecommendation(payload),
      () => fallbackTransfer(payload),
    );
    res.json(result);
  } catch (err) {
    handleRouteError(err, res);
  }
});
