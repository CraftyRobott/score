import type { Game, SportId } from "../types";

const games: Game[] = [
  { id: "demo-fb-1", sport: "football", division: "FBS", status: "live", statusText: "LIVE", period: "4th", clock: "2:14", conference: "SEC",
    away: { name: "Alabama", abbreviation: "BAMA", score: "21", rank: "9", conference: "SEC" },
    home: { name: "Tennessee", abbreviation: "TENN", score: "24", rank: "6", conference: "SEC", winner: true }, isDemo: true },
  { id: "demo-fb-2", sport: "football", division: "FBS", status: "upcoming", statusText: "7:30 PM", startTime: "7:30 PM", conference: "Big Ten",
    away: { name: "Michigan", abbreviation: "MICH", rank: "12", conference: "Big Ten" },
    home: { name: "Ohio State", abbreviation: "OSU", rank: "2", conference: "Big Ten" }, isDemo: true },
  { id: "demo-fb-3", sport: "football", division: "FCS", status: "final", statusText: "FINAL", conference: "Big Sky",
    away: { name: "Montana", abbreviation: "MONT", score: "31", conference: "Big Sky", winner: true },
    home: { name: "Idaho", abbreviation: "IDHO", score: "24", conference: "Big Sky" }, isDemo: true },
  { id: "demo-mbb-1", sport: "basketball-men", division: "D1", status: "live", statusText: "LIVE", period: "2nd Half", clock: "4:38", conference: "ACC",
    away: { name: "North Carolina", abbreviation: "UNC", score: "68", rank: "14", conference: "ACC" },
    home: { name: "Duke", abbreviation: "DUKE", score: "72", rank: "4", conference: "ACC", winner: true }, isDemo: true },
  { id: "demo-mbb-2", sport: "basketball-men", division: "D1", status: "upcoming", statusText: "9:00 PM", startTime: "9:00 PM", conference: "Big 12",
    away: { name: "Kansas", abbreviation: "KU", rank: "8", conference: "Big 12" },
    home: { name: "Arizona", abbreviation: "ARIZ", rank: "11", conference: "Big 12" }, isDemo: true },
  { id: "demo-wbb-1", sport: "basketball-women", division: "D1", status: "final", statusText: "FINAL", conference: "SEC",
    away: { name: "South Carolina", abbreviation: "SC", score: "81", rank: "3", conference: "SEC", winner: true },
    home: { name: "LSU", abbreviation: "LSU", score: "74", rank: "7", conference: "SEC" }, isDemo: true },
  { id: "demo-bsb-1", sport: "baseball", division: "D1", status: "upcoming", statusText: "1:00 PM", startTime: "1:00 PM", conference: "SEC",
    away: { name: "Vanderbilt", abbreviation: "VAN", rank: "10", conference: "SEC" },
    home: { name: "Tennessee", abbreviation: "TENN", rank: "5", conference: "SEC" }, isDemo: true },
  { id: "demo-sb-1", sport: "softball", division: "D1", status: "final", statusText: "FINAL", conference: "SEC",
    away: { name: "Tennessee", abbreviation: "TENN", score: "6", rank: "4", conference: "SEC", winner: true },
    home: { name: "Alabama", abbreviation: "BAMA", score: "2", rank: "8", conference: "SEC" }, isDemo: true }
];

export function getDemoGames(sport: SportId, division: string): Game[] {
  return games.filter(g => g.sport === sport && g.division === division);
}
