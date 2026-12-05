import express from "express";

const app = express();
const PORT = Number(process.env.PORT || 3001);
const NCAA_API_BASE = (process.env.NCAA_API_BASE || "https://ncaa-api.henrygd.me").replace(/\/$/, "");
const cache = new Map();
const CACHE_TTL_MS = 30_000;
const allowedSports = new Set(["football","basketball-men","basketball-women","baseball","softball","soccer-men","soccer-women","volleyball-women","volleyball-men","lacrosse-men","lacrosse-women","icehockey-men","icehockey-women","fieldhockey","wrestling-men","gymnastics-men","gymnastics-women","tennis-men","tennis-women","golf-men","golf-women","rowing","swimming-men","swimming-women","trackfield-outdoor-men","trackfield-outdoor-women"]);
const allowedDivisions = new Set(["fbs","fcs","d1","d2","d3","nc"]);
app.use(express.json());
app.get("/api/health", (_req,res) => res.json({ok:true,service:"college-scores-api",timestamp:new Date().toISOString()}));

app.get("/api/schools-index", async (_req,res) => {
 const key="schools-index",cached=cache.get(key);if(cached&&Date.now()-cached.at<1800000)return res.json(cached.data);
 try{const upstream=await fetch(`${NCAA_API_BASE}/schools-index`,{signal:AbortSignal.timeout(15000)});if(!upstream.ok)return res.status(upstream.status).json({error:"School directory provider error."});const data=await upstream.json();cache.set(key,{at:Date.now(),data});res.set("Cache-Control","public, max-age=1800").json(data);}
 catch(error){res.status(502).json({error:"Could not load school directory.",detail:error instanceof Error?error.message:"Unknown error"});}
});
app.get("/api/schedule-alt/:sport/:division/:year", async (req,res) => {
 const {sport,division,year}=req.params;if(!allowedSports.has(sport)||!allowedDivisions.has(division)||(year.length !== 4 || !Number.isFinite(Number(year))))return res.status(400).json({error:"Unsupported schedule request."});
 const key=`schedule:${sport}:${division}:${year}`,cached=cache.get(key);if(cached&&Date.now()-cached.at<1800000)return res.json(cached.data);
 try{const upstream=await fetch(`${NCAA_API_BASE}/schedule-alt/${sport}/${division}/${year}`,{signal:AbortSignal.timeout(20000)});if(!upstream.ok)return res.status(upstream.status).json({error:"Schedule provider error.",providerStatus:upstream.status});const data=await upstream.json();cache.set(key,{at:Date.now(),data});res.set("Cache-Control","public, max-age=1800").json(data);}
 catch(error){res.status(502).json({error:"Could not load schedule.",detail:error instanceof Error?error.message:"Unknown error"});}
});
app.get("/api/scoreboard/:sport/:division", async (req,res) => {
  const {sport,division}=req.params;
  if(!allowedSports.has(sport)) return res.status(400).json({error:"Unsupported sport."});
  if(!allowedDivisions.has(division)) return res.status(400).json({error:"Unsupported division."});
  const key=`${sport}:${division}`; const cached=cache.get(key);
  if(cached && Date.now()-cached.at<CACHE_TTL_MS){res.set("X-Score-Cache","HIT");return res.json(cached.data);}
  try {
    const upstream=await fetch(`${NCAA_API_BASE}/scoreboard/${encodeURIComponent(sport)}/${encodeURIComponent(division)}`,{headers:{"Accept":"application/json","User-Agent":"CollegeScores/0.1"},signal:AbortSignal.timeout(12000)});
    if(!upstream.ok) return res.status(upstream.status).json({error:"The NCAA data provider returned an error.",providerStatus:upstream.status});
    const data=await upstream.json(); cache.set(key,{at:Date.now(),data}); res.set("Cache-Control","no-store"); res.set("X-Score-Cache","MISS"); res.json(data);
  } catch(error){res.status(502).json({error:"Could not reach the NCAA data provider.",detail:error instanceof Error?error.message:"Unknown upstream error"});}
});
app.listen(PORT,()=>console.log(`College Scores API listening on http://localhost:${PORT}`));
