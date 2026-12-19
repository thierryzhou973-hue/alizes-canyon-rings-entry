// HANGAR (v6.0) — jeux embarqués dans game.html.
// Le code original compilé des projets web de `depot-temporaire` (webgl-flight-simulator,
// drone-range, skytail) est injecté par `tools/build-hangar.mjs` dans une balise
// <script type="application/json" id="hangar-data"> : du texte inerte, tokenisé par le
// navigateur mais parsé (JSON.parse) seulement quand le hangar s'ouvre — le démarrage
// d'ALIZÉS ne paie pas les 13 Mo. En version modulaire (game/ servi par http), la balise
// n'existe pas : le hangar reste invisible et ALIZÉS se comporte comme avant.

let built = false;
let overlay = null;
let embed = null;
let blobUrl = null;
let btn = null;
let gamesRef = null;

const STYLE = `
#hangar-btn{position:fixed;right:22px;bottom:18px;z-index:40;display:none;align-items:center;gap:8px;
  padding:11px 18px;border-radius:999px;border:1px solid rgba(159,245,232,.4);
  background:rgba(9,15,26,.86);color:#9ff5e8;font:800 12px/1 system-ui,sans-serif;letter-spacing:2.2px;
  cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.35)}
#hangar-btn:hover{border-color:#9ff5e8;color:#fff}
.hg-overlay{position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;align-items:center;
  justify-content:center;gap:20px;padding:24px;background:rgba(3,7,15,.88);
  font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#fff;box-sizing:border-box}
.hg-kicker{font:700 11px/1 system-ui;letter-spacing:4px;color:#9ff5e8;opacity:.8}
.hg-title{font:800 34px/1.1 system-ui;letter-spacing:8px;margin:0}
.hg-sub{font:400 14px/1.5 system-ui;color:rgba(255,255,255,.55);text-align:center;max-width:760px;margin:0}
.hg-cards{display:flex;flex-wrap:wrap;justify-content:center;gap:18px;max-width:1180px;width:100%}
.hg-card{flex:1 1 300px;max-width:352px;text-align:left;padding:22px 22px 20px;border-radius:18px;
  background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.13);color:#fff;cursor:pointer;
  display:flex;flex-direction:column;gap:8px;transition:transform .15s,border-color .15s,background .15s}
.hg-card:hover{transform:translateY(-3px);border-color:rgba(159,245,232,.7);background:rgba(159,245,232,.08)}
.hg-card h3{margin:0;font:800 22px/1.15 system-ui}
.hg-card p{margin:0;font:400 13px/1.5 system-ui;color:rgba(255,255,255,.62)}
.hg-meta{font:700 10.5px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:1.2px;
  color:#9ff5e8;text-transform:uppercase;margin-top:4px}
.hg-play{margin-top:10px;align-self:flex-start;padding:9px 16px;border-radius:999px;background:#f2fffd;
  color:#071018;font:800 12px/1 system-ui;letter-spacing:2px}
.hg-close{padding:12px 22px;border-radius:999px;border:1px solid rgba(255,255,255,.25);
  background:transparent;color:rgba(255,255,255,.8);font:700 12px/1 system-ui;letter-spacing:2px;cursor:pointer}
.hg-close:hover{border-color:#fff;color:#fff}
.hg-embed{position:fixed;inset:0;z-index:60;background:#000}
.hg-embed iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}
.hg-back{position:absolute;left:12px;top:12px;z-index:3;padding:9px 14px;border-radius:999px;
  border:1px solid rgba(255,255,255,.35);background:rgba(4,8,16,.72);color:#fff;
  font:800 12px/1 system-ui,sans-serif;letter-spacing:1.6px;cursor:pointer;backdrop-filter:blur(4px)}
.hg-back:hover{background:rgba(4,8,16,.95);border-color:#9ff5e8}
.hg-back-name{margin-left:10px;font:600 12px/1 system-ui,sans-serif;color:rgba(255,255,255,.85);
  text-shadow:0 1px 3px rgba(0,0,0,.8)}
`;

function injectStyle() {
  if (document.getElementById('hangar-style')) return;
  const st = document.createElement('style');
  st.id = 'hangar-style';
  st.textContent = STYLE;
  document.head.appendChild(st);
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

export function isHangarOpen() {
  return !!overlay || !!embed;
}

export function closeEmbed() {
  if (embed) { embed.remove(); embed = null; }
  if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null; }
}

export function closeHangar() {
  closeEmbed();
  if (overlay) { overlay.remove(); overlay = null; }
}

export function openGame(game) {
  closeEmbed();
  embed = el('div', 'hg-embed');
  const back = el('button', 'hg-back', '◀ ALIZÉS');
  back.addEventListener('click', closeEmbed);
  const name = el('span', 'hg-back-name', game.name);
  back.appendChild(name);
  const frame = document.createElement('iframe');
  frame.title = game.name;
  // Mesuré : en http(s) l'attribut allow fonctionne ; en file:// il BLOQUE gamepad (défaut « self » = OK sans attribut).
  if (location.protocol !== 'file:') frame.setAttribute('allow', 'gamepad; fullscreen; autoplay');
  frame.setAttribute('allowfullscreen', '');
  // Blob URL plutôt que srcdoc : sur file:// une iframe srcdoc a une origine opaque où Chrome
  // interdit navigator.getGamepads() ; blob: passe (vérifié), et en http:// les deux marchent.
  blobUrl = URL.createObjectURL(new Blob([game.html], { type: 'text/html' }));
  frame.src = blobUrl;
  embed.appendChild(frame);
  embed.appendChild(back);
  document.body.appendChild(embed);
}

export function openHangar(app) {
  if (!gamesRef) return;
  closeEmbed();
  if (overlay) return;
  overlay = el('div', 'hg-overlay');
  overlay.appendChild(el('div', 'hg-kicker', 'FUSION v6.0 · CODE ORIGINAL COMPILÉ'));
  overlay.appendChild(el('h2', 'hg-title', 'HANGAR'));
  overlay.appendChild(el('p', 'hg-sub',
    `${gamesRef.length} jeux de vol de depot-temporaire embarqués dans ce fichier, à côté d’ALIZÉS. `
    + 'Chacun tourne dans sa propre fenêtre avec son code d’origine (three.js inclus).'));
  const cards = el('div', 'hg-cards');
  for (const g of gamesRef) {
    const card = el('div', 'hg-card');
    card.appendChild(el('h3', null, g.name));
    card.appendChild(el('p', null, g.tagline));
    card.appendChild(el('div', 'hg-meta', g.meta));
    card.appendChild(el('span', 'hg-play', 'JOUER ▸'));
    card.addEventListener('click', () => openGame(g));
    cards.appendChild(card);
  }
  overlay.appendChild(cards);
  const close = el('button', 'hg-close', '← RETOUR À ALIZÉS (ÉCHAP)');
  close.addEventListener('click', closeHangar);
  overlay.appendChild(close);
  document.body.appendChild(overlay);
}

export function toggleHangar(app) {
  if (isHangarOpen()) closeHangar();
  else openHangar(app);
}

/** True when the hangar is present in this build (single-file game.html). */
export function hasHangar() {
  return typeof document !== 'undefined' && !!document.getElementById('hangar-data');
}

function readGames() {
  if (gamesRef) return gamesRef;
  const node = typeof document !== 'undefined' ? document.getElementById('hangar-data') : null;
  if (!node) return null;
  try {
    const list = JSON.parse(node.textContent || '');
    if (Array.isArray(list) && list.length) gamesRef = list;
  } catch (err) {
    gamesRef = null;
  }
  return gamesRef;
}

export function setupHangar(app) {
  if (!hasHangar()) return false;
  if (built) return true;
  built = true;
  if (!readGames()) return false;
  injectStyle();

  btn = el('button', null);
  btn.id = 'hangar-btn';
  btn.type = 'button';
  btn.textContent = `⌂ HANGAR · ${gamesRef.length} JEUX`;
  btn.addEventListener('click', (e) => { e.stopPropagation(); openHangar(app); });
  document.body.appendChild(btn);

  const tick = () => {
    if (btn) {
      const s = window.__alizes && window.__alizes.screen;
      btn.style.display = !isHangarOpen() && (s === 'title' || s === 'select') ? 'flex' : 'none';
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'h' || e.key === 'H') {
      const s = window.__alizes && window.__alizes.screen;
      if (!isHangarOpen() && (s === 'title' || s === 'select')) { e.preventDefault(); openHangar(app); }
    } else if (e.key === 'Escape' && isHangarOpen()) {
      e.preventDefault();
      closeHangar();
    }
  });
  return true;
}