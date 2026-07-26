import {
  appCache,
  BOOTSTRAP_TTL_MS,
  FIXTURES_TTL_MS,
} from "./cache.js";
import type {
  BootstrapStatic,
  EntryPicksResponse,
  EntryResponse,
  FplFixture,
} from "../types.js";
import { AppError } from "../errors.js";

const FPL_BASE = "https://fantasy.premierleague.com/api";

async function fplFetch<T>(path: string): Promise<T> {
  const res = await fetch(`${FPL_BASE}${path}`, {
    headers: {
      "User-Agent": "FPL-Deadline-Brief/1.0 (OKX.AI A2MCP seller)",
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    throw new Error(`FPL API ${path} failed: ${res.status} ${res.statusText}`);
  }
  return (await res.json()) as T;
}

export async function getBootstrapStatic(): Promise<BootstrapStatic> {
  const cached = appCache.get<BootstrapStatic>("bootstrap-static");
  if (cached) return cached;

  const data = await fplFetch<BootstrapStatic>("/bootstrap-static/");
  appCache.set("bootstrap-static", data, BOOTSTRAP_TTL_MS);
  return data;
}

export async function getFixtures(event: number): Promise<FplFixture[]> {
  const key = `fixtures:${event}`;
  const cached = appCache.get<FplFixture[]>(key);
  if (cached) return cached;

  const data = await fplFetch<FplFixture[]>(`/fixtures/?event=${event}`);
  appCache.set(key, data, FIXTURES_TTL_MS);
  return data;
}

export async function getFixturesForRange(
  startGw: number,
  count: number,
): Promise<Map<number, FplFixture[]>> {
  const map = new Map<number, FplFixture[]>();
  const gws = Array.from({ length: count }, (_, i) => startGw + i);
  const results = await Promise.all(
    gws.map(async (gw) => {
      try {
        const fixtures = await getFixtures(gw);
        return { gw, fixtures };
      } catch {
        return { gw, fixtures: [] as FplFixture[] };
      }
    }),
  );
  for (const { gw, fixtures } of results) {
    map.set(gw, fixtures);
  }
  return map;
}

export async function getEntry(teamId: number): Promise<EntryResponse> {
  return fplFetch<EntryResponse>(`/entry/${teamId}/`);
}

export async function getEntryPicks(
  teamId: number,
  gameweek: number,
): Promise<EntryPicksResponse> {
  try {
    return await fplFetch<EntryPicksResponse>(
      `/entry/${teamId}/event/${gameweek}/picks/`,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("404")) {
      throw new AppError(
        404,
        `No Fantasy Premier League squad found for team_id ${teamId} in GW${gameweek}. The manager may not have set a squad yet (e.g. before the season starts), or the team_id is invalid.`,
      );
    }
    throw err;
  }
}

/** Prefer next decision GW; fall back to current, then latest event. */
export function resolveGameweek(
  bootstrap: BootstrapStatic,
  requested?: number,
): number {
  if (requested && Number.isFinite(requested) && requested > 0) {
    return requested;
  }
  const next = bootstrap.events.find((e) => e.is_next);
  if (next) return next.id;
  const current = bootstrap.events.find((e) => e.is_current);
  if (current) return current.id;
  const last = [...bootstrap.events].sort((a, b) => b.id - a.id)[0];
  if (!last) throw new Error("No FPL events found in bootstrap-static");
  return last.id;
}

/**
 * Picks endpoint needs a gameweek that has a squad snapshot.
 * Before the season / before GW1 deadline, fall back to current or previous.
 */
export function resolvePicksGameweek(
  bootstrap: BootstrapStatic,
  decisionGw: number,
): number {
  const current = bootstrap.events.find((e) => e.is_current);
  const previous = bootstrap.events.find((e) => e.is_previous);
  if (current && decisionGw === current.id) return current.id;
  // Next GW picks often mirror current squad until deadline
  if (current) return current.id;
  if (previous) return previous.id;
  return decisionGw;
}
