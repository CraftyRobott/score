import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Heart,
  Moon, Search, Sun, Trophy, Radio, GraduationCap, X
} from "lucide-react";
import type { Game, SportId } from "./types";
import { sports, divisionsBySport, apiDivision } from "./data/sports";
import { getDemoGames } from "./data/demoGames";
import { normalizeNCAA } from "./lib/ncaa";

const DATA_MODE = import.meta.env.VITE_DATA_MODE || "demo";

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(date);
}

function TeamRow({ team, status }: { team: Game["away"]; status: Game["status"] }) {
  return <div className={`team-row ${team.winner && status === "final" ? "winner" : ""}`}>
    <div className="team-identity">
      <div className="team-mark">{team.abbreviation.slice(0, 3)}</div>
      <span className="team-name">{team.rank ? <span className="rank">#{team.rank}</span> : null}{team.name}</span>
    </div>
    <span className={`team-score ${team.winner && status === "final" ? "winning-score" : ""}`}>
      {team.score ?? (status === "upcoming" ? "—" : "—")}
    </span>
  </div>;
}

function GameCard({ game, onSelect, favorite, onFavorite }: {
  game: Game; onSelect: () => void; favorite: boolean; onFavorite: () => void;
}) {
  return <article className="game-card">
    <div className="game-card-top">
      <div className="game-meta">
        {game.conference && <span className="conference">{game.conference}</span>}
        <span className={`game-status ${game.status}`}>
          {game.status === "live" && <span className="live-dot" />}
          {game.statusText}
        </span>
      </div>
      <button className={`icon-button favorite-button ${favorite ? "is-favorite" : ""}`} onClick={onFavorite} aria-label="Toggle favorite">
        <Heart size={16} fill={favorite ? "currentColor" : "none"} />
      </button>
    </div>
    <button className="game-main" onClick={onSelect}>
      <div className="teams">
        <TeamRow team={game.away} status={game.status} />
        <TeamRow team={game.home} status={game.status} />
      </div>
      <div className="game-context">
        {game.status === "live" ? <><span>{game.period || "In progress"}</span>{game.clock && <span>{game.clock}</span></> :
          game.status === "upcoming" ? <span>{game.startTime || game.statusText}</span> : <span>Box score</span>}
        <ChevronRight size={16} />
      </div>
    </button>
    {game.isDemo && <div className="demo-note">SAMPLE GAME · NOT A REAL SCORE</div>}
  </article>;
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
          const response = await fetch(`/api/scoreboard/${sport}/${apiDivision(sport, division)}`);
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

      <section className="scoreboard-section">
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
          <div className="games-grid">
            {visibleGames.map(game => <GameCard key={game.id} game={game} onSelect={() => setSelectedGame(game)}
              favorite={favorites.includes(game.away.name) || favorites.includes(game.home.name)}
              onFavorite={() => toggleFavorite(game)} />)}
          </div>}
      </section>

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
