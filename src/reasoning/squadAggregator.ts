import {
  getBootstrapStatic,
  getEntry,
  getEntryPicks,
  getFixturesForRange,
  resolveGameweek,
  resolvePicksGameweek,
} from "../data/fplClient.js";
import type {
  BootstrapStatic,
  FixtureDifficultySummary,
  FplElement,
  FplFixture,
  SquadPlayer,
} from "../types.js";

const POSITION_LABEL: Record<number, string> = {
  1: "GKP",
  2: "DEF",
  3: "MID",
  4: "FWD",
};

function difficultyForTeam(
  fixtures: FplFixture[],
  teamId: number,
  teamShortById?: Map<number, string>,
): { difficulty: number; label: string } | null {
  const fx = fixtures.find((f) => f.team_h === teamId || f.team_a === teamId);
  if (!fx) return null;
  const home = fx.team_h === teamId;
  const difficulty = home ? fx.team_h_difficulty : fx.team_a_difficulty;
  const oppId = home ? fx.team_a : fx.team_h;
  const opp = teamShortById?.get(oppId) ?? String(oppId);
  return {
    difficulty,
    label: `${home ? "H" : "A"} vs ${opp} (FDR ${difficulty})`,
  };
}

export function buildFixtureRun(
  teamId: number,
  startGw: number,
  fixturesByGw: Map<number, FplFixture[]>,
  horizon = 5,
  teamShortById?: Map<number, string>,
): FixtureDifficultySummary {
  const nextDifficulties: number[] = [];
  const labels: string[] = [];
  for (let i = 0; i < horizon; i++) {
    const gw = startGw + i;
    const fixtures = fixturesByGw.get(gw) ?? [];
    const hit = difficultyForTeam(fixtures, teamId, teamShortById);
    if (hit) {
      nextDifficulties.push(hit.difficulty);
      labels.push(`GW${gw}: ${hit.label}`);
    }
  }
  const avg = (n: number) => {
    const slice = nextDifficulties.slice(0, n);
    if (!slice.length) return 3;
    return slice.reduce((a, b) => a + b, 0) / slice.length;
  };
  return {
    nextDifficulties,
    avgNext3: avg(3),
    avgNext5: avg(5),
    labels,
  };
}

export function toSquadPlayer(
  element: FplElement,
  pickPosition: number,
  isCaptain: boolean,
  isVice: boolean,
  bootstrap: BootstrapStatic,
  fixtureRun: FixtureDifficultySummary,
): SquadPlayer {
  const team = bootstrap.teams.find((t) => t.id === element.team);
  return {
    elementId: element.id,
    name: element.web_name,
    position: pickPosition,
    elementType: element.element_type,
    elementTypeLabel: POSITION_LABEL[element.element_type] ?? "UNK",
    teamId: element.team,
    teamShort: team?.short_name ?? "???",
    price: element.now_cost / 10,
    form: parseFloat(element.form) || 0,
    epNext: parseFloat(element.ep_next ?? "0") || 0,
    ownershipPct: parseFloat(element.selected_by_percent) || 0,
    status: element.status,
    news: element.news ?? "",
    chanceOfPlayingNext: element.chance_of_playing_next_round,
    isStarter: pickPosition <= 11,
    isCaptain,
    isVice,
    fixtureRun,
  };
}

export interface AggregatedSquad {
  teamId: number;
  decisionGameweek: number;
  picksGameweek: number;
  bank: number; // millions
  freeTransfers: number | null;
  players: SquadPlayer[];
  starters: SquadPlayer[];
  bootstrap: BootstrapStatic;
  fixturesByGw: Map<number, FplFixture[]>;
}

export async function aggregateSquad(
  teamId: number,
  requestedGameweek?: number,
): Promise<AggregatedSquad> {
  const bootstrap = await getBootstrapStatic();
  const decisionGameweek = resolveGameweek(bootstrap, requestedGameweek);
  const picksGameweek = resolvePicksGameweek(bootstrap, decisionGameweek);

  const [picks, entry, fixturesByGw] = await Promise.all([
    getEntryPicks(teamId, picksGameweek),
    getEntry(teamId),
    getFixturesForRange(decisionGameweek, 5),
  ]);

  const byId = new Map(bootstrap.elements.map((e) => [e.id, e]));
  const teamShortById = new Map(
    bootstrap.teams.map((t) => [t.id, t.short_name]),
  );
  const players: SquadPlayer[] = [];

  for (const pick of picks.picks) {
    const element = byId.get(pick.element);
    if (!element) continue;
    const fixtureRun = buildFixtureRun(
      element.team,
      decisionGameweek,
      fixturesByGw,
      5,
      teamShortById,
    );
    players.push(
      toSquadPlayer(
        element,
        pick.position,
        pick.is_captain,
        pick.is_vice_captain,
        bootstrap,
        fixtureRun,
      ),
    );
  }

  const bankFromPicks = picks.entry_history?.bank ?? entry.last_deadline_bank;
  return {
    teamId,
    decisionGameweek,
    picksGameweek,
    bank: bankFromPicks / 10,
    freeTransfers: null,
    players,
    starters: players.filter((p) => p.isStarter),
    bootstrap,
    fixturesByGw,
  };
}
