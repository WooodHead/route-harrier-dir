export interface DiscoveredRepo {
  slug: string;
  name: string;
  website: string;
  githubUrl: string;
  description: string;
  topic: string;
  stars: number;
  license: string;
  sourceUpdatedAt: string;
}

export async function listDiscoveredTools(db: D1Database | undefined, limit = 18): Promise<DiscoveredRepo[]> {
  if (!db) return [];
  const res = await db
    .prepare(
      `SELECT slug, name, website, github_url AS githubUrl, description, topic,
              stars, license, source_updated_at AS sourceUpdatedAt
       FROM discovered_route_tools
       WHERE status = 'active'
       ORDER BY stars DESC
       LIMIT ?1`,
    )
    .bind(limit)
    .all();
  return (res.results || []) as unknown as DiscoveredRepo[];
}

export async function runDiscoverySync(db: D1Database | undefined): Promise<{ inserted: number }> {
  if (!db) return { inserted: 0 };
  const queries = [
    ["vehicle+routing+vrp+osrm+stars:>80+archived:false", "route-opt"],
    ["gps+tracking+telematics+fleet+stars:>80+archived:false", "fleet-gps"],
    ["logistics+delivery+dispatch+tms+stars:>60+archived:false", "last-mile"],
  ];
  const now = new Date().toISOString();
  let inserted = 0;
  for (const [q, topic] of queries) {
    try {
      const resp = await fetch(`https://api.github.com/search/repositories?q=${q}&sort=updated&order=desc&per_page=10`, {
        headers: { "User-Agent": "route-harrier-dir/1.0", Accept: "application/vnd.github+json" },
      });
      if (!resp.ok) continue;
      const data = (await resp.json()) as { items?: Array<Record<string, unknown>> };
      for (const item of data.items || []) {
        const fn = String(item.full_name || "");
        const desc = String(item.description || "").trim();
        const stars = Number(item.stargazers_count || 0);
        const lic = String(((item.license as Record<string, unknown> | null)?.spdx_id) || "");
        if (!fn || desc.length < 18 || stars < 60 || !lic || lic === "NOASSERTION") continue;
        if (/tutorial|course|demo|clone|crack|hack|pentest|exploit|awesome-|school|student|homework|crypto|trading/i.test(`${fn} ${desc}`)) continue;
        const slug = fn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
        const site = String(item.homepage || "").startsWith("https://") ? String(item.homepage) : String(item.html_url);
        await db.prepare(
          `INSERT INTO discovered_route_tools (slug, name, website, github_url, description, topic, stars, license, source_updated_at, status, discovered_at, refreshed_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'active', ?10, ?10)
           ON CONFLICT(slug) DO UPDATE SET stars=excluded.stars, source_updated_at=excluded.source_updated_at, refreshed_at=excluded.refreshed_at`,
        ).bind(slug, String(item.name || fn), site, String(item.html_url || ""), desc.slice(0, 240), topic, stars, lic, String(item.pushed_at || "").slice(0, 10), now).run();
        inserted++;
      }
    } catch {
      // Best-effort sync
    }
  }
  return { inserted };
}
