// Actu sport : les flux RSS publics de quelques sites, rangés par sport (même principe que Le Fauteuil Rouge).
// On ne garde que le titre, l'image, la date, un court extrait et le lien vers l'article.
// Médias sportifs seulement, doublons entre médias regroupés (« Aussi sur… »).
// Sports : soccer, basketball, rugby, football (US), hockey, tennis, cycling, auto (F1, endurance, rallye),
// moto, hiver, handball, athletisme, natation, voile, golf, combat.
const UA = 'Mozilla/5.0 (compatible; tele7sport/1.0; app perso ; github.com/justinmartin)';
const EQ = path => `https://dwh.lequipe.fr/api/edito/rss?path=/${path}/`;

// sport : sport de tous les articles du flux ; sinon deviné d'après l'adresse de l'article (sources générales)
const SOURCES = [
  { id: 'lequipe', name: "L'Équipe", color: '#d4002a', ink: '#fff', feeds: [
    ['Football', 'soccer'], ['Basket', 'basketball'], ['Rugby', 'rugby'], ['Tennis', 'tennis'], ['Cyclisme', 'cycling'],
    ['Formule-1', 'auto'], ['Moto', 'moto'], ['Ski', 'hiver'], ['Biathlon', 'hiver'], ['Handball', 'handball'],
    ['Athletisme', 'athletisme'], ['Voile', 'voile'], ['Golf', 'golf'], ['Natation', 'natation'],
    ['Football-americain', 'football'], ['Sports-de-combat', 'combat'], ['Hockey-sur-glace', 'hockey'],
  ].map(([p, sport]) => ({ url: EQ(p), sport })) },
  { id: 'rmc', name: 'RMC Sport', color: '#e10600', ink: '#fff', feeds: [
    { url: 'https://rmcsport.bfmtv.com/rss/football/', sport: 'soccer' },
    { url: 'https://rmcsport.bfmtv.com/rss/basket/', sport: 'basketball' },
    { url: 'https://rmcsport.bfmtv.com/rss/rugby/', sport: 'rugby' },
  ] },
  // Trashtalk : certificat du site expiré en novembre 2026, le flux revient tout seul quand il sera renouvelé
  { id: 'trashtalk', name: 'Trashtalk', color: '#111', ink: '#fff', feeds: [{ url: 'https://trashtalk.co/feed/', sport: 'basketball' }] },
  { id: 'basketusa', name: 'Basket USA', color: '#1d428a', ink: '#fff', feeds: [{ url: 'https://www.basketusa.com/feed/', sport: 'basketball' }] },
  { id: 'rugbyrama', name: 'Rugbyrama', color: '#0f6b3c', ink: '#fff', feeds: [{ url: 'https://www.rugbyrama.fr/rss.xml', sport: 'rugby' }] },
  { id: 'footmercato', name: 'Foot Mercato', color: '#00a651', ink: '#fff', feeds: [{ url: 'https://www.footmercato.net/flux-rss', sport: 'soccer' }] },
  { id: 'motorsport', name: 'Motorsport', color: '#ff3c00', ink: '#fff', feeds: [{ url: 'https://fr.motorsport.com/rss/all/news/', sport: null }] },
  { id: 'handnews', name: 'Handnews', color: '#2f6fb3', ink: '#fff', feeds: [{ url: 'https://www.handnews.fr/feed/', sport: 'handball' }] },
  { id: 'sofoot', name: 'So Foot', color: '#ffd400', ink: '#111', feeds: [{ url: 'https://www.sofoot.com/rss', sport: 'soccer' }] },
  { id: 'velo101', name: 'Vélo 101', color: '#e2001a', ink: '#fff', feeds: [{ url: 'https://www.velo101.com/rss', sport: 'cycling' }] },
];
// Seuls les médias sportifs, et seulement des liens vers leur propre site (pas de formulaire, de boutique…)
const HOSTS = { lequipe: /(^|\.)lequipe\.fr$/, rmc: /^rmcsport\.bfmtv\.com$/, trashtalk: /(^|\.)trashtalk\.co$/, basketusa: /(^|\.)basketusa\.com$/,
  rugbyrama: /(^|\.)rugbyrama\.fr$/, footmercato: /(^|\.)footmercato\.net$/, motorsport: /(^|\.)motorsport\.com$/, handnews: /(^|\.)handnews\.fr$/,
  sofoot: /(^|\.)sofoot\.com$/, velo101: /(^|\.)velo101\.com$/, espn: /(^|\.)espn\.com$/ };
const NOT_NEWS = /typeform|\/(boutique|shop|abonnement|jeux?|quiz)\b|pronostic|paris sportifs?|code promo|\bbonus\b|meilleures? cotes?|bookmaker/i;
// Ordre de préférence quand plusieurs médias racontent la même chose
const PRIORITY = ['lequipe', 'rmc', 'sofoot', 'rugbyrama', 'basketusa', 'trashtalk', 'footmercato', 'motorsport', 'velo101', 'handnews', 'espn'];
// Actus d'ESPN par ligue (en anglais), sans blocage
const ESPN = [['basketball/nba', 'basketball'], ['football/nfl', 'football'], ['hockey/nhl', 'hockey']];

// Sources générales : le sport d'après l'adresse de l'article (Motorsport)
const URL_SPORTS = [
  [/\/(football|foot)\//, 'soccer'], [/\/basket/, 'basketball'], [/\/rugby/, 'rugby'], [/\/tennis/, 'tennis'],
  [/\/cyclisme|\/velo/, 'cycling'], [/\/f1\/|formule-?1|\/wec\/|\/wrc\/|endurance|rallye|dakar/, 'auto'], [/\/motogp|\/moto/, 'moto'],
  [/\/ski|biathlon/, 'hiver'], [/\/handball/, 'handball'], [/athletisme/, 'athletisme'], [/\/voile/, 'voile'], [/\/golf/, 'golf'],
  [/natation/, 'natation'], [/\/nfl|football-americain/, 'football'], [/\/hockey/, 'hockey'], [/\/ufc|\/mma|\/boxe/, 'combat'],
];
const sportFromUrl = url => (URL_SPORTS.find(([re]) => re.test(url)) || [])[1] || null;

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', ndash: '–', mdash: '—', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', ecirc: 'ê', ocirc: 'ô' };
const decode = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e] ?? m));
const strip = s => decode(decode(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const tag = (x, t) => { const m = new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, 'i').exec(x); return m ? m[1] : ''; };
const attr = (x, t, a) => { const m = new RegExp(`<${t}\\b[^>]*\\b${a}="([^"]+)"`, 'i').exec(x); return m ? decode(m[1]) : ''; };

function image(item) {
  const raw = decode(item);
  const candidates = [
    attr(item, 'media:content', 'url'), attr(item, 'media:thumbnail', 'url'),
    /type="image/.test(item) ? attr(item, 'enclosure', 'url') : '',
    (/<img[^>]+src="([^"]+)"/i.exec(raw) || [])[1],
  ].filter(Boolean);
  return candidates.find(u => /^https:\/\//.test(u) && !/\.(gif|svg)(\?|$)/i.test(u) && !/(feedburner|pixel|tracking|gravatar|emoji)/i.test(u)) || '';
}

function getText(url) {
  return fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, text/xml' }, signal: AbortSignal.timeout(8000) })
    .then(r => (r.ok ? r.text() : ''));
}

async function fetchFeed(src, feed) {
  try {
    const xml = await getText(feed.url);
    const items = xml.split(/<item[\s>]/i).slice(1).map(x => x.split(/<\/item>/i)[0]);
    return items.slice(0, 30).map(it => {
      const title = strip(tag(it, 'title'));
      const url = (strip(tag(it, 'link')) || attr(it, 'link', 'href')).replace(/#at_medium=.*$/, '');
      const date = new Date(strip(tag(it, 'pubDate')) || strip(tag(it, 'dc:date')) || Date.now());
      let excerpt = strip(tag(it, 'description'));
      if (excerpt.length > 190) excerpt = excerpt.slice(0, 187).replace(/\s\S*$/, '') + '…';
      return { title, url, date: isNaN(date) ? null : date.toISOString(), source: src.id, lang: 'fr',
               sport: feed.sport || sportFromUrl(url), image: image(it), excerpt };
    }).filter(a => a.title && /^https?:\/\//.test(a.url) && a.date && a.sport);
  } catch (e) { return []; }
}

async function fetchEspn([path, sport]) {
  try {
    const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/news?limit=25`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return [];
    return ((await r.json()).articles || []).filter(a => a.type === 'HeadlineNews' || a.type === 'Story').map(a => ({
      title: a.headline, url: a.links?.web?.href || '', date: a.published, source: 'espn', lang: 'en', sport,
      image: (a.images || []).find(i => /^https:/.test(i.url))?.url || '', excerpt: a.description || '',
    })).filter(a => a.title && /^https?:\/\//.test(a.url));
  } catch (e) { return []; }
}

// ---- Doublons entre médias : même sport, moins de 36 h d'écart, et assez de mots importants en commun
// (au moins 3, dont un nom propre du titre, et 40 % des mots du plus court). Ex. L'Équipe et RMC sur le même transfert.
const STOP = new Set(('avec sans pour dans plus moins mais elle elles ils leur leurs nous vous cette sont etre avoir apres avant entre contre depuis '
  + 'encore tout tous toute toutes comme quand alors fait faire veut deja tres bien match matchs saison equipe equipes premier premiere deux trois face '
  + 'voici selon faut peut doit sera etait annonce officiel direct suivez video photos france francais heure chaine quelle regarder programme soir '
  + 'nuit bleus the and for with from that this after their have will what about over into than').split(' '));
const plain = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function words(a) {
  const all = new Set((plain(`${a.title} ${a.excerpt.split(/\s+/).slice(0, 25).join(' ')}`).match(/[A-Za-z0-9]+/g) || [])
    .map(w => w.toLowerCase()).filter(w => w.length > 3 && !STOP.has(w)));
  const proper = new Set((plain(a.title).match(/[A-Za-z0-9]+/g) || []).filter(w => /^[A-Z]/.test(w) && w.length > 3 && !STOP.has(w.toLowerCase())).map(w => w.toLowerCase()));
  return { all, proper };
}
function sameStory(x, y) {
  const inter = [...x.all].filter(w => y.all.has(w));
  if (inter.length < 3 || inter.length / Math.min(x.all.size, y.all.size) < 0.4) return false;
  return [...x.proper].some(w => y.proper.has(w)) && inter.some(w => x.proper.has(w) || y.proper.has(w));
}
function dedupe(list) {
  const W = list.map(words), t = list.map(a => new Date(a.date).getTime());
  const used = new Set(), out = [];
  list.forEach((a, i) => {
    if (used.has(i)) return;
    const grp = [i], srcs = new Set([a.source]);
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (used.has(j) || srcs.has(b.source) || b.sport !== a.sport || Math.abs(t[i] - t[j]) > 36 * 3600e3) continue;
      if (grp.every(k => sameStory(W[k], W[j]))) { grp.push(j); srcs.add(b.source); }
    }
    grp.forEach(k => used.add(k));
    // Article gardé : le média préféré ; les autres en « Aussi sur… », avec leur lien
    const ranked = grp.map(k => list[k]).sort((p, q) => PRIORITY.indexOf(p.source) - PRIORITY.indexOf(q.source));
    const main = { ...ranked[0], date: list[grp[0]].date };
    if (!main.image) main.image = (ranked.find(r => r.image) || {}).image || '';
    if (ranked.length > 1) main.also = ranked.slice(1).map(r => ({ source: r.source, url: r.url }));
    out.push(main);
  });
  return out;
}

const key = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 60);

async function news() {
  const lists = await Promise.all([...SOURCES.flatMap(s => s.feeds.map(f => fetchFeed(s, f))), ...ESPN.map(fetchEspn)]);
  const since = Date.now() - 7 * 864e5;
  const seen = new Set();
  const all = lists.flat().filter(a => new Date(a.date).getTime() >= since && new Date(a.date).getTime() <= Date.now() + 3600e3)
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter(a => { const k = key(a.title); if (seen.has(a.url) || seen.has(k)) return false; seen.add(a.url); seen.add(k); return true; })
    .filter(a => { try { return HOSTS[a.source] ? HOSTS[a.source].test(new URL(a.url).hostname) : true; } catch (e) { return false; } })
    .filter(a => !NOT_NEWS.test(`${a.url} ${a.title}`));
  const sources = [...SOURCES.map(({ id, name, color, ink }) => ({ id, name, color, ink })), { id: 'espn', name: 'ESPN', color: '#cc0000', ink: '#fff' }];
  // Au plus 50 articles par sport : le foot ne doit pas chasser le ski ou la voile
  // Image par défaut d'un média (le même logo sur des dizaines d'articles) : on la retire, mieux vaut pas d'image
  const imgUse = {};
  all.forEach(a => { if (a.image) imgUse[a.image] = (imgUse[a.image] || 0) + 1; });
  all.forEach(a => { if (a.image && imgUse[a.image] >= 4) a.image = ''; });
  const count = {};
  const articles = dedupe(all).filter(a => (count[a.sport] = (count[a.sport] || 0) + 1) <= 50);
  return { sources, articles };
}

module.exports = { news, SOURCES };
