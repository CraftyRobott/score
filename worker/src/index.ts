const NCAA_API_BASE = "https://ncaa-api.henrygd.me";
const ESPN_RANKINGS_URL = "https://site.api.espn.com/apis/site/v2/sports/football/college-football/rankings";
const CACHE_TTL_SECONDS = 30;
const ALLOWED_ORIGINS = new Set([
  "https://craftyrobott.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);
const ALLOWED_SPORTS = new Set([
  "football", "basketball-men", "basketball-women", "baseball", "softball",
  "soccer-men", "soccer-women", "volleyball-men", "volleyball-women",
  "icehockey-men", "icehockey-women", "lacrosse-men", "lacrosse-women",
  "fieldhockey", "waterpolo-men", "waterpolo-women", "beach-volleyball",
]);
const ALLOWED_DIVISIONS = new Set(["fbs", "fcs", "d1", "d2", "d3", "nc"]);

function corsHeaders(origin: string | null): Headers {
  const headers = new Headers({ "Access-Control-Allow-Methods": "GET, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" });
  if (origin && ALLOWED_ORIGINS.has(origin)) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}
function respond(body: BodyInit | null, status: number, origin: string | null, extra?: HeadersInit): Response {
  const headers = corsHeaders(origin);
  new Headers(extra).forEach((value, key) => headers.set(key, value));
  return new Response(body, { status, headers });
}
async function proxyPath(path: string, origin: string | null): Promise<Response> {
  const key = new Request(`https://college-scores-cache.invalid/${path}`);
  const cache = caches.default; const cached = await cache.match(key);
  if (cached) { const headers = new Headers(cached.headers); corsHeaders(origin).forEach((v,k)=>headers.set(k,v)); return new Response(cached.body,{status:cached.status,headers}); }
  try {
    const upstream = await fetch(`${NCAA_API_BASE}/${path}`, { headers: { Accept: "application/json" } });
    const body = await upstream.text();
    if (!upstream.ok) return respond(JSON.stringify({error:"The NCAA data provider returned an error.",providerStatus:upstream.status}),upstream.status,origin,{"Content-Type":"application/json"});
    const response = respond(body,200,origin,{"Content-Type":upstream.headers.get("Content-Type")||"application/json","Cache-Control":"public, max-age=1800, s-maxage=1800"});
    await cache.put(key,response.clone()); return response;
  } catch { return respond(JSON.stringify({error:"Could not reach the NCAA data provider."}),502,origin,{"Content-Type":"application/json"}); }
}

async function rankingsHistoryResponse(year: number, week: number, origin: string | null): Promise<Response> {
  // Versioned cache key so a previously cached failed response cannot mask fixes.
  const key = new Request(`https://college-scores-cache.invalid/api/rankings-history/v2/${year}/${week}`);
  const cache = caches.default;
  const cached = await cache.match(key);
  if (cached) {
    const headers = new Headers(cached.headers);
    corsHeaders(origin).forEach((v, k) => headers.set(k, v));
    return new Response(cached.body, { status: cached.status, headers });
  }

  const headers = {
    Accept: "application/json, text/plain, */*",
    Origin: "https://www.espn.com",
    Referer: "https://www.espn.com/",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  };
  const base = "https://sports.core.api.espn.com/v2/sports/football/leagues/college-football";
  const toPoll = (poll: Record<string, any>) => {
    const descriptor = `${poll.type || ""} ${poll.name || ""} ${poll.shortName || ""}`.toLowerCase();
    if (!/\bap\b|associated press|cfp|college football playoff|playoff committee/.test(descriptor)) return null;
    const type = /\bap\b|associated press/.test(descriptor) ? "ap" : "cfp";
    const ranks = (Array.isArray(poll.ranks) ? poll.ranks : []).map((entry: Record<string, any>) => {
      const teamRef = entry.team?.$ref || "";
      const teamId = String(entry.team?.id || teamRef.split("/teams/")[1]?.split(/[/?]/)[0] || "");
      const team = teamsById[teamId] || (entry.team && typeof entry.team === "object" ? entry.team : {});
      return {
        rank: Number(entry.current ?? entry.rank),
        team: {
          id: teamId,
          displayName: team.displayName || team.fullName || team.name || "",
          location: team.location || team.shortDisplayName || "",
          name: team.name || "",
          nickname: team.nickname || "",
        },
        record: entry.record?.summary || entry.recordSummary || "",
      };
    }).filter((entry: any) => Number.isFinite(entry.rank) && entry.rank > 0 && entry.team.id);
    return ranks.length ? { type, name: poll.name || (type === "cfp" ? "CFP Rankings" : "AP Top 25"), ranks } : null;
  };

  try {
    let polls: Array<{type:string;name:string;ranks:any[]}> = [];
    let coreError = "";
    const teamsById: Record<string, Record<string, any>> = {};
    try {
      const teamResponse = await fetch("https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams?limit=500", { headers });
      if (teamResponse.ok) {
        const teamPayload = await teamResponse.json() as Record<string, any>;
        const walkTeams = (value: any): void => {
          if (!value || typeof value !== "object") return;
          if (Array.isArray(value)) { value.forEach(walkTeams); return; }
          if (value.id && (value.displayName || value.location || value.nickname)) teamsById[String(value.id)] = value;
          Object.values(value).forEach(walkTeams);
        };
        walkTeams(teamPayload);
      }
    } catch { /* Team names can still be supplied inline by ESPN. */ }
    const indexUrl = `${base}/seasons/${year}/types/2/weeks/${week}/rankings?lang=en&region=us`;
    try {
      const indexResponse = await fetch(indexUrl, { headers });
      if (indexResponse.ok) {
        const index = await indexResponse.json() as { items?: Array<{ $ref?: string }> };
        const refs = (index.items || []).map(item => item.$ref).filter((value): value is string => !!value);
        const pollResponses = await Promise.all(refs.map(async ref => {
          try {
            const response = await fetch(ref, { headers });
            return response.ok ? await response.json() as Record<string, any> : null;
          } catch { return null; }
        }));
        polls = pollResponses.filter(Boolean).map(poll => toPoll(poll as Record<string, any>)).filter(Boolean) as typeof polls;
      } else if (indexResponse.status !== 404) {
        coreError = `Core API HTTP ${indexResponse.status}`;
      }
    } catch (error) {
      coreError = error instanceof Error ? error.message : "Core API request failed";
    }

    // ESPN Core v2 is returning HTTP 403 from some edge locations. Its
    // public CDN rankings page supports explicit season/week parameters and
    // preserves historical AP poll snapshots, so use it as the AP fallback.
    // Response shape: { content: { data: { rankings: [{ name, ranks: [...] }] } } }.
    if (!polls.some(p => p.type === "ap")) {
      try {
        const cdnUrl = `https://cdn.espn.com/core/college-football/rankings?xhr=1&week=${week}&year=${year}&seasontype=2`;
        const cdnResponse = await fetch(cdnUrl, { headers });
        if (cdnResponse.ok) {
          const cdnPayload = await cdnResponse.json() as Record<string, any>;
          const cdnPolls = cdnPayload.content?.data?.rankings ||
            cdnPayload.content?.rankings || cdnPayload.rankings || [];
          const apPoll = cdnPolls.find((poll: Record<string, any>) =>
            /\bap\b|associated press/i.test(`${poll.name || ""} ${poll.short_name || ""}`)
          );
          if (apPoll && Array.isArray(apPoll.ranks)) {
            const ranks = apPoll.ranks.map((entry: Record<string, any>) => {
              const teamUrl = String(entry.team_url || "");
              const teamId = teamUrl.match(/\/id\/(\d+)/)?.[1] || "";
              return {
                rank: Number(entry.rank),
                team: {
                  id: teamId,
                  displayName: entry.team_display_name || "",
                  location: entry.team_display_name || "",
                  name: entry.team_display_name || "",
                  nickname: "",
                },
                record: entry.formatted_record || "",
              };
            }).filter((entry: any) => Number.isFinite(entry.rank) && entry.rank > 0 && entry.team.id);
            if (ranks.length) polls.push({ type: "ap", name: apPoll.name || "AP Top 25", ranks });
          }
        }
      } catch {
        // Continue to the Site v2 fallback below.
      }
    }

    // Site v2 is a last-resort source. Only accept a snapshot when ESPN
    // explicitly labels it with the requested week; never use today's poll
    // as a substitute for a historical game.
    if (!polls.some(p => p.type === "ap")) {
      try {
        const siteUrl = `https://site.api.espn.com/apis/site/v2/sports/football/college-football/rankings?season=${year}&week=${week}`;
        const siteResponse = await fetch(siteUrl, { headers });
        if (siteResponse.ok) {
          const sitePayload = await siteResponse.json() as Record<string, any>;
          const sitePolls = Array.isArray(sitePayload.rankings) ? sitePayload.rankings : [];
          const matching = sitePolls.filter((poll: Record<string, any>) => Number(poll.occurrence?.number ?? poll.week) === week);
          const parsed = matching.map((poll: Record<string, any>) => {
            const type = /\bap\b|associated press/i.test(`${poll.type || ""} ${poll.name || ""}`) ? "ap" :
              /cfp|college football playoff|playoff committee/i.test(`${poll.type || ""} ${poll.name || ""}`) ? "cfp" : null;
            if (!type) return null;
            const ranks = (Array.isArray(poll.ranks) ? poll.ranks : []).map((entry: Record<string, any>) => ({
              rank: Number(entry.current ?? entry.rank),
              team: {
                id: String(entry.team?.id || ""),
                displayName: entry.team?.displayName || entry.team?.fullName || "",
                location: entry.team?.location || entry.team?.shortDisplayName || "",
                name: entry.team?.name || "",
                nickname: entry.team?.nickname || "",
              },
              record: entry.team?.record?.summary || entry.record?.summary || "",
            })).filter((entry: any) => Number.isFinite(entry.rank) && entry.rank > 0 && entry.team.id);
            return ranks.length ? { type, name: poll.name || (type === "cfp" ? "CFP Rankings" : "AP Top 25"), ranks } : null;
          }).filter(Boolean) as typeof polls;
          for (const poll of parsed) if (!polls.some(existing => existing.type === poll.type)) polls.push(poll);
        }
      } catch {
        // A failed secondary provider must not break team schedules.
      }
    }

    const body = respond(JSON.stringify({ polls, week, ...(coreError ? { sourceWarning: coreError } : {}) }), 200, origin, {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=21600, s-maxage=21600",
    });
    await cache.put(key, body.clone());
    return body;
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown rankings provider error";
    return respond(JSON.stringify({ polls: [], week, sourceWarning: detail }), 200, origin, {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300, s-maxage=300",
    });
  }
}

async function rankingsResponse(origin: string | null): Promise<Response> {
  const key = new Request("https://college-scores-cache.invalid/api/rankings");
  const cache = caches.default;
  const cached = await cache.match(key);
  if (cached) { const headers = new Headers(cached.headers); corsHeaders(origin).forEach((v,k)=>headers.set(k,v)); return new Response(cached.body,{status:cached.status,headers}); }
  try {
    const upstream = await fetch(ESPN_RANKINGS_URL, { headers: { Accept: "application/json" } });
    if (!upstream.ok) return respond(JSON.stringify({error:"The rankings provider returned an error.",providerStatus:upstream.status}),upstream.status,origin,{"Content-Type":"application/json"});
    const raw = await upstream.json() as { rankings?: Array<Record<string, unknown>> };
    const body = JSON.stringify({ rankings: Array.isArray(raw.rankings) ? raw.rankings : [], updated: new Date().toISOString() });
    const response = respond(body,200,origin,{"Content-Type":"application/json","Cache-Control":"public, max-age=900, s-maxage=900"});
    await cache.put(key,response.clone()); return response;
  } catch { return respond(JSON.stringify({error:"Could not reach the rankings provider."}),502,origin,{"Content-Type":"application/json"}); }
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url); const origin = request.headers.get("Origin");
    if (request.method === "OPTIONS") return respond(null,204,origin);
    if (request.method !== "GET") return respond(JSON.stringify({error:"Method not allowed."}),405,origin,{"Content-Type":"application/json","Allow":"GET, OPTIONS"});
    if (url.pathname === "/api/health") return respond(JSON.stringify({ok:true,service:"college-scores-worker"}),200,origin,{"Content-Type":"application/json","Cache-Control":"no-store"});
    if (url.pathname === "/api/schools-index") return proxyPath("schools-index",origin);
    if (url.pathname === "/api/rankings" || url.pathname === "/api/rankings/cfp") return rankingsResponse(origin);
    const historyMatch = url.pathname.match(/^\/api\/rankings-history\/(\d{4})\/(\d{1,2})$/);
    if (historyMatch) {
      const year = Number(historyMatch[1]), week = Number(historyMatch[2]);
      if (year < 2010 || year > new Date().getFullYear() + 1 || week < 1 || week > 25)
        return respond(JSON.stringify({error:"Unsupported rankings history request."}),400,origin,{"Content-Type":"application/json"});
      return rankingsHistoryResponse(year,week,origin);
    }
    const scheduleParts = url.pathname.split("/").filter(Boolean);
    if (scheduleParts[0] === "api" && scheduleParts[1] === "schedule-alt" && scheduleParts.length === 5) {
      const [, , sport, division, year] = scheduleParts;
      if (!ALLOWED_SPORTS.has(sport) || !ALLOWED_DIVISIONS.has(division) || Number(year)<2010 || Number(year)>new Date().getFullYear()+1)
        return respond(JSON.stringify({error:"Unsupported schedule request."}),400,origin,{"Content-Type":"application/json"});
      return proxyPath(`schedule-alt/${sport}/${division}/${year}`,origin);
    }
    const weeklyMatch = url.pathname.match(/^\/api\/scoreboard\/([a-z-]+)\/([a-z0-9-]+)\/(\d{4})\/(\d{1,2}|P)\/?$/);
    if (weeklyMatch) {
      const [,sport,division,year,week] = weeklyMatch;
      if (!ALLOWED_SPORTS.has(sport)||!ALLOWED_DIVISIONS.has(division)||Number(year)<2010||Number(year)>new Date().getFullYear()+1||(week!=="P"&&(Number(week)<1||Number(week)>30)))
        return respond(JSON.stringify({error:"Unsupported weekly scoreboard request."}),400,origin,{"Content-Type":"application/json"});
      return proxyPath(`scoreboard/${sport}/${division}/${year}/${week}`,origin);
    }
    const match = url.pathname.match(/^\/api\/scoreboard\/([a-z-]+)\/([a-z0-9-]+)\/?$/);
    if (!match) return respond(JSON.stringify({error:"Route not found."}),404,origin,{"Content-Type":"application/json"});
    const [,sport,division] = match;
    if (!ALLOWED_SPORTS.has(sport)||!ALLOWED_DIVISIONS.has(division)) return respond(JSON.stringify({error:"Unsupported sport or division."}),400,origin,{"Content-Type":"application/json"});
    const cacheUrl = new URL(request.url); const cacheKey = new Request(cacheUrl.toString(),{method:"GET"}); const cache = caches.default; const cached = await cache.match(cacheKey);
    if (cached) { const headers = new Headers(cached.headers); corsHeaders(origin).forEach((v,k)=>headers.set(k,v)); return new Response(cached.body,{status:cached.status,headers}); }
    try {
      const upstream = await fetch(`${NCAA_API_BASE}/scoreboard/${encodeURIComponent(sport)}/${encodeURIComponent(division)}`,{headers:{Accept:"application/json"}});
      const body = await upstream.text();
      const headers = new Headers({"Content-Type":upstream.headers.get("Content-Type")||"application/json","Cache-Control":`public, max-age=${CACHE_TTL_SECONDS}, s-maxage=${CACHE_TTL_SECONDS}`});
      if (!upstream.ok) return respond(JSON.stringify({error:"The NCAA data provider returned an error.",providerStatus:upstream.status}),upstream.status,origin,{"Content-Type":"application/json"});
      const response = respond(body,200,origin,headers); await cache.put(cacheKey,response.clone()); return response;
    } catch { return respond(JSON.stringify({error:"Could not reach the NCAA data provider."}),502,origin,{"Content-Type":"application/json"}); }
  },
};
