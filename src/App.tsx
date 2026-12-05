import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Heart,
  Moon, Search, Sun, Trophy, Radio, GraduationCap, X, Users, ArrowLeft, Star
} from "lucide-react";
import type { Game, SportId } from "./types";
import { sports, divisionsBySport, apiDivision } from "./data/sports";
import { getDemoGames } from "./data/demoGames";
import { normalizeNCAA } from "./lib/ncaa";
import { MenuRenderer } from "./layouts/MenuRenderer";
import gameCardsLayout from "./layouts/scoreboardCards.layout.json";
import type { LayoutDocument } from "./layouts/types";
import { RankingsPanel } from "./RankingsPanel";

const DATA_MODE = import.meta.env.VITE_DATA_MODE || "demo";
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");


type School = { name: string; longName?: string; slug: string };
type TeamScheduleGame = { id:string; date:string; opponent:string; home:boolean; score:string; status:"final"|"live"|"upcoming"; result?:string; teamRank?:number; opponentRank?:number; rankSource?:"CFP"|"AP"; rankSnapshotAvailable?:boolean };
type RankingSnapshot = { source:"CFP"|"AP"; entries:Array<{rank:number;aliases:string[]}> };
function parseWeeklyRankings(raw:unknown):RankingSnapshot|null {
 const polls=(raw as any)?.polls;
 if(!Array.isArray(polls))return null;
 const cfp=polls.find((p:any)=>p.type==="cfp"||/cfp|college football playoff|playoff committee/i.test(String(p.name||"")));
 const ap=polls.find((p:any)=>p.type==="ap"||/\bap\b|associated press/i.test(String(p.name||"")));
 const selected=cfp?.ranks?.length?cfp:ap;
 if(!selected||!Array.isArray(selected.ranks))return null;
 const entries=selected.ranks.map((row:any)=>({rank:Number(row.rank),aliases:[row.team?.displayName,row.team?.location,row.team?.name,row.team?.nickname].filter((x:any)=>typeof x==="string"&&x.trim()) as string[]})).filter((x:any)=>Number.isFinite(x.rank)&&x.rank>0&&x.aliases.length);
 return entries.length?{source:selected===cfp?"CFP":"AP",entries}:null;
}
function normalizeTeamLabel(value:string){return value.toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();}
function lookupHistoricalRank(value:string,snapshot?:RankingSnapshot):number|undefined {
 const target=normalizeTeamLabel(value);if(!target||!snapshot)return undefined;
 return snapshot.entries.find(entry=>entry.aliases.some(alias=>normalizeTeamLabel(alias)===target))?.rank;
}
function getSchools(raw: unknown): School[] {
 const out=new Map<string,School>();
 const walk=(v:unknown):void=>{
  if(!v||typeof v!=="object")return;
  if(Array.isArray(v)){v.forEach(walk);return;}
  const o=v as Record<string,unknown>;
  const slug=String(o.slug||o.team_seo||o.seo||"");
  const name=String(o.name||o.schoolName||o.shortName||o.long_name||o.longName||"");
  if(slug&&name)out.set(slug,{slug,name,longName:String(o.long_name||o.longName||o.fullName||name)});
  Object.values(o).forEach(walk);
 };
 walk(raw);return [...out.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
function getTeamSchedule(raw:Array<{week:number;payload:unknown}>,school:School,rankingsByWeek:Record<number,RankingSnapshot>):TeamScheduleGame[]{
 const out:TeamScheduleGame[]=[];const seen=new Set<string>();
 const terms=[school.name,school.longName||"",school.slug.replace(/-/g," ")].map(x=>x.toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim()).filter(Boolean);
 const value=(o:Record<string,unknown>,keys:string[]):unknown=>{for(const k of keys)if(o[k]!==undefined&&o[k]!==null)return o[k];return undefined;};
 const teamName=(v:unknown):string=>{
  if(typeof v==="string"||typeof v==="number")return String(v);
  if(!v||typeof v!=="object")return "";
  const o=v as Record<string,unknown>;
  const direct=value(o,["displayName","teamName","shortName","name","schoolName","team_name","short_name"]);
  if(typeof direct==="string"&&direct.trim())return direct.trim();
  const names=o.names&&typeof o.names==="object"?o.names as Record<string,unknown>:{};
  const schoolObj=o.school&&typeof o.school==="object"?o.school as Record<string,unknown>:{};
  const teamObj=o.team&&typeof o.team==="object"?o.team as Record<string,unknown>:{};
  return String(value(names,["short","char6","seo"])||value(schoolObj,["name","shortName"])||value(teamObj,["name","shortName"])||"");
 };
 const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
 // Exact matching prevents Tennessee from matching Tennessee Tech or Tennessee State.
 const matches=(candidate:string)=>{const n=norm(candidate);return !!n&&terms.includes(n);};
 const walk=(v:unknown,week:number):void=>{
  if(!v||typeof v!=="object")return;
  if(Array.isArray(v)){v.forEach(item=>walk(item,week));return;}
  const o=v as Record<string,unknown>;
  const home=value(o,["home","homeTeam","home_team","host","homeCompetitor"]);
  const away=value(o,["away","awayTeam","away_team","visitor","awayCompetitor"]);
  const hn=teamName(home)||String(value(o,["homeTeamName","home_team_name","homeName"])||"");
  const an=teamName(away)||String(value(o,["awayTeamName","away_team_name","awayName"])||"");
  if(hn&&an&&(matches(hn)||matches(an))){
   const isHome=matches(hn);const opponent=isHome?an:hn;
   const homeObj=home&&typeof home==="object"?home as Record<string,unknown>:{};
   const awayObj=away&&typeof away==="object"?away as Record<string,unknown>:{};
   const hs=value(o,["homeScore","home_score","homeTeamScore","homePoints"])??value(homeObj,["score","points","teamScore"]);
   const as=value(o,["awayScore","away_score","awayTeamScore","awayPoints"])??value(awayObj,["score","points","teamScore"]);
   const mine=isHome?hs:as;const theirs=isHome?as:hs;
   const state=String(value(o,["gameState","status","gameStatus","contestStatus","statusDescription","game_status"])||"").toLowerCase();
   const final=/final|complete|closed|post/.test(state)||state==="f";
   const live=/live|progress|in.?progress|in.?game/.test(state)||state==="ip";
   const status:TeamScheduleGame["status"]=final?"final":live?"live":"upcoming";
   const result=final&&mine!==undefined&&theirs!==undefined?(Number(mine)>Number(theirs)?"W":Number(mine)<Number(theirs)?"L":"T"):undefined;
   const rawDate=value(o,["contestDate","gameDate","startDate","date","startTime","startDateTime","gameDateTime","start_date"]);
   let date=typeof rawDate==="string"?rawDate:"";
   const m=date.match(/^(\d{2})-(\d{2})-(\d{4})$/);if(m)date=new Date(Number(m[3]),Number(m[1])-1,Number(m[2])).toISOString();
   const id=String(value(o,["contestId","gameID","id","gameId","eventId"])||hn+an+date);
   if(!seen.has(id)){seen.add(id);const snapshot=rankingsByWeek[week];const teamRank=terms.map(term=>lookupHistoricalRank(term,snapshot)).find(rank=>rank!==undefined);const opponentRank=lookupHistoricalRank(opponent,snapshot);out.push({id,date,opponent,home:isHome,score:mine!==undefined&&theirs!==undefined?String(mine)+" - "+String(theirs):"—",status,result,teamRank,opponentRank,rankSource:snapshot?.source,rankSnapshotAvailable:!!snapshot});}
  }
  Object.values(o).forEach(value=>walk(value,week));
 };
 raw.forEach(item=>walk(item.payload,item.week));
 return out.sort((a,b)=>(new Date(a.date).getTime()||0)-(new Date(b.date).getTime()||0));
}
function fmtScheduleDate(v:string){if(!v)return "DATE TBD";const d=new Date(v);return Number.isNaN(d.getTime())?v:new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric"}).format(d);}
const wait = (ms:number) => new Promise(resolve => setTimeout(resolve, ms));
const TEAM_CACHE_TTL = 5 * 60 * 1000;
function readTeamCache(key:string):{games:TeamScheduleGame[];savedAt:number}|null{
  try{const raw=localStorage.getItem(key);if(!raw)return null;const parsed=JSON.parse(raw);return Array.isArray(parsed.games)&&typeof parsed.savedAt==="number"?parsed:null;}catch{return null;}
}
function writeTeamCache(key:string,games:TeamScheduleGame[]){
  try{localStorage.setItem(key,JSON.stringify({games,savedAt:Date.now()}));}catch{/* Storage may be full or unavailable. */}
}
async function fetchScheduleJson(url:string):Promise<unknown>{
  let lastStatus=0;
  for(let attempt=0;attempt<4;attempt++){
    const response=await fetch(url);
    if(response.ok)return response.json();
    lastStatus=response.status;
    // The upstream NCAA provider intermittently returns 428/429 during
    // multi-division season scans. Back off before retrying those responses.
    if(![408,428,429,500,502,503,504].includes(response.status)||attempt===3)
      throw new Error(`HTTP ${response.status}`);
    await wait(700*Math.pow(2,attempt));
  }
  throw new Error(`HTTP ${lastStatus}`);
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(date);
}

export default function App() {
  const [sport, setSport] = useState<SportId>("football");
  const [division, setDivision] = useState("FBS");
  const [theme, setTheme] = useState<"dark" | "light">(() =>
    (localStorage.getItem("cs-theme") as "dark" | "light") || "dark"
  );
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [favorites, setFavorites] = useState<string[]>(() => JSON.parse(localStorage.getItem("cs-favorites") || "[]"));
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [showSports, setShowSports] = useState(false);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [section,setSection]=useState<"scoreboard"|"rankings"|"teams">("scoreboard");
  const [schools,setSchools]=useState<School[]>([]);
  const [schoolQuery,setSchoolQuery]=useState("");
  const [selectedSchool,setSelectedSchool]=useState<School|null>(null);
  const [schoolLoading,setSchoolLoading]=useState(false);
  const [teamSport,setTeamSport]=useState<SportId>("football");
  const [teamGames,setTeamGames]=useState<TeamScheduleGame[]>([]);
  const [teamLoading,setTeamLoading]=useState(false);
  const [teamError,setTeamError]=useState("");
  const [followed,setFollowed]=useState<string[]>(()=>JSON.parse(localStorage.getItem("cs-followed")||"[]"));

  const divisions = divisionsBySport[sport] || divisionsBySport.default;

  useEffect(() => {
    if (!divisions.includes(division)) setDivision(divisions[0]);
  }, [sport]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        if (DATA_MODE === "demo") {
          await new Promise(resolve => setTimeout(resolve, 180));
          if (!cancelled) setGames(getDemoGames(sport, division));
        } else {
          const response = await fetch(`${API_BASE_URL}/api/scoreboard/${sport}/${apiDivision(division)}`);
          if (!response.ok) throw new Error(`Score provider returned ${response.status}`);
          const raw = await response.json();
          if (!cancelled) setGames(normalizeNCAA(raw, sport, division));
        }
      } catch (e) {
        if (!cancelled) {
          setGames([]);
          setError(e instanceof Error ? e.message : "Unable to load scores.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [sport, division, selectedDate]);

  useEffect(() => {
    localStorage.setItem("cs-theme", theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("cs-favorites", JSON.stringify(favorites));
  }, [favorites]);
  useEffect(() => { localStorage.setItem("cs-followed", JSON.stringify(followed)); }, [followed]);
  useEffect(() => {
    if (section !== "teams" || schools.length) return;
    let cancelled = false;
    setSchoolLoading(true);
    fetch(`${API_BASE_URL}/api/schools-index`)
      .then(response => { if (!response.ok) throw new Error(`Directory returned ${response.status}`); return response.json(); })
      .then(raw => { if (!cancelled) setSchools(getSchools(raw)); })
      .catch(error => { if (!cancelled) setTeamError(error instanceof Error ? error.message : "Could not load schools."); })
      .finally(() => { if (!cancelled) setSchoolLoading(false); });
    return () => { cancelled = true; };
  }, [section, schools.length]);
  useEffect(() => {
    if (section !== "teams" || !selectedSchool) return;
    let cancelled = false;
    const year = String(new Date().getFullYear());
    const currentSchool = selectedSchool;
    const cacheKey=`cs-team-schedule:v2:${year}:${currentSchool.slug}`;
    const cached=readTeamCache(cacheKey);
    const cacheIsFresh=!!cached&&Date.now()-cached.savedAt<TEAM_CACHE_TTL;
    // Show previously loaded schedules immediately while quietly refreshing them.
    setTeamGames(cached?.games||[]);
    setTeamLoading(!cached);
    setTeamError("");
    async function loadTeamSchedule() {
      try {
        if (teamSport !== "football") throw new Error("Full-season team schedules are currently being connected for football first.");
        const divisions = divisionsBySport.football;
        const allGames: Array<{week:number;payload:unknown}> = [];
        const rankingsByWeek:Record<number,RankingSnapshot>={};
        // Fetch schedule indexes together, then request weekly scoreboards in
        // small parallel batches instead of making every request serially.
        const weekCounts = await Promise.all(divisions.map(async division => {
          const data = await fetchScheduleJson(`${API_BASE_URL}/api/schedule-alt/football/${apiDivision(division)}/${year}`);
          return { division, weeks: Array.isArray((data as any)?.data?.schedules?.games) ? (data as any).data.schedules.games.length : 0 };
        }));
        const maxWeeks = Math.max(0, ...weekCounts.map(x => x.weeks));
        const failures:string[]=[];
        // Fetch the four divisions together, then pause about one second so
        // the burst stays within the NCAA provider's approximate 5 req/sec limit.
        for (let week = 1; week <= maxWeeks; week++) {
          const active = weekCounts.filter(x => week <= x.weeks);
          const [batch, rankingRaw] = await Promise.all([
            Promise.all(active.map(async ({division}) => {
              const url=`${API_BASE_URL}/api/scoreboard/football/${apiDivision(division)}/${year}/${String(week).padStart(2, "0")}`;
              try{return await fetchScheduleJson(url);}
              catch(error){failures.push(`${division} week ${week}: ${error instanceof Error?error.message:"request failed"}`);return null;}
            })),
            fetchScheduleJson(`${API_BASE_URL}/api/rankings-history/${year}/${week}`).catch(()=>null)
          ]);
          batch.filter(Boolean).forEach(payload=>allGames.push({week,payload}));
          const snapshot=parseWeeklyRankings(rankingRaw);
          if(snapshot)rankingsByWeek[week]=snapshot;
          if(week<maxWeeks)await wait(1050);
        }
        if (cancelled) return;
        const parsed = getTeamSchedule(allGames, currentSchool, rankingsByWeek);
        setTeamGames(parsed);
        writeTeamCache(cacheKey,parsed);
        if(failures.length)setTeamError(`Some scoreboard requests failed after retries (${failures.slice(0,4).join("; ")}${failures.length>4?"; …":""}). The games that did load are shown below.`);
        else if (!parsed.length) setTeamError("The NCAA weekly scoreboards loaded across all football divisions, but no games matched this school.");
      } catch (error) {
        if (!cancelled) setTeamError(error instanceof Error ? error.message : "Could not load this schedule.");
      } finally {
        if (!cancelled) setTeamLoading(false);
      }
    }
    if(!cacheIsFresh)void loadTeamSchedule();
    else setTeamLoading(false);
    return () => { cancelled = true; };
  }, [section, selectedSchool, teamSport]);

  const visibleGames = useMemo(() => games.filter(game => {
    if (statusFilter !== "all" && game.status !== statusFilter) return false;
    if (showFavoritesOnly && !favorites.includes(game.away.name) && !favorites.includes(game.home.name)) return false;
    const q = search.trim().toLowerCase();
    if (q && !`${game.away.name} ${game.home.name} ${game.conference || ""}`.toLowerCase().includes(q)) return false;
    return true;
  }), [games, statusFilter, showFavoritesOnly, favorites, search]);

  const counts = {
    live: games.filter(g => g.status === "live").length,
    upcoming: games.filter(g => g.status === "upcoming").length,
    final: games.filter(g => g.status === "final").length
  };

  function changeSport(next: SportId) {
    setSport(next);
    setDivision((divisionsBySport[next] || divisionsBySport.default)[0]);
    setShowSports(false);
    setStatusFilter("all");
  }
  function toggleFavorite(game: Game) {
    const names = [game.away.name, game.home.name];
    setFavorites(current => current.includes(names[0]) ? current.filter(x => x !== names[0]) :
      current.includes(names[1]) ? current.filter(x => x !== names[1]) : [...current, names[0]]);
  }
  function shiftDate(amount: number) {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + amount);
    setSelectedDate(next);
  }

  const activeSport = sports.find(s => s.id === sport)!;

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#" aria-label="College Scores home">
        <div className="brand-symbol"><span /><span /><span /></div>
        <span className="brand-name">COLLEGE<span> / </span>SCORES</span>
      </a>
      <nav className="main-nav"><button className={section==="scoreboard"?"active":""} onClick={()=>setSection("scoreboard")}><Trophy size={15}/> SCOREBOARD</button><button className={section==="rankings"?"active":""} onClick={()=>setSection("rankings")}><Trophy size={15}/> RANKINGS</button><button className={section==="teams"?"active":""} onClick={()=>setSection("teams")}><Users size={15}/> MY TEAMS</button></nav>
      <div className="topbar-right">
        <div className="data-indicator"><span className="data-dot" />{DATA_MODE === "demo" ? "PREVIEW DATA" : "NCAA DATA"}</div>
        <button className="icon-button theme-toggle" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle theme">
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <button className="profile-button" title="Accounts are coming later"><GraduationCap size={17} /><span>Guest</span></button>
      </div>
    </header>

    <main className="page">
      <section className="hero">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> THE COLLEGE SPORTS SCOREBOARD</div>
          <h1>Every game.<br/><em>Every division.</em></h1>
          <p className="hero-copy">One place for the scores, the rivalries, and everything happening across college sports.</p>
        </div>
        <div className="hero-stamp"><span>COLLEGIATE</span><strong>ALL</strong><span>ATHLETICS</span><i>EST. 2026</i></div>
      </section>

      {section==="scoreboard" ? <section className="scoreboard-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow"><span className="eyebrow-line" /> THE SCOREBOARD</div>
            <h2>Today's games<span className="heading-period">.</span></h2>
          </div>
          <div className="date-control">
            <button className="icon-button" onClick={() => shiftDate(-1)} aria-label="Previous day"><ChevronLeft size={18}/></button>
            <div className="date-label"><CalendarDays size={15}/><span>{formatDate(selectedDate)}</span></div>
            <button className="icon-button" onClick={() => shiftDate(1)} aria-label="Next day"><ChevronRight size={18}/></button>
          </div>
        </div>

        <div className="sport-bar">
          <div className="sport-tabs">
            {sports.slice(0, 5).map(s => <button key={s.id} className={`sport-tab ${sport === s.id ? "active" : ""}`} onClick={() => changeSport(s.id)}>{s.label}</button>)}
            <button className={`sport-tab more-tab ${showSports ? "active" : ""}`} onClick={() => setShowSports(!showSports)}>More sports <ChevronDown size={14}/></button>
          </div>
          <div className="division-select-wrap">
            <span>DIVISION</span>
            <select value={division} onChange={e => setDivision(e.target.value)} aria-label="Division">
              {divisions.map(d => <option key={d}>{d}</option>)}
            </select>
          </div>
        </div>

        {showSports && <div className="expanded-sports">
          <div className="expanded-sports-title">ALL SPORTS</div>
          {sports.map(s => <button key={s.id} className={sport === s.id ? "selected" : ""} onClick={() => changeSport(s.id)}><span>{s.label}</span><span>{s.short}</span></button>)}
        </div>}

        <div className="filter-row">
          <div className="status-filters">
            {[
              ["all", `All games ${games.length}`],
              ["live", `Live ${counts.live}`],
              ["upcoming", `Upcoming ${counts.upcoming}`],
              ["final", `Final ${counts.final}`]
            ].map(([value, label]) => <button key={value} className={`filter-chip ${statusFilter === value ? "selected" : ""}`} onClick={() => setStatusFilter(value)}>{value === "live" && <span className="live-dot"/>}{label}</button>)}
          </div>
          <div className="filter-tools">
            <button className={`tool-button ${showFavoritesOnly ? "selected" : ""}`} onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}><Heart size={15}/> Favorites</button>
            <label className="search-box"><Search size={15}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Find a team"/></label>
          </div>
        </div>

        <div className="results-caption">
          <span>{activeSport.label.toUpperCase()} <b>·</b> {division} <b>·</b> {visibleGames.length} GAMES</span>
          <span>{DATA_MODE === "demo" ? "DEMO MODE" : "DATA VIA NCAA"}</span>
        </div>

        {loading ? <div className="empty-state"><div className="loader"/><strong>Loading the scoreboard</strong><span>Fetching game data…</span></div> :
          error ? <div className="empty-state error-state"><Radio size={24}/><strong>Scores couldn't load</strong><span>{error}</span><button className="outline-button" onClick={() => setSelectedDate(new Date(selectedDate))}>Try again</button></div> :
          visibleGames.length === 0 ? <div className="empty-state"><Trophy size={25}/><strong>No games to show</strong><span>Try another sport, division, or date.</span></div> :
          <MenuRenderer
            document={gameCardsLayout as unknown as LayoutDocument}
            data={{ games: visibleGames, favoriteTeams: favorites }}
            actions={{
              selectGame: (game) => setSelectedGame(game as Game),
              toggleFavorite: (game) => toggleFavorite(game as Game)
            }}
            theme={theme}
          />}
      </section> : section==="rankings" ? <RankingsPanel apiBaseUrl={API_BASE_URL}/> : <section className="teams-section">
        <div className="section-heading">
          <div><div className="eyebrow"><span className="eyebrow-line"/> YOUR COLLEGE TEAMS</div><h2>Team schedule<span className="heading-period">.</span></h2></div>
          <label className="search-box team-search"><Search size={16}/><input value={schoolQuery} onChange={e=>setSchoolQuery(e.target.value)} placeholder="Search any college"/></label>
        </div>
        {!selectedSchool ? <>
          <div className="team-directory-intro"><Users size={22}/><div><strong>CHOOSE A COLLEGE</strong><span>Search the NCAA directory, open a team, and follow its schedule.</span></div></div>
          {followed.length>0&&schools.length>0&&<div className="followed-school-row"><span>FOLLOWING</span>{schools.filter(s=>followed.includes(s.slug)).map(s=><button key={s.slug} onClick={()=>setSelectedSchool(s)}>{s.name}</button>)}</div>}
          {schoolLoading?<div className="empty-state"><div className="loader"/><strong>Loading school directory</strong></div>:teamError&&!schools.length?<div className="empty-state"><strong>Directory unavailable</strong><span>{teamError}</span></div>:
          <div className="school-directory">{schools.filter(s=>`${s.name} ${s.longName} ${s.slug}`.toLowerCase().includes(schoolQuery.toLowerCase().trim())).slice(0,160).map(s=><button key={s.slug} onClick={()=>{setSelectedSchool(s);setTeamError("");}}><span className="school-directory-mark">{s.name.slice(0,1)}</span><span>{s.longName||s.name}</span><ChevronRight size={16}/></button>)}</div>}
        </>:<>
          <div className="selected-school-panel"><button className="back-to-schools" onClick={()=>{setSelectedSchool(null);setTeamGames([]);setSchoolQuery("");}}><ArrowLeft size={15}/> CHANGE TEAM</button>
            <div className="selected-school-heading"><div className="school-crest"><GraduationCap size={26}/></div><div className="selected-school-name"><span>TEAM PROFILE / NCAA</span><strong>{selectedSchool.longName||selectedSchool.name}</strong></div>
            <button className={followed.includes(selectedSchool.slug)?"follow-team followed":"follow-team"} onClick={()=>setFollowed(cur=>cur.includes(selectedSchool.slug)?cur.filter(x=>x!==selectedSchool.slug):[...cur,selectedSchool.slug])}><Star size={14} fill={followed.includes(selectedSchool.slug)?"currentColor":"none"}/>{followed.includes(selectedSchool.slug)?"FOLLOWING":"FOLLOW TEAM"}</button></div>
            <div className="team-schedule-filters"><label><span>SPORT</span><select value={teamSport} onChange={e=>setTeamSport(e.target.value as SportId)}>{sports.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
            {teamSport==="football"&&<div className="all-divisions-note"><span>DIVISION COVERAGE</span><strong>FBS · FCS · DII · DIII</strong></div>}</div>
          </div>
          <div className="team-record-strip"><div><span>GAMES PLAYED</span><strong>{teamGames.filter(g=>g.status==="final").length}</strong></div><div><span>WINS</span><strong>{teamGames.filter(g=>g.result==="W").length}</strong></div><div><span>LOSSES</span><strong>{teamGames.filter(g=>g.result==="L").length}</strong></div><div><span>UPCOMING</span><strong>{teamGames.filter(g=>g.status==="upcoming").length}</strong></div></div>
          <div className="team-schedule-title"><h3>{sports.find(s=>s.id===teamSport)?.label} / ALL DIVISIONS</h3><span>SEASON {new Date().getFullYear()}</span></div>
          {teamLoading?<div className="empty-state"><div className="loader"/><strong>Loading team schedule</strong><span>Fetching season games…</span></div>:teamError&&!teamGames.length?<div className="empty-state"><CalendarDays size={24}/><strong>Schedule unavailable</strong><span>{teamError}</span></div>:<>
          {teamError&&<div className="schedule-warning"><strong>Schedule partially loaded</strong><span>{teamError}</span></div>}
          <div className="team-schedule-list">{teamGames.map(g=><div className="team-schedule-game" key={g.id}><div className="schedule-date">{fmtScheduleDate(g.date)}<small>{g.home?"HOME":"AWAY"}</small></div><div className="schedule-opponent"><div className="opponent-mark">{g.opponent.slice(0,3).toUpperCase()}</div><div><strong>{g.home?"vs.":"at"} {g.opponent}</strong><small>{g.status.toUpperCase()}</small>{g.rankSnapshotAvailable&&<small className="schedule-ranking">{g.rankSource} · TEAM {g.teamRank?`#${g.teamRank}`:"NR"} / OPP {g.opponentRank?`#${g.opponentRank}`:"NR"}</small>}</div></div><div className={`schedule-result ${g.result==="W"?"win":g.result==="L"?"loss":""}`}>{g.result&&<b>{g.result}</b>}{g.score}</div></div>)}</div></>}
        </>}
      </section>}

      <section className="bottom-callout">
        <div className="callout-icon"><Trophy size={20}/></div>
        <div><strong>Built for the whole college sports landscape.</strong><span>From the biggest Saturday matchup to a midweek game in Division III.</span></div>
        <span className="callout-mark">CS / 001</span>
      </section>
      <footer><span>COLLEGE / SCORES</span><span>INDEPENDENT COLLEGE SPORTS SCOREBOARD</span><span>2026</span></footer>
    </main>

    {selectedGame && <div className="modal-backdrop" onClick={() => setSelectedGame(null)}>
      <div className="game-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-top"><span>GAME CENTER / {selectedGame.id}</span><button className="icon-button" onClick={() => setSelectedGame(null)}><X size={18}/></button></div>
        <div className="modal-league">{selectedGame.conference || activeSport.label} · {selectedGame.division}</div>
        <div className="modal-team"><div className="team-mark large">{selectedGame.away.abbreviation.slice(0,3)}</div><strong>{selectedGame.away.name}</strong><b>{selectedGame.away.score ?? "—"}</b></div>
        <div className="modal-team"><div className="team-mark large">{selectedGame.home.abbreviation.slice(0,3)}</div><strong>{selectedGame.home.name}</strong><b>{selectedGame.home.score ?? "—"}</b></div>
        <div className="modal-status">{selectedGame.statusText}{selectedGame.period ? ` · ${selectedGame.period}` : ""}{selectedGame.clock ? ` · ${selectedGame.clock}` : ""}</div>
        <p className="modal-footnote">Detailed box scores and play-by-play will be added as provider coverage is verified.</p>
      </div>
    </div>}
  </div>;
}
