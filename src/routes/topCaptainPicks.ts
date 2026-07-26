import { Router } from "express";
import { computeGeneralCaptainPicks } from "../reasoning/captainEngineGeneral.js";
import {
  fallbackTopCaptain,
  generateTopCaptainPicks,
  withLlmOrFallback,
} from "../llm/briefingGenerator.js";
import {
  handleRouteError,
  parseOptionalGameweek,
  requirePost,
} from "./helpers.js";

export const topCaptainPicksRouter = Router();

topCaptainPicksRouter.all("/", requirePost);
topCaptainPicksRouter.post("/", async (req, res) => {
  try {
    const gameweek = parseOptionalGameweek(req.body);
    const { gameweek: gw, result, ranked } =
      await computeGeneralCaptainPicks(gameweek);
    const payload = { gameweek: gw, ranked, result };
    const out = await withLlmOrFallback(
      () => generateTopCaptainPicks(payload),
      () => fallbackTopCaptain(payload),
    );
    res.json(out);
  } catch (err) {
    handleRouteError(err, res);
  }
});
