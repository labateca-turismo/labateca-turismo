/* horario.js — ¿está abierto? El cálculo vive AQUÍ y en un solo sitio.
   Lo cargan tres clases de página:
     · lugares.html e index.html, ANTES que app.js (que lo usa con guarda);
     · las 232 fichas y las 12 páginas de categoría, que NO cargan app.js.
   Se prueba con `node check_horas.js`, que ejecuta este mismo archivo. */

/* HORAS:INICIO ─────────────────────────────────────────────────────
   ¿Está abierto? Lee el campo `horas` de places.json (v217). La gramática
   está en CLAUDE.md y en poner_horas.js. check_horas.js EJECUTA este
   bloque tal cual para probarlo: por eso aquí adentro no se toca el DOM
   ni ninguna variable de fuera (el idioma llega por parámetro).

   Todo se calcula en hora de Colombia (UTC-5, sin horario de verano),
   aunque el visitante traiga el celular en hora de Venezuela o de España:
   la «hora de pared» de Colombia se guarda en los campos UTC de un Date. */
/* Ojo con los nombres: un visitante que vuelve puede traer el app.js VIEJO
   en el caché del service worker, y ese todavía declara las suyas. Dos `const`
   con el mismo nombre en la misma página es SyntaxError y tumba el directorio
   entero. Por eso las de aquí se llaman HORA_* y no HR_*. */
const HORA_DIAS  = ["do","lu","ma","mi","ju","vi","sa"];   // índice = getUTCDay()
const HORA_NOCHE = 18 * 60;   // «de noche» empieza a las 6 p. m. (José, 15 sep 2026)
const HORA_MIN   = 60;        // y cuenta si atiende por lo menos una hora en esa franja
const HORA_DN = {
  es: ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'],
  en: ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'] };
const _horaCache = new WeakMap();

function hrAhora(){ return new Date(Date.now() - 5 * 3600e3); }

/* ["lu-ju 14:00-23:00","vi-do 14:00-02:00","fe cierra"] →
   { siempre, aviso, cierraFestivo, franjas:[{ dias:Set, fe, a, c } | { dias, fe, sinHora }] }
   a y c en minutos desde las 00:00; si cierra pasada la medianoche, c > 1440.
   Cualquier renglón que no entienda anula todo: mejor callar que adivinar. */
function hrParse(horas){
  if(!Array.isArray(horas) || !horas.length) return null;
  if(_horaCache.has(horas)) return _horaCache.get(horas);
  const r = { siempre:false, aviso:false, cierraFestivo:false, franjas:[] };
  let ok = true;
  for(const it of horas){
    if(it === '24h'){ r.siempre = true; continue; }
    if(it === 'aviso'){ r.aviso = true; continue; }
    if(it === 'fe cierra'){ r.cierraFestivo = true; continue; }
    const m = /^(\S+) (?:\?|(\d\d):(\d\d)-(\d\d):(\d\d))$/.exec(String(it));
    if(!m){ ok = false; break; }
    const f = { dias:new Set(), fe:false };
    for(const tok of m[1].split(',')){
      if(tok === 'todos'){ for(let i = 0; i < 7; i++) f.dias.add(i); continue; }
      if(tok === 'fe'){ f.fe = true; continue; }
      const par = tok.split('-');
      const x = HORA_DIAS.indexOf(par[0]), y = par.length > 1 ? HORA_DIAS.indexOf(par[1]) : x;
      if(x < 0 || y < 0 || par.length > 2){ ok = false; break; }
      // los rangos corren de lunes a domingo: «vi-do» es viernes, sábado y domingo
      for(let k = (x + 6) % 7; ; k = (k + 1) % 7){ f.dias.add((k + 1) % 7); if(k === (y + 6) % 7) break; }
    }
    if(!ok) break;
    if(m[2] === undefined) f.sinHora = true;
    else {
      f.a = +m[2] * 60 + +m[3];
      f.c = +m[4] * 60 + +m[5];
      if(f.c <= f.a) f.c += 1440;
    }
    r.franjas.push(f);
  }
  const out = ok ? r : null;
  _horaCache.set(horas, out);
  return out;
}

/* Festivos de Colombia: los de fecha fija, los que la Ley Emiliani (Ley 51
   de 1983) corre al lunes siguiente y los que dependen de la Pascua. */
const _horaFest = {};
function hrFestivos(y){
  if(_horaFest[y]) return _horaFest[y];
  const fecha = (mes, d) => new Date(Date.UTC(y, mes - 1, d));
  const mas = (t, n) => new Date(t.getTime() + n * 864e5);
  const aLunes = t => mas(t, (8 - t.getUTCDay()) % 7);
  // Pascua: algoritmo de Meeus/Jones/Butcher
  const qa = y % 19, qb = Math.floor(y / 100), qc = y % 100, qd = Math.floor(qb / 4), qe = qb % 4,
        qf = Math.floor((qb + 8) / 25), qg = Math.floor((qb - qf + 1) / 3),
        qh = (19 * qa + qb - qd - qg + 15) % 30, qi = Math.floor(qc / 4), qk = qc % 4,
        ql = (32 + 2 * qe + 2 * qi - qh - qk) % 7, qm = Math.floor((qa + 11 * qh + 22 * ql) / 451);
  const pascua = fecha(Math.floor((qh + ql - 7 * qm + 114) / 31), ((qh + ql - 7 * qm + 114) % 31) + 1);
  const dias = [
    ...[[1,1],[5,1],[7,20],[8,7],[12,8],[12,25]].map(([mes, d]) => fecha(mes, d)),
    ...[[1,6],[3,19],[6,29],[8,15],[10,12],[11,1],[11,11]].map(([mes, d]) => aLunes(fecha(mes, d))),
    // 9 de julio, Virgen de Chiquinquirá: Ley 2578 de 2026, que también se corre al lunes
    ...(y >= 2026 ? [aLunes(fecha(7, 9))] : []),
    // Jueves y Viernes Santo; Ascensión, Corpus Christi y Sagrado Corazón, ya corridos al lunes
    ...[-3, -2, 43, 64, 71].map(n => mas(pascua, n)),
  ];
  return (_horaFest[y] = new Set(dias.map(t => t.toISOString().slice(0, 10))));
}
function hrEsFestivo(t){ return hrFestivos(t.getUTCFullYear()).has(t.toISOString().slice(0, 10)); }

/* Las franjas que rigen en una fecha. Si el lugar dice «fe cierra», el
   festivo no abre; si alguna franja dice «fe», el festivo rigen solo esas;
   si no dice nada, el festivo cuenta como el día de la semana que es (y
   la página avisa que ese día el horario puede cambiar). */
function hrDelDia(h, t){
  const fest = hrEsFestivo(t);
  if(fest && h.cierraFestivo) return [];
  if(fest && h.franjas.some(f => f.fe)) return h.franjas.filter(f => f.fe);
  const w = t.getUTCDay();
  return h.franjas.filter(f => f.dias.has(w));
}

/* Estado en un momento (por defecto, ahora en Colombia):
     { k:'siempre' } · { k:'aviso' } · { k:'sinhora' }       (atiende hoy, hora sin confirmar)
     { k:'abierto', cierra, pronto }                         cierra: minutos desde las 00:00 de hoy
     { k:'cerrado', dias, dia, abre, porFestivo }            dias: cuántos faltan para abrir */
function hrEstado(horas, ahora){
  const h = hrParse(horas);
  if(!h) return null;
  if(h.siempre) return { k:'siempre', abierto:true };
  if(h.aviso)   return { k:'aviso' };
  ahora = ahora || hrAhora();
  const min = ahora.getUTCHours() * 60 + ahora.getUTCMinutes();
  const hoy = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate()));
  const deHoy = hrDelDia(h, hoy);
  const cierres = deHoy.filter(f => !f.sinHora && min >= f.a && min < f.c).map(f => f.c)
    .concat(hrDelDia(h, new Date(hoy.getTime() - 864e5))          // lo de anoche que pasó la medianoche
      .filter(f => !f.sinHora && f.c > 1440 && min < f.c - 1440).map(f => f.c - 1440));
  if(cierres.length){
    let cierra = Math.max(...cierres), sigue;
    while((sigue = deHoy.find(f => !f.sinHora && f.a === cierra && f.c > cierra))) cierra = sigue.c;
    return { k:'abierto', abierto:true, cierra, pronto: cierra - min <= 60 };
  }
  if(deHoy.some(f => f.sinHora)) return { k:'sinhora' };
  const porFestivo = h.cierraFestivo && hrEsFestivo(hoy);
  for(let n = 0; n <= 14; n++){
    const t = new Date(hoy.getTime() + n * 864e5);
    const fr = hrDelDia(h, t);
    const aperturas = fr.filter(f => !f.sinHora && (n > 0 || f.a > min)).map(f => f.a);
    if(aperturas.length) return { k:'cerrado', dias:n, dia:t.getUTCDay(), abre:Math.min(...aperturas), porFestivo };
    if(n > 0 && fr.some(f => f.sinHora)) return { k:'cerrado', dias:n, dia:t.getUTCDay(), abre:null, porFestivo };
  }
  return { k:'cerrado', dias:null, porFestivo };
}

function _hrPisa(h, desde, hasta){
  let mx = 0;
  for(const f of h.franjas) if(!f.sinHora) mx = Math.max(mx, Math.min(f.c, hasta) - Math.max(f.a, desde));
  return mx;
}
/* «De día»: atiende por lo menos una hora entre las 6 a. m. y las 6 p. m.
   «De noche»: por lo menos una hora entre las 6 p. m. y las 6 a. m. */
function hrDeDia(horas){
  const h = hrParse(horas);
  return !!h && (h.siempre || h.aviso || _hrPisa(h, 6 * 60, HORA_NOCHE) >= HORA_MIN);
}
function hrDeNoche(horas){
  const h = hrParse(horas);
  return !!h && (h.siempre || h.aviso || Math.max(_hrPisa(h, HORA_NOCHE, 30 * 60), _hrPisa(h, 0, 6 * 60)) >= HORA_MIN);
}
/* «Solo fines de semana»: todas sus franjas caen en viernes, sábado o
   domingo (para José, el fin de semana del pueblo empieza el viernes). */
function hrSoloFinde(horas){
  const h = hrParse(horas);
  if(!h || h.siempre || h.aviso) return false;
  const fr = h.franjas.filter(f => f.dias.size);
  return fr.length > 0 && fr.every(f => [...f.dias].every(d => d === 5 || d === 6 || d === 0));
}
/* Para ordenar «De noche»: la hora de cierre más tarde de la semana. */
function hrCierreNoche(horas){
  const h = hrParse(horas);
  if(!h) return -2;
  if(h.aviso) return -1;
  if(h.siempre) return 0;
  return Math.max(0, ...h.franjas.filter(f => !f.sinHora).map(f => f.c));
}

function hrHora(m, lg){
  m = ((m % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60), mi = m % 60, mm = mi ? ':' + String(mi).padStart(2, '0') : '';
  if(lg === 'en') return m === 0 ? 'midnight' : m === 720 ? 'noon' : (h % 12 || 12) + mm + (h < 12 ? ' am' : ' pm');
  return m === 720 ? '12 m.' : (h % 12 || 12) + mm + (h < 12 ? ' a. m.' : ' p. m.');
}
/* → { c, txt }.  c: 'ab' abierto · 'pr' cierra pronto · 'av' con aviso o sin hora · 'ce' cerrado */
function hrEtiqueta(e, lg){
  const en = lg === 'en';
  if(e.k === 'siempre') return { c:'ab', txt: en ? 'Open 24 hours' : 'Abierto 24 horas' };
  if(e.k === 'aviso')   return { c:'av', txt: en ? 'Call ahead before you go' : 'Abre con aviso previo' };
  if(e.k === 'sinhora') return { c:'av', txt: en ? 'Open today · hours not confirmed' : 'Atiende hoy · hora sin confirmar' };
  if(e.k === 'abierto') return e.pronto
    ? { c:'pr', txt: (en ? 'Closing soon · ' : 'Cierra pronto · ') + hrHora(e.cierra, lg) }
    : { c:'ab', txt: (en ? 'Open · closes ' : 'Abierto · cierra ') + hrHora(e.cierra, lg) };
  let txt = e.porFestivo ? (en ? 'Closed for the holiday' : 'Cerrado por festivo') : (en ? 'Closed' : 'Cerrado');
  if(e.dias != null){
    const cuando = e.dias === 0 ? (en ? 'opens today' : 'abre hoy')
                 : e.dias === 1 ? (en ? 'opens tomorrow' : 'abre mañana')
                 : (en ? 'opens ' : 'abre el ') + HORA_DN[en ? 'en' : 'es'][e.dia];
    txt += ' · ' + cuando + (e.abre != null ? (en ? ' at ' : ' ') + hrHora(e.abre, lg) : '');
  }
  return { c:'ce', txt };
}
/* HORAS:FIN */

/* ── La etiqueta en las páginas generadas ────────────────────────────
   Las fichas y las categorías son HTML estático y cacheado: si el estado
   viniera escrito dentro, a la hora siguiente estaría mintiendo. Lo que
   viaja en el HTML es el horario (`data-horas`), y la etiqueta se pinta
   aquí, en el navegador, con la hora de Colombia. El idioma sale del
   `lang` de la página. Se refresca cada minuto y al volver a la pestaña. */
function pintarEstados(){
  const lg = /^en/i.test(document.documentElement.lang || 'es') ? 'en' : 'es';
  document.querySelectorAll('[data-horas]').forEach(el => {
    let horas;
    try { horas = JSON.parse(el.getAttribute('data-horas')); } catch(e){ return; }
    const est = hrEstado(horas);
    if(!est) return;
    const eti = hrEtiqueta(est, lg);
    el.className = 'est-hora ' + eti.c;
    el.textContent = eti.txt;
    el.hidden = false;
  });
}
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pintarEstados);
else pintarEstados();
setInterval(() => { if(!document.hidden) pintarEstados(); }, 60000);
document.addEventListener('visibilitychange', () => { if(!document.hidden) pintarEstados(); });
