import { Router } from "express";
import { aggregateSquad } from "../reasoning/squadAggregator.js";
import { computePersonalizedCaptain } from "../reasoning/captainEngine.js";
import {
  fallbackMyCaptain,
  generateMyCaptainPick,
  withLlmOrFallback,
} from "../llm/briefingGenerator.js";
import {
  handleRouteError,
  parseOptionalGameweek,
  parseTeamId,
  requirePost,
} from "./helpers.js";

export const myCaptainPickRouter = Router();

myCaptainPickRouter.all("/", requirePost);
myCaptainPickRouter.post("/", async (req, res) => {
  try {
    const teamId = parseTeamId(req.body);
    const gameweek = parseOptionalGameweek(req.body);
    const squad = await aggregateSquad(teamId, gameweek);
    const captain = computePersonalizedCaptain(squad);
    const payload = { gameweek: squad.decisionGameweek, captain };
    const result = await withLlmOrFallback(
      () => generateMyCaptainPick(payload),
      () => fallbackMyCaptain(payload),
    );
    res.json(result);
  } catch (err) {
    handleRouteError(err, res);
  }
});
