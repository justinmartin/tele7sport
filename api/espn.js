// Relais ESPN pour l'app (même domaine → pas de souci CORS : le CDN d'ESPN ne renvoie pas
// toujours l'en-tête Access-Control-Allow-Origin). Seulement des lectures publiques :
//   <sport>/<ligue>/scoreboard · summary?event= · standings · statistics (meilleurs buteurs) · teams/<id> · teams/<id>/schedule|roster|statistics
//   <sport>/<ligue>/teams/<id>/leaders   → meilleurs joueurs de la saison (API « core » d'ESPN)
//   <sport>/<ligue>/athletes/<id>[/overview] → fiche d'un joueur (bio ; stats, derniers matchs)
// Cache : 20 s (scores), 60 s (match), 6 h (équipes, joueurs).
const ALLOWED = /^(football|basketball|soccer|rugby|hockey)\/[\w.-]+\/(scoreboard|summary|standings|statistics|teams\/\d+(\/(schedule|roster|statistics|leaders))?|athletes\/\d+(\/overview)?)$/;

// Saison en cours pour l'API core : la NBA et la NHL comptent la saison par son année de fin
function season(sport, d = new Date()) {
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1;
  if (sport === 'basketball' || sport === 'hockey') return m >= 8 ? y + 1 : y;
  if (sport === 'football') return m >= 3 ? y : y - 1;
  return y;
}

module.exports = async (req, res) => {
  const path = String(req.query.path || '');
  if (!ALLOWED.test(path)) {
    res.status(400).json({ error: 'chemin non autorisé' });
    return;
  }
  const [sport, lg] = path.split('/');
  const q = /^\d{8}$/.test(String(req.query.dates || '')) ? `?dates=${req.query.dates}`
    : /^\d+$/.test(String(req.query.event || '')) ? `?event=${req.query.event}` : '';
  let url = `https://site.api.espn.com/apis/site/v2/sports/${path}${q}`, ttl = 60;
  if (path.endsWith('scoreboard')) ttl = 20;
  if (/\/teams\/\d+/.test(path) && !path.endsWith('schedule')) ttl = 6 * 3600;
  // Classement détaillé (bilan, buts/points pour et contre) et meilleurs buteurs/passeurs du championnat
  if (/^[\w]+\/[\w.-]+\/standings$/.test(path)) { url = `https://site.api.espn.com/apis/v2/sports/${path}`; ttl = 3 * 3600; }
  if (/^[\w]+\/[\w.-]+\/statistics$/.test(path)) ttl = 6 * 3600;
  const lead = /\/teams\/(\d+)\/leaders$/.exec(path);
  if (lead) url = `https://sports.core.api.espn.com/v2/sports/${sport}/leagues/${lg}/seasons/${season(sport)}/types/2/teams/${lead[1]}/leaders?lang=fr`;
  const ath = /\/athletes\/(\d+)(\/overview)?$/.exec(path);
  if (ath) { url = `https://site.web.api.espn.com/apis/common/v3/sports/${sport}/${lg}/athletes/${ath[1]}${ath[2] || ''}`; ttl = 6 * 3600; }
  try {
    const upstream = await fetch(url);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', `s-maxage=${ttl}, stale-while-revalidate=${ttl * 3}`);
    res.status(upstream.status).send(await upstream.text());
  } catch (e) {
    res.status(502).json({ error: 'ESPN indisponible' });
  }
};
