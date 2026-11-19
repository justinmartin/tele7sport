// Relais de l'API publique de l'EuroLeague (api-live.euroleague.net), que le programme utilise déjà :
//   clubs/<CODE>/people → effectif (photos, taille, poids, nationalité)
//   games/<n>/stats     → feuille de match (stats de chaque joueur, photos)
// Saison en cours (« E2026 » pour 2026-27). Cache 60 s (match) ou 12 h (effectif).
const ALLOWED = /^(clubs\/[A-Z0-9]{2,4}\/people|games\/\d{1,4}\/stats)$/;
const seasonCode = (d = new Date()) => `E${d.getUTCMonth() + 1 >= 7 ? d.getUTCFullYear() : d.getUTCFullYear() - 1}`;

module.exports = async (req, res) => {
  const path = String(req.query.path || '');
  if (!ALLOWED.test(path)) return res.status(400).json({ error: 'chemin non autorisé' });
  const ttl = path.startsWith('games') ? 60 : 12 * 3600;
  try {
    const r = await fetch(`https://api-live.euroleague.net/v2/competitions/E/seasons/${seasonCode()}/${path}`, { headers: { Accept: 'application/json' } });
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', `s-maxage=${ttl}, stale-while-revalidate=${ttl * 3}`);
    res.status(r.status).send(await r.text());
  } catch (e) {
    res.status(502).json({ error: 'EuroLeague indisponible' });
  }
};
