// Télé7Sport — app.
// Le serveur publie un catalogue (web/data/catalog.json, 2×/jour) : toutes les compétitions
// en cours, leurs matchs, équipes et classements. L'app filtre selon TES favoris, gardés sur
// le téléphone (initialisés avec ceux de la newsletter) et modifiables dans « Mes favoris ».
const SOURCES = [
  'https://raw.githubusercontent.com/justinmartin/tele7sport/main/web/data/catalog.json',
  '/data/catalog.json',
];
const KEYS = { catalog: 't7s_catalog', favs: 't7s_favs', favsAt: 't7s_favs_at', tab: 't7s_tab', sub: 't7s_newsletter', account: 't7s_account' };
const NIGHT_END_HOUR = 7;      // avant 7h : rattaché à la soirée de la veille
const MATCH_DURATION_H = 3;
const LEAGUE_PASS = 'NBA League Pass';
const US_SPORTS = new Set(['football', 'basketball', 'hockey']); // à l'américaine : extérieur en haut
const SPORT_LABELS = { 'foot-intl': 'Football international', 'rugby-intl': 'Rugby international', jo: 'Jeux olympiques', soccer: 'Football', basketball: 'Basket', football: 'Football américain', rugby: 'Rugby', hockey: 'Hockey sur glace', tennis: 'Tennis' };
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
// Couleurs des chaînes (comme dans la newsletter) : plus facile à repérer d'un coup d'œil.
const CHANNEL_COLORS = {
  'canal+': '#1a1a1a', 'canal+ sport': '#1a1a1a', 'canal+ foot': '#1a1a1a', 'canal+ premier league': '#1a1a1a',
  'bein sports': '#6b2eaf', 'bein sports 1': '#6b2eaf', 'bein sports 2': '#6b2eaf', 'bein sports 3': '#6b2eaf', 'bein sports max': '#6b2eaf',
  'eurosport': '#003f87', 'eurosport 1': '#003f87', 'eurosport 2': '#003f87', 'max': '#002be7',
  'tf1': '#e4002b', 'france 2': '#1e5aa8', 'france 3': '#005bbb', 'france 4': '#6b2d7b', 'france tv': '#1e5aa8', 'france.tv': '#1e5aa8',
  'm6': '#d97c00', "l'équipe": '#d4880f', "l'equipe": '#d4880f', 'dazn': '#262626', 'rmc sport': '#e10600', 'ligue 1+': '#0b1f8f',
  'nba league pass': '#1d428a', 'league pass': '#1d428a', 'prime video': '#00a8e1', 'red bull tv': '#db0a40', 'espn': '#5a5a64',
};
const chColor = c => CHANNEL_COLORS[c.toLowerCase()] || '#3a3a40';
// Logos des chaînes (web/channels/, tirés de Wikimedia) ; le numéro de chaîne (« beIN Sports 2 ») reste en
// texte à côté. Sans logo connu : la pastille de couleur avec le nom.
const INVERT_DARK = new Set(['eurosport.svg', 'france2.png', 'france3.png', 'france4.png', 'francetv.svg', 'max.svg']);
const DARK_LOGOS = { 'lequipe.svg': 'lequipe-dark.svg' };
const CHANNEL_LOGOS = [
  [/^bein sports\s*(.*)$/i, 'bein.svg'], [/^canal\+ sport$/i, 'canal-sport.png'], [/^canal\+ foot$/i, 'canal-foot.png'],
  [/^canal\+\s*(.*)$/i, 'canal.svg'], [/^eurosport\s*(.*)$/i, 'eurosport.svg'], [/^tf1$/i, 'tf1.svg'], [/^france 2$/i, 'france2.png'],
  [/^france 3$/i, 'france3.png'], [/^france 4$/i, 'france4.png'], [/^france\s?\.?tv$/i, 'francetv.svg'], [/^m6$/i, 'm6.svg'],
  [/^dazn$/i, 'dazn.svg'], [/^rmc sport\s*(.*)$/i, 'rmc.png'], [/^ligue 1\+$/i, 'ligue1plus.svg'], [/^prime video$/i, 'prime.svg'],
  [/^max$/i, 'max.svg'], [/^espn$/i, 'espn.svg'], [/^l'[ée]quipe$/i, 'lequipe.svg'],
];
// ---- Mes abonnements : les chaînes que je reçois (les chaînes gratuites sont toujours là)
const SUB_PROVIDERS = [['Canal+', /^Canal\+/i], ['beIN Sports', /^beIN/i], ['DAZN', /DAZN/i], ['Eurosport', /Eurosport/i], ['RMC Sport', /^RMC/i],
  ['Prime Video', /Prime/i], ['Max', /^Max$/i], ['NBA League Pass', /League Pass/i], ['ESPN', /^ESPN/i], ['Apple TV', /Apple/i], ['Red Bull TV', /Red Bull/i]];
const FREE_CH = /^(TF1|France 2|France 3|France 4|France TV|France\.tv|M6|W9|TMC|TFX|6ter|L'Équipe|L'Équipe live|Arte|C8|CStar|TV5Monde)/i;
let subs = (() => { try { return JSON.parse(localStorage.getItem('t7s_subs') || 'null'); } catch (e) { return null; } })();
const providerOf = c => (SUB_PROVIDERS.find(([, re]) => re.test(c)) || [])[0] || null;
const canWatch = c => !subs || FREE_CH.test(c) || subs.includes(providerOf(c));
const watchable = e => !subs || !e.ch.length || e.ch.some(canWatch);
function toggleSub(name) {
  const cur = subs || [];
  subs = cur.includes(name) ? cur.filter(x => x !== name) : [...cur, name];
  try { localStorage.setItem('t7s_subs', JSON.stringify(subs)); } catch (e) {}
}

function chTag(c) {
  const off = canWatch(c) ? '' : ' off';
  for (const [re, file] of CHANNEL_LOGOS) {
    const m = c.match(re);
    if (m) return `<span class="chl${off}" title="${esc(c)}${off ? ' · pas dans tes abonnements' : ''}"><img src="/channels/${DARK_MQ.matches && DARK_LOGOS[file] || file}" alt="${esc(c)}"${INVERT_DARK.has(file) ? ' class="inv"' : ''}>${m[1] ? `<b>${esc(m[1] === 'Premier League' ? 'PL' : m[1])}</b>` : ''}</span>`;
  }
  return `<span class="ch${off}" style="background:${chColor(c)}">${esc(c)}</span>`;
}

// Bilan « 4V 3N 1D » ou forme « WLLWL » : V/W en vert, D/L en rouge.
function recordHtml(r) {
  if (!r) return '';
  if (/^[WLDT]+$/.test(r)) return [...r].map(c => c === 'W' ? '<span class="w">W</span>' : c === 'L' ? '<span class="l">L</span>' : c).join('');
  return esc(r).replace(/(\d+)V/g, '<span class="w">$1V</span>').replace(/(\d+)D/g, '<span class="l">$1D</span>');
}

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

let cat = null;          // catalogue
let offline = false;     // programme pas rechargé (hors connexion)
let favs = null;         // { leagues: [{league, mode: all|teams|ap, teams: [ids], names: [], finals}], cycling: [ids] }
let tab = 'today';
let filter = 'all';
let openLeague = null;   // compétition dépliée dans « Mes favoris »
let teamQuery = '';
let selDay = null;       // jour choisi dans le calendrier
let calView = 'month';   // calendrier : month | week | list
let standLg = null;      // compétition affichée dans Classements

// ---------------------------------------------------------------- utilitaires
const $ = sel => document.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const isoDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return isoDay(d); };
const dayName = s => DAYS[parseDay(s).getDay()];
const dayLabel = s => { const d = parseDay(s); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const hhmm = iso => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
// Sélections nationales : ESPN les nomme en anglais (« Écosse » → « Scotland »)
const NATIONS_EN = {"écosse": "Scotland", "angleterre": "England", "irlande": "Ireland", "pays de galles": "Wales", "italie": "Italy", "espagne": "Spain", "allemagne": "Germany", "belgique": "Belgium", "pays-bas": "Netherlands", "argentine": "Argentina", "brésil": "Brazil", "nouvelle-zélande": "New Zealand", "afrique du sud": "South Africa", "australie": "Australia", "japon": "Japan", "états-unis": "United States", "suisse": "Switzerland", "croatie": "Croatia", "maroc": "Morocco", "sénégal": "Senegal", "géorgie": "Georgia", "fidji": "Fiji", "danemark": "Denmark", "suède": "Sweden", "norvège": "Norway", "autriche": "Austria", "pologne": "Poland", "mexique": "Mexico", "colombie": "Colombia", "uruguay": "Uruguay", "algérie": "Algeria", "tunisie": "Tunisia", "côte d'ivoire": "Ivory Coast", "cameroun": "Cameroon", "turquie": "Turkey", "grèce": "Greece", "tchéquie": "Czechia", "roumanie": "Romania", "samoa": "Samoa", "tonga": "Tonga", "canada": "Canada"};
const wordMatchRaw = (name, needle) => new RegExp(`(^|[^\\p{L}])${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'iu').test(name);
const wordMatch = (name, needle) => wordMatchRaw(name, needle) || (!!NATIONS_EN[needle.toLowerCase()] && wordMatchRaw(name, NATIONS_EN[needle.toLowerCase()]));

function tvToday() {
  const now = new Date();
  if (now.getHours() < NIGHT_END_HOUR) now.setDate(now.getDate() - 1);
  return isoDay(now);
}

function ago(iso) {
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (min < 60) return `il y a ${Math.max(min, 1)} min`;
  if (min < 1440) return `il y a ${Math.round(min / 60)} h`;
  return `il y a ${Math.round(min / 1440)} j`;
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// ---------------------------------------------------------------- favoris
const league = id => cat.leagues[id];
const team = (lg, id) => (league(lg)?.teams || {})[id] || { n: '?', a: '', l: '' };
const favFor = lg => favs.leagues.find(f => f.league === lg);

function defaultFavs() {
  return { leagues: JSON.parse(JSON.stringify(cat.default_favorites || [])), cycling: [...(cat.default_cycling || [])] };
}

function saveFavs() { write(KEYS.favs, favs); write(KEYS.favsAt, Date.now()); schedulePush(); }

function isFavTeam(lg, id) {
  const f = favFor(lg);
  if (!f || f.mode !== 'teams') return false;
  return f.teams.includes(id) || (f.names || []).some(n => wordMatch(team(lg, id).n, n));
}

const onlyLeaguePass = e => !e.ch.length || e.ch.every(c => c === LEAGUE_PASS);

// Un match fait-il partie de « mon » programme ?
// Tours d'une phase finale (catalogue : e.rk), du plus tôt au plus tard
const STAGES = ['po', 'r32', 'r16', 'qf', 'sf', 'f'];
const STAGE_LABELS = { po: 'Barrages', r32: '16es de finale', r16: '8es de finale', qf: 'Quarts de finale', sf: 'Demi-finales', f: 'Finale' };
const STAGE_LABELS_US = { r16: '1er tour des playoffs', qf: '2e tour', sf: 'Finales de conférence', f: 'Finale' };
const stageLabels = lg => US_SPORTS.has(league(lg)?.sport) ? STAGE_LABELS_US : STAGE_LABELS;
const fromOk = (f, e) => !!e.rk && STAGES.indexOf(e.rk) >= STAGES.indexOf(f.from);

function visible(e) {
  const f = favFor(e.lg);
  if (!f) return false;
  if (f.from) {  // mes équipes toute la saison, plus tous les matchs à partir de ce tour
    if (f.mode === 'teams' && (isFavTeam(e.lg, e.h.id) || isFavTeam(e.lg, e.a.id))) return true;
    return fromOk(f, e);
  }
  if (f.finals && !e.ph) return false;
  if (f.mode === 'ap') return !!(e.h.rk || e.a.rk);
  if (f.mode === 'teams') return isFavTeam(e.lg, e.h.id) || isFavTeam(e.lg, e.a.id);
  // Toute la NBA : en détail seulement les matchs diffusés en France (le reste est compté)
  if (e.lg === 'nba') return !onlyLeaguePass(e) || !!e.hl;
  return true;
}

function hiddenNba(day) {
  const f = favFor('nba');
  if (!f || f.mode !== 'all' || (filter !== 'all' && filter !== 'nba')) return 0;
  return cat.events.filter(e => e.lg === 'nba' && e.day === day && e.st !== 'c' && onlyLeaguePass(e) && !e.hl).length;
}

const myEvents = () => cat.events.filter(e => visible(e) && (filter === 'all' || e.lg === filter));

// ---------------------------------------------------------------- composants
// Logos sans fond : ESPN publie une variante pour fond sombre (/500-dark/), servie en mode sombre.
const darkSrc = url => /espncdn\.com\/i\/(teamlogos|leaguelogos)\/[^/]+\/500\//.test(url) && !/combiner/.test(url) ? url.replace('/500/', '/500-dark/')
  : /altrstat\.xyz\/.*\/logoBlack\//.test(url) ? url.replace('/logoBlack/', '/logoWhite/') : '';
const DARK_MQ = window.matchMedia('(prefers-color-scheme: dark)');
function pic(url, attrs = 'alt="" loading="lazy"') {
  const src = ((DARK_MQ.matches && darkSrc(url)) || url).replace(/^http:\/\//, 'https://');
  return `<img src="${esc(src)}" ${attrs}>`;
}

// Terrain dessiné en fond des boîtes (web/fields/) : par sport pour les compétitions par équipes,
// par discipline pour les sports individuels.
const SOLO_FIELDS = {
  'cycling-road': 'cycling', 'cycling-mtb-dh': 'mtb', 'cycling-mtb-enduro': 'mtb', motogp: 'motor', f1: 'motor', endurance: 'motor',
  dakar: 'dakar', mxgp: 'mx', supercross: 'mx', 'australian-open': 'tennis', 'roland-garros': 'tennis', wimbledon: 'tennis',
  'us-open': 'tennis', 'masters-1000': 'tennis', handball: 'handball', athletisme: 'athletisme', natation: 'natation', volley: 'volley',
  voile: 'voile', golf: 'golf', ufc: 'ufc', 'ski-alpin': 'ski', biathlon: 'biathlon', 'ski-fond': 'ski-fond', 'saut-ski': 'saut-ski', patinage: 'patinage',
};
const fieldOf = lg => { const f = league(lg)?.sport || SOLO_FIELDS[lg]; return f ? ` f-${f}` : ''; };

// Sports sans logo de compétition : logo officiel quand il existe (web/sports/), sinon picto (Tabler Icons, MIT)
const PICTOS = {"ball-volleyball": "<path d=\"M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0\" /> <path d=\"M12 12a8 8 0 0 0 8 4\" /> <path d=\"M7.5 13.5a12 12 0 0 0 8.5 6.5\" /> <path d=\"M12 12a8 8 0 0 0 -7.464 4.928\" /> <path d=\"M12.951 7.353a12 12 0 0 0 -9.88 4.111\" /> <path d=\"M12 12a8 8 0 0 0 -.536 -8.928\" /> <path d=\"M15.549 15.147a12 12 0 0 0 1.38 -10.611\" />","target": "<path d=\"M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" /> <path d=\"M12 12m-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0\" /> <path d=\"M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0\" />","ball-tennis": "<path d=\"M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0\" /> <path d=\"M6 5.3a9 9 0 0 1 0 13.4\" /> <path d=\"M18 5.3a9 9 0 0 0 0 13.4\" />","bike": "<path d=\"M5 18m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0\" /> <path d=\"M19 18m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0\" /> <path d=\"M12 19l0 -4l-3 -3l5 -4l2 3l3 0\" /> <path d=\"M17 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" />","motorbike": "<path d=\"M5 16m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0\" /> <path d=\"M19 16m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0\" /> <path d=\"M7.5 14h5l4 -4h-10.5m1.5 4l4 -4\" /> <path d=\"M13 6h2l1.5 3l2 4\" />","ski-jumping": "<path d=\"M11 3a1 1 0 1 0 2 0a1 1 0 0 0 -2 0\" /> <path d=\"M17 17.5l-5 -4.5v-6l5 4\" /> <path d=\"M7 17.5l5 -4.5\" /> <path d=\"M15.103 21.58l6.762 -14.502a2 2 0 0 0 -.968 -2.657\" /> <path d=\"M8.897 21.58l-6.762 -14.503a2 2 0 0 1 .968 -2.657\" /> <path d=\"M7 11l5 -4\" />","sailboat": "<path d=\"M2 20a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1\" /> <path d=\"M4 18l-1 -3h18l-1 3\" /> <path d=\"M11 12h7l-7 -9v9\" /> <path d=\"M8 7l-2 5\" />","snowflake": "<path d=\"M10 4l2 1l2 -1\" /> <path d=\"M12 2v6.5l3 1.72\" /> <path d=\"M17.928 6.268l.134 2.232l1.866 1.232\" /> <path d=\"M20.66 7l-5.629 3.25l.01 3.458\" /> <path d=\"M19.928 14.268l-1.866 1.232l-.134 2.232\" /> <path d=\"M20.66 17l-5.629 -3.25l-2.99 1.738\" /> <path d=\"M14 20l-2 -1l-2 1\" /> <path d=\"M12 22v-6.5l-3 -1.72\" /> <path d=\"M6.072 17.732l-.134 -2.232l-1.866 -1.232\" /> <path d=\"M3.34 17l5.629 -3.25l-.01 -3.458\" /> <path d=\"M4.072 9.732l1.866 -1.232l.134 -2.232\" /> <path d=\"M3.34 7l5.629 3.25l2.99 -1.738\" />","trophy": "<path d=\"M8 21l8 0\" /> <path d=\"M12 17l0 4\" /> <path d=\"M7 4l10 0\" /> <path d=\"M17 4v8a5 5 0 0 1 -10 0v-8\" /> <path d=\"M5 9m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M19 9m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" />","play-handball": "<path d=\"M13 21l3.5 -2l-4.5 -4l2 -4.5\" /> <path d=\"M7 6l2 4l5 .5l4 2.5l2.5 3\" /> <path d=\"M4 20l5 -1l1.5 -2\" /> <path d=\"M15 7a1 1 0 1 0 2 0a1 1 0 0 0 -2 0\" /> <path d=\"M9.5 5a.5 .5 0 1 0 0 -1a.5 .5 0 0 0 0 1z\" fill=\"currentColor\" />","ice-skating": "<path d=\"M5.905 5h3.418a1 1 0 0 1 .928 .629l1.143 2.856a3 3 0 0 0 2.207 1.83l4.717 .926a2.084 2.084 0 0 1 1.682 2.045v.714a1 1 0 0 1 -1 1h-13.895a1 1 0 0 1 -1 -1.1l.8 -8a1 1 0 0 1 1 -.9z\" /> <path d=\"M3 19h17a1 1 0 0 0 1 -1\" /> <path d=\"M9 15v4\" /> <path d=\"M15 15v4\" />","golf": "<path d=\"M12 18v-15l7 4l-7 4\" /> <path d=\"M9 17.67c-.62 .36 -1 .82 -1 1.33c0 1.1 1.8 2 4 2s4 -.9 4 -2c0 -.5 -.38 -.97 -1 -1.33\" />","ball-basketball": "<path d=\"M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0\" /> <path d=\"M5.65 5.65l12.7 12.7\" /> <path d=\"M5.65 18.35l12.7 -12.7\" /> <path d=\"M12 3a9 9 0 0 0 9 9\" /> <path d=\"M3 12a9 9 0 0 1 9 9\" />","mountain": "<path d=\"M3 20h18l-6.921 -14.612a2.3 2.3 0 0 0 -4.158 0l-6.921 14.612z\" /> <path d=\"M7.5 11l2 2.5l2.5 -2.5l2 3l2.5 -2\" />","swimming": "<path d=\"M16 9m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" /> <path d=\"M6 11l4 -2l3.5 3l-1.5 2\" /> <path d=\"M3 16.75a2.4 2.4 0 0 0 1 .25a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 1 -.25\" />","run": "<path d=\"M13 4m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" /> <path d=\"M4 17l5 1l.75 -1.5\" /> <path d=\"M15 21l0 -4l-4 -3l1 -6\" /> <path d=\"M7 12l0 -3l5 -1l3 3l3 1\" />"};
const SPORT_ICONS = {
  cyclisme: 'bike', 'cycling-road': 'bike', 'cycling-mtb-dh': 'bike', 'cycling-mtb-enduro': 'bike', tennis: 'ball-tennis', 'australian-open': 'ball-tennis',
  'roland-garros': 'ball-tennis', wimbledon: 'ball-tennis', 'us-open': 'ball-tennis', 'masters-1000': 'ball-tennis',
  motogp: '@motogp.svg', f1: '@f1.svg', endurance: '@wec.png', dakar: '@dakar.svg', ufc: '@ufc.svg', mxgp: 'motorbike', supercross: 'motorbike',
  handball: 'play-handball', athletisme: 'run', natation: 'swimming', volley: 'ball-volleyball', voile: 'sailboat', golf: 'golf',
  'ski-alpin': 'mountain', biathlon: 'target', 'ski-fond': 'snowflake', 'saut-ski': 'ski-jumping', patinage: 'ice-skating',
  'jo-basket-m': 'ball-basketball', 'jo-basket-w': 'ball-basketball', 'premiere-ligue-f': 'trophy', 'trophee-des-champions': 'trophy',
};
const INVERT_ICONS = new Set(['@ufc.svg', '@motogp.svg', '@dakar.svg']);
// Logos de compétition sombres sans variante claire : passés en blanc en mode sombre
const INVERT_LEAGUES = new Set(['rugby-world-cup', 'champions-cup-rugby', 'challenge-cup-rugby', 'euroleague']);
function sportIcon(id, size) {
  const k = SPORT_ICONS[id];
  if (!k) return '';
  if (k[0] === '@') return `<span class="lg-tile ${size}"><img src="/sports/${k.slice(1)}" alt=""${INVERT_ICONS.has(k) ? ' class="inv"' : ''}></span>`;
  return `<span class="lg-tile ${size} picto"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PICTOS[k]}</svg></span>`;
}

function lgTile(lg, size = 's') {
  const L = league(lg) || cat.cycling_leagues?.[lg] || {};
  if (!L.logo && SPORT_ICONS[lg]) return sportIcon(lg, size);
  return L.logo ? `<span class="lg-tile ${size}${/\.jpe?g$|Top_14/i.test(L.logo) ? ' solid' : ''}${INVERT_LEAGUES.has(lg) ? ' inv' : ''}">${pic(L.logo)}</span>`
    : `<span class="lg-tile ${size} mono"><span>${esc(mono(lg, L))}</span></span>`;
}

// Libellé du direct, en français et par sport : « 67e », « Mi-temps », « 3e QT · 5:32 », « 2e pér. · 12:01 »…
// En foot et en rugby, la minute avance d'elle-même entre deux relevés (toutes les 30 s pendant le match).
function liveLabel(e) {
  if (e.st !== 'i') return '';
  const sport = league(e.lg)?.sport, p = e.lp || 0, clk = String(e.clk || ''), tn = e.lst || '';
  if (/HALFTIME/.test(tn)) return 'Mi-temps';
  if (/SHOOTOUT|PENALT/.test(tn)) return 'Tirs au but';
  if (/END_OF_REGULATION|END_REGULATION/.test(tn)) return 'Fin du temps réglementaire';
  if (/END_PERIOD/.test(tn)) return sport === 'hockey' ? `Fin de la ${p}e période` : ['basketball', 'football'].includes(sport) ? `Fin du ${p}e QT` : 'Pause';
  if (/DELAY|RAIN|SUSPEND/.test(tn)) return 'Interrompu';
  if (sport === 'soccer' || sport === 'rugby') {
    const m = /^(\d+)'?(?:\+(\d+))?/.exec(clk);
    if (!m) return e.det || 'En cours';
    if (m[2]) return `${m[1]}+${m[2]}'`;
    const half = sport === 'soccer' ? 45 : 40, cap = p <= 1 ? half : p === 2 ? half * 2 : half * 2 + (p - 2) * 15;
    const now = Math.min(+m[1] + Math.floor((Date.now() - (e.clkAt || Date.now())) / 60e3), cap);
    return `${now}'`;
  }
  if (sport === 'basketball' || sport === 'football') return `${p > 4 ? 'Prol.' : `${p}e QT`}${clk ? ` · ${clk}` : ''}`;
  if (sport === 'hockey') return `${p > 3 ? 'Prol.' : `${p}e pér.`}${clk ? ` · ${clk}` : ''}`;
  return e.det || '';
}

function liveState(e) {
  if (e.st === 'c') return 'done';
  if (e.st === 'i') return 'live';
  const start = new Date(e.ko).getTime(), now = Date.now();
  if (now >= start && now < start + MATCH_DURATION_H * 3600e3) return 'live';
  return now >= start ? 'done' : 'upcoming';
}

// Nom court pour la ligne centrée : « AS Monaco » → « Monaco », « Inter Miami CF » → « Inter Miami »
const shortName = n => n.replace(/^(?:FC|AFC|AC|AS|SC|CF|RC|SV|1\. FC) (?=\S)/, '').replace(/ (?:FC|CF|SC|AFC)$/, '');
// Fin estimée (minutes, pauses comprises)
const DURATION_MIN = { soccer: 115, rugby: 110, basketball: 135, football: 195, hockey: 150 };
const endTime = e => { const m = DURATION_MIN[league(e.lg)?.sport]; return m ? hhmm(new Date(new Date(e.ko).getTime() + m * 60e3).toISOString()) : ''; };

function teamLogo(lg, id) {
  const t = team(lg, id);
  return t.l ? pic(t.l) : '<span class="noimg"></span>';
}

function sideCol(e, side) {
  const s = e[side], t = team(e.lg, s.id);
  const cls = ['mt'];
  if (isFavTeam(e.lg, s.id)) cls.push('fav');
  const mine = side === 'h' ? e.hs : e.as, theirs = side === 'h' ? e.as : e.hs;
  if (e.st === 'c' && e.hs != null && mine < theirs) cls.push('loser');
  return `<div class="${cls.join(' ')}" data-team="${esc(s.id)}" data-league="${e.lg}" role="button" tabindex="0" aria-label="${esc(t.n)}">
    ${teamLogo(e.lg, s.id)}
    <span class="mn">${s.rk ? `<span class="rk">${s.rk}</span>` : ''}${esc(shortName(t.n))}</span>
  </div>`;
}

function matchRow(e) {
  const state = liveState(e);
  const sport = league(e.lg)?.sport;
  const [left, right] = US_SPORTS.has(sport) ? ['a', 'h'] : ['h', 'a'];
  const hasScore = e.hs != null && (e.st === 'c' || e.st === 'i');
  const lv = left === 'h' ? e.hs : e.as, rv = left === 'h' ? e.as : e.hs;
  let center;
  if (hasScore) center = `<span class="mscore${state === 'live' ? ' on' : ''}">${lv}<i>-</i>${rv}</span>`;
  else center = `<span class="mtime${state === 'upcoming' ? '' : ' dim'}">${hhmm(e.ko)}</span>`;
  let under = '';
  if (state === 'live') under = `<span class="live">EN DIRECT</span>${liveLabel(e) ? `<span class="live-detail">${esc(liveLabel(e))}</span>` : ''}`;
  else if (state === 'done') under = `<span class="status">${e.st === 'c' ? 'Terminé' : 'Score à venir'}</span>`;
  else under = e.ch.slice(0, 2).map(c => chTag(c)).join('')
    + `<button class="cal-add" type="button" data-cal="${e.lg}:${esc(e.eid)}" aria-label="Ajouter à mon agenda">${CAL_ICON}</button>`;
  const top = [e.hl && state !== 'done' ? '<span class="tag">À ne pas rater</span>' : '', e.rd ? esc(e.rd) : ''].filter(Boolean).join(' ');
  return `<article class="match box${fieldOf(e.lg)}${e.nt ? ' night' : ''}" data-match="${e.lg}:${esc(e.eid)}">
    ${top ? `<div class="mround">${top}</div>` : ''}
    <div class="mrow">
      ${sideCol(e, left)}
      <div class="mid">
        <div class="mline"><span class="rec">${recordHtml(e[left].r)}</span>${center}<span class="rec">${recordHtml(e[right].r)}</span></div>
        <div class="munder">${under}</div>
      </div>
      ${sideCol(e, right)}
    </div>
  </article>`;
}

function byLeague(events) {
  const groups = new Map();
  events.forEach(e => { if (!groups.has(e.lg)) groups.set(e.lg, []); groups.get(e.lg).push(e); });
  return [...groups].map(([lg, evs]) =>
    `<div class="league">${lgTile(lg)}${esc(league(lg).label)}</div><div class="cards">${evs.map(matchRow).join('')}</div>`).join('');
}

// Le bandeau regroupe certains sports sous une seule entrée (tous les tournois de tennis)
const STRIP_GROUPS = { cyclisme: ['cycling-road', 'cycling-mtb-dh', 'cycling-mtb-enduro'], tennis: ['australian-open', 'roland-garros', 'wimbledon', 'us-open', 'masters-1000'] };
const inFilter = lg => filter === 'all' || lg === filter || (STRIP_GROUPS[filter] || []).includes(lg);

function cyclingFor(day) {
  return (cat.cycling || []).filter(c => favs.cycling.includes(c.lg) && inFilter(c.lg) && c.start <= day && day <= c.end);
}

function cyclingRows(list) {
  if (!list.length) return '';
  const groups = new Map();
  list.forEach(c => { if (!groups.has(c.lg)) groups.set(c.lg, []); groups.get(c.lg).push(c); });
  return [...groups].map(([lg, cs]) => `<div class="league">${lgTile(lg)}${esc(cs[0].label)}</div><div class="cards">` + cs.map(c => `
    <article class="event-solo box${fieldOf(lg)}" data-solo="${(cat.cycling || []).indexOf(c)}">
      <div><div class="name">${esc(c.name)}</div><div class="sub">${esc(c.loc || '')}${c.details ? ` · ${esc(c.details)}` : ''}</div></div>
      <div class="side">${c.time ? `<span class="time">${esc(c.time)}</span>` : ''}<div class="channels">${(c.ch || []).map(x => chTag(x)).join('')}</div></div>
    </article>`).join('') + '</div>').join('');
}

const CAL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';

// Une journée : soirée par compétition, puis la nuit, puis le résumé League Pass.
function dayBlock(day, events, { title = true, newestFirst = false } = {}) {
  const sort = list => list.sort((a, b) => newestFirst ? b.ko.localeCompare(a.ko) : a.ko.localeCompare(b.ko));
  const evening = sort(events.filter(e => !e.nt)), night = sort(events.filter(e => e.nt));
  const hidden = newestFirst ? 0 : hiddenNba(day);
  const cycling = newestFirst ? [] : cyclingFor(day);
  if (!evening.length && !night.length && !hidden && !cycling.length) return '';
  const isToday = day === tvToday();
  return `<section class="day">
    ${title ? `<h2 class="day-title"><span>${cap(dayLabel(day))}</span>${isToday && !newestFirst ? '<span class="pill">Ce soir</span>' : ''}</h2>` : ''}
    ${byLeague(evening)}${cyclingRows(cycling)}
    ${night.length ? `<div class="subhead">${MOON}Nuit de ${dayName(day)} à ${dayName(addDays(day, 1))}</div>${byLeague(night)}` : ''}
    ${hidden ? `<div class="more">+ ${hidden} autre${hidden > 1 ? 's' : ''} match${hidden > 1 ? 's' : ''} NBA sur le League Pass</div>` : ''}
  </section>`;
}

// Le titre d'abord ; la date ou le contexte en dessous, jamais en sur-titre.
function pageHead(meta, title) {
  return `<header class="page-head"><h1 class="page-title">${esc(title)}</h1><div class="page-meta">${esc(meta)}</div></header>`;
}

// Sports sans logo : un monogramme, pas un émoji
const MONO = {
  'cycling-road': 'CYC', 'cycling-mtb-dh': 'DH', 'cycling-mtb-enduro': 'END', motogp: 'MGP', f1: 'F1', mxgp: 'MX',
  supercross: 'SX', dakar: 'DKR', endurance: 'WEC', 'australian-open': 'AO', 'roland-garros': 'RG', wimbledon: 'WIM',
  'us-open': 'USO', 'masters-1000': 'ATP', handball: 'HB', athletisme: 'ATH', natation: 'NAT', volley: 'VB', voile: 'VOI',
  golf: 'GLF', ufc: 'UFC', 'ski-alpin': 'SKI', biathlon: 'BIA', 'ski-fond': 'FND', 'saut-ski': 'SAU', patinage: 'PAT',
};
const mono = (lg, L) => MONO[lg] || (L.label || '').split(/\s+/).map(w => w[0]).join('').slice(0, 3).toUpperCase();

const noFavs = () => '<div class="empty teach"><b>Ton programme commence ici</b><span>Choisis tes compétitions et tes équipes : T7S affiche leurs matchs, la chaîne et l\'heure.</span><button class="btn primary" type="button" data-action="open-favs">Choisir mes favoris</button></div>';

// ---------------------------------------------------------------- pages
// Rang d'une équipe dans le classement de sa compétition : { rank, size } ou null
function tableRank(lg, id) {
  for (const g of cat.tables?.[lg]?.groups || []) {
    const en = (g.entries || []).find(x => String(x.team_id) === String(id));
    if (en && en.rank) return { rank: en.rank, size: g.entries.length };
  }
  return null;
}
const FREE_TV = /^(TF1|France 2|France 3|France 4|M6|W9|TMC|TFX|L'Équipe|6ter|C8|CStar|Arte)$/i;
const STAGE_PTS = { f: 45, sf: 35, qf: 25, r16: 15, r32: 8, po: 10 };
const ordinal = n => (n === 1 ? '1er' : `${n}e`);

// Le match du soir : celui qui vaut le plus le coup, avec la raison du choix (affichée sous le titre)
let featuredWhy = new Map();
function featured(list) {
  const upcoming = list.filter(e => liveState(e) !== 'done');
  const pool = upcoming.length ? upcoming : list;
  // Équipes suivies dans n'importe quelle compétition (le PSG suivi en Ligue 1 compte aussi en C1)
  const favNames = new Set();
  favs.leagues.filter(f => f.mode === 'teams').forEach(f => {
    f.teams.forEach(id => favNames.add(team(f.league, id).n));
    (f.names || []).forEach(n => favNames.add(n));
  });
  const isMine = e => [e.h, e.a].some(s => isFavTeam(e.lg, s.id) || [...favNames].some(n => wordMatch(team(e.lg, s.id).n, n)));
  const scoreOf = e => {
    let pts = 0, why = '';
    if (e.hl) { pts += 100; why = 'Affiche à ne pas rater'; }
    if (isMine(e)) { pts += 60; why = why || 'Une de tes équipes'; }
    if (liveState(e) === 'live') { pts += 25; why = why || 'En direct'; }
    if (STAGE_PTS[e.rk]) { pts += STAGE_PTS[e.rk]; why = why || (stageLabels(e.lg)[e.rk] || ''); }
    const rh = tableRank(e.lg, e.h.id), ra = tableRank(e.lg, e.a.id);
    if (rh && ra) {
      const top = r => 1 - (r.rank - 1) / Math.max(1, r.size - 1);
      pts += 15 * (top(rh) + top(ra)) + 10 * (1 - Math.abs(rh.rank - ra.rank) / Math.max(1, rh.size));
      if (!why && top(rh) > 0.7 && top(ra) > 0.7) why = `Choc : ${ordinal(Math.min(rh.rank, ra.rank))} contre ${ordinal(Math.max(rh.rank, ra.rank))}`;
    }
    if (e.h.rk && e.a.rk) { pts += 10; why = why || 'Deux équipes du Top 25'; }
    const h = new Date(e.ko).getHours();
    if (h >= 20 && h <= 22) pts += 8;
    if (e.ch.some(c => FREE_TV.test(c))) { pts += 5; why = why || `En clair sur ${e.ch.find(c => FREE_TV.test(c))}`; }
    return [pts, why];
  };
  let best = pool[0], bestPts = -1;
  featuredWhy = new Map();
  pool.forEach(e => { const [pts, why] = scoreOf(e); featuredWhy.set(e, why); if (pts > bestPts) { bestPts = pts; best = e; } });
  return best;
}

function heroCard(e) {
  const L = league(e.lg), state = liveState(e);
  const [left, right] = US_SPORTS.has(L.sport) ? ['a', 'h'] : ['h', 'a'];
  const side = k => {
    const t = team(e.lg, e[k].id);
    return `<div class="hero-team" data-team="${esc(e[k].id)}" data-league="${e.lg}" role="button" tabindex="0">
      ${teamLogo(e.lg, e[k].id)}<b>${esc(shortName(t.n))}</b><span class="rec">${recordHtml(e[k].r)}</span></div>`;
  };
  const hasScore = e.hs != null && (e.st === 'c' || e.st === 'i');
  const lv = left === 'h' ? e.hs : e.as, rv = left === 'h' ? e.as : e.hs;
  const end = endTime(e);
  const flash = e.flashUntil > Date.now() ? ' flash' : '';
  const center = hasScore ? `<span class="hero-time${flash}">${lv} - ${rv}</span>${state === 'live' ? `<span class="live">EN DIRECT</span>${liveLabel(e) ? `<span class="live-detail">${esc(liveLabel(e))}</span>` : ''}` : '<span class="status">Terminé</span>'}`
    : `<span class="hero-time">${hhmm(e.ko)}</span>${countdownHtml(e)}${end ? `<span class="hero-end">fin vers ${end}</span>` : ''}`;
  const fav = isFavTeam(e.lg, e.h.id) ? e.h.id : isFavTeam(e.lg, e.a.id) ? e.a.id : e[left].id;
  const cl = heroColors(e, left, right);
  return `<section class="hero${cl ? ' tinted' : fieldOf(e.lg)}${e.nt ? ' night' : ''}${watchable(e) ? '' : ' nosub'}" data-match="${e.lg}:${esc(e.eid)}"${cl ? ` style="--c1:${cl[0]};--c2:${cl[1]}"` : ''}>
    <div class="hero-top"><span>${e.hl ? 'À ne pas rater' : 'Le match du soir'}</span><span>${lgTile(e.lg)}${esc(L.label)}</span></div>
    ${featuredWhy.get(e) && !e.hl ? `<p class="hero-why">${esc(featuredWhy.get(e))}</p>` : ''}
    <div class="hero-row">${side(left)}<div class="hero-mid">${center}</div>${side(right)}</div>
    ${e.ch.length ? `<div class="hero-ch">${e.ch.map(c => chTag(c)).join('')}</div>` : ''}${watchable(e) ? '' : '<p class="nosub-note">Pas dans tes abonnements</p>'}
    <div class="hero-actions">
      ${state === 'upcoming' ? `<button type="button" data-cal="${e.lg}:${esc(e.eid)}">${CAL_ICON}Ajouter à l'agenda</button>` : ''}
      <button type="button" data-team="${esc(fav)}" data-league="${e.lg}">Fiche ${esc(shortName(team(e.lg, fav).n).length > 12 && team(e.lg, fav).a ? team(e.lg, fav).a : shortName(team(e.lg, fav).n))}</button>
    </div>
  </section>`;
}

// Couleurs des deux équipes pour le dégradé de la carte (catalogue) ; rien si une couleur manque
function heroColors(e, left, right) {
  const ok = c => c && /^[0-9a-f]{6}$/i.test(c);
  const a = e[left].c, b = e[right].c;
  if (!ok(a) || !ok(b)) return null;
  return [`#${a}`, `#${b}`];
}
// Compte à rebours avant le coup d'envoi (moins de 24 h) : « dans 2 h 14 », avec un anneau qui se remplit
function countdownHtml(e) {
  const ms = new Date(e.ko).getTime() - Date.now();
  if (ms <= 0 || ms > 24 * 3600e3) return '';
  const h = Math.floor(ms / 3600e3), m = Math.floor(ms % 3600e3 / 60e3);
  const txt = h ? `dans ${h} h ${String(m).padStart(2, '0')}` : `dans ${m} min`;
  const frac = 1 - ms / (24 * 3600e3), C = 2 * Math.PI * 7;
  return `<span class="countdown"><svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="7" class="cd-bg"/><circle cx="9" cy="9" r="7" class="cd-fg" stroke-dasharray="${(frac * C).toFixed(1)} ${C.toFixed(1)}"/></svg>${txt}</span>`;
}

// Une carte compacte du fil horaire : logos, noms, chaîne, compétition et fin estimée.
function slotCard(e) {
  const L = league(e.lg), state = liveState(e);
  const [left, right] = US_SPORTS.has(L.sport) ? ['a', 'h'] : ['h', 'a'];
  const hasScore = e.hs != null && (e.st === 'c' || e.st === 'i');
  const line = k => {
    const score = k === 'h' ? e.hs : e.as;
    return `<div class="sc-team${isFavTeam(e.lg, e[k].id) ? ' fav' : ''}" data-team="${esc(e[k].id)}" data-league="${e.lg}" role="button" tabindex="0">
      ${teamLogo(e.lg, e[k].id)}<span>${esc(shortName(team(e.lg, e[k].id).n))}</span>${hasScore ? `<b>${score}</b>` : ''}</div>`;
  };
  const end = endTime(e);
  const info = state === 'live' ? `<span class="live">EN DIRECT</span>${liveLabel(e) ? ` <span class="live-detail">${esc(liveLabel(e))}</span>` : ''}` : state === 'done' ? (hasScore ? 'Terminé' : 'Score à venir') : (end ? `fin vers ${end}` : '');
  return `<article class="slot-card box${fieldOf(e.lg)}${e.nt ? ' night' : ''}${e.flashUntil > Date.now() ? ' flash' : ''}${watchable(e) ? '' : ' nosub'}" data-match="${e.lg}:${esc(e.eid)}">
    <div class="sc-teams">${line(left)}${line(right)}</div>
    <div class="sc-side">${e.ch.slice(0, 1).map(c => chTag(c)).join('')}
      ${state === 'upcoming' ? `<button class="cal-add" type="button" data-cal="${e.lg}:${esc(e.eid)}" aria-label="Ajouter à mon agenda">${CAL_ICON}</button>` : ''}</div>
    <div class="sc-sub">${lgTile(e.lg)}${esc(L.label)}${info ? ` · ${info}` : ''}</div>
  </article>`;
}

function timeline(list) {
  const slots = new Map();
  list.sort((a, b) => a.ko.localeCompare(b.ko)).forEach(e => {
    const k = hhmm(e.ko) + (e.nt ? 'n' : '');
    if (!slots.has(k)) slots.set(k, []);
    slots.get(k).push(e);
  });
  let nightShown = false;
  return [...slots].map(([k, evs]) => {
    const night = k.endsWith('n');
    const head = night && !nightShown ? (nightShown = true, `<div class="subhead">${MOON}Cette nuit</div>`) : '';
    return `${head}<div class="slot${night ? ' night' : ''}"><div class="slot-time">${k.replace('n', '')}</div><div class="slot-list">${evs.map(slotCard).join('')}</div></div>`;
  }).join('');
}

// Le matin (avant 14 h) : les résultats de la nuit de mes équipes (matchs finis entre 22 h et 9 h)
function overnightHtml() {
  const now = new Date();
  if (now.getHours() >= 14 || !cat) return '';
  const from = new Date(now); from.setDate(from.getDate() - 1); from.setHours(22, 0, 0, 0);
  const to = new Date(now); to.setHours(9, 0, 0, 0);
  const list = cat.events.filter(e => { const t = new Date(e.ko); return t >= from && t <= to && e.hs != null && e.st === 'c' && (isFavTeam(e.lg, e.h.id) || isFavTeam(e.lg, e.a.id)); })
    .sort((a, b) => a.ko.localeCompare(b.ko));
  if (!list.length) return '';
  const row = e => {
    const L = league(e.lg), [l, r] = US_SPORTS.has(L.sport) ? ['a', 'h'] : ['h', 'a'];
    const sc = k => (k === 'h' ? e.hs : e.as), w = k => sc(k) > sc(k === 'h' ? 'a' : 'h');
    const nm = k => { const n = team(e.lg, e[k].id).n; return US_SPORTS.has(L.sport) && n.split(' ').length > 1 ? n.split(' ').pop() : shortName(n); };
    const side = k => `<span class="on-team${w(k) ? ' win' : ''}${isFavTeam(e.lg, e[k].id) ? ' mine' : ''}">${teamLogo(e.lg, e[k].id)}<span>${esc(nm(k))}</span><b>${sc(k)}</b></span>`;
    return `<button type="button" class="on-row" data-match="${e.lg}:${esc(e.eid)}">${side(l)}${side(r)}</button>`;
  };
  return `<section class="overnight"><div class="on-head">${MOON}<b>Pendant que tu dormais</b><small>${list.length} match${list.length > 1 ? 's' : ''}</small></div>${list.map(row).join('')}</section>`;
}

function renderToday() {
  const today = tvToday();
  if (!favs.leagues.length && !favs.cycling.length) return pageHead(cap(dayLabel(today)), 'Ce soir') + installTip() + noFavs();
  const list = myEvents().filter(e => e.day === today);
  const nightCount = list.filter(e => e.nt).length;
  const summary = list.length ? `${list.length} match${list.length > 1 ? 's' : ''} pour tes équipes${nightCount ? ` · ${nightCount} cette nuit` : ''}` : '';
  let html = pageHead(cap(dayLabel(today)), 'Ce soir') + (summary ? `<p class="page-sub">${summary}</p>` : '') + installTip() + overnightHtml();
  if (list.length) {
    const hero = featured(list);
    html += heroCard(hero) + timeline(list.filter(e => e !== hero));
    const hidden = hiddenNba(today), cycling = cyclingFor(today);
    if (cycling.length) html += cyclingRows(cycling);
    if (hidden) html += `<div class="more">+ ${hidden} autre${hidden > 1 ? 's' : ''} match${hidden > 1 ? 's' : ''} NBA sur le League Pass</div>`;
    return html;
  }
  const solo = dayBlock(today, [], { title: false });
  if (solo) return html + solo;
  html += '<p class="empty">Rien au programme ce soir pour tes équipes.<br><button type="button" data-action="open-favs">Suivre d\'autres équipes</button></p>';
  const next = [...new Set(myEvents().filter(e => e.day > today).map(e => e.day))].sort().slice(0, 2);
  return html + next.map(d => dayBlock(d, myEvents().filter(e => e.day === d))).join('');
}

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

// Grille du mois : de ce lundi jusqu'au bout du programme connu (4 à 5 semaines).
const SPORT_COLORS = { soccer: '#5b8cff', rugby: '#f2a33a', basketball: '#ff6b5e', football: '#34c759', hockey: '#9aa5ff', tennis: '#d4e157', solo: '#b0b0b8' };
const SPORT_SHORT = { soccer: 'Foot', rugby: 'Rugby', basketball: 'Basket', football: 'Foot US', hockey: 'Hockey', tennis: 'Tennis', solo: 'Autres sports' };
const dayEvents = d => myEvents().filter(e => e.day === d);
const daySports = d => {
  const set = new Set(dayEvents(d).map(e => league(e.lg)?.sport));
  if (cyclingFor(d).length) set.add('solo');
  return [...set].filter(Boolean);
};
const calLast = today => cat.range?.end && cat.range.end > today ? cat.range.end : addDays(today, 27);
const mondayOf = d => addDays(d, -((parseDay(d).getDay() + 6) % 7));
const dots = d => daySports(d).slice(0, 4).map(sp => `<i style="background:${SPORT_COLORS[sp]}"></i>`).join('');

function monthView(today) {
  const first = mondayOf(today), last = calLast(today);
  const cells = [];
  for (let d = first; d <= last || (cells.length % 7); d = addDays(d, 1)) {
    const n = parseDay(d).getDate();
    const cls = ['cal-day'];
    if (d === today) cls.push('today');
    if (d === selDay) cls.push('sel');
    if (d < today) cls.push('past');
    if (d > last) cls.push('out');
    const count = dayEvents(d).length;
    cells.push(`<button class="${cls.join(' ')}" type="button" data-day="${d}"${d > last ? ' disabled title="Programme pas encore connu"' : ''} aria-label="${esc(dayLabel(d))}${count ? `, ${count} match${count > 1 ? 's' : ''}` : ''}">
      <span class="num">${n === 1 ? `1 ${MONTHS_SHORT[parseDay(d).getMonth()]}` : n}</span><span class="dots">${dots(d)}</span></button>`);
  }
  const used = new Set();
  for (let d = first; d <= last; d = addDays(d, 1)) daySports(d).forEach(sp => used.add(sp));
  return `<div class="cal">
    <div class="cal-head">${WEEKDAYS.map(w => `<span>${w}</span>`).join('')}</div>
    <div class="cal-grid">${cells.join('')}</div>
    <div class="cal-legend">${[...used].map(sp => `<span><i style="background:${SPORT_COLORS[sp]}"></i>${SPORT_SHORT[sp]}</span>`).join('')}</div>
  </div>`;
}

function weekView(today) {
  const start = mondayOf(selDay);
  const days = [...Array(7)].map((_, i) => addDays(start, i));
  const last = calLast(today);
  return `<div class="week-strip">${days.map(d => {
      const n = dayEvents(d).length + cyclingFor(d).length;
      const cls = ['wk-day'];
      if (d === selDay) cls.push('sel');
      if (d === today) cls.push('today');
      const off = d < cat.range.start || d > last;
      return `<button class="${cls.join(' ')}" type="button" data-day="${d}"${off ? ' disabled' : ''}>
        <span class="w">${SHORT_DAYS[parseDay(d).getDay()].replace('.', '')}</span><span class="n">${parseDay(d).getDate()}</span>
        <span class="c">${n ? `${n} m.` : '–'}</span></button>`;
    }).join('')}</div>
    <div class="week-nav">
      <button type="button" data-week="-7"${addDays(start, -1) < cat.range.start ? ' disabled title="Le programme ne remonte pas plus loin"' : ''}>‹ Semaine précédente</button>
      <button type="button" data-week="7"${addDays(start, 7) > last ? ' disabled title="Programme pas encore connu au-delà"' : ''}>Semaine suivante ›</button>
    </div>`;
}

// Noms complets s'ils tiennent, sinon les acronymes officiels
function agLabel(e, l, r, us) {
  const [a, b] = [team(e.lg, e[l].id), team(e.lg, e[r].id)];
  const full = `${shortName(a.n)} ${us ? '@' : '–'} ${shortName(b.n)}`;
  return full.length <= 27 || !a.a || !b.a ? full : `${a.a} ${us ? '@' : '–'} ${b.a}`;
}

function listView(today) {
  const last = calLast(today);
  const rows = [];
  for (let d = today; d <= last; d = addDays(d, 1)) {
    const evs = dayEvents(d).sort((a, b) => a.ko.localeCompare(b.ko)), solo = cyclingFor(d);
    if (!evs.length && !solo.length) continue;
    const dt = parseDay(d);
    rows.push(`<div class="ag-day${d === today ? ' today' : ''}">
      <div class="ag-date"><span>${d === today ? 'AUJ.' : SHORT_DAYS[dt.getDay()].toUpperCase()}</span><b>${dt.getDate()}</b>${dt.getDate() === 1 || d === today ? `<small>${MONTHS_SHORT[dt.getMonth()]}</small>` : ''}</div>
      <div class="ag-list">
        ${evs.map(e => {
          const sp = league(e.lg)?.sport, us = US_SPORTS.has(sp);
          const [l, r] = us ? ['a', 'h'] : ['h', 'a'];
          return `<button class="ag-item${e.nt ? ' night' : ''}" type="button" data-day-jump="${d}">
            <i style="background:${SPORT_COLORS[sp] || '#888'}"></i>
            <span class="lbl">${esc(agLabel(e, l, r, us))}</span>
            <span class="t">${e.st === 'c' && e.hs != null ? `${e[l] === e.h ? e.hs : e.as}-${e[r] === e.h ? e.hs : e.as}` : hhmm(e.ko)}</span></button>`;
        }).join('')}
        ${solo.map(c => `<div class="ag-item"><i style="background:${SPORT_COLORS.solo}"></i><span class="lbl">${esc(c.name)}</span><span class="t">${esc(c.time || '')}</span></div>`).join('')}
      </div>
    </div>`);
  }
  return `<div class="agenda">${rows.join('') || '<p class="empty">Rien au programme pour tes équipes.</p>'}</div>`;
}

function renderCalendar() {
  const today = tvToday();
  if (!selDay || selDay < cat.range.start || selDay > cat.range.end) selDay = today;
  const sel = parseDay(selDay);
  let html = `<header class="page-head row"><div><h1 class="page-title">${cap(MONTHS[sel.getMonth()])} <span class="dim">${sel.getFullYear()}</span></h1></div>
    <button class="sub-pill" type="button" data-action="subscribe">${CAL_ICON}S'abonner</button></header>`;
  if (!favs.leagues.length && !favs.cycling.length) return html + noFavs();
  html += `<div class="seg" role="tablist" aria-label="Affichage">${[['month', 'Mois'], ['week', 'Semaine'], ['list', 'Liste']].map(([v, l]) =>
    `<button type="button" role="tab" aria-selected="${calView === v}" class="${calView === v ? 'on' : ''}" data-calview="${v}">${l}</button>`).join('')}</div>`;
  if (calView === 'list') return html + listView(today);
  html += calView === 'week' ? weekView(today) : monthView(today);
  const block = dayBlock(selDay, dayEvents(selDay));
  return html + `<div id="cal-list">${block || `<section class="day"><h2 class="day-title"><span>${cap(dayLabel(selDay))}</span></h2><p class="empty small">Rien ce jour-là pour tes équipes.</p></section>`}</div>`;
}

function renderResults() {
  const done = myEvents().filter(e => e.st === 'c' && e.hs != null);
  let html = pageHead('Les deux dernières semaines', 'Résultats');
  if (!done.length) return html + '<p class="empty">Pas encore de résultat pour tes équipes.</p>';
  const days = [...new Set(done.map(e => e.day))].sort().reverse();
  return html + days.map(d => dayBlock(d, done.filter(e => e.day === d), { newestFirst: true })).join('');
}

let expandedTables = new Set();

// Longue table : le haut du classement + deux places autour de chaque équipe suivie.
function condensed(entries, isFav, key) {
  if (entries.length <= 12 || expandedTables.has(key)) return { rows: entries, hidden: 0 };
  const keep = new Set([0, 1, 2, 3]);
  entries.forEach((r, i) => { if (isFav(r)) for (let j = i - 2; j <= i + 2; j++) keep.add(j); });
  if (keep.size <= 4) for (let j = 4; j < 8; j++) keep.add(j);
  const rows = [];
  entries.forEach((r, i) => {
    if (keep.has(i)) rows.push(r);
    else if (rows[rows.length - 1] !== 'gap') rows.push('gap');
  });
  return { rows, hidden: entries.length - [...keep].filter(i => i >= 0 && i < entries.length).length };
}

// Forme (5 derniers matchs) d'après le catalogue
function formOf(lg, id) {
  return cat.events.filter(e => e.lg === lg && e.st === 'c' && e.hs != null && (e.h.id === id || e.a.id === id))
    .sort((a, b) => b.ko.localeCompare(a.ko)).slice(0, 5).reverse()
    .map(e => { const us = e.h.id === id ? e.hs : e.as, them = e.h.id === id ? e.as : e.hs; return us > them ? 'w' : us < them ? 'l' : 'd'; });
}

function standingCards() {
  const cards = [];
  favs.leagues.filter(f => f.mode === 'teams').forEach(f => {
    const table = cat.tables[f.league];
    if (!table) return;
    const L = league(f.league);
    table.groups.forEach(g => g.entries.forEach(r => {
      if (!isFavTeam(f.league, r.team_id)) return;
      const form = formOf(f.league, r.team_id);
      const ordinal = r.rank ? (r.rank === 1 ? '1er' : `${r.rank}e`) : '–';
      cards.push(`<article class="st-card box${fieldOf(f.league)}" data-team="${esc(r.team_id)}" data-league="${f.league}" role="button" tabindex="0">
        <div class="st-top">
          ${r.logo ? pic(r.logo, 'alt=""') : '<span class="noimg"></span>'}
          <div class="st-name"><b>${esc(r.team)}</b><span>${esc(L.label)}${table.groups.length > 1 ? ` · ${esc(g.name)}` : ''}</span></div>
          <div class="st-rank"><b>${ordinal}</b><span>sur ${g.entries.length}</span></div>
        </div>
        <div class="st-bottom"><span class="rec-cell">${recordHtml(r.record)}${r.points != null && r.points !== '' ? ` · ${esc(r.points)} pts` : ''}</span>
          ${form.length ? `<span class="form sm">${form.map(o => `<span class="${o}">${OUTCOME_FR[o]}</span>`).join('')}</span>` : ''}</div>
      </article>`);
    }));
  });
  return cards.join('');
}

function leagueTable(lgId, f) {
  const table = cat.tables[lgId];
  const isFav = row => isFavTeam(lgId, row.team_id);
  const L = league(lgId), points = ['soccer', 'rugby'].includes(L.sport);
  return table.groups.map(g => {
    const key = `${lgId}:${g.name}`;
    const { rows, hidden } = condensed(g.entries, isFav, key);
    const cols = points ? 4 : 3;
    return `<div class="card table-card"><table class="table">
      ${table.groups.length > 1 || g.name !== L.label ? `<caption>${esc(g.name)}</caption>` : ''}
      <thead><tr><th>#</th><th>Équipe</th><th>Bilan</th>${points ? '<th>Pts</th>' : ''}</tr></thead>
      <tbody>${rows.map(r => r === 'gap' ? `<tr class="gap"><td colspan="${cols}">···</td></tr>` : `<tr class="${isFav(r) ? 'fav' : ''}" data-team="${esc(r.team_id)}" data-league="${lgId}">
        <td>${r.rank ?? '–'}</td>
        <td class="team-cell"><span class="tc">${r.logo ? pic(r.logo) : ''}<span>${esc(r.team)}</span></span></td>
        <td class="rec-cell">${recordHtml(r.record)}</td>${points ? `<td class="pts">${esc(r.points ?? '')}</td>` : ''}
      </tr>`).join('')}</tbody></table>${hidden ? `<button class="table-more" type="button" data-expand="${esc(key)}">Voir les ${g.entries.length} équipes</button>` : ''}</div>`;
  }).join('');
}

function renderStandings() {
  let html = pageHead('Bilan de tes équipes', 'Classements');
  const cards = standingCards();
  if (cards) html += `<div class="section-title">Mes équipes</div><div class="st-cards">${cards}</div>`;
  const brackets = cat.brackets || {};
  const ordered = [...favs.leagues].sort((a, b) => (b.mode === 'teams') - (a.mode === 'teams'))
    .filter(f => (cat.tables[f.league] && f.mode !== 'ap') || brackets[f.league]);
  // Sports individuels suivis (F1, MotoGP) : classement des pilotes
  const solo = favs.cycling.filter(id => cat.solo_tables?.[id] || brackets[id]);
  const ids = [...ordered.map(f => f.league), ...solo];
  if (!ids.length) return html + (cards ? '' : '<p class="empty">Pas de classement pour tes compétitions en ce moment.</p>');
  if (ids.includes(filter)) standLg = filter;
  if (!standLg || !ids.includes(standLg)) standLg = ids[0];
  const chip = id => {
    const L = league(id) || cat.cycling_leagues[id];
    return `<button class="chip${id === standLg ? ' active' : ''}" type="button" data-stand="${id}">${L.logo ? pic(L.logo, 'alt=""') : lgTile(id)}${esc(L.label)}</button>`;
  };
  html += `<div class="section-title" id="tables">Classements complets</div>
    <div class="filters">${ids.map(chip).join('')}</div>
`;
  const hasTable = !!(cat.tables[standLg] || cat.solo_tables?.[standLg]), b = brackets[standLg];
  if (b && hasTable) html += `<div class="seg two">${[['table', 'Classement'], ['bracket', 'Tableau']].map(([v, l]) =>
    `<button type="button" class="${(standView === v) ? 'on' : ''}" data-standview="${v}">${l}</button>`).join('')}</div>`;
  if (b && (standView === 'bracket' || !hasTable)) return html + bracketView(b, standLg);
  return html + (cat.solo_tables?.[standLg] ? soloTable(standLg) : leagueTable(standLg, favFor(standLg)));
}

// Tableau des phases finales : une colonne par tour, défilement horizontal ; projection signalée
let standView = 'table';
function bracketSide(s, lgId, us) {
  if (!s) return '<div class="bk-side tbd"><span class="bk-name">À venir</span></div>';
  if (s.tbd) return `<div class="bk-side tbd"><span class="bk-name">${esc(s.n)}</span></div>`;
  const fav = lgId && league(lgId) && isFavTeam(lgId, s.id);
  const logo = s.l ? pic(s.l) : '<span class="noimg"></span>';
  return `<div class="bk-side${s.win ? ' win' : ''}${fav ? ' fav' : ''}"${league(lgId) && s.id ? ` data-team="${esc(s.id)}" data-league="${lgId}" role="button" tabindex="0"` : ''}>
    ${logo}<span class="bk-name">${s.seed ? `<small>${s.seed}</small>` : ''}${esc(US_SPORTS.has(league(lgId)?.sport) && s.n.includes(' ') ? s.n.replace(/^.* (\S+)$/, '$1') : shortName(s.n))}</span>${s.score != null && s.score !== '' ? `<b>${esc(s.score)}</b>` : ''}</div>`;
}
function bracketView(b, lgId) {
  const head = b.kind === 'projection' ? '<span class="bk-badge">Projection</span>' : b.kind === 'empty' ? '<span class="bk-badge muted">À venir</span>' : '';
  return `<div class="bk-head">${head}${b.note ? `<p class="note">${esc(b.note)}</p>` : ''}</div>` + b.sections.map(sec => `
    ${sec.name ? `<h3 class="bk-section">${esc(sec.name)}</h3>` : ''}
    <div class="bracket">${sec.rounds.map(r => `<div class="bk-round"><div class="bk-rname">${esc(r.name)}</div><div class="bk-ties">
      ${r.ties.map(t => `<div class="bk-tie">${bracketSide(t.a, lgId)}${bracketSide(t.b, lgId)}${t.info ? `<div class="bk-info">${esc(t.info)}</div>` : ''}</div>`).join('')}
    </div></div>`).join('')}</div>`).join('');
}

function soloTable(lgId) {
  const t = cat.solo_tables[lgId], key = `${lgId}:solo`;
  const { rows, hidden } = condensed(t.rows, () => false, key);
  return `<div class="card table-card"><table class="table">
    <caption>${esc(t.title)} · saison ${esc(t.season)}</caption>
    <thead><tr><th>#</th><th>Pilote</th><th>Pts</th></tr></thead>
    <tbody>${rows.map(r => r === 'gap' ? '<tr class="gap"><td colspan="3">···</td></tr>' : `<tr>
      <td>${r.rank ?? '–'}</td>
      <td class="team-cell"><span class="tc">${r.flag ? pic(r.flag) : ''}<span>${esc(r.name)}${r.team ? `<small class="sub"> · ${esc(r.team)}</small>` : ''}</span></span></td>
      <td class="pts">${esc(r.pts ?? '')}</td>
    </tr>`).join('')}</tbody></table>${hidden ? `<button class="table-more" type="button" data-expand="${esc(key)}">Voir les ${t.rows.length} pilotes</button>` : ''}</div>`;
}

// ---------------------------------------------------------------- actu
// /api/news : L'Équipe, RMC Sport, Trashtalk, Rugbyrama… rangés par sport. L'app garde les articles des sports
// suivis, met en avant ceux qui citent tes équipes ou tes compétitions, et le bandeau filtre par compétition.
let newsData = read('t7s_news');
let newsMode = 'mine';     // mine : mes sports et équipes | all : toute l'actu
let newsLimit = 30;
let newsSport = 'all';      // filtre par sport dans l'onglet Actu
let newsQuery = '';         // recherche dans les titres et extraits
const SOLO_SPORT = { tennis: 'tennis', cycling: 'cycling', hiver: 'hiver' };
const SOLO_NEWS = { f1: 'auto', endurance: 'auto', dakar: 'auto', motogp: 'moto', mxgp: 'moto', supercross: 'moto', ufc: 'combat',
  handball: 'handball', athletisme: 'athletisme', natation: 'natation', voile: 'voile', golf: 'golf' };
const NEWS_SPORT_LABELS = { soccer: 'Foot', basketball: 'Basket', rugby: 'Rugby', football: 'Foot US', hockey: 'Hockey', tennis: 'Tennis',
  cycling: 'Cyclisme', auto: 'Auto', moto: 'Moto', hiver: 'Sports d\'hiver', handball: 'Handball', athletisme: 'Athlétisme',
  natation: 'Natation', voile: 'Voile', golf: 'Golf', combat: 'Combat' };
const newsSportOf = id => league(id)?.sport || SOLO_NEWS[id] || SOLO_SPORT[cat.cycling_leagues?.[id]?.sport] || (STRIP_GROUPS[id] ? (id === 'cyclisme' ? 'cycling' : id) : null);

let newsLoading = false, newsFailedAt = 0;
async function loadNews() {
  if (newsLoading || (newsData && Date.now() - newsData.at < 20 * 60e3) || Date.now() - newsFailedAt < 60e3) return;
  newsLoading = true;
  try {
    const d = await fetch('/api/news').then(r => r.ok ? r.json() : Promise.reject(r.status));
    newsData = { at: Date.now(), ...d }; write('t7s_news', newsData);
  } catch (e) { newsFailedAt = Date.now(); }
  newsLoading = false;
  if (tab === 'news') render();
}

// Ce qui m'intéresse : mes équipes (3 points), mes compétitions citées (2), mes sports (1)
function newsKeys() {
  const teams = [], comps = [];
  favs.leagues.forEach(f => {
    const L = league(f.league);
    if (!L) return;
    comps.push(L.label, STRIP_LABELS[f.league]);
    (f.mode === 'teams' ? f.teams : []).forEach(id => {
      const t = team(f.league, id);
      teams.push({ sport: L.sport, v: [t.n, shortName(t.n), US_SPORTS.has(L.sport) ? t.n.split(' ').pop() : '', /^[A-Z]{2,4}$/.test(t.a || '') && t.a.length >= 3 ? t.a : ''].filter(Boolean) });
    });
    // Sélections nationales : « France » seul accrocherait « Coupe de France » ; on cherche « équipe de France », « les Bleus »…
    (f.names || []).forEach(n => teams.push({ sport: L.sport, v: /^france$/i.test(n)
      ? ['équipe de France', 'Bleus', 'Bleues', ...(L.sport === 'rugby' ? ['XV de France'] : [])]
      : NATIONS_EN[n.toLowerCase()] || /^[A-ZÉ][a-zé]+$/.test(n) ? [`équipe d'${n}`, `équipe de ${n}`, `${n} –`, `– ${n}`] : [n] }));
  });
  favs.cycling.forEach(id => comps.push(cat.cycling_leagues?.[id]?.label));
  return { teams, comps: comps.filter(c => c && c.length > 2) };
}
function scored() {
  const sports = new Set([...favs.leagues.map(f => newsSportOf(f.league)), ...favs.cycling.map(newsSportOf)].filter(Boolean));
  const { teams, comps } = newsKeys();
  const only = filter !== 'all' ? newsSportOf(filter) : null;
  return (newsData?.articles || []).map(a => {
    const text = `${a.title} ${a.excerpt}`;
    // Une équipe ne compte que dans son sport : « France » au rugby n'accroche pas les Bleus du foot
    const hit = teams.find(t => t.sport === a.sport && t.v.some(v => wordMatchRaw(text, v)));
    const score = hit ? 3 : comps.some(c => wordMatchRaw(text, c)) ? 2 : sports.has(a.sport) ? 1 : 0;
    return { ...a, score, tagTeam: hit ? (hit.v[0].startsWith('équipe') ? hit.v[0].replace(/^équipe d(e |')/, '') : hit.v[1] || hit.v[0]) : '' };
  }).filter(a => (only ? a.sport === only : true));
}
const newsSrc = id => (newsData.sources || []).find(s => s.id === id) || { name: id, color: '#333', ink: '#fff' };
const newsAlso = a => (a.also || []).length
  ? `<div class="nw-also">Aussi sur ${a.also.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(newsSrc(x.source).name)}</a>`).join(', ')}</div>` : '';
function newsCard(a, big) {
  const src = newsSrc(a.source);
  const meta = `<span class="nw-src" style="background:${src.color};color:${src.ink}">${esc(src.name)}</span><span class="nw-time">${ago(a.date)}</span>${a.tagTeam ? `<span class="nw-tag">${esc(shortName(a.tagTeam))}</span>` : ''}`;
  return big ? `<a class="nw-hero" href="${esc(a.url)}" target="_blank" rel="noopener">
      ${a.image ? `<img src="${esc(a.image)}" alt="" loading="lazy">` : ''}<div class="nw-body"><div class="nw-meta">${meta}</div><h2>${esc(a.title)}</h2>${a.excerpt ? `<p>${esc(a.excerpt)}</p>` : ''}</div></a>${newsAlso(a)}`
    : `<div class="nw-item"><a class="nw-row" href="${esc(a.url)}" target="_blank" rel="noopener"><div><div class="nw-meta">${meta}</div><h3>${esc(a.title)}</h3></div>
      ${a.image ? `<img src="${esc(a.image)}" alt="" loading="lazy">` : ''}</a>${newsAlso(a)}</div>`;
}
function renderNews() {
  loadNews();
  let html = pageHead(filter !== 'all' ? `${NEWS_SPORT_LABELS[newsSportOf(filter)] || ''} · d'après le bandeau` : 'Tes sports et tes équipes', 'Actu');
  if (filter === 'all') html += `<div class="seg two">${[['mine', 'Pour toi'], ['all', 'Toute l\'actu']].map(([v, l]) => `<button type="button" class="${newsMode === v ? 'on' : ''}" data-newsmode="${v}">${l}</button>`).join('')}</div>`;
  if (!newsData) return html + `<p class="empty">${newsFailedAt ? 'Actu indisponible pour l\'instant, réessaie dans un moment.' : '…'}</p>`;
  html += `<input class="search nw-search" type="search" placeholder="Chercher (Mbappé, Stade Toulousain, mercato…)" value="${esc(newsQuery)}" data-action="news-search" autocomplete="off">`;
  // Sports : seulement ceux qui ont des articles (dans « Pour toi » : ceux de mes favoris)
  if (filter === 'all') {
    const base = newsMode === 'mine' ? scored().filter(a => a.score >= 1) : scored();
    const sports = Object.keys(NEWS_SPORT_LABELS).filter(sp => base.some(a => a.sport === sp));
    if (newsSport !== 'all' && !sports.includes(newsSport)) newsSport = 'all';
    if (sports.length > 1) html += `<div class="nw-sports">${[['all', 'Tous'], ...sports.map(sp => [sp, NEWS_SPORT_LABELS[sp]])].map(([v, l]) =>
      `<button type="button" class="${newsSport === v ? 'on' : ''}" data-newssport="${v}">${esc(l)}</button>`).join('')}</div>`;
  }
  return html + `<div id="nw-results">${newsResults()}</div>`;
}

function newsResults() {
  const plainLow = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  let all = scored();
  if (filter === 'all' && newsSport !== 'all') all = all.filter(a => a.sport === newsSport);
  const credit = '<p class="note nw-credit">Titres, images et extraits des médias cités ; l\'article complet s\'ouvre chez eux. Un même sujet repris par plusieurs médias n\'apparaît qu\'une fois.</p>';
  // Recherche : dans toute l'actu chargée, par date
  const q = plainLow(newsQuery).trim();
  if (q) {
    const terms = q.split(/\s+/);
    const hits = all.filter(a => { const t = plainLow(`${a.title} ${a.excerpt}`); return terms.every(w => t.includes(w)); });
    if (!hits.length) return '<p class="empty">Aucun article ne correspond.</p>';
    return `<p class="page-sub">${hits.length} article${hits.length > 1 ? 's' : ''}</p><div class="nw-list">${hits.slice(0, newsLimit).map(a => newsCard(a)).join('')}</div>`
      + (hits.length > newsLimit ? '<button class="table-more" type="button" data-newsmore>Voir plus d\'articles</button>' : '') + credit;
  }
  // « Pour toi » : tes équipes d'abord, puis tes compétitions, en deux sections ; « Toute l'actu » : tout, par date
  const mine = newsMode === 'mine' && filter === 'all';
  const teamsList = mine ? all.filter(a => a.score === 3) : all;
  const compsList = mine ? all.filter(a => a.score === 2) : [];
  if (!teamsList.length && !compsList.length) return '<p class="empty">Pas d\'article récent pour tes favoris.</p>';
  const pool = teamsList.length ? teamsList : compsList;
  const hero = pool.find(a => a.image) || pool[0];
  const t = teamsList.filter(a => a !== hero), c = compsList.filter(a => a !== hero);
  const shownT = t.slice(0, newsLimit), shownC = c.slice(0, Math.max(newsLimit - shownT.length, 0));
  const titled = (title, list) => list.length ? `${title ? `<div class="section-title">${title}</div>` : ''}<div class="nw-list">${list.map(a => newsCard(a)).join('')}</div>` : '';
  return (mine && teamsList.length ? '<div class="section-title">Tes équipes</div>' : '') + newsCard(hero, true)
    + titled('', shownT) + titled(mine ? 'Tes compétitions' : '', shownC)
    + (t.length + c.length > newsLimit ? '<button class="table-more" type="button" data-newsmore>Voir plus d\'articles</button>' : '')
    + credit;
}

function installTip() {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone || !/iPhone|iPad/.test(navigator.userAgent)) return '';
  return '<div class="install-tip">Pour l\'avoir sur ton écran d\'accueil : <strong>Partager</strong>, puis <strong>« Sur l\'écran d\'accueil »</strong>.</div>';
}

function render() {
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.body.classList.toggle('no-strip', tab === 'standings');
  const view = $('#view');
  if (!cat) { view.innerHTML = `<div class="skel-hero"></div>${skel(6)}`; return; }
  view.innerHTML = offlineBanner() + { today: renderToday, week: renderCalendar, results: renderResults, standings: renderStandings, news: renderNews }[tab]();
  $('#updated').textContent = ago(cat.generated_at);
  renderStrip();
  renderTicker();
}

// Bandeau des scores (façon ESPN) : mes équipes, résultats des dernières 36 h, matchs en cours, prochaines 24 h
function tickerEvents() {
  if (!cat || !favs) return [];
  const now = Date.now();
  return cat.events.filter(e => {
    const t = new Date(e.ko).getTime();
    if (t < now - 36 * 3600e3 || t > now + 24 * 3600e3) return false;
    return isFavTeam(e.lg, e.h.id) || isFavTeam(e.lg, e.a.id);
  }).sort((a, b) => a.ko.localeCompare(b.ko));
}
function tickerTile(e) {
  const L = league(e.lg) || {}, state = liveState(e);
  const [top, bot] = US_SPORTS.has(L.sport) ? ['a', 'h'] : ['h', 'a'];
  const score = side => (side === 'h' ? e.hs : e.as);
  // Terminé seulement quand le match est clos (score officiel) ; heure passée sans score : « Score à venir »
  const done = e.st === 'c' && e.hs != null;
  const live = e.st === 'i';
  const head = live ? `<span class="tk-live">${esc(liveLabel(e) || 'En direct')}</span>`
    : done ? 'Terminé'
    : state === 'done' || state === 'live' ? 'Score à venir'
    : `${new Date(e.ko).toDateString() === new Date().toDateString() ? '' : esc(SHORT_DAYS[new Date(e.ko).getDay()]) + ' '}${hhmm(e.ko)}`;
  const row = side => {
    const t = team(e.lg, e[side].id), other = side === 'h' ? 'a' : 'h';
    const lose = done && score(side) < score(other);
    const abbr = t.a && t.a.length <= 4 ? t.a : shortName(t.n).slice(0, 3).toUpperCase();
    return `<div class="tk-row${lose ? ' lose' : ''}${isFavTeam(e.lg, e[side].id) ? ' mine' : ''}">${teamLogo(e.lg, e[side].id)}<span>${esc(abbr)}</span>${(done || live) && score(side) != null ? `<b>${score(side)}</b>` : ''}</div>`;
  };
  return `<button type="button" class="tk-tile${live ? ' is-live' : ''}${e.flashUntil > Date.now() ? ' flash' : ''}" data-match="${e.lg}:${esc(e.eid)}"><div class="tk-rows">${row(top)}${row(bot)}</div><div class="tk-head">${head}</div></button>`;
}
function renderTicker() {
  const el = $('#ticker');
  if (!el) return;
  const list = tickerEvents().filter(e => e.eid);
  el.hidden = !list.length;
  document.body.classList.toggle('has-ticker', !!list.length);
  if (!list.length) { el.innerHTML = ''; return; }
  const sig = list.map(e => `${e.eid}${e.st}${e.hs}${e.as}${liveLabel(e)}`).join('|');
  if (el.dataset.sig === sig) return;  // rien n'a changé : on garde la position de défilement
  const first = !el.dataset.sig;
  el.dataset.sig = sig;
  el.innerHTML = list.map(tickerTile).join('');
  // Au premier affichage : on se place sur le match en cours, sinon le prochain
  if (first) {
    const i = list.findIndex(e => e.st !== 'c');
    const tile = el.children[i >= 0 ? i : list.length - 1];
    if (tile) el.scrollLeft = Math.max(0, tile.offsetLeft - 8);
  }
}

// Bandeau du haut (façon ESPN) : « Tout », puis mes compétitions et mes sports. Il filtre toutes les pages.
const STRIP_LABELS = {
  'champions-league': 'C1', 'europa-league': 'C3', 'conference-league': 'C4', 'coupe-de-france': 'Coupe de Fr.', 'nations-league': 'Ligue des n.',
  'world-cup-qual': 'Qualif. CM', 'equipe-de-france-foot': 'Bleus', 'premier-league': 'Premier L.', 'champions-cup-rugby': 'Champions Cup',
  'challenge-cup-rugby': 'Challenge Cup', 'six-nations': '6 Nations', 'rugby-world-cup': 'CM rugby', 'betclic-elite': 'Betclic Élite',
  'cycling-road': 'Cyclisme', 'cycling-mtb-dh': 'VTT DH', 'cycling-mtb-enduro': 'Enduro', 'masters-1000': 'Masters 1000', handball: 'Handball',
  golf: 'Golf', endurance: 'Endurance', 'roland-garros': 'Roland-G.', 'australian-open': 'Open d\'Aus.',
};
const PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg>';
function renderStrip() {
  if (!cat || !favs) return;
  const solo = favs.cycling.filter(id => cat.cycling_leagues?.[id]);
  const grouped = new Set(Object.values(STRIP_GROUPS).flat());
  const ids = [...favs.leagues.map(f => f.league).filter(id => league(id)), ...solo.filter(id => !grouped.has(id)),
    ...Object.keys(STRIP_GROUPS).filter(g => solo.some(id => STRIP_GROUPS[g].includes(id)))];
  if (filter !== 'all' && !ids.includes(filter)) filter = 'all';
  const item = id => {
    const L = league(id) || cat.cycling_leagues[id] || { label: cap(id) };
    return `<button class="st-item${filter === id ? ' active' : ''}" type="button" data-strip="${id}" aria-pressed="${filter === id}">${STRIP_GROUPS[id] ? sportIcon(id, 'm') : lgTile(id, 'm')}<span>${esc(STRIP_LABELS[id] || L.label)}</span></button>`;
  };
  $('#strip').innerHTML = `<button class="st-item${filter === 'all' ? ' active' : ''}" type="button" data-strip="all" aria-pressed="${filter === 'all'}"><span class="st-all"><svg viewBox="-6 -2 222 104" aria-hidden="true"><g transform="skewX(-14)"><path fill="currentColor" d="M0 0h64v24H44v76H20V24H0z"/><path fill="var(--accent)" d="M72 0h64v24l-36 76H76l34-76H72z"/><path fill="currentColor" d="M152 0h56v24h-40v14h32l8 8v46l-8 8h-56V76h40V62h-32l-8-8V8z"/></g></svg></span><span>Tout</span></button>`
    + ids.map(item).join('')
    + `<span class="st-sep"></span><button class="st-item" type="button" data-action="open-favs"><span class="st-plus">${PLUS}</span><span>Favoris</span></button>`;
}

// ---------------------------------------------------------------- éditeur de favoris
function favSummary(f) {
  if (!f) return '';
  const finals = f.from ? ` · tout dès les ${stageLabels(f.league)[f.from].toLowerCase()}` : f.finals ? ' · phases finales' : '';
  if (f.mode === 'ap') return 'Top 25 AP';
  if (f.mode === 'all') return (f.league === 'nba' ? 'Toute la ligue (matchs diffusés en France)' : 'Toutes les équipes') + finals;
  const n = f.teams.length + (f.names || []).length;
  return `${n} équipe${n > 1 ? 's' : ''}${finals}`;
}

function renderFavs() {
  // Sections : clubs par sport, puis sélections nationales et JO à part
  const SECTION_ORDER = ['soccer', 'foot-intl', 'rugby', 'rugby-intl', 'basketball', 'football', 'hockey', 'tennis', 'jo'];
  const bySport = {};
  Object.entries(cat.leagues).forEach(([id, L]) => { (bySport[L.group || L.sport] ||= []).push([id, L]); });
  const sorted = Object.fromEntries(Object.entries(bySport).sort((a, b) =>
    (SECTION_ORDER.indexOf(a[0]) + 1 || 99) - (SECTION_ORDER.indexOf(b[0]) + 1 || 99)));
  Object.keys(bySport).forEach(k => delete bySport[k]);
  Object.assign(bySport, sorted);
  // Dans chaque sport : compétitions en cours d'abord, celles à l'arrêt ensuite
  Object.values(bySport).forEach(list => list.sort((a, b) => (b[1].active !== false) - (a[1].active !== false)));
  let html = `<input class="search team-search" type="search" placeholder="Chercher une équipe (PSG, Lakers, Stade Toulousain…)" value="${esc(favQuery)}" data-action="team-search" autocomplete="off">
    <div id="team-results">${teamResults()}</div>`;
  html += `<section class="subs"><h3>Mes abonnements</h3><p class="note">Coche les chaînes que tu reçois : les matchs que tu ne peux pas voir seront signalés. Les chaînes gratuites (TF1, France TV, M6, L'Équipe…) comptent toujours.</p>
    <div class="subs-list">${SUB_PROVIDERS.map(([n]) => `<button type="button" class="sub-chip${subs && subs.includes(n) ? ' on' : ''}" data-action="sub" data-sub="${esc(n)}">${esc(n)}</button>`).join('')}</div>
    ${subs ? '<button type="button" class="text-btn small" data-action="sub-reset">Ne plus filtrer par abonnement</button>' : ''}</section>`;
  html += account
    ? `<p class="note" style="margin-top:14px">Synchronisés avec le compte <strong>${esc(account.pseudo)}</strong>.</p>`
    : `<section class="acc-pitch box f-soccer"><h3>Tes favoris, partout</h3><p>Crée un compte pour les retrouver sur tous tes appareils.</p>
        <button class="btn primary" type="button" data-action="account">Créer un compte ou me connecter</button></section>`;
  Object.entries(bySport).forEach(([sport, list]) => {
    html += `<div class="sport">${esc(SPORT_LABELS[sport] || sport)}</div>`;
    list.forEach(([id, L]) => {
      const f = favFor(id);
      const ap = id === 'ncaaf' || id === 'ncaam';
      html += `<div class="fav-league">
        <div class="fav-row">
          ${lgTile(id, 'm')}
          <button class="label" type="button" data-action="expand" data-league="${id}">${esc(L.label)}<small>${esc(f ? favSummary(f) : 'Non suivie')}${L.note && L.active === false ? ` · ${esc(L.note)}` : L.active === false ? ' · pas de match en ce moment' : ''}</small></button>
          <button class="switch" role="switch" aria-checked="${!!f}" aria-label="Suivre ${esc(L.label)}" data-action="toggle" data-league="${id}" type="button"></button>
        </div>`;
      if (f && openLeague === id) {
        const modes = [['all', 'Toutes'], ['teams', 'Mes équipes'], ...(ap ? [['ap', 'Top 25']] : [])];
        html += `<div class="fav-detail">
          <div class="seg">${modes.map(([m, l]) => `<button type="button" class="${f.mode === m ? 'on' : ''}" data-action="mode" data-league="${id}" data-mode="${m}">${l}</button>`).join('')}</div>
          ${L.has_finals ? `<label class="from">${f.mode === 'teams' ? 'Et tous les matchs à partir des' : 'Seulement à partir des'}
            <select data-action="from" data-league="${id}"><option value="">${f.mode === 'teams' ? '— (mes équipes seulement)' : '— (toute la compétition)'}</option>
            ${Object.entries(stageLabels(id)).map(([k, l]) => `<option value="${k}"${f.from === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
          ${f.mode === 'teams' ? teamPicker(id, f) : ''}
        </div>`;
      }
      html += '</div>';
    });
  });
  const SOLO_SECTIONS = { tennis: 'Tennis', cycling: 'Cyclisme', moto: 'Sports mécaniques', autres: 'Autres sports', hiver: "Sports d'hiver" };
  Object.entries(SOLO_SECTIONS).forEach(([sport, title]) => {
    const list = Object.entries(cat.cycling_leagues || {}).filter(([, C]) => (C.sport || 'cycling') === sport);
    if (!list.length) return;
    html += `<div class="sport">${title}</div>`;
    list.forEach(([id, C]) => {
      const on = favs.cycling.includes(id);
      const today = tvToday();
      const soon = (cat.cycling || []).filter(c => c.lg === id && c.end >= today).sort((a, b) => a.start.localeCompare(b.start))[0];
      const next = soon ? (soon.start <= today ? `En cours : ${soon.name}` : `Prochain : ${soon.name} · ${dayLabel(soon.start)}`)
        : C.next ? `Prochain : ${C.next.name} · ${dayLabel(C.next.start)}` : 'Calendrier pas encore publié';
      html += `<div class="fav-league"><div class="fav-row">
        ${lgTile(id, 'm')}
        <span class="label">${esc(C.label)}<small>${esc(next)}</small></span>
        <button class="switch" role="switch" aria-checked="${on}" aria-label="Suivre ${esc(C.label)}" data-action="toggle-cycling" data-league="${id}" type="button"></button>
      </div></div>`;
    });
  });
  // Newsletter par e-mail en pause (identifiants Gmail pas configurés sur Vercel) : NEWSLETTER_ON pour la réactiver
  html += (NEWSLETTER_ON ? newsletterBlock() : '') + `<div class="sport">Widget iPhone</div>
  <div class="sheet-actions" style="margin-top:10px">
    <button class="btn primary" type="button" data-action="widget">Copier le script du widget</button>
    <p class="note">1. Installe l'app gratuite <strong>Scriptable</strong> (App Store).<br>
      2. Dans Scriptable : <strong>+</strong>, colle le script, nomme-le « Télé7Sport ».<br>
      3. Sur l'écran d'accueil : appui long → <strong>+</strong> → Scriptable → widget petit, moyen ou grand → touche-le → Script : <strong>Télé7Sport</strong>.<br>
      Le widget suit tes favoris du moment où tu copies le script : recopie-le si tu les changes.</p>
  </div>
  <div class="sheet-actions"><button class="btn" type="button" data-action="reset">Revenir aux favoris par défaut</button>
    <button class="btn primary" type="button" data-action="done">Terminé</button></div>`;
  $('#favs-body').innerHTML = html;
}

// Recherche d'une équipe dans toutes les compétitions : la suivre partout d'un geste
let favQuery = '';
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Compétitions féminines : le PSG féminin est une autre équipe que le PSG masculin
const isWomen = lg => /-f$/.test(lg) || /f[ée]minin/i.test(league(lg)?.label || '');
function teamMatches(q) {
  const groups = new Map();
  Object.entries(cat.leagues).forEach(([lg, L]) => Object.entries(L.teams || {}).forEach(([id, t]) => {
    if (!norm(t.n).includes(q) && norm(t.a || '') !== q) return;
    const name = isWomen(lg) ? `${t.n} (féminines)` : t.n;
    if (!groups.has(name)) groups.set(name, { name, logo: t.l, places: [] });
    groups.get(name).places.push([lg, id]);
  }));
  return [...groups.values()].sort((a, b) => norm(a.name).indexOf(q) - norm(b.name).indexOf(q) || b.places.length - a.places.length).slice(0, 8);
}
function teamResults() {
  const q = norm(favQuery.trim());
  if (q.length < 2) return '';
  const list = teamMatches(q);
  if (!list.length) return '<p class="note">Aucune équipe trouvée.</p>';
  return `<div class="tr-list">${list.map(g => {
    const all = g.places.every(([lg, id]) => isFavTeam(lg, id) || favFor(lg)?.mode === 'all');
    return `<div class="tr-row">${g.logo ? pic(g.logo) : '<span class="noimg"></span>'}
      <span class="tr-name">${esc(g.name)}<small>${esc(g.places.map(([lg]) => league(lg).label).join(' · '))}</small></span>
      <button class="follow-pill sm${all ? ' on' : ''}" type="button" data-action="follow-everywhere" data-name="${esc(g.name)}">${all ? 'Suivie' : 'Suivre'}</button></div>`;
  }).join('')}</div>`;
}
function followEverywhere(name) {
  const g = teamMatches(norm(name)).find(x => x.name === name);
  if (!g) return;
  const all = g.places.every(([lg, id]) => isFavTeam(lg, id) || favFor(lg)?.mode === 'all');
  g.places.forEach(([lg, id]) => {
    let f = favFor(lg);
    if (all) {  // déjà suivie partout : on la retire de ses compétitions « mes équipes »
      if (f && f.mode === 'teams') { f.teams = f.teams.filter(x => x !== id); if (!f.teams.length && !(f.names || []).length) favs.leagues = favs.leagues.filter(x => x !== f); }
      return;
    }
    if (!f) { f = { league: lg, mode: 'teams', teams: [], names: [], finals: false }; favs.leagues.push(f); }
    if (f.mode === 'ap') { f.mode = 'teams'; f.teams = []; }
    if (f.mode === 'teams' && !f.teams.includes(id)) f.teams.push(id);
  });
  toast(all ? `${name} retirée de tes favoris` : `${name} suivie dans ${g.places.length} compétition${g.places.length > 1 ? 's' : ''}`);
}

function teamPicker(lg, f) {
  return `<input class="search" type="search" placeholder="Rechercher une équipe" value="${esc(teamQuery)}" data-action="search" data-league="${lg}" autocomplete="off">${teamGrid(lg, f)}`;
}

function teamGrid(lg, f) {
  const all = Object.entries(league(lg).teams);
  const q = teamQuery.trim().toLowerCase();
  const list = all.filter(([, t]) => !q || t.n.toLowerCase().includes(q))
    .sort((a, b) => (f.teams.includes(b[0]) - f.teams.includes(a[0])) || a[1].n.localeCompare(b[1].n));
  const names = (f.names || []).map(n => `<button class="team-chip on" type="button" data-action="drop-name" data-league="${lg}" data-name="${esc(n)}">${esc(n)}</button>`).join('');
  // Équipe pas (encore) connue — ex. « France » pour une Coupe du monde pas commencée : on suit le nom.
  const typed = teamQuery.trim();
  const addName = typed && !list.some(([, t]) => t.n.toLowerCase() === typed.toLowerCase()) && !(f.names || []).includes(typed)
    ? `<button class="team-chip" type="button" data-action="add-name" data-league="${lg}" data-name="${esc(typed)}">+ Suivre « ${esc(typed)} »</button>` : '';
  if (!all.length && !names && !addName) return '<p class="note">Les équipes apparaîtront dès les premiers matchs. Tape un nom pour le suivre dès maintenant.</p>';
  return `<div class="team-grid">${names}${addName}${list.map(([id, t]) => `<button class="team-chip${f.teams.includes(id) ? ' on' : ''}" type="button" data-action="team" data-league="${lg}" data-team="${id}">
      ${t.l ? pic(t.l) : ''}${esc(t.n)}</button>`).join('')}</div>`;
}

// ---------------------------------------------------------------- newsletter par e-mail
// On s'inscrit avec son adresse : le serveur garde l'adresse et les favoris, et envoie le
// programme chaque lundi matin. Les favoris changés ici sont renvoyés automatiquement.
const NEWSLETTER_ON = false;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
let sub = null;          // { email, id, token }

function newsletterBlock() {
  const head = '<div class="sport">Newsletter du lundi</div>';
  if (sub) return `${head}<div class="newsletter">
    <p class="note">Le programme de la semaine arrive chaque lundi matin à <strong>${esc(sub.email)}</strong>, avec tes favoris ci-dessus.</p>
    <button class="btn" type="button" data-action="unsubscribe">Me désinscrire</button></div>`;
  return `${head}<form class="newsletter" data-action="subscribe-form">
    <p class="note">Reçois le programme de tes équipes chaque lundi matin.</p>
    <div class="nl-row"><input class="search" type="email" name="email" placeholder="ton@email.fr" autocomplete="email" inputmode="email" required>
    <button class="btn primary" type="submit">S'inscrire</button></div></form>`;
}

async function subscribe(email) {
  const r = await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, favs, ...(sub && sub.email === email ? { id: sub.id, token: sub.token } : {}) }) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Inscription impossible');
  if (data.token) { sub = { email, id: data.id, token: data.token }; write(KEYS.sub, sub); }
  return data;
}

// Favoris modifiés : on met la newsletter à jour (une seule fois, après la dernière modif)
let syncTimer = null;
function syncNewsletter() {
  if (!sub) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => subscribe(sub.email).catch(() => {}), 1500);
}

async function unsubscribe() {
  if (!sub || !confirm('Ne plus recevoir la newsletter ?')) return;
  await fetch(`/api/unsubscribe?id=${encodeURIComponent(sub.id)}&t=${encodeURIComponent(sub.token)}`, { headers: { Accept: 'application/json' } }).catch(() => {});
  sub = null;
  try { localStorage.removeItem(KEYS.sub); } catch (e) {}
  toast('Désinscrit');
  renderFavs();
}

// ---------------------------------------------------------------- compte
// Pseudo + mot de passe (empreinte scrypt côté serveur, comme Le Fauteuil Rouge) : les favoris suivent
// sur tous les appareils. Le plus récent gagne ; à la connexion, ceux du compte remplacent ceux du téléphone.
let account = null;      // { pseudo, token }
let accMode = 'signup';
let pushTimer = null;
const USER_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';

async function accountApi(body) {
  const r = await fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error || 'Erreur, réessaie.'); e.status = r.status; throw e; }
  return d;
}
const accountData = () => ({ favs, updated: read(KEYS.favsAt) || Date.now() });
function schedulePush() { if (!account) return; clearTimeout(pushTimer); pushTimer = setTimeout(pushNow, 1200); }
async function pushNow() {
  if (!account || !favs) return;
  try { await accountApi({ action: 'push', pseudo: account.pseudo, token: account.token, data: accountData() }); }
  catch (e) { if (e.status === 401) signOutLocal('Session expirée : reconnecte-toi'); }
}
function applyRemote(data) { favs = data.favs; migrateFavs(); write(KEYS.favs, favs); write(KEYS.favsAt, data.updated); }
async function pullOnOpen() {
  if (!account) return;
  try {
    const { data } = await accountApi({ action: 'pull', pseudo: account.pseudo, token: account.token });
    const localAt = read(KEYS.favsAt) || 0;
    if (data?.favs && data.updated > localAt) { applyRemote(data); if ($('#favs').hidden) render(); }
    else if (favs && (!data?.favs || localAt > data.updated)) pushNow();
  } catch (e) { if (e.status === 401) signOutLocal('Session expirée : reconnecte-toi'); }
}
function signOutLocal(msg) { account = null; write(KEYS.account, null); refreshMeButton(); if (msg) toast(msg); }
function refreshMeButton() {
  const b = $('#open-me');
  b.innerHTML = account ? `<span class="avatar">${esc(account.pseudo[0].toUpperCase())}</span>` : USER_ICON;
  b.setAttribute('aria-label', account ? `Mon compte (${account.pseudo})` : 'Mon compte');
}

function renderAccount() {
  const body = $('#account-body');
  if (account) {
    const n = favs ? favs.leagues.length + favs.cycling.length : 0;
    body.innerHTML = `<section class="me">
      <div class="me-head"><span class="avatar">${esc(account.pseudo[0].toUpperCase())}</span><div><h3>${esc(account.pseudo)}</h3><small>${n} compétition${n > 1 ? 's' : ''} suivie${n > 1 ? 's' : ''}, synchronisées sur tous tes appareils</small></div></div>
      <p class="note">Connecte-toi avec ce pseudo sur un autre téléphone ou un ordinateur : tes favoris y seront aussi.</p>
      <div class="sheet-actions" style="margin-top:8px">
        <button class="btn" type="button" data-acc-sync>Synchroniser maintenant</button>
        <button class="btn" type="button" data-acc-logout>Se déconnecter</button>
      </div>
      <button class="link-btn" type="button" data-acc-delete>Supprimer mon compte</button>
    </section>`;
    return;
  }
  body.innerHTML = `<section class="acc-pitch box f-soccer">
      <h3>Tes favoris, partout</h3>
      <p>Un pseudo et un mot de passe suffisent : tes compétitions et tes équipes te suivent d'un téléphone à l'autre, et tu ne les perds plus si tu changes d'appareil.</p>
    </section>
    <form id="acc-form" class="acc-form" autocomplete="on">
      <div class="seg"><button type="button" class="${accMode === 'signup' ? 'on' : ''}" data-acc-mode="signup">Créer un compte</button><button type="button" class="${accMode === 'login' ? 'on' : ''}" data-acc-mode="login">Se connecter</button></div>
      <label>Pseudo<input class="search" name="pseudo" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="24"></label>
      <label>Mot de passe<input class="search" name="password" type="password" autocomplete="${accMode === 'signup' ? 'new-password' : 'current-password'}" required minlength="8"></label>
      <button class="btn primary" type="submit">${accMode === 'signup' ? 'Créer mon compte' : 'Me connecter'}</button>
      <p class="acc-msg" role="status"></p>
      <p class="note">Pas d'adresse e-mail demandée, donc pas de récupération possible : garde ton mot de passe. Il n'est jamais stocké en clair.</p>
    </form>`;
}

async function authSubmit(form) {
  const msg = form.querySelector('.acc-msg'), btn = form.querySelector('button[type="submit"]');
  msg.textContent = ''; btn.disabled = true;
  try {
    const res = await accountApi({ action: accMode, pseudo: form.pseudo.value.trim(), password: form.password.value });
    account = { pseudo: res.pseudo, token: res.token }; write(KEYS.account, account);
    if (res.data?.favs) { applyRemote(res.data); toast('Connecté : tes favoris sont de retour'); }
    else { await pushNow(); toast(accMode === 'signup' ? `Bienvenue ${res.pseudo} : tes favoris sont sauvegardés` : 'Connecté : favoris sauvegardés'); }
    refreshMeButton(); renderAccount(); render();
    if (!$('#favs').hidden) renderFavs();
  } catch (e) {
    msg.textContent = e.message;
  } finally {
    btn.disabled = false;
  }
}

function openAccount() { renderAccount(); $('#account').hidden = false; document.body.classList.add('sheet-open'); }
function closeAccount() {
  $('#account').hidden = true;
  if ($('#favs').hidden && $('#team').hidden) document.body.classList.remove('sheet-open');
  if (!$('#favs').hidden) renderFavs();
}

// ---------------------------------------------------------------- agenda
// Un match : fichier .ics (Apple), ou lien d'ajout Google / Outlook.
// Mes favoris : abonnement (webcal) que l'app d'agenda relit toute seule.
const CAL_DURATION_H = { soccer: 2, rugby: 2, basketball: 2.5, hockey: 3, football: 3.5 };
const icsStamp = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const b64url = str => btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function compactFavs() {
  return { leagues: favs.leagues.map(f => {
    const o = { league: f.league, mode: f.mode };
    if (f.teams?.length) o.teams = f.teams;
    if (f.names?.length) o.names = f.names;
    if (f.finals) o.finals = true;
    if (f.from) o.from = f.from;
    return o;
  }), cycling: favs.cycling };
}

function openCalSheet(title, sub2, options) {
  $('#cal-title').textContent = title;
  $('#cal-sub').textContent = sub2;
  $('#cal-options').innerHTML = options.map(([label, href, note]) =>
    `<a class="as-option" href="${esc(href)}"${href.startsWith('http') && !href.startsWith(location.origin) ? ' target="_blank" rel="noopener"' : ''}>
      <span>${esc(label)}</span>${note ? `<small>${esc(note)}</small>` : ''}</a>`).join('');
  $('#cal').hidden = false;
}

function closeCalSheet() { $('#cal').hidden = true; }

function addMatchToCalendar(key) {
  const [lg, eid] = key.split(':');
  const e = cat.events.find(x => x.lg === lg && String(x.eid) === eid);
  if (!e) return;
  const L = league(lg), us = US_SPORTS.has(L.sport);
  const [a, b] = us ? [e.a, e.h] : [e.h, e.a];
  const title = `${team(lg, a.id).n} ${us ? '@' : '–'} ${team(lg, b.id).n}`;
  const start = new Date(e.ko), end = new Date(start.getTime() + (CAL_DURATION_H[L.sport] || 2) * 3600e3);
  const details = [L.label + (e.rd ? ` · ${e.rd}` : ''), e.ch.length ? `Sur ${e.ch.join(', ')}` : '', location.origin].filter(Boolean).join('\n');
  const q = o => Object.entries(o).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  openCalSheet(title, `${cap(dayLabel(e.day))} · ${hhmm(e.ko)}${e.ch.length ? ` · ${e.ch.join(', ')}` : ''}`, [
    ['Calendrier Apple', `/api/ics?e=${encodeURIComponent(key)}`],
    ['Google Agenda', `https://calendar.google.com/calendar/render?${q({ action: 'TEMPLATE', text: title, dates: `${icsStamp(start)}/${icsStamp(end)}`, details, location: e.ch.join(', ') })}`],
    ['Outlook', `https://outlook.live.com/calendar/0/deeplink/compose?${q({ path: '/calendar/action/compose', rru: 'addevent', subject: title, startdt: start.toISOString(), enddt: end.toISOString(), body: details, location: e.ch.join(', ') })}`],
  ]);
}

// Avec un compte : lien lié au compte, qui suit les favoris quand ils changent (le serveur les relit).
// Sans compte : les favoris actuels sont écrits dans le lien.
async function subscribeCalendar() {
  let feed = `${location.host}/api/ics?f=${b64url(JSON.stringify(compactFavs()))}`;
  let sub = 'Un agenda « Télé7Sport » avec les matchs de tes favoris actuels. Connecte-toi pour un lien qui suit aussi tes changements de favoris.';
  if (account) {
    try {
      const { pseudo, key } = await accountApi({ action: 'calendar', pseudo: account.pseudo, token: account.token });
      feed = `${location.host}/api/ics?u=${encodeURIComponent(pseudo)}&k=${encodeURIComponent(key)}`;
      sub = 'Un agenda « Télé7Sport » lié à ton compte : nouveaux matchs, horaires, chaînes et changements de favoris s\'y mettent à jour tout seuls.';
    } catch (e) { /* hors-ligne ou session expirée : lien avec les favoris actuels */ }
  }
  openCalSheet('Mes matchs dans mon agenda', sub, [
    ['Calendrier Apple', `webcal://${feed}`],
    ['Google Agenda', `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(`webcal://${feed}`)}`, 'Sur ordinateur, puis visible sur le téléphone'],
    ['Outlook', `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(`https://${feed}`)}&name=${encodeURIComponent('Télé7Sport')}`],
  ]);
}

function onFavAction(el) {
  const lg = el.dataset.league, action = el.dataset.action;
  if (action === 'sub') { toggleSub(el.dataset.sub); renderFavs(); render(); return; }
  if (action === 'sub-reset') { subs = null; try { localStorage.removeItem('t7s_subs'); } catch (e) {} renderFavs(); render(); return; }
  const f = lg && favFor(lg);
  if (action === 'toggle') {
    if (f) { favs.leagues = favs.leagues.filter(x => x.league !== lg); if (openLeague === lg) openLeague = null; }
    else { favs.leagues.push({ league: lg, mode: lg === 'ncaaf' || lg === 'ncaam' ? 'ap' : 'all', teams: [], names: [], finals: false }); openLeague = lg; teamQuery = ''; }
  } else if (action === 'expand') {
    openLeague = openLeague === lg ? null : lg; teamQuery = '';
  } else if (action === 'toggle-cycling') {
    favs.cycling = favs.cycling.includes(lg) ? favs.cycling.filter(x => x !== lg) : [...favs.cycling, lg];
  } else if (action === 'mode' && f) {
    f.mode = el.dataset.mode;
  } else if (action === 'from' && f) {
    f.from = el.value || null; f.finals = !!f.from;  // « finals » : compatibilité newsletter / widget
  } else if (action === 'follow-everywhere') {
    followEverywhere(el.dataset.name);
  } else if (action === 'done') {
    closeFavs();
    return;
  } else if (action === 'team' && f) {
    const id = el.dataset.team;
    f.teams = f.teams.includes(id) ? f.teams.filter(x => x !== id) : [...f.teams, id];
  } else if (action === 'add-name' && f) {
    f.names = [...(f.names || []), el.dataset.name]; teamQuery = '';
  } else if (action === 'drop-name' && f) {
    f.names = (f.names || []).filter(n => n !== el.dataset.name);
  } else if (action === 'account') {
    openAccount();
    return;
  } else if (action === 'unsubscribe') {
    unsubscribe();
    return;
  } else if (action === 'reset') {
    if (!confirm('Revenir aux favoris par défaut ?')) return;
    favs = defaultFavs();
  } else if (action === 'widget') {
    if (!widgetTemplate) { toast('Script pas encore chargé, réessaie'); loadWidgetTemplate(); return; }
    const script = widgetTemplate
      .replace('__FAVS__', JSON.stringify(favs))
      .replace('__NATIONS__', JSON.stringify(NATIONS_EN))
      .replace('__CHANNELS__', JSON.stringify(CHANNEL_COLORS));
    navigator.clipboard?.writeText(script).then(() => toast('Script copié : colle-le dans Scriptable'), () => toast('Copie impossible'));
    return;
  } else {
    return;
  }
  saveFavs();
  syncNewsletter();
  renderFavs();
}

function openFavs() {
  if (!widgetTemplate) loadWidgetTemplate();
  $('#favs').hidden = false;
  document.body.classList.add('sheet-open');
  renderFavs();
}

function closeFavs() {
  $('#favs').hidden = true;
  document.body.classList.remove('sheet-open');
  if (filter !== 'all' && !favFor(filter)) filter = 'all';
  render();
}

// ---------------------------------------------------------------- scores en direct
// Toutes les minutes, s'il y a un match de mes favoris en cours ou sur le point de commencer,
// on lit le scoreboard ESPN de sa compétition (autorisé depuis le navigateur).
// Relais Vercel (/api/espn) : le CDN d'ESPN ne renvoie pas toujours l'en-tête CORS.
const espnUrl = (path, dates) => `/api/espn?path=${encodeURIComponent(path)}${dates ? `&dates=${dates}` : ''}`;
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');
const ymdNY = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(d).replace(/-/g, '');

// Rythme : toutes les 30 s pendant un match en cours, sinon toutes les minutes
let liveTimer = null, liveAny = false;
function scheduleLive() { clearTimeout(liveTimer); liveTimer = setTimeout(async () => { await pollLive(); scheduleLive(); }, liveAny ? 30000 : 60000); }

async function pollLive() {
  if (!cat || document.visibilityState !== 'visible') return;
  const now = Date.now();
  const watch = cat.events.filter(e => e.st !== 'c' && e.eid && league(e.lg)?.espn && visible(e)
    && now >= new Date(e.ko) - 15 * 60e3 && now < new Date(e.ko).getTime() + 5 * 3600e3);
  if (!watch.length) { liveAny = false; return; }
  const byLeague = new Map();
  watch.forEach(e => {
    const d = new Date(e.ko);
    if (!byLeague.has(e.lg)) byLeague.set(e.lg, new Set());
    byLeague.get(e.lg).add(ymd(d)).add(ymdNY(d));
  });
  let changed = false;
  await Promise.all([...byLeague].flatMap(([lg, dates]) => [...dates].map(async date => {
    try {
      const data = await fetch(espnUrl(`${league(lg).espn}/scoreboard`, date)).then(r => r.json());
      (data.events || []).forEach(raw => {
        const e = cat.events.find(x => x.eid === raw.id);
        if (!e) return;
        const comp = raw.competitions?.[0] || {}, type = comp.status?.type || {};
        const score = side => { const c = (comp.competitors || []).find(x => x.homeAway === side); const v = parseInt(c?.score, 10); return Number.isNaN(v) ? null : v; };
        const st = type.completed ? 'c' : type.state === 'in' ? 'i' : e.st;
        const det = type.state === 'in' ? (type.shortDetail || comp.status?.displayClock || '') : '';
        const hs = score('home'), as = score('away');
        const lp = comp.status?.period || 0, clk = comp.status?.displayClock || '', lst = type.name || '';
        if (st !== e.st || hs !== e.hs || as !== e.as || det !== e.det || clk !== e.clk || lst !== e.lst) {
          if (hs != null && e.hs != null && (hs !== e.hs || as !== e.as)) e.flashUntil = Date.now() + 6000;  // le score vient de changer
          Object.assign(e, { st, det, lp, clk, lst, clkAt: Date.now() }, hs != null ? { hs, as } : {});
          changed = true;
        }
      });
    } catch (err) { /* hors-ligne : on garde l'état connu */ }
  })));
  liveAny = cat.events.some(e => e.st === 'i');
  if (changed && $('#favs').hidden && $('#team').hidden) render();
  // Fiche de match ouverte : son en-tête suit le score
  if (changed && !$('#match').hidden && openMatchKey) {
    const [lg, eid] = openMatchKey.split(':');
    const e = cat.events.find(x => x.lg === lg && String(x.eid) === eid);
    const head = $('#match-body > .hero');
    if (e && head) head.outerHTML = matchHead(e);
  }
}

// ---------------------------------------------------------------- fiche équipe
const SHORT_DAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const shortDate = iso => { const d = new Date(iso); return `${SHORT_DAYS[d.getDay()]} ${d.getDate()}/${pad(d.getMonth() + 1)}`; };

// Matchs d'une équipe : catalogue (3 semaines, fiable) + calendrier ESPN de la saison quand
// il est à jour (NFL, NBA…), dédoublonnés par identifiant de match.
function teamGamesFromCatalog(lg, id) {
  return cat.events.filter(e => e.lg === lg && (e.h.id === id || e.a.id === id)).map(e => {
    const home = e.h.id === id, opp = home ? e.a : e.h;
    return { eid: e.eid, ko: e.ko, home, oppId: opp.id, oppName: team(lg, opp.id).n, oppLogo: team(lg, opp.id).l,
             done: e.st === 'c' && e.hs != null, us: home ? e.hs : e.as, them: home ? e.as : e.hs, ch: e.ch, live: e.st === 'i' };
  });
}

// Logo d'un adversaire venu d'ESPN : celui du catalogue s'il existe (déjà corrigé), et jamais un
// drapeau pour un club (ESPN confond Perpignan « USA » avec les États-Unis, Vannes « VAN » avec le Vanuatu)
function clubLogo(lg, id, espnLogo) {
  const known = team(lg, id).l;
  if (known) return known;
  const intl = ['foot-intl', 'rugby-intl', 'jo'].includes(league(lg)?.group);
  return !intl && /\/countries\//.test(espnLogo) ? '' : espnLogo;
}

async function teamGamesFromEspn(lg, id) {
  if (!league(lg)?.espn) return [];  // EuroLeague, Betclic Élite : le catalogue suffit
  try {
    const data = await fetch(espnUrl(`${league(lg).espn}/teams/${id}/schedule`)).then(r => r.ok ? r.json() : {});
    return (data.events || []).map(raw => {
      const comp = raw.competitions?.[0] || {};
      const me = (comp.competitors || []).find(c => String(c.team?.id) === String(id));
      const opp = (comp.competitors || []).find(c => String(c.team?.id) !== String(id));
      if (!me || !opp) return null;
      const val = c => { const v = typeof c.score === 'object' ? c.score?.displayValue : c.score; const n = parseInt(v, 10); return Number.isNaN(n) ? null : n; };
      const done = !!comp.status?.type?.completed;
      return { eid: raw.id, ko: raw.date, home: me.homeAway === 'home', oppId: String(opp.team?.id || ''),
               oppName: opp.team?.displayName || '?', oppLogo: clubLogo(lg, String(opp.team?.id || ''), opp.team?.logos?.[0]?.href || opp.team?.logo || ''),
               done, us: done ? val(me) : null, them: done ? val(opp) : null, ch: [] };
    }).filter(Boolean);
  } catch (e) {
    return [];
  }
}

function outcome(g) {
  if (!g.done || g.us == null) return '';
  return g.us > g.them ? 'w' : g.us < g.them ? 'l' : 'd';
}
const OUTCOME_FR = { w: 'V', l: 'D', d: 'N' };

function standingOf(lg, id) {
  for (const g of cat.tables[lg]?.groups || []) {
    const row = g.entries.find(r => r.team_id === id);
    if (row) return { ...row, group: g.name, size: g.entries.length };
  }
  return null;
}

function renderTeam(lg, id, games) {
  const t = team(lg, id), L = league(lg), st = standingOf(lg, id);
  const now = Date.now();
  const past = games.filter(g => g.done).sort((a, b) => b.ko.localeCompare(a.ko));
  const next = games.filter(g => !g.done && new Date(g.ko).getTime() > now - 3 * 3600e3).sort((a, b) => a.ko.localeCompare(b.ko));
  const followed = isFavTeam(lg, id);
  const ordinal = n => n === 1 ? '1er' : `${n}e`;
  const form = past.slice(0, 5).map(outcome).filter(Boolean).reverse();
  const meta = [L.label, st?.rank ? `${ordinal(st.rank)} sur ${st.size}` : '', st?.record ? recordHtml(st.record) : ''].filter(Boolean);
  const first = next[0];
  const firstEvent = first && cat.events.find(e => e.lg === lg && String(e.eid) === String(first.eid));
  const nextCard = first ? `<section class="next-card box${fieldOf(lg)}">
      <div class="nc-top"><span>${first.live ? 'EN DIRECT' : 'Prochain match'}</span><span>${cap(shortDate(first.ko))} · ${hhmm(first.ko)}</span></div>
      <div class="nc-row">
        <div class="nc-team">${t.l ? pic(t.l, 'alt=""') : '<span class="noimg"></span>'}<b>${esc(shortName(t.n))}</b></div>
        <div class="nc-mid">${first.home ? 'vs' : '@'}${(first.ch || []).slice(0, 2).map(c => chTag(c)).join('')}</div>
        <div class="nc-team" data-team="${esc(first.oppId)}" data-league="${lg}" role="button" tabindex="0">${first.oppLogo ? pic(first.oppLogo, 'alt=""') : '<span class="noimg"></span>'}<b>${esc(shortName(first.oppName))}</b></div>
      </div>
      ${firstEvent && !first.live ? `<button class="nc-cal" type="button" data-cal="${lg}:${esc(first.eid)}">${CAL_ICON}Ajouter à mon agenda</button>` : ''}
    </section>` : '';
  const upcoming = g => `<div class="fx">
      <span class="fx-date">${cap(shortDate(g.ko))}</span>
      ${g.oppLogo ? pic(g.oppLogo) : '<span class="noimg"></span>'}
      <span class="fx-opp">${g.home ? '' : '<small>à</small> '}${esc(shortName(g.oppName))}</span>
      <span class="fx-time">${g.live ? '<span class="live">LIVE</span>' : hhmm(g.ko)}</span>
    </div>`;
  const result = g => { const o = outcome(g); return `<div class="fx">
      <span class="fx-badge ${o}">${OUTCOME_FR[o] || ''}</span>
      <span class="fx-opp">${g.home ? '' : '<small>à</small> '}${esc(shortName(g.oppName))}</span>
      <span class="fx-date">${shortDate(g.ko)}</span>
      <span class="fx-time">${g.us}-${g.them}</span>
    </div>`; };
  return `
    <div class="team-hero2 box${fieldOf(lg)}">
      ${t.l ? pic(t.l, 'alt=""') : '<span class="noimg"></span>'}
      <h2 id="team-name">${esc(t.n)}</h2>
      <div class="meta"><span class="rec-cell">${meta.join(' · ')}</span></div>
      ${form.length ? `<div class="form sm">${form.map(o => `<span class="${o}">${OUTCOME_FR[o]}</span>`).join('')}</div>` : ''}
    </div>
    ${nextCard}
    <div class="section-title">À venir</div>
    <div class="card fx-list">${next.slice(first ? 1 : 0, 6).map(upcoming).join('') || '<p class="empty small">Pas d\'autre match programmé pour l\'instant.</p>'}</div>
    <div class="section-title">Derniers résultats</div>
    <div class="card fx-list">${past.slice(0, 5).map(result).join('') || '<p class="empty small">Pas encore de résultat.</p>'}</div>${fullTable(lg, id)}`;
}

// Classement complet de la compétition, l'équipe surlignée
function fullTable(lg, id) {
  const table = cat.tables[lg];
  if (!table) return '';
  const points = ['soccer', 'rugby'].includes(league(lg).sport);
  return `<div class="section-title">Classement · ${esc(league(lg).label)}</div>` + table.groups.filter(g => table.groups.length === 1 || g.entries.some(r => r.team_id === id)).map(g => `
    <div class="table-card"><table class="table">${table.groups.length > 1 ? `<caption>${esc(g.name)}</caption>` : ''}
      <thead><tr><th>#</th><th>Équipe</th><th>Bilan</th>${points ? '<th>Pts</th>' : ''}</tr></thead>
      <tbody>${g.entries.map(r => `<tr class="${r.team_id === id ? 'self' : isFavTeam(lg, r.team_id) ? 'fav' : ''}" data-team="${esc(r.team_id)}" data-league="${lg}">
        <td>${r.rank ?? '–'}</td><td class="team-cell"><span class="tc">${r.logo ? pic(r.logo) : ''}<span>${esc(r.team)}</span></span></td>
        <td class="rec-cell">${recordHtml(r.record)}</td>${points ? `<td class="pts">${esc(r.points ?? '')}</td>` : ''}</tr>`).join('')}</tbody></table></div>`).join('');
}

// Étoile « Ajouter à mes favoris » de la fiche équipe
function refreshTeamStar(lg, id, animate) {
  const b = $('#team-fav'), on = isFavTeam(lg, id);
  b.dataset.league = lg; b.dataset.team = id;
  b.setAttribute('aria-pressed', on);
  b.querySelector('span').textContent = on ? 'Dans mes favoris' : 'Ajouter à mes favoris';
  if (animate && on) { b.classList.remove('burst'); void b.offsetWidth; b.classList.add('burst'); }
}

// ---------------------------------------------------------------- fiche de rencontre
// Tout de suite ce que dit le catalogue, puis le résumé ESPN : lieu, arbitre, affluence, buteurs,
// meilleurs joueurs, compositions. Pour un sport individuel : l'épreuve et le reste du programme.
const row = (k, v) => v ? `<div class="mi-row"><span>${k}</span><b>${v}</b></div>` : '';
// En-tête de la fiche de match (inspiré de The Athletic) : une ligne par équipe, gros score à droite,
// l'état du match dans une colonne à part
function matchHead(e, data) {
  const L = league(e.lg), state = liveState(e);
  const [top, bot] = US_SPORTS.has(L.sport) ? ['a', 'h'] : ['h', 'a'];
  const done = e.st === 'c' && e.hs != null, live = e.st === 'i' || state === 'live';
  const hasScore = e.hs != null && (done || e.st === 'i');
  const sc = k => (k === 'h' ? e.hs : e.as);
  const row = k => {
    const t = team(e.lg, e[k].id), o = k === 'h' ? 'a' : 'h', st = standingOf(e.lg, e[k].id);
    const lose = done && sc(k) < sc(o), win = done && sc(k) > sc(o);
    const sub = st?.rank ? `${st.rank === 1 ? '1er' : st.rank + 'e'} · ${esc(L.label)}` : recordHtml(e[k].r);
    const nick = US_SPORTS.has(L.sport) && t.n.split(' ').length > 1 ? (/(Trail Blazers|Red Sox|White Sox|Blue Jays|Maple Leafs|Golden Knights|Red Wings|Blue Jackets)$/.exec(t.n)?.[1] || t.n.split(' ').pop()) : shortName(t.n);
    return `<div class="ms-row${lose ? ' lose' : ''}" data-team="${esc(e[k].id)}" data-league="${e.lg}" role="button" tabindex="0">
      ${teamLogo(e.lg, e[k].id)}<div class="ms-name"><b>${esc(nick)}</b><small>${sub}</small></div>
      ${hasScore ? `<span class="ms-score">${sc(k)}${win ? '<i class="ms-win" aria-label="vainqueur"></i>' : ''}</span>` : ''}</div>`;
  };
  const status = live ? `<span class="live">EN DIRECT</span>${liveLabel(e) ? `<span class="ms-det">${esc(liveLabel(e))}</span>` : ''}`
    : done ? `<b>Terminé</b><span class="ms-det">${esc(cap(SHORT_DAYS[new Date(e.ko).getDay()]))} ${new Date(e.ko).getDate()}/${pad(new Date(e.ko).getMonth() + 1)}</span>`
    : `<b>${hhmm(e.ko)}</b><span class="ms-det">${esc(cap(dayLabel(e.day)))}</span>${endTime(e) ? `<span class="ms-det">fin vers ${endTime(e)}</span>` : ''}`;
  return `<section class="hero ms">
    <div class="ms-top">${lgTile(e.lg)}<span>${esc(L.label)}${e.rd ? ` · ${esc(e.rd)}` : ''}</span></div>
    <div class="ms-grid"><div class="ms-teams">${row(top)}${row(bot)}</div><div class="ms-status">${status}</div></div>
    ${e.ch.length ? `<div class="hero-ch">${e.ch.map(chTag).join('')}</div>` : ''}
    ${state === 'upcoming' ? `<div class="hero-actions"><button type="button" data-cal="${e.lg}:${esc(e.eid)}">${CAL_ICON}Ajouter à l'agenda</button></div>` : ''}
  </section>`;
}
function matchInfo(e, data, noForm) {
  const gi = data?.gameInfo || {};
  const venue = gi.venue?.fullName ? gi.venue.fullName + (gi.venue.address?.city ? `, ${gi.venue.address.city}` : '') : e.v;
  const ref = (gi.officials || []).find(o => /referee|arbitre/i.test(o.position?.displayName || o.position?.name || '')) || (gi.officials || [])[0];
  const att = gi.attendance ? Number(gi.attendance).toLocaleString('fr-FR') + ' spectateurs' : '';
  const info = row('Lieu', esc(venue || '')) + row('Coup d\'envoi', `${esc(cap(dayLabel(e.day)))} à ${hhmm(e.ko)}`) + row('Arbitre', esc(ref?.displayName || ''))
    + row('Affluence', att) + row('Diffusion', esc(e.ch.join(', ')));
  const form = k => { const f = formOf(e.lg, e[k].id), st = standingOf(e.lg, e[k].id), t = team(e.lg, e[k].id);
    return `<div class="mi-form">${teamLogo(e.lg, e[k].id)}<span>${esc(shortName(t.n))}${st?.rank ? `<small>${st.rank === 1 ? '1er' : st.rank + 'e'} sur ${st.size}</small>` : ''}</span>
      ${f.length ? `<span class="form sm">${f.map(o => `<span class="${o}">${OUTCOME_FR[o]}</span>`).join('')}</span>` : ''}</div>`; };
  return `<div class="section-title">Infos</div><div class="card mi-card">${info}</div>`
    + (noForm ? '' : `<div class="section-title">Forme et classement</div><div class="card mi-card">${form('h')}${form('a')}</div>`);
}
// Stats d'équipe affichées, par sport : [libellé ESPN, libellé français, en %]
const MATCH_STATS = {
  soccer: [['Possession', 'Possession', 1], ['SHOTS', 'Tirs'], ['ON GOAL', 'Tirs cadrés'], ['Corner Kicks', 'Corners'], ['Pass Completion %', 'Passes réussies', 1],
    ['Fouls', 'Fautes'], ['Yellow Cards', 'Cartons jaunes'], ['Offsides', 'Hors-jeu']],
  basketball: [['Field Goal %', 'Adresse aux tirs', 1], ['Three Point %', 'À 3 points', 1], ['Free Throw %', 'Lancers francs', 1], ['Rebounds', 'Rebonds'],
    ['Assists', 'Passes décisives'], ['Steals', 'Interceptions'], ['Blocks', 'Contres'], ['Total Turnovers', 'Balles perdues']],
  hockey: [['Shots', 'Tirs'], ['Power Play Goals', 'Buts en supériorité'], ['Faceoff Win Percentage', 'Mises en jeu gagnées', 1], ['Hits', 'Mises en échec'], ['Blocked Shots', 'Tirs bloqués'], ['Penalty Minutes', 'Minutes de pénalité']],
  football: [['Total Yards', 'Yards gagnés'], ['Passing', 'Yards à la passe'], ['Rushing', 'Yards à la course'], ['1st Downs', 'Premiers essais'], ['Turnovers', 'Ballons perdus'], ['Possession', 'Possession']],
};
const BODY_FR = { knee: 'genou', ankle: 'cheville', hamstring: 'ischio-jambiers', back: 'dos', hip: 'hanche', foot: 'pied', shoulder: 'épaule',
  calf: 'mollet', groin: 'aine', wrist: 'poignet', hand: 'main', illness: 'malade', concussion: 'commotion', achilles: "tendon d'Achille", elbow: 'coude',
  thigh: 'cuisse', quadriceps: 'quadriceps', rest: 'repos', personal: 'raisons personnelles', thumb: 'pouce', finger: 'doigt', toe: 'orteil', neck: 'cou',
  abdomen: 'abdominaux', oblique: 'oblique', leg: 'jambe', shin: 'tibia', heel: 'talon', head: 'tête', face: 'visage', eye: 'œil', chest: 'poitrine',
  ribs: 'côtes', rib: 'côtes', 'lower back': 'bas du dos', 'not injury related': 'hors blessure', suspension: 'suspension', undisclosed: 'non précisé' };
const INJURY_FR = { out: 'Absent', 'day-to-day': 'Incertain', questionable: 'Incertain', doubtful: 'Douteux', probable: 'Probable', suspension: 'Suspendu' };

// Couleurs des deux équipes (ESPN, sinon le catalogue) ; si elles se ressemblent ou disparaissent sur le fond, la couleur secondaire
function teamColors(ta, tb, e, lk) {
  const hex = c => (c && /^[0-9a-f]{6}$/i.test(c) ? c : null);
  const lum = c => { const n = parseInt(c, 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
  const dist = (x, y) => { const a = parseInt(x, 16), b = parseInt(y, 16); return Math.abs((a >> 16) - (b >> 16)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255)); };
  const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && DARK_MQ.matches);
  const visible = c => c && (dark ? lum(c) > 0.18 : lum(c) < 0.85);
  const pick = (t, cat) => [hex(t?.color), hex(t?.alternateColor), hex(cat)].filter(Boolean);
  const A = pick(ta, lk === 'away' ? e.a.c : e.h.c), B = pick(tb, lk === 'away' ? e.h.c : e.a.c);
  const a = A.find(visible) || 'c3a6e6';
  const b = B.find(c => visible(c) && dist(c, a) > 120) || B.find(visible) || '8a8a92';
  return [`#${a}`, `#${b}`];
}

// Score par période, stats comparées, forme, série de la saison, absents (ce qu'ESPN fournit pour le match)
function matchExtras(e, data) {
  const L = league(e.lg), sport = L.sport;
  const [lk, rk] = US_SPORTS.has(sport) ? ['away', 'home'] : ['home', 'away'];
  const nameOf = t => esc(shortName(t?.displayName || t?.name || ''));
  const out = {};
  // Score par période
  const comps = data.header?.competitions?.[0]?.competitors || [];
  const ls = side => (comps.find(c => c.homeAway === side)?.linescores || []).map(l => l.displayValue ?? l.value);
  if (['basketball', 'football', 'hockey', 'soccer'].includes(sport) && ls(lk).length && ls(lk).length === ls(rk).length) {
    const n = ls(lk).length;
    const per = i => sport === 'soccer' ? (i < 2 ? `${i + 1}re` : i < 4 ? `Prol. ${i - 1}` : 'TAB') : sport === 'hockey' ? (i < 3 ? `P${i + 1}` : i === 3 ? 'Prol.' : 'TAB') : (i < 4 ? `Q${i + 1}` : `Prol.${i > 4 ? ' ' + (i - 3) : ''}`);
    const row = side => `<tr><th>${nameOf(comps.find(c => c.homeAway === side)?.team)}</th>${ls(side).map(v => `<td>${esc(v)}</td>`).join('')}</tr>`;
    out.periods = `<div class="section-title">Score par ${sport === 'soccer' ? 'mi-temps' : sport === 'hockey' ? 'période' : 'quart-temps'}</div>
      <div class="card mi-card"><table class="mi-lines"><thead><tr><th></th>${Array.from({ length: n }, (_, i) => `<th>${per(i)}</th>`).join('')}</tr></thead><tbody>${row(lk)}${row(rk)}</tbody></table></div>`;
  }
  // Stats d'équipe, côte à côte, barres aux couleurs des deux équipes
  const teams = data.boxscore?.teams || [];
  const T = side => teams.find(t => t.homeAway === side);
  if (T(lk) && T(rk) && MATCH_STATS[sport]) {
    const val = (t, label) => (t.statistics || []).find(x => x.label === label || x.name === label)?.displayValue;
    const [ca, cb] = teamColors(T(lk).team, T(rk).team, e, lk);
    const rows = MATCH_STATS[sport].map(([label, fr, pct]) => {
      const a = val(T(lk), label), b = val(T(rk), label);
      if (a == null || b == null) return '';
      const na = parseFloat(a) || 0, nb = parseFloat(b) || 0;
      const low = /Turnovers|Fouls|Yellow|Penalty Minutes/i.test(label);  // moins, c'est mieux
      const best = na === nb ? 0 : (na > nb) !== low ? 1 : 2;
      return `<div class="mi-stat"><span class="${best === 1 ? 'best' : ''}">${esc(a)}${pct ? ' %' : ''}</span><small>${fr}</small><span class="${best === 2 ? 'best' : ''}">${esc(b)}${pct ? ' %' : ''}</span>
        <div class="mi-bar2"><i style="flex:${na || (nb ? 0 : 1)};background:${ca}"></i><i style="flex:${nb || (na ? 0 : 1)};background:${cb}"></i></div></div>`;
    }).filter(Boolean);
    if (rows.length) out.stats = `<div class="section-title">Stats du match</div><div class="card mi-card"><div class="mi-stat-head"><b><i style="background:${ca}"></i>${nameOf(T(lk).team)}</b><b>${nameOf(T(rk).team)}<i style="background:${cb}"></i></b></div>${rows.join('')}</div>`;
  }
  // Forme : les 5 derniers matchs de chaque équipe
  const form = (data.lastFiveGames || []).filter(f => (f.events || []).length);
  if (form.length) out.form = `<div class="section-title">Forme</div><div class="card mi-card">${form.map(f => `<div class="mi-form"><b>${nameOf(f.team)}</b><span>${f.events.slice(0, 5).map(g => {
    const r = g.gameResult === 'W' ? ['V', 'w'] : g.gameResult === 'L' ? ['D', 'l'] : ['N', 'd'];
    return `<i class="${r[1]}" title="${esc(`${g.atVs === '@' ? 'à' : 'contre'} ${g.opponent?.displayName || ''} ${g.score || ''}`)}">${r[0]}</i>`;
  }).join('')}</span></div>`).join('')}</div>`;
  // Série de la saison (NBA, NHL…)
  const ser = (data.seasonseries || [])[0];
  if (ser?.summary) {
    const m = /^(\w+) leads? series (\d+-\d+)/i.exec(ser.summary), t = /series tied (\d+-\d+)/i.exec(ser.summary), w = /^(\w+) wins? series (\d+-\d+)/i.exec(ser.summary);
    const txt = m ? `${m[1]} mène ${m[2]}` : t ? `Égalité ${t[1]}` : w ? `${w[1]} gagne ${w[2]}` : ser.summary;
    out.series = `<div class="section-title">Confrontations cette saison</div><div class="card mi-card"><p class="mi-p">${esc(txt)}${ser.totalCompetitions ? ` · ${ser.totalCompetitions} match${ser.totalCompetitions > 1 ? 's' : ''} prévus` : ''}</p></div>`;
  }
  // Absents et incertains
  const inj = (data.injuries || []).filter(t => (t.injuries || []).length);
  if (inj.length) out.injuries = `<div class="section-title">Absents et incertains</div><div class="card mi-card">${inj.map(t => `<div class="mi-inj"><b>${nameOf(t.team)}</b>${t.injuries.slice(0, 8).map(i => {
    const st = INJURY_FR[String(i.status || i.type?.description || '').toLowerCase()] || i.status || '';
    return `<span>${esc(i.athlete?.displayName || '')}<small>${esc(st)}${i.details?.type ? ` · ${esc(BODY_FR[String(i.details.type).toLowerCase()] || i.details.type)}` : ''}</small></span>`;
  }).join('')}</div>`).join('')}</div>`;
  return out;
}

// ---- Compositions sur le terrain (foot : d'après la formation ; rugby : d'après les numéros), une équipe à la fois
const lastName = n => { const parts = String(n || '').trim().split(/\s+/); return parts.length > 1 ? parts.slice(1).join(' ') : parts[0] || ''; };
// Profondeur d'un poste de foot (0 = gardien … 4 = attaquant) et côté (-1 gauche, 1 droite)
function soccerDepth(pos) {
  const p = String(pos || '').toUpperCase().replace(/-[LR]$/, '');
  if (p === 'G' || p === 'GK') return 0;
  if (/^(CD|CB|D|SW|LB|RB|LCB|RCB)$/.test(p)) return 1;
  if (/WB$/.test(p)) return 1.5;
  if (/^(DM|CDM|LDM|RDM)$/.test(p)) return 2;
  if (/^(CM|LM|RM|M|LCM|RCM)$/.test(p)) return 2.5;
  if (/AM$/.test(p)) return 3;
  if (/^(LW|RW|W)$/.test(p)) return 3.5;
  return 4;  // F, CF, ST, S…
}
function soccerSide(pos) {
  const p = String(pos || '').toUpperCase();
  if (/^L(M|B|W|WB|F)$/.test(p)) return -2;   // couloir gauche
  if (/^R(M|B|W|WB|F)$/.test(p)) return 2;    // couloir droit
  if (/-L$/.test(p) || /^L/.test(p)) return -1;
  if (/-R$/.test(p) || /^R/.test(p)) return 1;
  return 0;
}
function playerDot(p, x, y, stat) {
  const a = p.athlete || p, img = headshot(a);
  return `<div class="pl" style="left:${x}%;top:${y}%" data-pname="${esc(a.displayName || '')}"${a.id ? ` data-athlete="${esc(a.id)}"` : ''}>
    <span class="pl-face">${img ? `<img class="ph" src="${esc(img)}" alt="" loading="lazy">` : `<span class="ph none">${esc(p.jersey || a.jersey || '')}</span>`}
      ${img || p.jersey ? `<em class="pl-num">${esc(p.jersey || a.jersey || '')}</em>` : ''}${p.subbedOut ? '<em class="out">⇣</em>' : ''}</span>
    <span class="pl-nm">${esc(lastName(a.displayName))}</span>${stat ? `<small>${esc(stat)}</small>` : ''}</div>`;
}
function soccerPitch(r) {
  const xi = (r.roster || []).filter(p => p.starter);
  if (xi.length !== 11) return '';
  const lines = String(r.formation || '').split('-').map(Number).filter(n => n > 0);
  const gk = xi.find(p => soccerDepth(p.position?.abbreviation) === 0) || xi[0];
  const rest = xi.filter(p => p !== gk).sort((a, b) => soccerDepth(a.position?.abbreviation) - soccerDepth(b.position?.abbreviation)
    || (Math.abs(soccerSide(b.position?.abbreviation)) - Math.abs(soccerSide(a.position?.abbreviation))) || (+a.formationPlace - +b.formationPlace));
  const rows = [];
  if (lines.reduce((a, b) => a + b, 0) === 10) { let i = 0; lines.forEach(n => { rows.push(rest.slice(i, i + n)); i += n; }); }
  else [1, 1.5, 2, 2.5, 3, 3.5, 4].forEach(d => { const g = rest.filter(p => soccerDepth(p.position?.abbreviation) === d); if (g.length) rows.push(g); });
  let html = playerDot(gk, 50, 91);
  rows.forEach((row, ri) => {
    const y = 76 - ri * (66 / Math.max(1, rows.length - 1 || 1));
    // gauche → droite : côté, puis ordre de la formation
    row.sort((a, b) => soccerSide(a.position?.abbreviation) - soccerSide(b.position?.abbreviation) || (+b.formationPlace - +a.formationPlace));
    row.forEach((p, i) => html += playerDot(p, (100 * (i + 1)) / (row.length + 1), rows.length === 1 ? 45 : y));
  });
  return html;
}
// Rugby : 1-3 première ligne, 4-5 deuxième, 6-8 troisième, 9-10 charnière, 11-14 lignes arrières, 15 arrière
const RUGBY_SPOTS = { 1: [22, 10], 2: [50, 10], 3: [78, 10], 4: [36, 22], 5: [64, 22], 6: [18, 33], 8: [50, 36], 7: [82, 33],
  9: [40, 50], 10: [62, 58], 12: [42, 70], 13: [64, 72], 11: [12, 74], 14: [88, 74], 15: [50, 88] };
function rugbyPitch(r) {
  const xi = (r.roster || []).filter(p => RUGBY_SPOTS[+p.jersey]);
  if (xi.length < 13) return '';
  return xi.map(p => { const [x, y] = RUGBY_SPOTS[+p.jersey]; return playerDot(p, x, y); }).join('');
}
// Basket : le cinq de départ sur un demi-terrain (poste ESPN : G, F ou C), points marqués sous le nom
const COURT_SPOTS = { PG: [50, 24], SG: [84, 42], SF: [16, 42], PF: [72, 66], C: [30, 72] };
const COURT_PREF = { C: ['C', 'PF', 'SF', 'SG', 'PG'], F: ['SF', 'PF', 'SG', 'C', 'PG'], G: ['PG', 'SG', 'SF', 'PF', 'C'] };
function basketLineups(e, data) {
  const box = data.boxscore?.players || [];
  if (box.length !== 2) return '';
  const comps = data.header?.competitions?.[0]?.competitors || [];
  const sideOf = t => comps.find(c => String(c.team?.id) === String(t.team?.id))?.homeAway;
  const teams = [...box].sort((a, b) => (sideOf(a) === 'away' ? -1 : 1) - (sideOf(b) === 'away' ? -1 : 1));  // à l'américaine : visiteurs d'abord
  const panels = teams.map(t => {
    const st = t.statistics?.[0] || {};
    const names = st.names || st.labels || [];
    const iPts = names.indexOf('PTS'), iMin = names.indexOf('MIN');
    const ath = st.athletes || [];
    const five = ath.filter(a => a.starter);
    if (five.length !== 5) return null;
    // Attribution des places : pivots, puis ailiers, puis arrières, chacun à sa place préférée encore libre
    const taken = new Set(), spot = new Map();
    ['C', 'F', 'G'].forEach(role => five.filter(a => (a.athlete?.position?.abbreviation || 'G').replace(/[^GFC]/g, '').slice(-1) === role || (!/[GFC]/.test(a.athlete?.position?.abbreviation || '') && role === 'G'))
      .forEach(a => { const k = COURT_PREF[role].find(x => !taken.has(x)); taken.add(k); spot.set(a, k); }));
    five.forEach(a => { if (!spot.has(a)) { const k = Object.keys(COURT_SPOTS).find(x => !taken.has(x)); taken.add(k); spot.set(a, k); } });
    const pts = a => (iPts >= 0 && a.stats?.[iPts] && a.stats[iPts] !== '--') ? `${a.stats[iPts]} pts` : '';
    const dots = five.map(a => { const [x, y] = COURT_SPOTS[spot.get(a)]; return playerDot({ ...a.athlete, jersey: a.athlete?.jersey }, x, y, pts(a)); }).join('');
    const bench = ath.filter(a => !a.starter && !a.didNotPlay && iMin >= 0 && parseInt(a.stats?.[iMin], 10) > 0)
      .map(a => `<span>${esc(a.athlete?.jersey || '')} ${esc(a.athlete?.displayName || '')}${pts(a) ? ` · ${pts(a)}` : ''}</span>`).join('');
    return { name: shortName(t.team?.displayName || ''), dots, bench };
  });
  if (panels.some(p => !p)) return '';
  // Demi-terrain NBA à l'échelle (1 unité = 6 pouces : 100 × 94 pour 50 × 47 pieds), panier en bas
  const court = `<svg class="court-lines" viewBox="0 0 100 94" aria-hidden="true">
    <rect x="1" y="1" width="98" height="92" fill="none"/>
    <rect x="34" y="56" width="32" height="38" class="paint"/>
    <circle cx="50" cy="56" r="12" fill="none"/>
    <path d="M6 94 V66 A47.5 47.5 0 0 1 94 66 V94" fill="none"/>
    <path d="M42 83.5 A8 8 0 0 1 58 83.5" fill="none"/>
    <line x1="44" y1="88" x2="56" y2="88"/><circle cx="50" cy="85.5" r="1.6" fill="none"/>
    <path d="M38 1 A12 12 0 0 0 62 1" fill="none"/></svg>`;
  return `<div class="section-title">Cinq de départ</div>
    <div class="xi-toggle" role="tablist">${panels.map((p, i) => `<button type="button" class="${i ? '' : 'on'}" data-xi="${i}">${esc(p.name)}</button>`).join('')}</div>
    ${panels.map((p, i) => `<div class="xi-wrap" data-xi-panel="${i}"${i ? ' hidden' : ''}><div class="pitch basketball">${court}${p.dots}</div>
      ${p.bench ? `<div class="card mi-card mi-bench"><small>Entrés en jeu</small>${p.bench}</div>` : ''}</div>`).join('')}`;
}

function lineupsHtml(e, data) {
  const sport = league(e.lg).sport;
  if (sport === 'basketball') return basketLineups(e, data);
  const rosters = (data.rosters || []).filter(r => (r.roster || []).length);
  if (rosters.length !== 2) return '';
  const [lk, rk] = US_SPORTS.has(sport) ? ['away', 'home'] : ['home', 'away'];
  rosters.sort((a, b) => (a.homeAway === lk ? -1 : 1) - (b.homeAway === lk ? -1 : 1));
  const pitches = rosters.map(r => (sport === 'rugby' ? rugbyPitch(r) : sport === 'soccer' ? soccerPitch(r) : ''));
  if (pitches.some(x => !x)) {
    // Pas de placement possible : liste des titulaires, comme avant
    const list = rosters.filter(r => r.roster.some(p => p.starter));
    return list.length === 2 ? `<div class="section-title">Compositions</div><div class="card mi-card mi-xi">${list.map(r => `<div><b>${esc(shortName(r.team?.displayName || ''))}</b>${(r.formation ? `<small>${esc(r.formation)}</small>` : '')}
      ${r.roster.filter(p => p.starter).map(p => `<span>${esc(p.jersey || '')} ${esc(p.athlete?.displayName || '')}</span>`).join('')}</div>`).join('')}</div>` : '';
  }
  const bench = r => (r.roster || []).filter(p => (sport === 'rugby' ? +p.jersey > 15 : !p.starter))
    .filter(p => sport === 'rugby' || p.subbedIn).map(p => `<span>${esc(p.jersey || '')} ${esc(p.athlete?.displayName || '')}</span>`).join('');
  return `<div class="section-title">Compositions</div>
    <div class="xi-toggle" role="tablist">${rosters.map((r, i) => `<button type="button" class="${i ? '' : 'on'}" data-xi="${i}">${esc(shortName(r.team?.displayName || ''))}${r.formation ? `<small>${esc(r.formation)}</small>` : ''}</button>`).join('')}</div>
    ${rosters.map((r, i) => `<div class="xi-wrap" data-xi-panel="${i}"${i ? ' hidden' : ''}>
      <div class="pitch ${sport}">${pitches[i]}</div>
      ${bench(r) ? `<div class="card mi-card mi-bench"><small>${sport === 'rugby' ? 'Remplaçants' : 'Entrés en jeu'}</small>${bench(r)}</div>` : ''}
    </div>`).join('')}`;
}

// ---- Feuille de match par joueur (photos ESPN quand elles existent) ; toucher un joueur ouvre sa fiche
const BOX_COLS = {
  basketball: ['MIN', 'PTS', 'REB', 'AST', 'FG', '3PT', 'STL', 'BLK', 'TO', '+/-'],
  hockey: ['G', 'A', 'S', '+/-', 'TOI', 'SV', 'SA', 'SV%'],
};
const BOX_FR = { MIN: 'Min', PTS: 'Pts', REB: 'Reb', AST: 'Pd', FG: 'Tirs', '3PT': '3 pts', STL: 'Int', BLK: 'Ctr', TO: 'BP', '+/-': '+/-',
  GP: 'MJ', 'FG%': '% tirs', '3P%': '% 3 pts', 'FT%': '% LF', PF: 'Fautes', GS: 'Tit.', APP: 'Matchs', SH: 'Tirs', ST: 'Cadrés', YC: 'CJ', RC: 'CR',
  G: 'B', A: 'Pd', S: 'Tirs', TOI: 'Temps', SV: 'Arr', SA: 'Tirs reçus', 'SV%': '% arr' };
const SOCCER_COLS = [['totalGoals', 'B'], ['goalAssists', 'Pd'], ['totalShots', 'Tirs'], ['shotsOnTarget', 'Cadrés'], ['saves', 'Arr'], ['foulsCommitted', 'Fautes'], ['yellowCards', 'CJ'], ['redCards', 'CR']];
const LEAD_FR = { Points: 'Points', Assists: 'Passes décisives', Rebounds: 'Rebonds', Steals: 'Interceptions', Blocks: 'Contres', 'Passing Yards': 'Yards à la passe',
  'Rushing Yards': 'Yards à la course', 'Receiving Yards': 'Yards en réception', Goals: 'Buts', 'Shots on Target': 'Tirs cadrés', Saves: 'Arrêts', 'Points Per Game': 'Points par match',
  'Rebounds Per Game': 'Rebonds par match', 'Assists Per Game': 'Passes déc. par match', 'Steals Per Game': 'Interceptions par match', 'Blocks Per Game': 'Contres par match',
  'Field Goal Percentage': 'Adresse aux tirs', Rating: 'Évaluation', Sacks: 'Sacks', Tackles: 'Plaquages', Interceptions: 'Interceptions', 'Plus/Minus': '+/-', 'Time On Ice': 'Temps de jeu' };
const leadFr = n => LEAD_FR[n] || n;
// Unités et postes à la française
const cm = a => (a?.height ? `${Math.round(a.height * 2.54)} cm` : '');
const kg = a => (a?.weight ? `${Math.round(a.weight * 0.4536)} kg` : '');
const POS_FR = {
  basketball: { Guard: 'Arrière', 'Point Guard': 'Meneur', 'Shooting Guard': 'Arrière', Forward: 'Ailier', 'Small Forward': 'Ailier', 'Power Forward': 'Ailier fort', Center: 'Pivot', 'Guard-Forward': 'Arrière-ailier', 'Forward-Center': 'Ailier-pivot' },
  soccer: { Goalkeeper: 'Gardien', Defender: 'Défenseur', Midfielder: 'Milieu', Forward: 'Attaquant' },
  hockey: { Goalie: 'Gardien', Defenseman: 'Défenseur', Defense: 'Défenseur', Center: 'Centre', 'Left Wing': 'Ailier gauche', 'Right Wing': 'Ailier droit', Forward: 'Attaquant' },
  football: { Quarterback: 'Quarterback', 'Running Back': 'Running back', 'Wide Receiver': 'Receveur', 'Tight End': 'Tight end', Linebacker: 'Linebacker', Cornerback: 'Cornerback', Safety: 'Safety', Kicker: 'Kicker' },
};
const posFr = (lg, p) => POS_FR[league(lg)?.sport]?.[p?.displayName || p?.name] || p?.displayName || '';
const headshot = a => a?.headshot?.href || a?.headshot || '';
const athletePic = (a, size = 'sm') => { const h = headshot(a); return h ? `<img class="ph ${size}" src="${esc(h)}" alt="" loading="lazy">` : `<span class="ph ${size} none">${esc(String(a?.jersey || (a?.displayName || '?')[0]))}</span>`; };
function boxScoreHtml(e, data) {
  const sport = league(e.lg).sport;
  const [lk] = US_SPORTS.has(sport) ? ['away'] : ['home'];
  let teams = [];
  if (sport === 'soccer') {
    teams = (data.rosters || []).map(r => {
      const used = (r.roster || []).filter(p => p.starter || p.subbedIn);
      const val = (p, n) => (p.stats || []).find(x => x.name === n)?.displayValue;
      const cols = SOCCER_COLS.filter(([n]) => used.some(p => val(p, n) && val(p, n) !== '0'));
      if (!used.length || !cols.length) return null;
      return { side: r.homeAway, name: r.team?.displayName, groups: [{ title: '', cols: cols.map(c => c[1]), rows: used.map(p => ({ a: p.athlete, starter: p.starter, vals: cols.map(([n]) => val(p, n) || '0') })) }] };
    }).filter(Boolean);
  } else {
    const comps = data.header?.competitions?.[0]?.competitors || [];
    teams = (data.boxscore?.players || []).map(t => {
      const side = comps.find(c => String(c.team?.id) === String(t.team?.id))?.homeAway;
      const groups = (t.statistics || []).map(st => {
        const names = st.names || st.labels || [];
        const want = BOX_COLS[sport] ? BOX_COLS[sport].filter(c => names.includes(c)) : names.slice(0, 7);
        const idx = want.map(c => names.indexOf(c));
        const rows = (st.athletes || []).filter(x => !x.didNotPlay && (x.stats || []).length)
          .map(x => ({ a: x.athlete, starter: x.starter, vals: idx.map(i => x.stats[i] ?? '') }));
        return rows.length ? { title: sport === 'football' ? (st.text || st.name || '') : '', cols: want.map(c => BOX_FR[c] || c), rows } : null;
      }).filter(Boolean);
      return groups.length ? { side, name: t.team?.displayName, groups } : null;
    }).filter(Boolean);
  }
  if (teams.length !== 2) return '';
  teams.sort((x, y) => (x.side === lk ? -1 : 1) - (y.side === lk ? -1 : 1));
  const table = g => `${g.title ? `<div class="bx-title">${esc(g.title)}</div>` : ''}<div class="bx-scroll"><table class="bx"><thead><tr><th>Joueur</th>${g.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>
    ${g.rows.map(r => `<tr${r.starter ? ' class="st"' : ''} data-athlete="${esc(r.a?.id || '')}" data-lg="${e.lg}"><td><div class="bx-p">${athletePic(r.a)}<span>${esc(r.a?.shortName || r.a?.displayName || '')}</span></div></td>${r.vals.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  return `<div class="xi-toggle" role="tablist">${teams.map((t, i) => `<button type="button" class="${i ? '' : 'on'}" data-xi="b${i}">${esc(shortName(t.name || ''))}</button>`).join('')}</div>
    ${teams.map((t, i) => `<div data-xi-panel="b${i}"${i ? ' hidden' : ''}>${t.groups.map(table).join('')}</div>`).join('')}
    <p class="note">Titulaires en gras. Touche un joueur pour voir sa fiche.</p>`;
}

// ---- Probabilité de victoire au fil du match (NBA, NFL…)
function winProbHtml(e, data) {
  const wp = (data.winprobability || []).map(p => p.homeWinPercentage).filter(v => typeof v === 'number');
  if (wp.length < 10) return '';
  const W = 320, H = 120, n = wp.length - 1;
  const pts = wp.map((v, i) => `${(i / n * W).toFixed(1)},${(H - v * H).toFixed(1)}`).join(' ');
  const h = team(e.lg, e.h.id), a = team(e.lg, e.a.id);
  const last = wp[wp.length - 1];
  return `<div class="section-title">Probabilité de victoire</div><div class="card wp">
    <div class="wp-legend"><span><i style="background:#${esc(e.h.c || '888')}"></i>${esc(shortName(h.n))}</span><b>${Math.round((last >= 0.5 ? last : 1 - last) * 100)} % ${esc(shortName((last >= 0.5 ? h : a).n))}</b></div>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="wp-svg" aria-label="Courbe de probabilité de victoire">
      <line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" class="wp-mid"/>
      <polyline points="0,${H} ${pts} ${W},${H}" class="wp-area"/><polyline points="${pts}" class="wp-line" style="stroke:#${esc(e.h.c || '888')}"/>
    </svg>
    <div class="wp-axis"><span>Début</span><span>↑ ${esc(shortName(h.n).split(' ').pop())} · ↓ ${esc(shortName(a.n).split(' ').pop())}</span><span>Fin</span></div></div>`;
}

// ---- Fiche de match en onglets : avant le match (Avant-match, Compos), pendant et après (Résumé, Stats, Joueurs, Compos)
function matchGoals(data) {
  const goals = (data.keyEvents || []).filter(k => /goal|but|red card|carton rouge|penalty/i.test(k.type?.text || '') && !/disallowed|annul/i.test(k.type?.text || ''));
  if (!goals.length) return '';
  return `<div class="section-title">Le match</div><div class="card mi-card">${goals.map(k => {
    const who = (k.participants || []).map(p => p.athlete?.displayName).filter(Boolean);
    const kind = /red/i.test(k.type.text) ? 'Carton rouge' : /own/i.test(k.type.text) ? 'But contre son camp' : /penalty/i.test(k.type.text) ? 'But sur penalty' : 'But';
    return `<div class="mi-ev"><b>${esc(k.clock?.displayValue || '')}</b><span>${kind} · ${esc(who[0] || '')}${who[1] && kind === 'But' ? `<small> (passe de ${esc(who[1])})</small>` : ''}</span><small>${esc(shortName(k.team?.displayName || ''))}</small></div>`;
  }).join('')}</div>`;
}
function matchLeaders(data) {
  const leaders = (data.leaders || []).filter(t => t.leaders?.length);
  if (!leaders.length) return '';
  return `<div class="section-title">Meilleurs joueurs</div><div class="card mi-card">${leaders.map(t => `<div class="mi-lead"><b>${esc(shortName(t.team?.displayName || ''))}</b>${t.leaders.slice(0, 3).map(c => {
    const p = c.leaders?.[0]; return p ? `<span class="ld" data-athlete="${esc(p.athlete?.id || '')}">${athletePic(p.athlete)}<span><small>${esc(leadFr(c.displayName))}</small>${esc(p.athlete?.displayName || '')} · <b>${esc(p.displayValue)}</b></span></span>` : ''; }).join('')}</div>`).join('')}</div>`;
}
function matchDetails(e, data) {
  if (!data) return '';
  const parts = matchExtras(e, data);
  const started = e.st === 'c' || e.st === 'i' || liveState(e) !== 'upcoming';
  const box = started ? boxScoreHtml(e, data) : '';
  const xi = lineupsHtml(e, data);
  const info = matchInfo(e, data, !!parts.form);
  const tabs = started
    ? [['sum', 'Résumé', (parts.periods || '') + (parts.stats || '') + matchGoals(data) + matchLeaders(data) + (parts.form || '') + (parts.series || '') + info],
       ['box', 'Joueurs', box],
       ['xi', 'Compos', xi]]
    : [['pre', 'Avant-match', (parts.form || '') + (parts.series || '') + (parts.injuries || '') + info],
       ['xi', 'Compos', xi]];
  const shown = tabs.filter(t => t[2]);
  if (!shown.length) return '';
  return `<div class="mtabs" role="tablist">${shown.map((t, i) => `<button type="button" class="${i ? '' : 'on'}" data-mtab="${t[0]}">${t[1]}</button>`).join('')}</div>
    ${shown.map((t, i) => `<div class="mtab-panel" data-mtab-panel="${t[0]}"${i ? ' hidden' : ''}>${t[2]}</div>`).join('')}`;
}

// ---- Fiche joueur : photo, bio, stats de la saison et de carrière, derniers matchs
async function openPlayer(lg, id) {
  const L = league(lg);
  if (!L?.espn || !id) return;
  $('#player').hidden = false; document.body.classList.add('sheet-open');
  const body = $('#player-body');
  body.innerHTML = `<div class="skel-hero"></div>${skel(6)}`;
  body.scrollTop = 0;
  const [bio, ov] = await Promise.all([
    fetch(espnUrl(`${L.espn}/athletes/${id}`)).then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(espnUrl(`${L.espn}/athletes/${id}/overview`)).then(r => r.ok ? r.json() : null).catch(() => null),
  ]);
  const a = bio?.athlete || {};
  if (!a.id) { body.innerHTML = '<p class="empty">Fiche joueur indisponible.</p>'; return; }
  const facts = [posFr(lg, a.position), a.age ? `${a.age} ans` : '', cm(a), kg(a), a.birthPlace ? [a.birthPlace.city, a.birthPlace.country].filter(Boolean).join(', ') : '', a.college?.name]
    .filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('');
  const st = ov?.statistics;
  const statsTable = st?.labels?.length ? `<div class="section-title">Statistiques</div><div class="card bx-scroll"><table class="bx"><thead><tr><th></th>${st.labels.map(l => `<th>${esc(BOX_FR[l] || l)}</th>`).join('')}</tr></thead>
    <tbody>${(st.splits || []).map(sp => `<tr><td>${esc(sp.displayName === 'Regular Season' ? 'Saison' : sp.displayName === 'Career' ? 'Carrière' : sp.displayName)}</td>${(sp.stats || []).map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
  const gl = ov?.gameLog;
  const evs = gl?.events ? Object.entries(gl.events).map(([id, g]) => ({ ...g, id })).sort((x, y) => String(y.gameDate).localeCompare(String(x.gameDate))) : [];
  const glStats = gl?.statistics?.[0];
  const logs = evs.slice(0, 5).map((g, i) => {
    const line = (glStats?.events || []).find(x => String(x.eventId) === String(g.id))?.stats || glStats?.events?.[i]?.stats || [];
    const pts = glStats?.labels ? glStats.labels.map((l, j) => [l, line[j]]).filter(([l]) => ['PTS', 'REB', 'AST', 'G', 'A'].includes(l)).map(([l, v]) => `${v} ${BOX_FR[l] || l}`).join(' · ') : '';
    return `<div class="pl-log"><span>${esc(g.gameDate ? new Date(g.gameDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '')}</span><span>${g.atVs === '@' ? 'à' : 'vs'} ${esc(g.opponent?.abbreviation || g.opponent?.displayName || '')}</span><b class="${g.gameResult === 'W' ? 'w' : g.gameResult === 'L' ? 'l' : ''}">${esc(g.gameResult === 'W' ? 'V' : g.gameResult === 'L' ? 'D' : g.gameResult || '')} ${esc(g.score || '')}</b><small>${esc(pts)}</small></div>`;
  }).join('');
  let extra = null;
  if (['soccer', 'rugby'].includes(L.sport) && a.displayName) {
    extra = await fetch(`/api/photos?s=${L.sport}&full=1&n=${encodeURIComponent(a.displayName)}`).then(r => r.ok ? r.json() : {}).then(x => x[a.displayName]).catch(() => null);
    if (extra?.img && !headshot(a)) a.headshot = { href: extra.img };
  }
  const bioHtml = extra?.bio ? `<div class="section-title">Biographie</div><div class="card mi-card"><p class="pl-bio">${esc(extra.bio)}</p><p class="note">Source : TheSportsDB${/[a-z]/.test(extra.bio) && !/[éèàç]/.test(extra.bio) ? ' (en anglais)' : ''}.</p></div>` : '';
  body.innerHTML = `<section class="pl-hero box${fieldOf(lg)}">${athletePic(a, 'lg')}<div><h2 id="player-title">${esc(a.displayName || '')}</h2>
      <div class="pl-sub">${a.jersey ? `#${esc(a.jersey)} · ` : ''}${esc(a.team?.displayName || L.label)}</div><div class="pl-facts">${facts}</div></div></section>
    ${statsTable}${logs ? `<div class="section-title">Derniers matchs</div><div class="card mi-card">${logs}</div>` : ''}${bioHtml}`;
}
function closePlayer() {
  $('#player').hidden = true;
  if ($('#favs').hidden && $('#team').hidden && $('#match').hidden) document.body.classList.remove('sheet-open');
}

let matchToken = 0;
let openMatchKey = null;
async function openMatch(key) {
  openMatchKey = key;
  const [lg, eid] = key.split(':');
  const e = cat.events.find(x => x.lg === lg && String(x.eid) === eid);
  if (!e) return;
  const token = ++matchToken;
  const body = $('#match-body');
  body.innerHTML = matchHead(e) + matchInfo(e) + (league(lg).espn || lg === 'euroleague' ? skel(5) : '');
  body.scrollTop = 0;
  $('#match').classList.remove('head-hidden');
  $('#match').hidden = false; document.body.classList.add('sheet-open');
  if (lg === 'euroleague' && /_(\d+)$/.test(eid) && (e.st === 'c' || e.st === 'i' || liveState(e) !== 'upcoming')) {
    const d = await fetch(`/api/el?path=games/${/_(\d+)$/.exec(eid)[1]}/stats`).then(r => r.ok ? r.json() : null).catch(() => null);
    if (token !== matchToken || $('#match').hidden) return;
    const html = d ? elMatchDetails(e, d) : '';
    if (html) body.innerHTML = matchHead(e) + html;
    return;
  }
  if (!league(lg).espn) return;
  const data = await fetch(espnUrl(`${league(lg).espn}/summary`) + `&event=${encodeURIComponent(eid)}`).then(r => r.ok ? r.json() : null).catch(() => null);
  if (token !== matchToken || $('#match').hidden) return;
  delete body.dataset.xiPhotos;
  body.innerHTML = matchHead(e, data) + (matchDetails(e, data) || matchInfo(e, data));
}
function openSolo(i) {
  const c = (cat.cycling || [])[i];
  if (!c) return;
  const C = cat.cycling_leagues?.[c.lg] || {};
  const dates = c.start === c.end ? cap(dayLabel(c.start)) : `Du ${dayLabel(c.start)} au ${dayLabel(c.end)}`;
  // Le reste du programme : les autres épreuves du même rendez-vous (même lieu, à quelques jours près)
  const near = (cat.cycling || []).filter(x => x !== c && x.lg === c.lg && x.loc && x.loc === c.loc && Math.abs(parseDay(x.start) - parseDay(c.start)) <= 5 * 864e5)
    .sort((a, b) => (a.start + a.time).localeCompare(b.start + b.time));
  $('#match-body').innerHTML = `<section class="hero${fieldOf(c.lg)}">
      <div class="hero-top"><span>${esc(C.label || '')}</span><span>${lgTile(c.lg)}</span></div>
      <h2 class="mi-title" id="match-title">${esc(c.name)}</h2>
      <p class="mi-sub">${esc(dates)}${c.time ? ` · ${esc(c.time)}` : ''}</p>
      ${(c.ch || []).length ? `<div class="hero-ch">${c.ch.map(chTag).join('')}</div>` : ''}
    </section>
    <div class="section-title">Infos</div><div class="card mi-card">${row('Lieu', esc(c.loc || ''))}${row('Départ', c.time ? esc(c.time) : 'Horaire pas encore publié')}${row('Détails', esc(c.details || ''))}${row('Diffusion', esc((c.ch || []).join(', ')))}</div>
    ${near.length ? `<div class="section-title">Au programme</div><div class="card mi-card">${near.map(x => `<div class="mi-ev"><b>${esc(cap(SHORT_DAYS[parseDay(x.start).getDay()]))} ${parseDay(x.start).getDate()}</b><span>${esc(x.name)}</span><small>${esc(x.time || 'heure à venir')}</small></div>`).join('')}</div>` : ''}`;
  $('#match-body').scrollTop = 0;
  $('#match').hidden = false; document.body.classList.add('sheet-open');
}
function closeMatch() {
  $('#match').hidden = true;
  if ($('#favs').hidden && $('#team').hidden) document.body.classList.remove('sheet-open');
}

let teamToken = 0;
async function openTeam(lg, id) {
  if (!league(lg) || !id) return;
  const token = ++teamToken;
  $('#team').hidden = false;
  document.body.classList.add('sheet-open');
  const fromCatalog = teamGamesFromCatalog(lg, id);
  $('#team-body').innerHTML = renderTeam(lg, id, fromCatalog);
  $('#team-body').scrollTop = 0;
  $('#team').classList.remove('head-hidden');
  refreshTeamStar(lg, id);
  const fromEspn = await teamGamesFromEspn(lg, id);
  if (token !== teamToken || $('#team').hidden) return;
  const known = new Set(fromCatalog.map(g => g.eid));
  $('#team-body').innerHTML = renderTeam(lg, id, [...fromCatalog, ...fromEspn.filter(g => !known.has(g.eid))]) + '<div id="team-extra"></div>';
  loadTeamExtras(lg, id, token);
}

// ---- Fiche équipe : stats de la saison, meilleurs joueurs, effectif (ESPN)
const TEAM_STATS = {
  basketball: [['avgPoints', 'Points'], ['avgRebounds', 'Rebonds'], ['avgAssists', 'Passes déc.'], ['fieldGoalPct', 'Adresse', '%'], ['threePointFieldGoalPct', 'À 3 points', '%'],
    ['freeThrowPct', 'Lancers francs', '%'], ['avgSteals', 'Interceptions'], ['avgBlocks', 'Contres'], ['avgTurnovers', 'Balles perdues']],
  hockey: [['avgGoals', 'Buts / match'], ['avgGoalsAgainst', 'Encaissés / match'], ['powerPlayPct', 'Supériorité', '%'], ['penaltyKillPct', 'Infériorité', '%'], ['avgShots', 'Tirs / match']],
  football: [['totalPointsPerGame', 'Points / match'], ['yardsPerGame', 'Yards / match'], ['passingYardsPerGame', 'Passe / match'], ['rushingYardsPerGame', 'Course / match'], ['totalTakeaways', 'Ballons récupérés']],
};
// Photos des joueurs de foot et de rugby (TheSportsDB) posées après coup sur les lignes qui n'en ont pas
async function fillPhotos(root, sport, names) {
  if (!['soccer', 'rugby'].includes(sport) || !names.length) return;
  const got = await fetch(`/api/photos?s=${sport}&n=${encodeURIComponent(names.slice(0, 30).join('|'))}`).then(r => r.ok ? r.json() : {}).catch(() => ({}));
  root.querySelectorAll('[data-pname]').forEach(el => {
    const g = got[el.dataset.pname], ph = el.querySelector('.ph.none');
    if (g?.img && ph) ph.outerHTML = `<img class="${ph.className.replace(/\bnone\b/, '').trim()}" src="${esc(g.img)}" alt="" loading="lazy">`;
  });
}
const parseLeaderValue = v => (/(Goals|Assists|Buts|Passes)\s*:\s*(\d+)/i.exec(v || '') || [])[2] || v;

async function loadTeamExtras(lg, id, token) {
  const L = league(lg);
  if (lg === 'euroleague') return loadElTeam(id, token);
  if (!L?.espn) return;
  const get = path => fetch(espnUrl(`${L.espn}/teams/${id}/${path}`)).then(r => r.ok ? r.json() : null).catch(() => null);
  const lgGet = path => fetch(espnUrl(`${L.espn}/${path}`)).then(r => r.ok ? r.json() : null).catch(() => null);
  const euro = ['soccer', 'rugby'].includes(L.sport);
  const [roster, stats, leaders, standings, lgStats] = await Promise.all([get('roster'), get('statistics'), ['basketball', 'hockey', 'football'].includes(L.sport) ? get('leaders') : null,
    euro ? lgGet('standings') : null, L.sport === 'soccer' ? lgGet('statistics') : null]);
  if (token !== teamToken || $('#team').hidden) return;
  const box = $('#team-extra');
  if (!box) return;
  // Effectif : liste à plat (NBA, foot) ou par unité (NFL : attaque, défense…)
  let players = [];
  (roster?.athletes || []).forEach(x => { if (x.items) players.push(...x.items); else players.push(x); });
  const byId = new Map(players.map(p => [String(p.id), p]));
  let html = '';
  // Stats de la saison
  const all = (stats?.results?.stats?.categories || []).flatMap(c => c.stats || []);
  const picked = (TEAM_STATS[L.sport] || []).map(([n, fr, pct]) => { const x = all.find(v => v.name === n); return x ? `<div class="ts"><b>${esc(x.displayValue)}${pct && !/%/.test(x.displayValue) ? ' %' : ''}</b><small>${fr}</small></div>` : ''; }).filter(Boolean);
  if (picked.length) html += `<div class="section-title">Stats de la saison</div><div class="card ts-grid">${picked.join('')}</div>`;
  // Foot et rugby : le bilan du classement détaillé (buts ou points pour et contre)
  if (euro && standings) {
    const groups = standings.children || [standings];
    const entry = groups.flatMap(g => g.standings?.entries || []).find(x => String(x.team?.id) === String(id));
    if (entry) {
      const v = n => entry.stats.find(x => x.name === n)?.displayValue;
      const pf = L.sport === 'soccer' ? 'Buts marqués' : 'Points marqués', pa = L.sport === 'soccer' ? 'Buts encaissés' : 'Points encaissés';
      const cells = [[v('rank') ? `${v('rank')}${v('rank') === '1' ? 'er' : 'e'}` : '', 'Classement'], [v('points'), 'Points'], [v('gamesPlayed'), 'Matchs'],
        [[v('wins'), v('ties'), v('losses')].filter(x => x != null).join('-'), L.sport === 'soccer' ? 'V-N-D' : 'V-N-D'], [v('pointsFor'), pf], [v('pointsAgainst'), pa], [v('pointDifferential'), 'Différence']]
        .filter(([x]) => x).map(([x, l]) => `<div class="ts"><b>${esc(x)}</b><small>${l}</small></div>`);
      if (cells.length) html += `<div class="section-title">Saison</div><div class="card ts-grid">${cells.join('')}</div>`;
    }
  }
  // Foot : meilleurs buteurs et passeurs du championnat, pour cette équipe
  if (lgStats?.stats) {
    const rows = [['goalsLeaders', 'Buts'], ['assistsLeaders', 'Passes décisives']].flatMap(([n, label]) => {
      const c = lgStats.stats.find(x => x.name === n);
      return (c?.leaders || []).filter(l => String(l.athlete?.team?.id) === String(id)).slice(0, 3)
        .map(l => `<div class="ld-row" data-athlete="${esc(l.athlete?.id || '')}" data-pname="${esc(l.athlete?.displayName || '')}">${athletePic(l.athlete)}<span><small>${label}</small>${esc(l.athlete?.displayName || '')}</span><b>${esc(parseLeaderValue(l.displayValue))}</b></div>`);
    });
    if (rows.length) html += `<div class="section-title">Meilleurs buteurs et passeurs</div><div class="card mi-card">${rows.join('')}</div>`;
  }
  // Meilleurs joueurs (API core : une référence par joueur, rapprochée de l'effectif pour le nom et la photo)
  const cats = (leaders?.categories || []).filter(c => c.leaders?.length && !/offensive|defensive/i.test(c.displayName || c.name || '')).slice(0, 4);
  const leadRows = cats.map(c => {
    const l = c.leaders[0], aid = (/athletes\/(\d+)/.exec(l.athlete?.$ref || '') || [])[1], p = byId.get(String(aid));
    return p ? `<div class="ld-row" data-athlete="${esc(p.id)}">${athletePic(p)}<span><small>${esc(leadFr(c.displayName || c.name))}</small>${esc(p.displayName)}</span><b>${esc(l.displayValue)}</b></div>` : '';
  }).filter(Boolean);
  if (leadRows.length) html += `<div class="section-title">Meilleurs joueurs</div><div class="card mi-card">${leadRows.join('')}</div>`;
  if (players.length) {
    players.sort((a, b) => (+a.jersey || 99) - (+b.jersey || 99));
    html += `<div class="section-title">Effectif · ${players.length} joueurs</div><div class="card roster">${players.map(p => `<div class="ro" data-athlete="${esc(p.id)}" data-pname="${esc(p.displayName)}">${athletePic(p)}
      <span class="ro-name"><b>${esc(p.displayName)}</b><small>${[posFr(lg, p.position), p.age ? p.age + ' ans' : '', cm(p)].filter(Boolean).map(esc).join(' · ')}</small></span>
      <span class="ro-num">${p.jersey ? '#' + esc(p.jersey) : ''}</span></div>`).join('')}</div><p class="note">Touche un joueur pour voir sa fiche.</p>`;
  }
  box.innerHTML = html;
  if (euro) fillPhotos(box, L.sport, [...new Set([...box.querySelectorAll('[data-pname]')].filter(el => el.querySelector('.ph.none')).map(el => el.dataset.pname))]);
}

// ---- EuroLeague (API officielle) : effectif avec photos, fiche joueur, feuille de match
let elPeople = new Map();
const elName = n => String(n || '').split(',').map(x => x.trim()).reverse().join(' ').toLowerCase().replace(/(^|[\s'-])\S/g, m => m.toUpperCase());
const ageOf = d => { if (!d) return ''; const b = new Date(d), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a; };
const EL_POS = { Guard: 'Arrière', Forward: 'Ailier', Center: 'Pivot' };
async function loadElTeam(code, token) {
  const list = await fetch(`/api/el?path=clubs/${encodeURIComponent(code)}/people`).then(r => r.ok ? r.json() : []).catch(() => []);
  if (token !== teamToken || $('#team').hidden) return;
  const players = (Array.isArray(list) ? list : []).filter(x => x.type === 'J' && x.active !== false).sort((a, b) => (+a.dorsal || 99) - (+b.dorsal || 99));
  const box = $('#team-extra');
  if (!box || !players.length) return;
  players.forEach(x => elPeople.set(x.person.code, x));
  box.innerHTML = `<div class="section-title">Effectif · ${players.length} joueurs</div><div class="card roster">${players.map(x => {
    const p = x.person, img = x.images?.headshot || p.images?.headshot;
    return `<div class="ro" data-elp="${esc(p.code)}">${img ? `<img class="ph sm" src="${esc(img)}" alt="" loading="lazy">` : `<span class="ph sm none">${esc(x.dorsal || '')}</span>`}
      <span class="ro-name"><b>${esc(elName(p.name))}</b><small>${[EL_POS[x.positionName] || x.positionName, ageOf(p.birthDate) ? ageOf(p.birthDate) + ' ans' : '', p.height ? p.height + ' cm' : '', p.country?.name].filter(Boolean).map(esc).join(' · ')}</small></span>
      <span class="ro-num">${x.dorsal ? '#' + esc(x.dorsal) : ''}</span></div>`;
  }).join('')}</div><p class="note">Effectif et photos : EuroLeague.</p>`;
}
function openElPlayer(code) {
  const x = elPeople.get(code);
  if (!x) return;
  const p = x.person, img = x.images?.headshot || p.images?.headshot;
  $('#player').hidden = false; document.body.classList.add('sheet-open');
  const facts = [EL_POS[x.positionName] || x.positionName, ageOf(p.birthDate) ? ageOf(p.birthDate) + ' ans' : '', p.height ? p.height + ' cm' : '', p.weight ? p.weight + ' kg' : '', p.country?.name, x.lastTeam ? `Avant : ${elName(x.lastTeam)}` : '']
    .filter(Boolean).map(f => `<span>${esc(f)}</span>`).join('');
  $('#player-body').innerHTML = `<section class="pl-hero">${img ? `<img class="ph lg" src="${esc(img)}" alt="">` : `<span class="ph lg none">${esc(x.dorsal || '')}</span>`}<div><h2 id="player-title">${esc(elName(p.name))}</h2>
    <div class="pl-sub">${x.dorsal ? `#${esc(x.dorsal)} · ` : ''}${esc(x.club?.name || 'EuroLeague')}</div><div class="pl-facts">${facts}</div></div></section>`;
  $('#player-body').scrollTop = 0;
}
function elMatchDetails(e, d) {
  const sides = [['local', e.h.id], ['road', e.a.id]];
  const mins = s => { const t = Math.round(s || 0); return t ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : '–'; };
  const teams = sides.map(([k, code]) => {
    const t = d[k];
    if (!t?.players?.length) return null;
    const rows = t.players.filter(x => (x.stats?.timePlayed || 0) > 0).map(x => {
      const p = x.player.person, st = x.stats, img = x.player.images?.headshot;
      elPeople.set(p.code, { ...x.player, person: p });
      return `<tr${st.startFive ? ' class="st"' : ''} data-elp="${esc(p.code)}"><td><div class="bx-p">${img ? `<img class="ph sm" src="${esc(img)}" alt="" loading="lazy">` : `<span class="ph sm none">${esc(x.player.dorsal || '')}</span>`}<span>${esc(elName(p.name))}</span></div></td>
        <td>${mins(st.timePlayed)}</td><td>${st.points ?? 0}</td><td>${st.totalRebounds ?? 0}</td><td>${st.assistances ?? 0}</td><td>${st.fieldGoalsMade2 ?? 0}-${st.fieldGoalsAttempted2 ?? 0}</td>
        <td>${st.fieldGoalsMade3 ?? 0}-${st.fieldGoalsAttempted3 ?? 0}</td><td>${st.freeThrowsMade ?? 0}-${st.freeThrowsAttempted ?? 0}</td><td>${st.steals ?? 0}</td><td>${st.turnovers ?? 0}</td><td>${st.valuation ?? 0}</td></tr>`;
    }).join('');
    return { name: team(e.lg, code).n, rows, tot: t.total || t.totals || {} };
  });
  if (teams.some(t => !t)) return '';
  const box = `<div class="xi-toggle" role="tablist">${teams.map((t, i) => `<button type="button" class="${i ? '' : 'on'}" data-xi="b${i}">${esc(shortName(t.name))}</button>`).join('')}</div>
    ${teams.map((t, i) => `<div data-xi-panel="b${i}"${i ? ' hidden' : ''}><div class="bx-scroll"><table class="bx"><thead><tr><th>Joueur</th><th>Min</th><th>Pts</th><th>Reb</th><th>Pd</th><th>2 pts</th><th>3 pts</th><th>LF</th><th>Int</th><th>BP</th><th>Éval</th></tr></thead><tbody>${t.rows}</tbody></table></div></div>`).join('')}
    <p class="note">Cinq de départ en gras. Données : EuroLeague.</p>`;
  const pct = (m, a) => (a ? Math.round(100 * m / a) : 0);
  const S = [['Points', t => t.points], ['Adresse à 2 pts', t => pct(t.fieldGoalsMade2, t.fieldGoalsAttempted2), 1], ['Adresse à 3 pts', t => pct(t.fieldGoalsMade3, t.fieldGoalsAttempted3), 1],
    ['Lancers francs', t => pct(t.freeThrowsMade, t.freeThrowsAttempted), 1], ['Rebonds', t => t.totalRebounds], ['Passes décisives', t => t.assistances], ['Interceptions', t => t.steals], ['Balles perdues', t => t.turnovers]];
  const stats = `<div class="section-title">Stats du match</div><div class="card mi-card"><div class="mi-stat-head"><b>${esc(shortName(teams[0].name))}</b><b>${esc(shortName(teams[1].name))}</b></div>${S.map(([l, f, p]) => {
    const a = f(teams[0].tot) ?? 0, b = f(teams[1].tot) ?? 0, w = a + b ? Math.round(100 * a / (a + b)) : 50;
    return `<div class="mi-stat"><span>${a}${p ? ' %' : ''}</span><small>${l}</small><span>${b}${p ? ' %' : ''}</span><div class="mi-bar"><i style="width:${w}%"></i></div></div>`; }).join('')}</div>`;
  const tabs = [['box', 'Joueurs', box], ['stats', 'Stats', stats], ['info', 'Infos', matchInfo(e, null)]];
  return `<div class="mtabs" role="tablist">${tabs.map((t, i) => `<button type="button" class="${i ? '' : 'on'}" data-mtab="${t[0]}">${t[1]}</button>`).join('')}</div>
    ${tabs.map((t, i) => `<div class="mtab-panel" data-mtab-panel="${t[0]}"${i ? ' hidden' : ''}>${t[2]}</div>`).join('')}`;
}

function closeTeam() {
  $('#team').hidden = true;
  if ($('#favs').hidden && $('#match').hidden) document.body.classList.remove('sheet-open');
  render();
}

function toggleFollow(lg, id) {
  let f = favFor(lg);
  if (!f) { f = { league: lg, mode: 'teams', teams: [], names: [], finals: false }; favs.leagues.push(f); }
  if (f.mode !== 'teams') { f.mode = 'teams'; f.teams = []; }
  f.teams = f.teams.includes(id) ? f.teams.filter(x => x !== id) : [...f.teams, id];
  if (!f.teams.length && !(f.names || []).length) favs.leagues = favs.leagues.filter(x => x !== f);
  saveFavs();
  syncNewsletter();
  toast(f.teams.includes(id) ? 'Équipe ajoutée à tes favoris' : 'Équipe retirée de tes favoris');
  refreshTeamStar(lg, id, true);
}

// Modèle du script Scriptable, chargé d'avance : Safari n'autorise la copie que pendant le tap.
let widgetTemplate = null;
function loadWidgetTemplate() {
  fetch('/widget/scriptable.js').then(r => r.ok ? r.text() : null).then(t => { widgetTemplate = t; }).catch(() => {});
}

// ---------------------------------------------------------------- données
// Hors connexion : bandeau avec l'âge du programme gardé sur le téléphone ; tout se recharge au retour du réseau
function offlineBanner() {
  if (!offline || !cat) return '';
  const d = new Date(cat.generated_at);
  return `<div class="offline">Hors connexion · programme du ${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} à ${hhmm(cat.generated_at)}. Les scores et l'actu se mettront à jour au retour du réseau.</div>`;
}
window.addEventListener('online', () => load());
window.addEventListener('offline', () => { offline = true; render(); });

async function load({ manual = false } = {}) {
  $('#refresh').classList.add('spin');
  // GitHub (mis à jour 2×/jour) et copie déployée : on garde la plus récente des deux.
  const results = await Promise.allSettled(SOURCES.map(url =>
    fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(r.status))));
  const fresh = results.filter(r => r.status === 'fulfilled').map(r => r.value)
    .sort((a, b) => b.generated_at.localeCompare(a.generated_at))[0] || null;
  $('#refresh').classList.remove('spin');
  offline = !fresh;
  if (fresh && (!cat || fresh.generated_at >= cat.generated_at)) {
    cat = fresh;
    write(KEYS.catalog, cat);
    if (!favs) { favs = defaultFavs(); migrateFavs(); saveFavs(); }
  } else if (manual && !fresh) {
    toast('Hors-ligne : programme gardé en mémoire');
  }
  render();
  pollLive();
  pullOnOpen();
}

// ---------------------------------------------------------------- démarrage
cat = read(KEYS.catalog);
favs = read(KEYS.favs);
if (cat && !favs) favs = defaultFavs();
tab = read(KEYS.tab) || 'today';
sub = read(KEYS.sub);
calView = read('t7s_calview') || 'month';
account = read(KEYS.account);
refreshMeButton();
// Ancien réglage « seulement les phases finales » → « à partir des quarts »
const migrateFavs = () => favs?.leagues.forEach(f => { if (f.finals && !f.from) f.from = 'qf'; });
migrateFavs();
if (favs && !read('t7s_mig_nations')) {
  const xv = favs.leagues.find(f => ['six-nations', 'tests-rugby', 'rugby-world-cup'].includes(f.league));
  if (xv && !favs.leagues.some(f => f.league === 'nations-championship'))
    favs.leagues.push({ league: 'nations-championship', mode: xv.mode, teams: [], names: xv.mode === 'teams' ? [...(xv.names || [])] : [], finals: false });
  write(KEYS.favs, favs); write('t7s_mig_nations', true);
}

const tabScroll = {};
$('.tabs').addEventListener('click', ev => {
  const b = ev.target.closest('.tab');
  if (!b) return;
  // Chaque onglet garde sa position de défilement ; re-toucher l'onglet actif remonte en haut
  const same = b.dataset.tab === tab;
  const order = [...document.querySelectorAll('.tabs .tab')].map(x => x.dataset.tab);
  const dir = Math.sign(order.indexOf(b.dataset.tab) - order.indexOf(tab));
  $('#view').style.setProperty('--dx', `${dir * 18}px`);
  tabScroll[tab] = window.scrollY;
  tab = b.dataset.tab; write(KEYS.tab, tab);
  render(); window.scrollTo(0, same ? 0 : (tabScroll[tab] || 0));
  const v = $('#view'); v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter');
});
$('#view').addEventListener('click', ev => {
  const calBtn = ev.target.closest('[data-cal]');
  if (calBtn) { addMatchToCalendar(calBtn.dataset.cal); return; }
  const dayBtn = ev.target.closest('[data-day]');
  if (dayBtn) {
    selDay = dayBtn.dataset.day; render();
    const list = $('#cal-list');
    if (list && list.getBoundingClientRect().top > window.innerHeight * 0.75) list.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (ev.target.closest('[data-action="subscribe"]')) { subscribeCalendar(); return; }
  const cv = ev.target.closest('[data-calview]');
  if (cv) { calView = cv.dataset.calview; write('t7s_calview', calView); render(); return; }
  const wk = ev.target.closest('[data-week]');
  if (wk) { selDay = addDays(selDay, +wk.dataset.week); render(); return; }
  const jump = ev.target.closest('[data-day-jump]');
  if (jump) { selDay = jump.dataset.dayJump; calView = 'week'; render(); $('#cal-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  const nm = ev.target.closest('[data-newsmode]');
  if (nm) { newsMode = nm.dataset.newsmode; newsLimit = 30; render(); return; }
  const ns = ev.target.closest('[data-newssport]');
  if (ns) { newsSport = ns.dataset.newssport; newsLimit = 30; render(); return; }
  if (ev.target.closest('[data-newsmore]')) { newsLimit += 30; const r = $('#nw-results'); if (r) r.innerHTML = newsResults(); else render(); return; }
  const sv = ev.target.closest('[data-standview]');
  if (sv) { standView = sv.dataset.standview; render(); return; }
  const sl = ev.target.closest('[data-stand]');
  if (sl) { standLg = sl.dataset.stand; render(); $('#tables')?.scrollIntoView({ block: 'start' }); return; }
  const teamEl = ev.target.closest('[data-team]');
  if (teamEl) { openTeam(teamEl.dataset.league, teamEl.dataset.team); return; }
  const matchEl = ev.target.closest('[data-match]');
  if (matchEl && !ev.target.closest('button')) { openMatch(matchEl.dataset.match); return; }
  const soloEl = ev.target.closest('[data-solo]');
  if (soloEl) { openSolo(+soloEl.dataset.solo); return; }
  const more = ev.target.closest('[data-expand]');
  if (more) { expandedTables.add(more.dataset.expand); render(); return; }
  const story = ev.target.closest('[data-filter]');
  if (story) { filter = story.dataset.filter; render(); return; }
  if (ev.target.closest('[data-action="open-favs"]')) openFavs();
});
$('#ticker').addEventListener('click', ev => {
  const t = ev.target.closest('[data-match]');
  if (t) openMatch(t.dataset.match);
});
$('#strip').addEventListener('click', ev => {
  if (ev.target.closest('[data-action="open-favs"]')) { openFavs(); return; }
  const b = ev.target.closest('[data-strip]');
  if (!b) return;
  filter = b.dataset.strip;
  render(); window.scrollTo(0, 0);
});
$('#refresh').addEventListener('click', () => load({ manual: true }));
$('#open-favs').addEventListener('click', openFavs);
$('#open-me').addEventListener('click', openAccount);
$('#close-account').addEventListener('click', closeAccount);
$('#account-body').addEventListener('click', ev => {
  const m = ev.target.closest('[data-acc-mode]');
  if (m) { accMode = m.dataset.accMode; renderAccount(); return; }
  if (ev.target.closest('[data-acc-sync]')) { pushNow().then(pullOnOpen).then(() => { toast('Synchronisé'); renderAccount(); }); return; }
  if (ev.target.closest('[data-acc-logout]')) {
    const a = account; signOutLocal(); accountApi({ action: 'logout', pseudo: a.pseudo, token: a.token }).catch(() => {});
    renderAccount(); toast('Déconnecté de cet appareil (tes favoris restent ici)'); return;
  }
  if (ev.target.closest('[data-acc-delete]')) {
    const pw = prompt(`Supprimer définitivement le compte ${account.pseudo} ? Tes favoris restent sur ce téléphone.\nMot de passe :`);
    if (pw) accountApi({ action: 'delete', pseudo: account.pseudo, password: pw }).then(() => { signOutLocal(); renderAccount(); toast('Compte supprimé'); }).catch(e => toast(e.message));
  }
});
$('#account-body').addEventListener('submit', ev => { ev.preventDefault(); authSubmit(ev.target); });
$('#close-favs').addEventListener('click', closeFavs);
$('#close-team').addEventListener('click', closeTeam);
// Fiche de match : onglets, bascule d'équipe (compos, feuille de match), fiche d'un joueur
$('#match-body').addEventListener('click', ev => {
  const tab = ev.target.closest('[data-mtab]');
  if (tab) {
    const box = $('#match-body');
    if (tab.dataset.mtab === 'xi' && !box.dataset.xiPhotos && openMatchKey) {
      box.dataset.xiPhotos = '1';
      const panel = box.querySelector('[data-mtab-panel="xi"]'), sp = league(openMatchKey.split(':')[0])?.sport;
      if (panel) fillPhotos(panel, sp, [...new Set([...panel.querySelectorAll('.pl[data-pname]')].filter(el => el.querySelector('.ph.none')).map(el => el.dataset.pname))]);
    }
    box.querySelectorAll('[data-mtab]').forEach(b => b.classList.toggle('on', b === tab));
    box.querySelectorAll('[data-mtab-panel]').forEach(p => { p.hidden = p.dataset.mtabPanel !== tab.dataset.mtab; });
    return;
  }
  const xi = ev.target.closest('[data-xi]');
  if (xi) {
    const scope = xi.closest('.mtab-panel') || $('#match-body');
    scope.querySelectorAll('[data-xi]').forEach(b => b.classList.toggle('on', b === xi));
    scope.querySelectorAll('[data-xi-panel]').forEach(p => { p.hidden = p.dataset.xiPanel !== xi.dataset.xi; });
    return;
  }
  const elp = ev.target.closest('[data-elp]');
  if (elp) { openElPlayer(elp.dataset.elp); return; }
  const pl = ev.target.closest('[data-athlete]');
  if (pl && pl.dataset.athlete && openMatchKey) openPlayer(openMatchKey.split(':')[0], pl.dataset.athlete);
});
$('#close-player').addEventListener('click', closePlayer);
$('#close-match').addEventListener('click', closeMatch);
$('#match-body').addEventListener('click', ev => {
  const c = ev.target.closest('[data-cal]');
  if (c) { addMatchToCalendar(c.dataset.cal); return; }
  const t = ev.target.closest('[data-team]');
  if (t) openTeam(t.dataset.league, t.dataset.team);
});
$('#team-fav').addEventListener('click', ev => { const b = ev.currentTarget; toggleFollow(b.dataset.league, b.dataset.team); });
// Fiches : la barre « Retour » reste en place (la masquer au défilement faisait passer le contenu sous la barre d'état)
$('#team-body').addEventListener('click', ev => {
  const elp = ev.target.closest('[data-elp]');
  if (elp) { openElPlayer(elp.dataset.elp); return; }
  const pl = ev.target.closest('[data-athlete]');
  if (pl && pl.dataset.athlete) { const lgk = $('#team-fav').dataset.league; if (lgk) openPlayer(lgk, pl.dataset.athlete); return; }
  const c = ev.target.closest('[data-cal]');
  if (c) { addMatchToCalendar(c.dataset.cal); return; }
  const other = ev.target.closest('[data-team]');
  if (other) { openTeam(other.dataset.league, other.dataset.team); return; }
  const b = ev.target.closest('[data-follow]');
  if (b) toggleFollow(b.dataset.league, b.dataset.follow);
});
$('#favs-body').addEventListener('click', ev => {
  const el = ev.target.closest('[data-action]');
  if (el && !['from', 'search', 'team-search'].includes(el.dataset.action)) onFavAction(el);
});
$('#favs-body').addEventListener('submit', async ev => {
  ev.preventDefault();
  const form = ev.target, email = form.email.value.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) { toast('Adresse e-mail invalide'); return; }
  const btn = form.querySelector('button');
  btn.disabled = true; btn.textContent = 'Envoi…';
  try {
    const r = await subscribe(email);
    toast(r.welcome ? 'Inscrit : le programme de la semaine arrive par mail' : 'Inscrit');
    renderFavs();
  } catch (err) {
    toast(err.message); btn.disabled = false; btn.textContent = "S'inscrire";
  }
});
$('#cal').addEventListener('click', ev => { if (ev.target.closest('[data-close]') || ev.target.closest('.as-option')) setTimeout(closeCalSheet, 0); });
$('#favs-body').addEventListener('change', ev => { if (ev.target.dataset.action === 'from') onFavAction(ev.target); });
$('#view').addEventListener('input', ev => {
  if (ev.target.dataset.action !== 'news-search') return;
  newsQuery = ev.target.value; newsLimit = 30;
  const r = $('#nw-results'); if (r) r.innerHTML = newsResults();
});
$('#favs-body').addEventListener('input', ev => {
  if (ev.target.dataset.action === 'team-search') { favQuery = ev.target.value; $('#team-results').innerHTML = teamResults(); return; }
  if (ev.target.dataset.action !== 'search') return;
  teamQuery = ev.target.value;
  const grid = ev.target.nextElementSibling, f = favFor(ev.target.dataset.league);
  grid.outerHTML = teamGrid(ev.target.dataset.league, f);
});
DARK_MQ.addEventListener?.('change', () => render());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') load(); });
setInterval(() => { if ($('#favs').hidden && $('#team').hidden) render(); }, 60000);
scheduleLive();

render();
load();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

// Ordinateur : un clic à côté du panneau ouvert le ferme (le fond assombri est le body lui-même)
document.addEventListener('click', ev => {
  if (window.innerWidth < 1024 || !document.body.classList.contains('sheet-open') || ev.target !== document.body) return;
  if (!$('#player').hidden) closePlayer();
  else if (!$('#match').hidden) closeMatch();
  else if (!$('#team').hidden) closeTeam();
  else if (!$('#favs').hidden) closeFavs();
  else if (!$('#account').hidden) closeAccount();
});


// ---------------------------------------------------------------- squelettes de chargement
function skel(rows = 4) { return `<div class="skel" aria-label="Chargement">${Array.from({ length: rows }, (_, i) => `<span style="width:${[92, 70, 84, 58, 76][i % 5]}%"></span>`).join('')}</div>`; }

// ---------------------------------------------------------------- recherche globale (loupe, ⌘K ou « / »)
const plainLow = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const KEYS_RECENT = 't7s_recent_search';
function openSearch() {
  $('#search').hidden = false;
  const i = $('#search-input'); i.value = ''; renderSearch(''); setTimeout(() => i.focus(), 30);
}
function closeSearch() { $('#search').hidden = true; }
function renderSearch(q) {
  const box = $('#search-results'), n = plainLow(q).trim();
  if (!n) {
    const recent = (read(KEYS_RECENT) || []);
    const mine = favs.leagues.flatMap(f => f.mode === 'teams' ? f.teams.map(id => [f.league, id]) : []).filter(([lg, id]) => team(lg, id)?.n).slice(0, 8);
    let html = recent.length ? `<div class="sr-title">Récents</div>${recent.join('')}` : '';
    if (mine.length) html += `<div class="sr-title">Mes équipes</div>${mine.map(([lg, id]) => { const t = team(lg, id); return `<button type="button" class="sr-item" data-sr-team="${esc(id)}" data-sr-lg="${lg}">${t.l ? pic(t.l, 'alt=""') : '<span class="noimg"></span>'}<span><b>${esc(t.n)}</b><small>${esc(league(lg).label)}</small></span></button>`; }).join('')}`;
    box.innerHTML = html + '<p class="sr-hint">Cherche une équipe (PSG, Lakers, Toulouse…) ou une compétition (Top 14, C1…).</p>';
    return;
  }
  const teams = [];
  Object.entries(cat.leagues).forEach(([lg, L]) => Object.entries(L.teams || {}).forEach(([id, t]) => {
    const hay = plainLow(`${t.n} ${t.a || ''}`);
    if (hay.includes(n)) teams.push({ lg, id, t, L, score: plainLow(t.n).startsWith(n) ? 0 : 1 });
  }));
  teams.sort((a, b) => a.score - b.score || (b.L.active !== false) - (a.L.active !== false) || a.t.n.localeCompare(b.t.n));
  const comps = Object.entries(cat.leagues).filter(([id, L]) => plainLow(`${L.label} ${STRIP_LABELS[id] || ''}`).includes(n)).slice(0, 5);
  const now = Date.now();
  const games = cat.events.filter(e => new Date(e.ko) > now - 3 * 3600e3 && [e.h, e.a].some(s => plainLow(team(e.lg, s.id).n).includes(n)))
    .sort((a, b) => a.ko.localeCompare(b.ko)).slice(0, 4);
  let html = '';
  if (games.length) html += `<div class="sr-title">Prochains matchs</div>${games.map(e => `<button type="button" class="sr-item" data-sr-match="${e.lg}:${esc(e.eid)}">${teamLogo(e.lg, e.h.id)}<span><b>${esc(shortName(team(e.lg, e.h.id).n))} – ${esc(shortName(team(e.lg, e.a.id).n))}</b><small>${esc(league(e.lg).label)} · ${esc(cap(dayLabel(e.day)))} ${hhmm(e.ko)}</small></span></button>`).join('')}`;
  if (teams.length) html += `<div class="sr-title">Équipes</div>${teams.slice(0, 8).map(x => `<button type="button" class="sr-item" data-sr-team="${esc(x.id)}" data-sr-lg="${x.lg}">${x.t.l ? pic(x.t.l, 'alt=""') : '<span class="noimg"></span>'}<span><b>${esc(x.t.n)}</b><small>${esc(x.L.label)}${isFavTeam(x.lg, x.id) ? ' · dans tes favoris' : ''}</small></span></button>`).join('')}`;
  if (comps.length) html += `<div class="sr-title">Compétitions</div>${comps.map(([id, L]) => `<button type="button" class="sr-item" data-sr-comp="${id}">${lgTile(id)}<span><b>${esc(L.label)}</b><small>${favFor(id) ? 'Suivie · voir ses matchs' : 'Voir ses matchs et son classement'}</small></span></button>`).join('')}`;
  box.innerHTML = html || '<p class="sr-hint">Aucun résultat.</p>';
}
$('#open-search').addEventListener('click', openSearch);
$('#search-input').addEventListener('input', ev => renderSearch(ev.target.value));
$('#search').addEventListener('click', ev => {
  if (ev.target === $('#search')) return closeSearch();
  const m = ev.target.closest('[data-sr-match]'), t = ev.target.closest('[data-sr-team]'), c = ev.target.closest('[data-sr-comp]');
  const it = ev.target.closest('.sr-item');
  if (it) {  // garde les 5 dernières recherches (le bouton tel qu'affiché, construit par l'app)
    const key = x => x.replace(/<small>.*?<\/small>/, '');
    write(KEYS_RECENT, [it.outerHTML, ...(read(KEYS_RECENT) || []).filter(h => key(h) !== key(it.outerHTML))].slice(0, 5));
  }
  if (m) { closeSearch(); openMatch(m.dataset.srMatch); }
  else if (t) { closeSearch(); openTeam(t.dataset.srLg, t.dataset.srTeam); }
  else if (c) { closeSearch(); filter = c.dataset.srComp; tab = 'week'; write(KEYS.tab, tab); render(); window.scrollTo(0, 0); }
});
document.addEventListener('keydown', ev => {
  const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '');
  if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); $('#search').hidden ? openSearch() : closeSearch(); }
  else if (ev.key === '/' && !typing && $('#search').hidden) { ev.preventDefault(); openSearch(); }
  else if (ev.key === 'Escape' && !$('#search').hidden) closeSearch();
  else if (ev.key === 'Enter' && !$('#search').hidden) { const first = $('#search-results .sr-item'); if (first) first.click(); }
});

// ---------------------------------------------------------------- gestes : glisser entre les jours, tirer pour rafraîchir
(function gestures() {
  let x0 = 0, y0 = 0, pulling = false, dy = 0;
  const ptr = $('#ptr');
  window.addEventListener('touchstart', ev => {
    if (document.body.classList.contains('sheet-open') || !$('#search').hidden) return;
    x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY; dy = 0;
    pulling = window.scrollY <= 0;
  }, { passive: true });
  window.addEventListener('touchmove', ev => {
    if (!pulling) return;
    dy = ev.touches[0].clientY - y0;
    if (dy > 0 && Math.abs(ev.touches[0].clientX - x0) < dy) {
      const p = Math.min(dy / 90, 1);
      ptr.style.opacity = p; ptr.style.transform = `translate(-50%, ${Math.min(dy * 0.5, 50)}px) rotate(${p * 200}deg)`;
    }
  }, { passive: true });
  window.addEventListener('touchend', ev => {
    const t = ev.changedTouches[0], dx = t.clientX - x0, ddy = t.clientY - y0;
    if (pulling && ddy > 90 && Math.abs(dx) < ddy) {
      ptr.classList.add('spin');
      const before = $('#view').innerHTML + ($('#ticker')?.dataset.sig || '');
      load({ manual: true }).finally(() => {
        ptr.classList.remove('spin'); ptr.style.opacity = 0; ptr.style.transform = '';
        if ($('#view').innerHTML + ($('#ticker')?.dataset.sig || '') === before) toast('À jour : rien de nouveau');
      });
    } else { ptr.style.opacity = 0; ptr.style.transform = ''; }
    pulling = false;
    // Calendrier : glisser à gauche / à droite change de jour
    if (tab === 'week' && !document.body.classList.contains('sheet-open') && Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(ddy) && selDay) {
      const next = addDays(selDay, dx < 0 ? 1 : -1);
      if (cat?.range && (next < cat.range.start || next > cat.range.end)) return;
      selDay = next; render();
      const v = $('#cal-list');
      if (v) { v.classList.remove('slide-l', 'slide-r'); void v.offsetWidth; v.classList.add(dx < 0 ? 'slide-l' : 'slide-r'); }
    }
  }, { passive: true });
})();

// Bandeaux qui défilent à l'horizontale : fondu sur le bord seulement là où il reste du contenu
(() => {
  const SEL = '.strip, .ticker, .filters, .nw-sports, .bracket, .mtabs';
  const edge = el => {
    const max = el.scrollWidth - el.clientWidth;
    el.classList.toggle('fade-l', el.scrollLeft > 4);
    el.classList.toggle('fade-r', max > 4 && el.scrollLeft < max - 4);
  };
  document.addEventListener('scroll', ev => { if (ev.target.matches?.(SEL)) edge(ev.target); }, { capture: true, passive: true });
  const all = () => document.querySelectorAll(SEL).forEach(edge);
  new MutationObserver(() => requestAnimationFrame(all)).observe(document.body, { childList: true, subtree: true });
  addEventListener('resize', all); all();
})();

// Fiches : tirer vers le bas (depuis le haut du contenu) pour fermer
(() => {
  const CLOSE = { favs: () => closeFavs(), account: () => closeAccount(), team: () => closeTeam(), player: () => closePlayer(), match: () => closeMatch() };
  let sh = null, y0 = 0, x0 = 0, dy = 0;
  document.addEventListener('touchstart', ev => {
    const s = ev.target.closest('.sheet');
    if (!s || !CLOSE[s.id] || matchMedia('(min-width: 1024px)').matches) return;
    const body = s.querySelector('.sheet-body');
    if (body && body.scrollTop > 0 && !ev.target.closest('.sheet-head')) return;
    if (ev.target.closest('.strip, .ticker, .mtabs, .bx-scroll, .bracket, input, select')) return;
    sh = s; y0 = ev.touches[0].clientY; x0 = ev.touches[0].clientX; dy = 0;
  }, { passive: true });
  document.addEventListener('touchmove', ev => {
    if (!sh) return;
    dy = ev.touches[0].clientY - y0;
    if (dy < 0 || Math.abs(ev.touches[0].clientX - x0) > dy) { if (dy < -4) { sh.style.transform = ''; sh = null; } return; }
    sh.style.transition = 'none'; sh.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  document.addEventListener('touchend', () => {
    if (!sh) return;
    const s = sh; sh = null;
    s.style.transition = 'transform .22s ease-out';
    if (dy > 120) {
      s.style.transform = 'translateY(100%)';
      setTimeout(() => { CLOSE[s.id](); s.style.transform = ''; s.style.transition = ''; }, 200);
    } else { s.style.transform = ''; setTimeout(() => { s.style.transition = ''; }, 230); }
  });
})();

// Bouton « Retour en haut » après un long défilement
(() => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'to-top'; b.hidden = true; b.setAttribute('aria-label', 'Retour en haut');
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  document.body.appendChild(b);
  b.addEventListener('click', () => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  addEventListener('scroll', () => { b.hidden = window.scrollY < 1400; }, { passive: true });
})();
