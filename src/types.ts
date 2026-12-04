export type SportId =
  | "football" | "basketball-men" | "basketball-women" | "baseball" | "softball"
  | "soccer-men" | "soccer-women" | "volleyball-women" | "volleyball-men"
  | "icehockey-men" | "icehockey-women" | "lacrosse-men" | "lacrosse-women"
  | "fieldhockey" | "waterpolo-men" | "waterpolo-women" | "beach-volleyball";

export type GameStatus = "live" | "upcoming" | "final";
export interface Team { name: string; abbreviation: string; score?: string; rank?: string; conference?: string; logo?: string; winner?: boolean; }
export interface Game {
  id: string; sport: SportId; division: string; status: GameStatus; statusText: string;
  away: Team; home: Team; venue?: string; network?: string; period?: string; clock?: string;
  startTime?: string; conference?: string; isDemo?: boolean;
}
