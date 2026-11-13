// Relais ESPN pour l'app (même domaine → pas de souci CORS : le CDN d'ESPN ne renvoie pas
// toujours l'en-tête Access-Control-Allow-Origin). Limité au scoreboard et au calendrier
// d'une équipe, et au résumé d'un match (fiche de rencontre). Cache 20 s (scores) ou 60 s côté Vercel.
const ALLOWED = /^(football|basketball|soccer|rugby|hockey)\/[\w.-]+\/(scoreboard|summary|teams\/\d+\/schedule)$/;

module.exports = async (req, res) => {
  const path = String(req.query.path || '');
  if (!ALLOWED.test(path)) {
    res.status(400).json({ error: 'chemin non autorisé' });
    return;
  }
  const dates = /^\d{8}$/.test(String(req.query.dates || '')) ? `?dates=${req.query.dates}`
    : /^\d+$/.test(String(req.query.event || '')) ? `?event=${req.query.event}` : '';
  try {
    const upstream = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}${dates}`);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    // Scores : 20 s au CDN (l'app relit toutes les 30 s pendant un match) ; le reste 60 s
    res.setHeader('Cache-Control', path.endsWith('scoreboard') ? 's-maxage=20, stale-while-revalidate=60' : 's-maxage=60, stale-while-revalidate=300');
    res.status(upstream.status).send(await upstream.text());
  } catch (e) {
    res.status(502).json({ error: 'ESPN indisponible' });
  }
};
