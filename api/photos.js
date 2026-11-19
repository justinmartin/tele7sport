// Photos et fiches de joueurs de foot et de rugby (ESPN n'en a presque pas) : TheSportsDB, clé gratuite publique.
//   /api/photos?s=soccer|rugby&n=Nom1|Nom2|… (30 noms au plus ; full=1 avec un seul nom : biographie) → { "Nom1": { img, bio, born, nat, pos, height, weight, team } | null, … }
// Résultat gardé 7 jours au CDN : la base n'est interrogée qu'une fois par effectif.
const SPORT = { soccer: 'Soccer', rugby: 'Rugby' };
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();

async function lookup(name, sport, full) {
  try {
    const r = await fetch(`https://www.thesportsdb.com/api/v1/json/123/searchplayers.php?p=${encodeURIComponent(name)}`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return undefined;  // refus temporaire (trop de requêtes) : à redemander, pas « pas de photo »
    const list = (await r.json()).player || [];
    const p = list.find(x => x.strSport === sport && norm(x.strPlayer) === norm(name)) || list.find(x => x.strSport === sport);
    if (!p) return null;
    if (full && p.idPlayer) {  // fiche complète (biographie) : seulement pour la fiche d'un joueur
      const d = await fetch(`https://www.thesportsdb.com/api/v1/json/123/lookupplayer.php?id=${p.idPlayer}`, { signal: AbortSignal.timeout(8000) }).then(x => x.json()).catch(() => null);
      Object.assign(p, (d?.players || d?.player || [])[0] || {});
    }
    const bio = (p.strDescriptionFR || p.strDescriptionEN || '').replace(/\s+/g, ' ').trim();
    return {
      img: p.strCutout || p.strThumb || p.strRender || '', bio: bio.length > 700 ? bio.slice(0, 697).replace(/\s\S*$/, '') + '…' : bio,
      born: p.dateBorn || '', nat: p.strNationality || '', pos: p.strPosition || '', height: p.strHeight || '', weight: p.strWeight || '', team: p.strTeam || '',
    };
  } catch (e) { return undefined; }
}

module.exports = async (req, res) => {
  const sport = SPORT[req.query.s];
  const names = String(req.query.n || '').split('|').map(x => x.trim()).filter(Boolean).slice(0, 30);
  if (!sport || !names.length) return res.status(400).json({ error: 'paramètres manquants' });
  const out = {};
  // 3 requêtes à la fois : la base gratuite limite le débit
  for (let i = 0; i < names.length; i += 3) {
    const part = names.slice(i, i + 3);
    const got = await Promise.all(part.map(n => lookup(n, sport, names.length === 1 && req.query.full === '1')));
    part.forEach((n, j) => { out[n] = got[j]; });
  }
  // Tout trouvé (ou absent de la base) : 7 jours ; refus temporaire de la base : on réessaie dans 10 min
  const partial = names.some(n => out[n] === undefined);
  names.forEach(n => { if (out[n] === undefined) out[n] = null; });
  res.setHeader('Cache-Control', partial ? 's-maxage=600' : 's-maxage=604800, stale-while-revalidate=1209600');
  res.status(200).json(out);
};
