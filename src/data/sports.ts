import type { SportId } from "../types";

export const sports: { id: SportId; label: string; short: string; group: string }[] = [
  { id: "football", label: "Football", short: "FB", group: "Field" },
  { id: "basketball-men", label: "Men's Basketball", short: "MBB", group: "Court" },
  { id: "basketball-women", label: "Women's Basketball", short: "WBB", group: "Court" },
  { id: "baseball", label: "Baseball", short: "BSB", group: "Diamond" },
  { id: "softball", label: "Softball", short: "SB", group: "Diamond" },
  { id: "soccer-men", label: "Men's Soccer", short: "MSOC", group: "Field" },
  { id: "soccer-women", label: "Women's Soccer", short: "WSOC", group: "Field" },
  { id: "volleyball-women", label: "Women's Volleyball", short: "WVB", group: "Court" },
  { id: "volleyball-men", label: "Men's Volleyball", short: "MVB", group: "Court" },
  { id: "icehockey-men", label: "Men's Hockey", short: "MHKY", group: "Ice" },
  { id: "icehockey-women", label: "Women's Hockey", short: "WHKY", group: "Ice" },
  { id: "lacrosse-men", label: "Men's Lacrosse", short: "MLAX", group: "Field" },
  { id: "lacrosse-women", label: "Women's Lacrosse", short: "WLAX", group: "Field" },
  { id: "fieldhockey", label: "Field Hockey", short: "FHKY", group: "Field" },
  { id: "waterpolo-men", label: "Men's Water Polo", short: "MWP", group: "Other" },
  { id: "waterpolo-women", label: "Women's Water Polo", short: "WWP", group: "Other" },
  { id: "beach-volleyball", label: "Beach Volleyball", short: "BVB", group: "Court" }
];

export const divisionsBySport: Record<string, string[]> = {
  football: ["FBS", "FCS", "D2", "D3"],
  "basketball-men": ["D1", "D2", "D3"],
  "basketball-women": ["D1", "D2", "D3"],
  baseball: ["D1", "D2", "D3"],
  softball: ["D1", "D2", "D3"],
  default: ["D1", "D2", "D3"]
};

export const apiDivision = (sport: SportId, division: string) => division.toLowerCase();
