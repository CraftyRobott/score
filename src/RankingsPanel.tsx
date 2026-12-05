import { useEffect, useState } from "react";
import { RefreshCw, Trophy, ArrowUp, ArrowDown, Minus, ExternalLink } from "lucide-react";

type PollId = "ap" | "coaches" | "cfp";
type RankingTeam = { rank: number; school: string; record: string; previous: number };
type Poll = { name?: string; shortName?: string; type?: string; headline?: string; occurrence?: { number?: number; displayValue?: string }; ranks?: Array<{ current?: number; rank?: number; previous?: number; points?: number; firstPlaceVotes?: number; team?: { location?: string; displayName?: string; shortDisplayName?: string; name?: string; nickname?: string; recordSummary?: string; record?: { summary?: string } }; recordSummary?: string }> };
type RankingsResponse = { rankings?: Poll[]; week?: string; updated?: string };

const POLLS: { id: PollId; label: string; title: string; source: string }[] = [
  { id: "ap", label: "AP POLL", title: "ASSOCIATED PRESS TOP 25", source: "https://apnews.com/hub/ap-top-25-college-football-poll" },
  { id: "coaches", label: "COACHES", title: "AFCA COACHES POLL", source: "https://www.afca.com/" },
  { id: "cfp", label: "CFP", title: "COLLEGE FOOTBALL PLAYOFF", source: "https://collegefootballplayoff.com/" },
];

function matchesPoll(poll: Poll, id: PollId): boolean {
  const descriptor = `${poll.type || ""} ${poll.name || ""} ${poll.shortName || ""} ${poll.headline || ""}`.toLowerCase();
  if (id === "ap") return /\bap\b|associated press/.test(descriptor);
  if (id === "coaches") return /coach|usa today|afca/.test(descriptor);
  return /cfp|college football playoff|playoff committee/.test(descriptor);
}

function parsePoll(poll?: Poll): RankingTeam[] {
  if (!Array.isArray(poll?.ranks)) return [];
  return poll.ranks.map(row => ({
    rank: Number(row.current ?? row.rank),
    school: row.team?.location || row.team?.displayName || row.team?.shortDisplayName || row.team?.name || row.team?.nickname || "",
    record: row.team?.recordSummary || row.team?.record?.summary || row.recordSummary || "",
    previous: Number(row.previous ?? 0),
  })).filter(row => Number.isFinite(row.rank) && row.rank > 0 && row.school).sort((a,b) => a.rank-b.rank).slice(0,25);
}

function Movement({ current, previous }: { current: number; previous: number }) {
  if (!previous) return <span className="cfp-movement new">NEW</span>;
  const delta = previous - current;
  if (delta > 0) return <span className="cfp-movement up"><ArrowUp size={13}/>{delta}</span>;
  if (delta < 0) return <span className="cfp-movement down"><ArrowDown size={13}/>{Math.abs(delta)}</span>;
  return <span className="cfp-movement same"><Minus size={13}/>—</span>;
}

export function RankingsPanel({ apiBaseUrl }: { apiBaseUrl: string }) {
  const [active, setActive] = useState<PollId>("ap");
  const [polls, setPolls] = useState<Poll[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    fetch(`${apiBaseUrl}/api/rankings`)
      .then(async response => {
        if (!response.ok) throw new Error(`Rankings provider returned ${response.status}`);
        return response.json() as Promise<RankingsResponse>;
      })
      .then(raw => {
        if (cancelled) return;
        if (!Array.isArray(raw.rankings)) throw new Error("The rankings provider returned an unexpected response.");
        setPolls(raw.rankings);
      })
      .catch(reason => { if (!cancelled) setError(reason instanceof Error ? reason.message : "Could not load rankings."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [apiBaseUrl, reload]);

  const selected = POLLS.find(p => p.id === active)!;
  const poll = polls.find(p => matchesPoll(p, active));
  const teams = parsePoll(poll);
  const week = poll?.occurrence?.displayValue || (poll?.occurrence?.number ? `WEEK ${poll.occurrence.number}` : "");

  return <section className="rankings-section">
    <div className="section-heading">
      <div><div className="eyebrow"><span className="eyebrow-line"/> COLLEGE FOOTBALL RANKINGS</div><h2>Top 25<span className="heading-period">.</span></h2></div>
      <button className="tool-button rankings-refresh" onClick={() => setReload(value => value + 1)} disabled={loading}><RefreshCw size={15}/> REFRESH</button>
    </div>
    <div className="ranking-poll-tabs" role="tablist" aria-label="Ranking polls">
      {POLLS.map(item => <button key={item.id} role="tab" aria-selected={active === item.id} className={active === item.id ? "active" : ""} onClick={() => setActive(item.id)}>{item.label}</button>)}
    </div>
    <div className="rankings-intro">
      <div className="rankings-trophy"><Trophy size={25}/></div>
      <div><strong>{poll?.name || selected.title}</strong><span>{week ? `${week} · ` : ""}Latest published rankings for the {new Date().getFullYear()} season</span></div>
      <a href={selected.source} target="_blank" rel="noreferrer" aria-label={`Open ${selected.label} source`}><ExternalLink size={16}/></a>
    </div>
    {loading ? <div className="empty-state"><div className="loader"/><strong>Loading {selected.label} Top 25</strong><span>Fetching the latest published poll…</span></div> :
      error ? <div className="empty-state error-state"><Trophy size={24}/><strong>Rankings unavailable</strong><span>{error}</span><button className="outline-button" onClick={() => setReload(value => value + 1)}>Try again</button></div> :
      teams.length === 0 ? <div className="empty-state"><Trophy size={24}/><strong>{active === "cfp" ? "CFP rankings not released yet" : "Poll not available"}</strong><span>{active === "cfp" ? "The CFP committee has not released its rankings for this season yet." : "This poll could not be matched in the provider response."}</span></div> :
      <div className="cfp-table-wrap"><div className="cfp-table-head"><span>RANK</span><span>TEAM</span><span>RECORD</span><span>CHANGE</span></div>
        {teams.map(team => <div className={`cfp-row ${active === "cfp" && team.rank <= 4 ? "playoff-four" : ""}`} key={team.rank}>
          <strong className="cfp-rank">{String(team.rank).padStart(2, "0")}</strong><strong className="cfp-school">{team.school}</strong><span className="cfp-record">{team.record || "—"}</span><Movement current={team.rank} previous={team.previous}/>
        </div>)}
      </div>}
    <div className="rankings-footnote">AP and Coaches rankings are published weekly. CFP rankings appear once the selection committee begins its weekly releases. Movement compares the current poll with the previous release.</div>
  </section>;
}
