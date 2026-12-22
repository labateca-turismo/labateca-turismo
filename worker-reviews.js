/* ============================================================
   WORKER DE RESEÑAS — Labateca · Volcanes de Dios
   Reseñas de visitantes con moderación previa.

   CONFIGURACIÓN EN EL DASHBOARD:
   1. Crear base de datos D1 llamada "labateca-reviews"
      (Storage & Databases → D1 → Create) y vincularla a este
      worker con el binding "DB" (Settings → Bindings → D1).
   2. Crear el secret ADMIN_KEY (Settings → Variables) con una
      contraseña larga inventada — es la llave del panel de moderación.

   PANEL DE MODERACIÓN:
     https://labateca-reviews.labatecacolombia.workers.dev/moderar?key=TU_ADMIN_KEY
   ============================================================ */

const ALLOWED_ORIGINS = [
  'https://labateca-turismo.labatecacolombia.workers.dev',
  'http://localhost:8000',
  'http://localhost:8765',
];

const MAX_NAME = 60;
const MAX_COMMENT = 600;
const PLACE_RE = /^[a-z0-9-]{2,60}$/;
/* Solo caracteres de una URL de Cloudinary: con startsWith bastaba empezar
   bien para colar comillas y HTML en la página que pinta la foto. */
const PHOTO_RE = /^https:\/\/res\.cloudinary\.com\/dwotodtoa\/[\w.\/,%~:-]{1,400}$/;
const RATE_LIMIT = 5; // reseñas por IP por hora

const SCHEMA = `CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  place TEXT NOT NULL,
  name TEXT NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT NOT NULL,
  photo TEXT DEFAULT '',
  lang TEXT DEFAULT 'es',
  ip TEXT DEFAULT '',
  status TEXT DEFAULT 'pending',
  created_at TEXT DEFAULT (datetime('now'))
)`;

/* Contador de visitas: una sola fila (id=1) con el total acumulado. */
const VISITS_SCHEMA = `CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY,
  total INTEGER NOT NULL DEFAULT 0
)`;

/* Contador por lugar: cuántas veces tocaron "Cómo llegar" (ruta),
   "WhatsApp" (whatsapp) o "Llamar" (llamar) de cada lugar/empresa,
   agrupado por día para poder ver tendencias (hoy, últimos 7 días, total). */
const EVENTS_SCHEMA = `CREATE TABLE IF NOT EXISTS place_events (
  place TEXT NOT NULL,
  type  TEXT NOT NULL,
  day   TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (place, type, day)
)`;

/* Los tipos que /api/track acepta. Esta lista es la ÚNICA fuente de verdad:
   el panel /stats arma sus columnas desde aquí, así que añadir un tipo es
   editar solo esta línea. Antes los dos tipos estaban escritos a mano en
   cinco sitios del panel y este archivo se actualiza PEGÁNDOLO en el panel
   de Cloudflare, así que cada tipo nuevo costaba cinco ediciones.

   'llamar' llevaba meses llegando y se descartaba con un 400: lo mandan
   app.js y lugares.html desde el botón del teléfono fijo, y como trackEvent
   es fire-and-forget con el catch vacío, nadie se enteraba. Son los 7
   lugares con telFijo, que son justo los servicios del pueblo: el centro de
   salud, la alcaldía, la policía, el banco. */
const EVENT_TYPES = ['ruta', 'whatsapp', 'llamar'];

/* Cómo se llama cada tipo en el panel. Un tipo sin etiqueta sale con su
   nombre crudo: el panel no se rompe por un tipo que no esté aquí. */
const EVENT_LABEL = { ruta: 'Cómo llegar', whatsapp: 'WhatsApp', llamar: 'Llamar' };
const etiqueta = t => EVENT_LABEL[t] || t;

function json(data, status = 200, cors = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: Object.assign({ 'Content-Type': 'application/json' }, cors),
  });
}

function esc(s) {
  return String(s).replace(/[<>&"']/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    // Permitidos: el sitio, localhost, y el propio worker (el panel /moderar llama a /api/admin/*)
    const allowed = ALLOWED_ORIGINS.includes(origin) || origin === url.origin;
    const cors = {
      'Access-Control-Allow-Origin': allowed ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin',
    };

    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (origin && !allowed && url.pathname.startsWith('/api/')) {
      return json({ ok: false, error: 'Origin not allowed' }, 403, cors);
    }

    await env.DB.prepare(SCHEMA).run();

    /* ── API pública: leer reseñas aprobadas ── */
    if (url.pathname === '/api/reviews' && request.method === 'GET') {
      const place = url.searchParams.get('place') || '';
      if (!PLACE_RE.test(place)) return json({ ok: false, error: 'Bad place' }, 400, cors);
      const { results } = await env.DB
        .prepare("SELECT name, rating, comment, photo, created_at FROM reviews WHERE place = ? AND status = 'approved' ORDER BY id DESC LIMIT 50")
        .bind(place).all();
      const avg = results.length
        ? (results.reduce((s, r) => s + r.rating, 0) / results.length).toFixed(1)
        : null;
      return json({ ok: true, reviews: results, avg }, 200, cors);
    }

    /* ── API pública: enviar reseña (queda pendiente) ── */
    if (url.pathname === '/api/reviews' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ ok: false, error: 'Bad JSON' }, 400, cors); }

      const place = String(body.place || '');
      const name = String(body.name || '').trim().slice(0, MAX_NAME);
      const comment = String(body.comment || '').trim().slice(0, MAX_COMMENT);
      const rating = parseInt(body.rating, 10);
      const lang = body.lang === 'en' ? 'en' : 'es';
      let photo = String(body.photo || '');

      if (!PLACE_RE.test(place)) return json({ ok: false, error: 'Bad place' }, 400, cors);
      if (!name || !comment) return json({ ok: false, error: 'Missing fields' }, 400, cors);
      if (!(rating >= 1 && rating <= 5)) return json({ ok: false, error: 'Bad rating' }, 400, cors);
      if (photo && !PHOTO_RE.test(photo)) photo = '';

      const ip = request.headers.get('CF-Connecting-IP') || '';
      const { results: recent } = await env.DB
        .prepare("SELECT COUNT(*) AS n FROM reviews WHERE ip = ? AND created_at > datetime('now','-1 hour')")
        .bind(ip).all();
      if (recent[0].n >= RATE_LIMIT) return json({ ok: false, error: 'Too many reviews, try later' }, 429, cors);

      /* La IP solo sirve para el límite por hora: pasado un día se borra. */
      await env.DB.prepare("UPDATE reviews SET ip = '' WHERE ip <> '' AND created_at < datetime('now','-1 day')").run();

      await env.DB
        .prepare('INSERT INTO reviews (place, name, rating, comment, photo, lang, ip) VALUES (?,?,?,?,?,?,?)')
        .bind(place, name, rating, comment, photo, lang, ip).run();
      return json({ ok: true }, 200, cors);
    }

    /* ── Contador de visitas (público) ──
       GET  /api/visits → devuelve el total.
       POST /api/visits → suma 1 y devuelve el total (el sitio lo llama
       una vez por visitante por día; el resto del día solo lee con GET). */
    if (url.pathname === '/api/visits') {
      await env.DB.prepare(VISITS_SCHEMA).run();
      await env.DB.prepare('INSERT OR IGNORE INTO visits (id, total) VALUES (1, 0)').run();
      if (request.method === 'POST') {
        await env.DB.prepare('UPDATE visits SET total = total + 1 WHERE id = 1').run();
      }
      const { results } = await env.DB.prepare('SELECT total FROM visits WHERE id = 1').all();
      return json({ ok: true, total: results.length ? results[0].total : 0 }, 200, cors);
    }

    /* ── Contador por lugar (público) ──
       POST /api/track  body {place, type}  (type = 'ruta' | 'whatsapp')
       Suma 1 al lugar/tipo del día. Lo llama el sitio con sendBeacon
       cuando alguien toca "Cómo llegar" o "WhatsApp" de un lugar. */
    if (url.pathname === '/api/track' && request.method === 'POST') {
      let body;
      try { body = JSON.parse((await request.text()) || '{}'); } catch { return json({ ok: false, error: 'Bad JSON' }, 400, cors); }
      const place = String(body.place || '');
      const type = String(body.type || '');
      if (!PLACE_RE.test(place)) return json({ ok: false, error: 'Bad place' }, 400, cors);
      if (!EVENT_TYPES.includes(type)) return json({ ok: false, error: 'Bad type' }, 400, cors);
      await env.DB.prepare(EVENTS_SCHEMA).run();
      const day = new Date().toISOString().slice(0, 10);
      await env.DB.prepare(
        `INSERT INTO place_events (place, type, day, count) VALUES (?, ?, ?, 1)
         ON CONFLICT(place, type, day) DO UPDATE SET count = count + 1`
      ).bind(place, type, day).run();
      return json({ ok: true }, 200, cors);
    }

    /* ── Moderación (requiere ADMIN_KEY) ── */
    const key = url.searchParams.get('key') || '';
    const isAdmin = env.ADMIN_KEY && key === env.ADMIN_KEY;

    if (url.pathname === '/moderar') {
      if (!isAdmin) return new Response('Acceso denegado. Usa /moderar?key=TU_ADMIN_KEY', { status: 403 });
      const { results } = await env.DB
        .prepare("SELECT * FROM reviews WHERE status = 'pending' ORDER BY id ASC LIMIT 100").all();
      const rows = results.map(r => `
        <div class="card">
          <div class="meta"><b>${esc(r.name)}</b> · ${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)} · <code>${esc(r.place)}</code> · ${esc(r.created_at)}</div>
          <p>${esc(r.comment)}</p>
          ${r.photo ? `<img src="${esc(r.photo)}" loading="lazy">` : ''}
          <div class="acts">
            <button class="ok" onclick="act(${r.id},'approve')">✓ Aprobar</button>
            <button class="no" onclick="act(${r.id},'reject')">✕ Rechazar</button>
          </div>
        </div>`).join('') || '<p>🎉 No hay reseñas pendientes.</p>';
      return new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Moderación · Labateca</title>
<style>
body{font-family:system-ui;background:#f5efe3;color:#16352a;max-width:680px;margin:0 auto;padding:24px}
h1{font-size:1.4rem;margin-bottom:18px}
.card{background:#fff;border-radius:14px;padding:16px 18px;margin-bottom:14px;box-shadow:0 3px 10px rgba(22,53,42,.08)}
.meta{font-size:.82rem;color:#666;margin-bottom:8px}
.card p{font-size:.95rem;line-height:1.5;margin-bottom:10px}
.card img{max-width:220px;max-height:160px;border-radius:10px;display:block;margin-bottom:10px}
.acts{display:flex;gap:10px}
button{border:none;border-radius:99px;padding:9px 22px;font-weight:700;cursor:pointer;font-size:.9rem}
.ok{background:#16352a;color:#fff}.no{background:#eee;color:#a33}
</style></head><body>
<h1>🛡️ Moderación de reseñas (${results.length} pendientes)</h1>${rows}
<script>
async function act(id, action){
  const r = await fetch('/api/admin/' + action + '?key=' + encodeURIComponent('${key}'), {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ id })
  });
  const j = await r.json();
  if (j.ok) location.reload(); else alert(j.error || 'Error');
}
</'+'script></body></html>`.replace("</'+'script>", '<\/script>'), {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    /* ── Panel de estadísticas por lugar (requiere ADMIN_KEY) ──
       El pivote se hace en JavaScript, no en SQL. Antes los dos tipos
       estaban escritos a mano en cinco sitios —los CASE WHEN, el ORDER BY,
       los acumuladores, los <td> con su colspan, y la cabecera con el pie—,
       así que añadir un tipo costaba cinco ediciones y otra pegada de este
       archivo en el panel de Cloudflare. Ahora las columnas salen de
       EVENT_TYPES y no hay que volver a tocar esto.

       Traer la tabla entera no cuesta nada: son 116 lugares por unos pocos
       tipos por día, y a 14 visitas diarias eso crece despacio. Y así no
       hay que armar SQL pegando valores de 'type' en una cadena. */
    if (url.pathname === '/stats') {
      if (!isAdmin) return new Response('Acceso denegado. Usa /stats?key=TU_ADMIN_KEY', { status: 403 });
      await env.DB.prepare(EVENTS_SCHEMA).run();
      const { results } = await env.DB
        .prepare('SELECT place, type, day, count FROM place_events').all();

      /* Igual que el date('now','-7 day') de antes: en UTC, no en hora de
         Colombia. La ventana es orientativa, no contable. */
      const corte = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);

      /* Los tipos declarados, más cualquiera que ya esté en la base: así
         retirar un tipo de EVENT_TYPES no le borra la historia al panel. */
      const tipos = EVENT_TYPES.slice();
      for (const r of results) if (!tipos.includes(r.type)) tipos.push(r.type);

      const porLugar = new Map();
      const tot = {}, tot7 = {};
      for (const t of tipos) { tot[t] = 0; tot7[t] = 0; }
      for (const r of results) {
        let f = porLugar.get(r.place);
        if (!f) { f = { total: 0 }; porLugar.set(r.place, f); }
        f[r.type] = (f[r.type] || 0) + r.count;
        f.total += r.count;
        tot[r.type] = (tot[r.type] || 0) + r.count;
        if (r.day > corte) {
          f[r.type + ':7'] = (f[r.type + ':7'] || 0) + r.count;
          tot7[r.type] = (tot7[r.type] || 0) + r.count;
        }
      }

      const lugares = [...porLugar.entries()].sort((a, b) => b[1].total - a[1].total);
      const nCols = tipos.length + 2;
      const granTotal = tipos.reduce((s, t) => s + (tot[t] || 0), 0);
      const sie = n => n ? '<span class="s"> · +' + n + ' (7d)</span>' : '';

      const rows = lugares.map(([place, f]) => `<tr>
          <td><code>${esc(place)}</code></td>
          ${tipos.map(t => `<td class="n">${f[t] || 0}${sie(f[t + ':7'])}</td>`).join('')}
          <td class="n b">${f.total}</td>
        </tr>`).join('')
        || `<tr><td colspan="${nCols}" style="text-align:center;color:#888;padding:24px">Aún no hay datos. Aparecerán cuando alguien toque un botón de contacto.</td></tr>`;

      return new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Estadísticas · Labateca</title>
<style>
body{font-family:system-ui;background:#f5efe3;color:#16352a;max-width:860px;margin:0 auto;padding:24px}
h1{font-size:1.4rem;margin-bottom:4px}p.sub{color:#666;margin:0 0 18px;font-size:.9rem}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 3px 10px rgba(22,53,42,.08)}
th,td{padding:11px 14px;text-align:left;border-bottom:1px solid #f0eae0}
th{background:#16352a;color:#fff;font-size:.8rem;text-transform:uppercase;letter-spacing:.04em}
td.n{text-align:right;font-variant-numeric:tabular-nums}td.b{font-weight:800}
.s{color:#3a8f6a;font-size:.78rem}code{background:#efe7d8;padding:2px 6px;border-radius:6px;font-size:.85rem}
tfoot td{font-weight:800;background:#faf6ee}
</style></head><body>
<h1>📊 Estadísticas por lugar</h1>
<p class="sub">Cuántas <b>visitas</b> tocaron cada botón de contacto: una por visita y por botón, no por clic. El “+N (7d)” es lo de los últimos 7 días.</p>
<table>
<thead><tr><th>Lugar</th>${tipos.map(t => `<th style="text-align:right">${esc(etiqueta(t))}</th>`).join('')}<th style="text-align:right">Total</th></tr></thead>
<tbody>${rows}</tbody>
<tfoot><tr><td>TOTAL (${lugares.length} lugares)</td>${tipos.map(t => `<td class="n">${tot[t] || 0}${sie(tot7[t])}</td>`).join('')}<td class="n">${granTotal}</td></tr></tfoot>
</table>
</body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    if ((url.pathname === '/api/admin/approve' || url.pathname === '/api/admin/reject') && request.method === 'POST') {
      if (!isAdmin) return json({ ok: false, error: 'Forbidden' }, 403);
      let body;
      try { body = await request.json(); } catch { return json({ ok: false, error: 'Bad JSON' }, 400); }
      const id = parseInt(body.id, 10);
      if (!id) return json({ ok: false, error: 'Bad id' }, 400);
      if (url.pathname.endsWith('approve')) {
        await env.DB.prepare("UPDATE reviews SET status = 'approved' WHERE id = ?").bind(id).run();
      } else {
        await env.DB.prepare('DELETE FROM reviews WHERE id = ?').bind(id).run();
      }
      return json({ ok: true });
    }

    return json({ ok: true, service: 'Reseñas de Labateca Turismo' }, 200, cors);
  },
};
