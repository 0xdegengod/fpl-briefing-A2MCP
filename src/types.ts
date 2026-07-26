export type FplElementStatus = "a" | "d" | "i" | "s" | "u" | string;

export interface FplTeam {
  id: number;
  name: string;
  short_name: string;
  strength: number;
  strength_overall_home: number;
  strength_overall_away: number;
  strength_attack_home: number;
  strength_attack_away: number;
  strength_defence_home: number;
  strength_defence_away: number;
}

export interface FplElement {
  id: number;
  web_name: string;
  first_name: string;
  second_name: string;
  element_type: number; // 1 GK, 2 DEF, 3 MID, 4 FWD
  team: number;
  now_cost: number; // tenths of a million
  form: string;
  points_per_game: string;
  total_points: number;
  selected_by_percent: string;
  status: FplElementStatus;
  news: string;
  chance_of_playing_next_round: number | null;
  chance_of_playing_this_round: number | null;
  ep_next: string | null;
  ep_this: string | null;
  ict_index: string;
  influence: string;
  creativity: string;
  threat: string;
  minutes: number;
  goals_scored: number;
  assists: number;
  clean_sheets: number;
  value_form: string;
  value_season: string;
}

export interface FplEvent {
  id: number;
  name: string;
  is_current: boolean;
  is_next: boolean;
  is_previous: boolean;
  finished: boolean;
  deadline_time: string;
}

export interface BootstrapStatic {
  elements: FplElement[];
  teams: FplTeam[];
  events: FplEvent[];
  element_types: Array<{ id: number; singular_name_short: string }>;
}

export interface FplFixture {
  id: number;
  event: number | null;
  team_h: number;
  team_a: number;
  team_h_difficulty: number;
  team_a_difficulty: number;
  finished: boolean;
  kickoff_time: string | null;
}

export interface EntryPick {
  element: number;
  position: number;
  is_captain: boolean;
  is_vice_captain: boolean;
  multiplier: number;
}

export interface EntryPicksResponse {
  active_chip: string | null;
  entry_history: {
    event: number;
    points: number;
    total_points: number;
    bank: number;
    value: number;
    event_transfers: number;
    event_transfers_cost: number;
  };
  picks: EntryPick[];
}

export interface EntryResponse {
  id: number;
  name: string;
  player_first_name: string;
  player_last_name: string;
  summary_overall_points: number;
  summary_overall_rank: number | null;
  last_deadline_bank: number;
  last_deadline_value: number;
  last_deadline_total_transfers: number;
}

export type NecessityTier = "critical" | "recommended" | "optional";

export interface SquadPlayer {
  elementId: number;
  name: string;
  position: number; // pick slot 1-15
  elementType: number;
  elementTypeLabel: string;
  teamId: number;
  teamShort: string;
  price: number; // millions
  form: number;
  epNext: number;
  ownershipPct: number;
  status: FplElementStatus;
  news: string;
  chanceOfPlayingNext: number | null;
  isStarter: boolean;
  isCaptain: boolean;
  isVice: boolean;
  fixtureRun: FixtureDifficultySummary;
}

export interface FixtureDifficultySummary {
  nextDifficulties: number[];
  avgNext3: number;
  avgNext5: number;
  labels: string[];
}

export interface TransferCandidate {
  elementId: number;
  name: string;
  teamShort: string;
  elementType: number;
  price: number;
  form: number;
  epNext: number;
  ownershipPct: number;
  status: FplElementStatus;
  news: string;
  chanceOfPlayingNext: number | null;
  fixtureRun: FixtureDifficultySummary;
  score: number;
}

export interface TransferSuggestion {
  out: SquadPlayer;
  in: TransferCandidate;
  costDelta: number;
  necessity: NecessityTier;
  outReason: string;
  inReason: string;
  score: number;
}

export interface CaptainCandidate {
  elementId: number;
  name: string;
  teamShort: string;
  ownershipPct: number;
  epNext: number;
  form: number;
  chanceOfPlayingNext: number | null;
  fixtureDifficulty: number | null;
  score: number;
  status: FplElementStatus;
  news: string;
}

export interface CaptainPickResult {
  pick: CaptainCandidate;
  backup: CaptainCandidate;
  confidence: "high" | "medium" | "low";
}

export interface RotationRisk {
  name: string;
  flag: string;
  elementId: number;
}
