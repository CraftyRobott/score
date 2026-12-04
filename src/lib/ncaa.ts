import type { Game, GameStatus, SportId, Team } from "../types";

type RawTeam = {
  score?: string | number;
  names?: { short?: string; char6?: string; seo?: string };
  rank?: string;
  winner?: boolean;
  conferences?: { conferenceName?: string }[];
};
type RawGame = {
  gameID?: string; away?: RawTeam; home?: RawTeam; gameState?: string;
  finalMessage?: string; startTime?: string; currentPeriod?: string;
  contestClock?: string; network?: string; title?: string;
};
type RawResponse = { games?: ({ game?: RawGame } | RawGame)[] };

function mapTeam(team: RawTeam | undefined): Team {
  const conference = team?.conferences?.[0]?.conferenceName;
  return {
    name: team?.names?.short || team?.names?.char6 || "TBD",
    abbreviation: team?.names?.char6 || "TBD",
    score: team?.score === undefined || team.score === "" ? undefined : String(team.score),
    rank: team?.rank || undefined, conference: conference || undefined,
    winner: Boolean(team?.winner)
  };
}

export function normalizeNCAA(raw: RawResponse, sport: SportId, division: string): Game[] {
  return (raw.games || []).map((entry, index) => {
    // The API has returned both direct game objects and { game: ... } wrappers.
    // Use an explicit own-property check because the optional wrapper property
    // does not narrow this union reliably under the CI TypeScript compiler.
    const wrapped = Object.prototype.hasOwnProperty.call(entry, "game")
      ? (entry as { game?: RawGame }).game
      : undefined;
    const g: RawGame = wrapped ?? (entry as RawGame);
    const state = (g.gameState || "").toLowerCase();
    let status: GameStatus = "upcoming";
    if (["live", "in", "ip"].includes(state)) status = "live";
    if (["final", "f", "post"].includes(state)) status = "final";
    const away = mapTeam(g.away); const home = mapTeam(g.home);
    return {
      id: String(g.gameID || `${sport}-${division}-${index}`), sport, division, status,
      statusText: status === "live" ? "LIVE" : status === "final" ? (g.finalMessage || "FINAL") : (g.startTime || "UPCOMING"),
      away, home, period: g.currentPeriod || undefined, clock: g.contestClock || undefined,
      startTime: g.startTime || undefined, network: g.network || undefined,
      conference: away.conference || home.conference
    };
  });
}
