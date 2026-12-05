import { useEffect, useState } from "react";
import { RefreshCw, Trophy, ArrowUp, ArrowDown, Minus, ExternalLink } from "lucide-react";

type RankingTeam = { rank: number; school: string; record: string; previous: string };
type RankingsResponse = { title?: string; updated?: string; data?: Record<string, unknown>[] };

function readField(row: Record<string, unknown>, terms: string[]): string {
  const entry = Object.entries(row).find(([key]) => terms.some(term => key.toLowerCase().replace(/[^a-z]/g, "").includes(term)));
  return entry?.[1] == null ? "" : String(entry[1]).trim();
}

function parseRankings(raw: RankingsResponse): RankingTeam[] {
  const rows = Array.isArray(raw?.data) ? raw.data : [];
  return rows.map(row => ({
    rank: Number(readField(row, ["rank", "ranking", "position"])),
    school: readField(row, ["school", "team", "institution"]),
    record: readField(row, ["record", "overall"]),
    previous: readField(row, ["previous", "lastweek", "prev"])
  })).filter(row => Number.isFinite(row.rank) && row.rank > 0 && row.school).sort((a, b) => a.rank - b.rank).slice(0, 25);
}

function Movement({ current, previous }: { current: number; previous: string }) {
  const last = Number(previous);
  if (!Number.isFinite(last) || last <= 0) return <span className="cfp-movement new">NEW</span>;
  const delta = last - current;
  if (delta > 0) return <span className="cfp-movement up"><ArrowUp size={13}/>{delta}</span>;
  if (delta < 0) return <span className="cfp-movement down"><ArrowDown size={13}/>{Math.abs(delta)}</span>;
  return <span className="cfp-movement same"><Minus size={13}/>—</span>;
}

export function RankingsPanel({ apiBaseUrl }: { apiBaseUrl: string }) {
  const [teams, setTeams] = useState<RankingTeam[]>([]);
  const [updated, setUpdated] = useState("");
  const [title, setTitle] = useState("CFP SELECTION COMMITTEE");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    fetch(`${apiBaseUrl}/api/rankings/cfp`)
      .then(async response => {
        if (!response.ok) throw new Error(`Rankings provider returned ${response.status}`);
        return response.json() as Promise<RankingsResponse>;
      })
      .then(raw => {
        if (cancelled) return;
        const parsed = parseRankings(raw);
        if (!parsed.length) throw new Error("The CFP rankings response did not contain a recognizable Top 25 table.");
        setTeams(parsed);
        setUpdated(raw.updated || "");
        setTitle(raw.title || "CFP SELECTION COMMITTEE");
      })
      .catch(reason => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Could not load CFP rankings.");
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [apiBaseUrl, reload]);

  return <section className="rankings-section">
    <div className="section-heading">
      <div><div className="eyebrow"><span className="eyebrow-line"/> COLLEGE FOOTBALL PLAYOFF</div><h2>Top 25<span className="heading-period">.</span></h2></div>
      <button className="tool-button rankings-refresh" onClick={() => setReload(value => value + 1)} disabled={loading}><RefreshCw size={15}/> REFRESH</button>
    </div>
    <div className="rankings-intro">
      <div className="rankings-trophy"><Trophy size={25}/></div>
      <div><strong>{title}</strong><span>Official College Football Playoff selection committee rankings{updated ? ` · UPDATED ${updated}` : ""}</span></div>
      <a href="https://collegefootballplayoff.com/sports/2026/8/9/wk-x-wk-rankings" target="_blank" rel="noreferrer" aria-label="Open official CFP rankings"><ExternalLink size={16}/></a>
    </div>
    {loading ? <div className="empty-state"><div className="loader"/><strong>Loading CFP Top 25</strong><span>Fetching the latest committee rankings…</span></div> :
      error ? <div className="empty-state error-state"><Trophy size={24}/><strong>Rankings unavailable</strong><span>{error}</span><button className="outline-button" onClick={() => setReload(value => value + 1)}>Try again</button></div> :
      <div className="cfp-table-wrap"><div className="cfp-table-head"><span>RANK</span><span>TEAM</span><span>RECORD</span><span>CHANGE</span></div>
        {teams.map(team => <div className={`cfp-row ${team.rank <= 4 ? "playoff-four" : ""}`} key={team.rank}>
          <strong className="cfp-rank">{String(team.rank).padStart(2, "0")}</strong>
          <strong className="cfp-school">{team.school}</strong>
          <span className="cfp-record">{team.record || "—"}</span>
          <Movement current={team.rank} previous={team.previous}/>
        </div>)}
      </div>}
    <div className="rankings-footnote">Rankings are selected and published by the CFP committee. Movement compares each team with the previous published ranking.</div>
  </section>;
}
