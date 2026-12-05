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
  const key = new Request(`https://college-scores-cache.invalid/api/rankings-history/${year}/${week}`);
  const cache = caches.default;
  const cached = await cache.match(key);
  if (cached) { const headers = new Headers(cached.headers); corsHeaders(origin).forEach((v,k)=>headers.set(k,v)); return new Response(cached.body,{status:cached.status,headers}); }
  const headers = { Accept: "application/json", Origin: "https://www.espn.com", Referer: "https://www.espn.com/", "User-Agent": "Mozilla/5.0" };
  try {
    const base = "https://sports.core.api.espn.com/v2/sports/football/leagues/college-football";
    const indexUrl = `${base}/seasons/${year}/types/2/weeks/${week}/rankings?limit=100&lang=en&region=us`;
    const indexResponse = await fetch(indexUrl, { headers });
    if (indexResponse.status === 404) {
      const empty = respond(JSON.stringify({polls:[],week}),200,origin,{"Content-Type":"application/json","Cache-Control":"public, max-age=21600, s-maxage=21600"});
      await cache.put(key,empty.clone()); return empty;
    }
    if (!indexResponse.ok) throw new Error(`ESPN rankings index returned ${indexResponse.status}`);
    const index = await indexResponse.json() as {items?: Array<{ $ref?: string }>};
    const refs = (index.items || []).map(item => item.$ref).filter((value): value is string => !!value);
    const pollResponses = await Promise.all(refs.map(async ref => {
      try { const response = await fetch(ref, { headers }); return response.ok ? await response.json() as Record<string, any> : null; }
      catch { return null; }
    }));
    const wanted = pollResponses.filter((poll): poll is Record<string, any> => {
      const descriptor = `${poll?.type || ""} ${poll?.name || ""} ${poll?.shortName || ""}`.toLowerCase();
      return /\bap\b|associated press|cfp|college football playoff|playoff committee/.test(descriptor);
    });
    const teamResponse = await fetch("https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams?limit=500", { headers });
    const teamPayload = teamResponse.ok ? await teamResponse.json() as Record<string, any> : {};
    const teamsById: Record<string, Record<string, any>> = {};
    const walkTeams = (value: any): void => {
      if (!value || typeof value !== "object") return;
      if (Array.isArray(value)) { value.forEach(walkTeams); return; }
      if (value.id && (value.displayName || value.location || value.nickname)) teamsById[String(value.id)] = value;
      Object.values(value).forEach(walkTeams);
    };
    walkTeams(teamPayload);
    const polls = wanted.map(poll => {
      const descriptor = `${poll.type || ""} ${poll.name || ""} ${poll.shortName || ""}`.toLowerCase();
      const type = /\bap\b|associated press/.test(descriptor) ? "ap" : "cfp";
      const ranks = (Array.isArray(poll.ranks) ? poll.ranks : []).map((entry: Record<string, any>) => {
        const teamRef = entry.team?.$ref || "";
        const teamId = String(entry.team?.id || teamRef.match(/\/teams\/(\d+)/)?.[1] || "");
        const team = teamsById[teamId] || entry.team || {};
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
      return {type, name:poll.name || (type === "cfp" ? "CFP Rankings" : "AP Top 25"), ranks};
    }).filter(poll => poll.ranks.length);
    const body = respond(JSON.stringify({polls,week}),200,origin,{"Content-Type":"application/json","Cache-Control":"public, max-age=21600, s-maxage=21600"});
    await cache.put(key,body.clone()); return body;
  } catch {
    return respond(JSON.stringify({error:"Could not load historical rankings."}),502,origin,{"Content-Type":"application/json","Cache-Control":"no-store"});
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
