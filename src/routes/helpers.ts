import type { Request, Response, NextFunction } from "express";
import { AppError } from "../errors.js";

export function requirePost(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (req.method !== "POST") {
    res.set("Allow", "POST");
    res.status(405).json({ error: "Method Not Allowed. Use POST." });
    return;
  }
  next();
}

export function parseTeamId(body: unknown): number {
  const teamId = (body as { team_id?: unknown })?.team_id;
  const n = typeof teamId === "string" ? parseInt(teamId, 10) : Number(teamId);
  if (!Number.isFinite(n) || n <= 0) {
    throw new AppError(400, "team_id is required and must be a positive number");
  }
  return n;
}

export function parseOptionalGameweek(body: unknown): number | undefined {
  const gw = (body as { gameweek?: unknown })?.gameweek;
  if (gw === undefined || gw === null || gw === "") return undefined;
  const n = typeof gw === "string" ? parseInt(gw, 10) : Number(gw);
  if (!Number.isFinite(n) || n <= 0) {
    throw new AppError(400, "gameweek must be a positive number when provided");
  }
  return n;
}

export function handleRouteError(err: unknown, res: Response): void {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error("[route]", err);
  res.status(500).json({ error: "Internal server error" });
}
