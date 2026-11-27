/* Evolución mes a mes de Cala: cierres mensuales, serie histórica, logros y gráficos.
   Lo usan Mi Cala, el cierre del mes, el panel del asesor y las funciones del servidor.
   Necesita cala-diagnostico.js cargado antes. */
(function () {
  var D = window.calaDiag;
  var VERSION_INDICE = 1;

  // ---------- Grupos del cierre (versión corta del diagnóstico) ----------
  function slug(t) { return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''); }
  var GRUPOS_FIJOS = D.FIJOS.map(function (g) { return { k: slug(g.g), t: g.g, items: g.items.map(function (i) { return i.k; }) }; });
  var GRUPOS_VARIABLES = [
    { k: 'supermercado', t: 'Supermercado y bebidas', items: ['supermercado'] },
    { k: 'afuera', t: 'Comidas afuera y delivery', items: ['comidas_afuera', 'delivery'] },
    { k: 'transporte', t: 'Transporte', h: 'nafta, colectivo, Uber, peajes, service', items: ['nafta', 'transporte_publico', 'uber', 'peajes', 'service_auto'] },
    { k: 'personales', t: 'Ropa y cuidado personal', h: 'ropa, peluquería, compras personales', items: ['indumentaria', 'peluqueria', 'lavanderia', 'compras_impulsivas'] },
    { k: 'ocio', t: 'Salidas, ocio y viajes', h: 'salidas, deportes, viajes, regalos, cursos', items: ['salidas', 'deportes', 'viajes', 'regalos', 'cursos'] },
    { k: 'hormiga', t: 'Otros y gastos hormiga', items: ['hormiga'] }
  ];

  // ---------- Períodos ----------
  var MESES = D.MESES;
  function periodoDe(fecha) { var f = new Date(fecha); return f.getFullYear() + '-' + String(f.getMonth() + 1).padStart(2, '0') + '-01'; }
  function sumarMeses(periodo, n) { var p = periodo.split('-').map(Number); var f = new Date(p[0], p[1] - 1 + n, 1); return periodoDe(f); }
  function mesAnterior(hoy) { return sumarMeses(periodoDe(hoy || new Date()), -1); }
  function periodoTexto(periodo, conAnio) { var p = String(periodo).split('-').map(Number); return MESES[p[1] - 1] + (conAnio === false ? '' : ' ' + p[0]); }
  function periodoCorto(periodo) { var p = String(periodo).split('-').map(Number); return MESES[p[1] - 1].slice(0, 3) + (p[1] === 1 ? ' ' + String(p[0]).slice(2) : ''); }

  // ---------- Conversión entre diagnóstico, cierre y formulario ----------
  function num(x) { return x && Number(x.m) ? Number(x.m) : 0; }
  // Suma montos por grupo y moneda. Sirve para el diagnóstico (ítems) y para cierres (claves de grupo).
  function porGrupo(obj, grupos) {
    obj = obj || {};
    var out = {};
    grupos.forEach(function (g) {
      var ars = 0, usd = 0;
      g.items.forEach(function (k) { var x = obj[k]; if (x) { if (x.c === 'USD') usd += num(x); else ars += num(x); } });
      var a = g.items.indexOf(g.k) >= 0 ? null : obj[g.k], b = obj[g.k + '__usd'];
      if (a) { if (a.c === 'USD') usd += num(a); else ars += num(a); }
      if (b) usd += num(b);
      out[g.k] = { ars: ars || null, usd: usd || null };
    });
    return out;
  }
  function totalesMoneda(obj) {
    var ars = 0, usd = 0;
    Object.keys(obj || {}).forEach(function (k) { var x = obj[k]; if (!x) return; if (x.c === 'USD') usd += num(x); else ars += num(x); });
    return { ars: ars || null, usd: usd || null };
  }
  // Datos para precargar el formulario a partir de un cierre o del diagnóstico
  function precarga(fuente) {
    if (!fuente) return null;
    var de = fuente.deudas || {};
    return {
      ingresos: totalesMoneda(fuente.ingresos),
      fijos: porGrupo(fuente.gastos_fijos, GRUPOS_FIJOS),
      variables: porGrupo(fuente.gastos_variables, GRUPOS_VARIABLES),
      tarjeta: de.tarjeta || null,
      tarjeta_saldo: num(de.tarjeta_saldo) || null,
      cuotas_tarjeta: num(de.cuotas_tarjeta) || null,
      prestamo_saldo: num(de.prestamo_saldo) || null,
      ahorro_ars: fuente.ahorro_ars == null ? null : Number(fuente.ahorro_ars),
      ahorro_usd: fuente.ahorro_usd == null ? null : Number(fuente.ahorro_usd),
      dolar_referencia: Number(fuente.dolar_referencia) || null
    };
  }
  function parMonedas(clave, par) {
    var o = {};
    if (par && par.ars) o[clave] = { m: par.ars, c: 'ARS' };
    if (par && par.usd) o[clave + '__usd'] = { m: par.usd, c: 'USD' };
    return o;
  }
  // Del formulario (misma forma que precarga) a las columnas de la tabla cierres
  function aCierre(f) {
    var fijos = {}, vars = {};
    GRUPOS_FIJOS.forEach(function (g) { Object.assign(fijos, parMonedas(g.k, f.fijos[g.k])); });
    GRUPOS_VARIABLES.forEach(function (g) { Object.assign(vars, parMonedas(g.k, f.variables[g.k])); });
    var deudas = { tarjeta: f.tarjeta || null };
    if (f.tarjeta === 'pago_parcial' && f.tarjeta_saldo) deudas.tarjeta_saldo = { m: f.tarjeta_saldo, c: 'ARS' };
    if (f.cuotas_tarjeta) deudas.cuotas_tarjeta = { m: f.cuotas_tarjeta, c: 'ARS' };
    if (f.prestamo_saldo) deudas.prestamo_saldo = { m: f.prestamo_saldo, c: 'ARS' };
    return {
      ingresos: parMonedas('ingresos', f.ingresos), gastos_fijos: fijos, gastos_variables: vars, deudas: deudas,
      ahorro_ars: f.ahorro_ars || 0, ahorro_usd: f.ahorro_usd || 0, dolar_referencia: f.dolar_referencia || D.DOLAR_POR_DEFECTO
    };
  }
  // Un cierre combinado con el diagnóstico (objetivos, meta de fondo, perfil) para calcular igual que siempre
  function combinar(diag, cierre) {
    if (!cierre) return diag;
    return Object.assign({}, diag, {
      ingresos: cierre.ingresos, gastos_fijos: cierre.gastos_fijos, gastos_variables: cierre.gastos_variables, deudas: cierre.deudas,
      ahorro_ars: cierre.ahorro_ars, ahorro_usd: cierre.ahorro_usd, dolar_referencia: cierre.dolar_referencia
    });
  }
  // Foto del Índice al momento del cierre: si la fórmula cambia, la historia no se reescribe
  function fotoIndice(diag, cierre) {
    var ix = D.indiceCala(combinar(diag, cierre));
    return { v: VERSION_INDICE, total: ix.total, banda: ix.banda ? ix.banda.nombre : null, color: ix.banda ? ix.banda.color : null,
      pilares: ix.pilares.map(function (p) { return { k: p.k, puntos: p.puntos }; }) };
  }

  // ---------- Serie histórica ----------
  function factorIPC(ipc, periodo) {
    if (!ipc || !ipc.length) return 1;
    var orden = ipc.slice().sort(function (a, b) { return a.periodo < b.periodo ? -1 : 1; });
    var ult = Number(orden[orden.length - 1].indice);
    var base = null;
    for (var i = 0; i < orden.length; i++) { if (orden[i].periodo <= periodo) base = Number(orden[i].indice); }
    return base ? ult / base : 1;
  }
  function serie(diag, cierres, ipc) {
    var puntos = [];
    var cs = (cierres || []).slice().sort(function (a, b) { return a.periodo < b.periodo ? -1 : 1; });
    function punto(etq, periodo, fuente, cierre) {
      var d = combinar(diag, cierre), c = D.calcular(d);
      var ix = cierre && cierre.indice && cierre.indice.total != null ? cierre.indice : fotoIndice(diag, cierre);
      var dl = c.dolar, ars = Number(d.ahorro_ars) || 0, usd = Number(d.ahorro_usd) || 0;
      return {
        etiqueta: etq, periodo: periodo, fuente: fuente, cierre: cierre || null,
        indice: ix.total, banda: ix.banda, color: ix.color, pilares: ix.pilares,
        ingresos: c.ingresos, gastos: c.gastos, fijos: c.fijos, variables: c.variables, ahorro: c.ahorro, tasa: c.tasa,
        meses: c.mesesCubiertos, dolar: dl,
        patrimonioUSD: usd + (dl ? ars / dl : 0), patrimonioARS: ars + usd * dl,
        patrimonioReal: (ars + usd * dl) * factorIPC(ipc, periodo),
        tarjeta: (d.deudas || {}).tarjeta || null
      };
    }
    if (diag) puntos.push(punto('Inicio', periodoDe(diag.completado_at || diag.actualizado_at || new Date()), 'diagnostico', null));
    cs.forEach(function (c) { puntos.push(punto(periodoCorto(c.periodo), c.periodo, 'cierre', c)); });
    return puntos;
  }

  // ---------- Logros ----------
  function logros(diag, puntos) {
    var out = [], proximos = [];
    var ini = puntos[0], cierres = puntos.filter(function (p) { return p.fuente === 'cierre'; });
    if (!cierres.length) return { hechos: out, proximo: { t: 'Tu primer cierre del mes', i: 'ti-calendar-check' } };
    out.push({ t: 'Primer cierre', cuando: cierres[0].periodo, i: 'ti-calendar-check' });
    var p20 = cierres.find(function (p) { return p.tasa !== null && p.tasa >= 0.2; });
    if (p20 && !(ini.tasa >= 0.2 && p20 === cierres[0])) out.push({ t: 'Ahorraste el 20% de tus ingresos', cuando: p20.periodo, i: 'ti-target' });
    else if (!p20) proximos.push({ t: 'Ahorrar el 20% de tus ingresos', i: 'ti-target' });
    var arrastraba = ini.tarjeta === 'pago_parcial';
    var saldo = null;
    puntos.forEach(function (p, i) { if (i && arrastraba && p.tarjeta && p.tarjeta !== 'pago_parcial' && !saldo) saldo = p; if (p.tarjeta === 'pago_parcial') arrastraba = true; });
    if (saldo) out.push({ t: 'Dejaste de arrastrar saldo de tarjeta', cuando: saldo.periodo, i: 'ti-credit-card' });
    var meta = Number(diag && diag.fondo_meses_objetivo) || 3;
    [1, 3, meta].filter(function (v, i, arr) { return arr.indexOf(v) === i; }).forEach(function (m) {
      var p = cierres.find(function (x) { return x.meses !== null && x.meses >= m; });
      var t = m === meta ? 'Completaste tu fondo de emergencia (' + m + ' meses)' : 'Fondo de emergencia de ' + m + (m === 1 ? ' mes' : ' meses');
      if (p && !(ini.meses >= m)) out.push({ t: t, cuando: p.periodo, i: 'ti-shield-check' });
      else if (!p && !(ini.meses >= m)) proximos.push({ t: t.replace('Completaste tu', 'Completar tu'), i: 'ti-shield' });
    });
    if (ini.indice != null) {
      var p10 = cierres.find(function (x) { return x.indice != null && x.indice >= ini.indice + 10; });
      if (p10) out.push({ t: 'Subiste 10 puntos tu Índice', cuando: p10.periodo, i: 'ti-trending-up' });
      else proximos.push({ t: 'Subir 10 puntos tu Índice', i: 'ti-trending-up' });
    }
    var racha = 1, mejor = 1;
    for (var i = 1; i < cierres.length; i++) { racha = sumarMeses(cierres[i - 1].periodo, 1) === cierres[i].periodo ? racha + 1 : 1; mejor = Math.max(mejor, racha); }
    if (mejor >= 3) out.push({ t: mejor + ' cierres seguidos', cuando: null, i: 'ti-flame' });
    else proximos.push({ t: '3 cierres seguidos', i: 'ti-flame' });
    out.sort(function (a, b) { return (a.cuando || '9') < (b.cuando || '9') ? -1 : 1; });
    return { hechos: out, proximo: proximos[0] || null };
  }

  // ---------- Objetivos: aportes acumulados ----------
  function progresoObjetivos(diag, cierres) {
    var objs = Array.isArray(diag && diag.objetivos) ? diag.objetivos.filter(function (o) { return o && o.que; }) : [];
    return objs.map(function (o, i) {
      var acum = (cierres || []).reduce(function (t, c) { var a = (c.aportes || {})[String(i)]; return t + (a ? Number(a.m) || 0 : 0); }, 0);
      return { i: i, que: o.que, moneda: o.moneda === 'USD' ? 'USD' : 'ARS', monto: Number(o.monto) || null, fecha: o.fecha, acumulado: acum,
        avance: o.monto ? Math.min(1, acum / Number(o.monto)) : null };
    });
  }

  // ---------- Gráficos (SVG, sin dependencias) ----------
  var ESC = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var COLOR = { linea: '#2C66B5', ahorro: '#119B7F', grid: '#E7E1D5', base: '#D8D1C4', texto: '#8A8576', tinta: '#383F45' };
  function escala(min, max, h, top) { return function (v) { return top + h - (v - min) / (max - min) * h; }; }
  function graficoLinea(puntos, o) {
    var W = o.W || 640, H = o.alto || 200, L = 40, R = 16, T = 14, B = 26, w = W - L - R, h = H - T - B;
    var vals = puntos.map(function (p) { return p.y; }).filter(function (v) { return v != null; });
    if (!vals.length) return '';
    var min = o.min != null ? o.min : Math.min.apply(null, vals), max = o.max != null ? o.max : Math.max.apply(null, vals);
    if (o.min == null) { var pad = (max - min) * 0.15 || Math.abs(max) * 0.1 || 1; min = Math.max(o.piso != null ? o.piso : -Infinity, min - pad); max = max + pad; }
    var y = escala(min, max, h, T), n = puntos.length, x = function (i) { return L + (n === 1 ? w / 2 : i / (n - 1) * w); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="' + ESC(o.aria) + '" style="display:block;overflow:visible">';
    (o.bandas || []).forEach(function (b) {
      var t = y(Math.min(b[1], max)), bb = y(Math.max(b[0], min)); if (bb > t) s += '<rect x="' + L + '" y="' + t + '" width="' + w + '" height="' + (bb - t) + '" fill="' + b[2] + '"/>';
    });
    var ticks = o.ticks || [min, (min + max) / 2, max];
    ticks.forEach(function (v) { s += '<line x1="' + L + '" x2="' + (L + w) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="' + COLOR.grid + '" stroke-width="1"/>' +
      '<text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="11" fill="' + COLOR.texto + '">' + ESC(o.fmtEje ? o.fmtEje(v) : Math.round(v)) + '</text>'; });
    if (o.referencia != null && o.referencia >= min && o.referencia <= max) s += '<line x1="' + L + '" x2="' + (L + w) + '" y1="' + y(o.referencia) + '" y2="' + y(o.referencia) + '" stroke="' + COLOR.tinta + '" stroke-width="1" stroke-dasharray="4 4" opacity=".55"/>';
    var d = '', primero = true;
    puntos.forEach(function (p, i) { if (p.y == null) return; d += (primero ? 'M' : 'L') + x(i) + ' ' + y(p.y); primero = false; });
    s += '<path d="' + d + '" fill="none" stroke="' + (o.color || COLOR.linea) + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
    puntos.forEach(function (p, i) {
      s += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="11" fill="' + COLOR.texto + '">' + ESC(p.x) + '</text>';
      if (p.y == null) return;
      var ult = i === n - 1;
      s += '<g><circle cx="' + x(i) + '" cy="' + y(p.y) + '" r="' + (ult ? 5 : 4) + '" fill="' + (o.color || COLOR.linea) + '" stroke="#FBFAF6" stroke-width="2"/>' +
        '<circle cx="' + x(i) + '" cy="' + y(p.y) + '" r="14" fill="transparent"><title>' + ESC(p.x + ': ' + (o.fmt ? o.fmt(p.y) : p.y)) + '</title></circle></g>';
      if (ult || i === 0) s += '<text x="' + x(i) + '" y="' + (y(p.y) - 11) + '" text-anchor="' + (n > 1 && ult ? 'end' : 'start') + '" font-size="12" font-weight="600" fill="' + COLOR.tinta + '">' + ESC(o.fmt ? o.fmt(p.y) : p.y) + '</text>';
    });
    return s + '</svg>';
  }
  function graficoBarras(puntos, o) {
    var W = o.W || 640, H = o.alto || 170, L = 40, R = 16, T = 14, B = 26, w = W - L - R, h = H - T - B;
    var vals = puntos.map(function (p) { return p.y; }).filter(function (v) { return v != null; });
    if (!vals.length) return '';
    var min = Math.min(0, Math.min.apply(null, vals)), max = Math.max(o.maxMin || 0, Math.max.apply(null, vals)) * 1.15;
    var y = escala(min, max, h, T), n = puntos.length, paso = w / n, bw = Math.min(28, paso * 0.55);
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="' + ESC(o.aria) + '" style="display:block;overflow:visible">';
    (o.ticks || [0, max / 2]).forEach(function (v) { s += '<line x1="' + L + '" x2="' + (L + w) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="' + COLOR.grid + '"/>' +
      '<text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="11" fill="' + COLOR.texto + '">' + ESC(o.fmtEje ? o.fmtEje(v) : v) + '</text>'; });
    puntos.forEach(function (p, i) {
      var cx = L + paso * i + paso / 2;
      s += '<text x="' + cx + '" y="' + (H - 6) + '" text-anchor="middle" font-size="11" fill="' + COLOR.texto + '">' + ESC(p.x) + '</text>';
      if (p.y == null) return;
      var y0 = y(0), y1 = y(p.y), top = Math.min(y0, y1), alto = Math.max(1, Math.abs(y0 - y1)), r = Math.min(4, alto / 2, bw / 2);
      var col = p.y < 0 ? '#C46E36' : (o.color || COLOR.ahorro);
      var path = p.y >= 0
        ? 'M' + (cx - bw / 2) + ' ' + (top + alto) + 'V' + (top + r) + 'Q' + (cx - bw / 2) + ' ' + top + ' ' + (cx - bw / 2 + r) + ' ' + top + 'H' + (cx + bw / 2 - r) + 'Q' + (cx + bw / 2) + ' ' + top + ' ' + (cx + bw / 2) + ' ' + (top + r) + 'V' + (top + alto) + 'Z'
        : 'M' + (cx - bw / 2) + ' ' + top + 'V' + (top + alto - r) + 'Q' + (cx - bw / 2) + ' ' + (top + alto) + ' ' + (cx - bw / 2 + r) + ' ' + (top + alto) + 'H' + (cx + bw / 2 - r) + 'Q' + (cx + bw / 2) + ' ' + (top + alto) + ' ' + (cx + bw / 2) + ' ' + (top + alto - r) + 'V' + top + 'Z';
      s += '<path d="' + path + '" fill="' + col + '"><title>' + ESC(p.x + ': ' + (o.fmt ? o.fmt(p.y) : p.y)) + '</title></path>';
      if (i === n - 1) s += '<text x="' + cx + '" y="' + (p.y >= 0 ? top - 6 : top + alto + 14) + '" text-anchor="middle" font-size="12" font-weight="600" fill="' + COLOR.tinta + '">' + ESC(o.fmt ? o.fmt(p.y) : p.y) + '</text>';
    });
    s += '<line x1="' + L + '" x2="' + (L + w) + '" y1="' + y(0) + '" y2="' + y(0) + '" stroke="' + COLOR.base + '"/>';
    if (o.referencia != null) s += '<line x1="' + L + '" x2="' + (L + w) + '" y1="' + y(o.referencia) + '" y2="' + y(o.referencia) + '" stroke="' + COLOR.tinta + '" stroke-dasharray="4 4" opacity=".55"/>' +
      '<text x="' + (L + w) + '" y="' + (y(o.referencia) - 5) + '" text-anchor="end" font-size="11" fill="' + COLOR.tinta + '" opacity=".7">' + ESC(o.refTexto || '') + '</text>';
    return s + '</svg>';
  }

  // ---------- Vista completa de evolución ----------
  var BANDAS_FONDO = [[0, 40, 'rgba(220,60,61,.07)'], [40, 60, 'rgba(241,138,89,.09)'], [60, 80, 'rgba(251,179,21,.10)'], [80, 100, 'rgba(10,172,35,.08)']];
  var mesesTxt = function (m) { return m == null ? '–' : m < 1 ? (m <= 0 ? '0 meses' : 'menos de 1 mes') : (Math.floor(m * 10) / 10).toLocaleString('es-AR') + (Math.floor(m * 10) / 10 === 1 ? ' mes' : ' meses'); };
  var usd = function (v) { return 'US$ ' + Math.round(v || 0).toLocaleString('es-AR'); };
  var compacto = function (v) { var a = Math.abs(v); return (v < 0 ? '-' : '') + (a >= 1e6 ? (Math.round(a / 1e5) / 10).toLocaleString('es-AR') + ' M' : a >= 1e3 ? (a < 1e4 ? (Math.round(a / 100) / 10) : Math.round(a / 1e3)).toLocaleString('es-AR') + ' mil' : Math.round(a)); };
  function asegurarEstilos() {
    if (document.getElementById('evo-css')) return;
    var st = document.createElement('style'); st.id = 'evo-css';
    st.textContent = '.evo-hero{display:flex;align-items:baseline;gap:14px;flex-wrap:wrap}.evo-hero .n{font-family:Fraunces,serif;font-variation-settings:"opsz" 144,"wght" 380;font-size:64px;line-height:1}' +
      '.evo-delta{display:inline-flex;align-items:center;gap:6px;font-size:13.5px;font-weight:600;border-radius:100px;padding:4px 12px;background:var(--bruma)}.evo-delta.up{background:#E5EEE6;color:#2f6b3b}.evo-delta.down{background:#F6E7E1;color:#A4513B}' +
      '.evo-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:22px 0 8px}.evo-kpi{background:#fff;border:1px solid var(--linea);border-radius:16px;padding:14px 16px}' +
      '.evo-kpi .k{font-size:12px;color:var(--muted);font-weight:600}.evo-kpi .v{font-family:Fraunces,serif;font-variation-settings:"opsz" 144,"wght" 420;font-size:22px;margin-top:2px;white-space:nowrap}.evo-kpi .s{font-size:12.5px;color:var(--muted)}' +
      '.evo-graf{margin-top:26px}.evo-graf h3{font-size:14px;font-weight:600;margin-bottom:2px}.evo-graf p.sub{font-size:12.5px;color:var(--muted);margin-bottom:8px}' +
      '.evo-toggle{display:inline-flex;border:1px solid var(--linea);border-radius:100px;overflow:hidden;margin-bottom:6px}.evo-toggle button{font:inherit;font-size:12.5px;font-weight:600;border:0;background:transparent;padding:6px 12px;cursor:pointer;color:var(--tinta)}.evo-toggle button.on{background:var(--tinta);color:var(--papel)}' +
      '.evo-logros{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.evo-logro{display:inline-flex;align-items:center;gap:8px;font-size:13.5px;border:1px solid var(--linea);background:#fff;border-radius:100px;padding:6px 12px}.evo-logro.prox{border-style:dashed;background:transparent;color:var(--muted)}' +
      '.evo-logro b{width:20px;height:20px;border-radius:50%;background:#E5EEE6;color:#2f6b3b;display:grid;place-items:center;font-size:12px}.evo-logro.prox b{background:var(--bruma);color:var(--muted)}' +
      '.evo-obj{padding:12px 0;border-top:1px solid var(--linea)}.evo-obj:first-child{border-top:0}.evo-bar{height:8px;background:var(--bruma);border-radius:6px;margin:8px 0 4px;overflow:hidden}.evo-bar i{display:block;height:100%;background:#119B7F;border-radius:6px}' +
      '.evo-hist{width:100%;border-collapse:collapse;font-size:14px;margin-top:8px}.evo-hist th{text-align:left;font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);padding:8px 6px;border-bottom:1px solid var(--linea)}' +
      '.evo-hist td{padding:9px 6px;white-space:nowrap;border-bottom:1px solid var(--linea);font-variant-numeric:tabular-nums}.evo-hist .r{text-align:right}.evo-hist td.evo-nota{font-size:13px;color:var(--muted);font-style:italic;white-space:normal}' +
      '@media(max-width:720px){.evo-kpis{grid-template-columns:1fr 1fr}.evo-hero .n{font-size:52px}.evo-hist .evo-opt{display:none}}';
    document.head.appendChild(st);
  }
  function delta(a, b, fmt, invertir) {
    if (a == null || b == null) return '';
    var d = b - a; if (Math.abs(d) < 1e-9) return '<span class="evo-delta">igual que al inicio</span>';
    var up = invertir ? d < 0 : d > 0;
    return '<span class="evo-delta ' + (up ? 'up' : 'down') + '">' + (d > 0 ? '▲ +' : '▼ ') + fmt(d) + ' desde el inicio</span>';
  }
  function render(cont, diag, cierres, ipc, opciones) {
    opciones = opciones || {};
    asegurarEstilos();
    var ps = serie(diag, cierres, ipc), ini = ps[0], hoy = ps[ps.length - 1], quien = opciones.asesor ? 'Su' : 'Tu';
    var meses = ps.length - 1;
    var AW = Math.max(320, Math.min(640, cont.clientWidth || (window.innerWidth ? window.innerWidth - 90 : 640)));
    var h = '<div class="evo-hero"><span class="n">' + (hoy.indice == null ? '–' : hoy.indice) + '</span><span class="muted" style="font-size:15px">' + quien + ' Índice CALA ' + (meses ? 'en ' + periodoTexto(hoy.periodo) : 'al inicio') + '</span>' +
      (meses ? delta(ini.indice, hoy.indice, function (d) { return Math.abs(d) + ' puntos'; }) : '') + '</div>' +
      '<p class="muted" style="font-size:13.5px;margin-top:6px">' + (meses ? meses + (meses === 1 ? ' cierre cargado' : ' cierres cargados') + ' desde el diagnóstico inicial.' : 'Todavía no hay cierres: este es el punto de partida.') + '</p>';
    h += '<div class="evo-kpis">' +
      '<div class="evo-kpi"><div class="k">Ahorro del mes</div><div class="v">' + D.pct(hoy.tasa) + '</div><div class="s">al inicio: ' + D.pct(ini.tasa) + '</div></div>' +
      '<div class="evo-kpi"><div class="k">Fondo de emergencia</div><div class="v">' + mesesTxt(hoy.meses) + '</div><div class="s">al inicio: ' + mesesTxt(ini.meses) + '</div></div>' +
      '<div class="evo-kpi"><div class="k">Ahorros en dólares</div><div class="v">' + usd(hoy.patrimonioUSD) + '</div><div class="s">al inicio: ' + usd(ini.patrimonioUSD) + '</div></div>' +
      '<div class="evo-kpi"><div class="k">Ahorros en pesos de hoy</div><div class="v">$ ' + compacto(hoy.patrimonioReal) + '</div><div class="s">al inicio: $ ' + compacto(ini.patrimonioReal) + '</div></div></div>';
    if (meses) {
      var etq = ps.map(function (p) { return p.etiqueta; });
      h += '<div class="evo-graf"><h3>Índice CALA, mes a mes</h3><p class="sub">El fondo marca las bandas: crítica, requiere ajustes, buena y excelente.</p>' +
        graficoLinea(ps.map(function (p, i) { return { x: etq[i], y: p.indice }; }), { min: Math.max(0, Math.min.apply(null, ps.map(function (p) { return p.indice || 0; })) - 15), max: 100, bandas: BANDAS_FONDO, W: AW, ticks: [20, 40, 60, 80, 100].filter(function (t) { return t >= Math.max(0, Math.min.apply(null, ps.map(function (p) { return p.indice || 0; })) - 15); }), aria: 'Índice CALA mes a mes' }) + '</div>';
      h += '<div class="evo-graf"><h3>Lo que ' + (opciones.asesor ? 'le' : 'te') + ' queda cada mes, sobre el ingreso</h3><p class="sub">La línea punteada es el 20% recomendado.</p>' +
        graficoBarras(ps.map(function (p, i) { return { x: etq[i], y: p.tasa == null ? null : Math.round(p.tasa * 100) }; }), { W: AW, referencia: 20, refTexto: '20%', maxMin: 25, ticks: [0, 20], fmt: function (v) { return v + '%'; }, fmtEje: function (v) { return v + '%'; }, aria: 'Tasa de ahorro mensual' }) + '</div>';
      h += '<div class="evo-graf"><h3>Ahorros acumulados</h3><p class="sub" id="evo-pat-sub">En dólares: lo que ' + (opciones.asesor ? 'tiene' : 'tenés') + ' en dólares más los pesos convertidos al dólar de cada mes.</p>' +
        '<div class="evo-toggle" role="group" aria-label="Moneda"><button type="button" class="on" data-m="usd">En dólares</button><button type="button" data-m="real">En pesos de hoy</button></div><div id="evo-pat"></div></div>';
      h += '<div class="evo-graf"><h3>Fondo de emergencia</h3><p class="sub">Cuántos meses de gastos cubren ' + (opciones.asesor ? 'sus' : 'tus') + ' ahorros' + (diag && diag.fondo_meses_objetivo ? ' (meta: ' + diag.fondo_meses_objetivo + ' meses)' : '') + '.</p>' +
        graficoLinea(ps.map(function (p, i) { return { x: etq[i], y: p.meses == null ? null : Math.round(p.meses * 10) / 10 }; }), { W: AW, piso: 0, referencia: Number(diag && diag.fondo_meses_objetivo) || null, color: '#119B7F', fmt: function (v) { return v.toLocaleString('es-AR') + ' m'; }, fmtEje: function (v) { return (Math.round(v * 10) / 10).toLocaleString('es-AR'); }, aria: 'Meses de gastos cubiertos por los ahorros', alto: 170 }) + '</div>';
    }
    var objs = progresoObjetivos(diag, cierres).filter(function (o) { return o.monto; });
    if (objs.length) {
      h += '<div class="evo-graf"><h3>Objetivos</h3><p class="sub">Lo que ' + (opciones.asesor ? 'fue aportando' : 'fuiste aportando') + ' en cada cierre.</p>';
      objs.forEach(function (o) {
        var mon = o.moneda === 'USD' ? 'US$ ' : '$ ';
        h += '<div class="evo-obj"><div style="display:flex;justify-content:space-between;gap:12px;font-size:14.5px"><b>' + ESC(o.que) + '</b><span>' + mon + Math.round(o.acumulado).toLocaleString('es-AR') + ' <span class="muted">de ' + mon + Math.round(o.monto).toLocaleString('es-AR') + '</span></span></div>' +
          '<div class="evo-bar"><i style="width:' + Math.round(o.avance * 100) + '%"></i></div><div class="muted" style="font-size:12.5px">' + Math.round(o.avance * 100) + '%' + (o.fecha ? ' · meta para ' + (D.fechaTexto(o.fecha) || '') : '') + '</div></div>';
      });
      h += '</div>';
    }
    var lg = logros(diag, ps);
    h += '<div class="evo-graf"><h3>Logros</h3><div class="evo-logros">' +
      lg.hechos.map(function (l) { return '<span class="evo-logro"><b aria-hidden="true">✓</b>' + ESC(l.t) + (l.cuando ? ' <span class="muted" style="white-space:nowrap">· ' + periodoCorto(l.cuando) + '</span>' : '') + '</span>'; }).join('') +
      (lg.proximo ? '<span class="evo-logro prox"><b aria-hidden="true">→</b>Próximo: ' + ESC(lg.proximo.t) + '</span>' : '') + '</div></div>';
    if (meses) {
      h += '<div class="evo-graf"><h3>Historial</h3><table class="evo-hist"><thead><tr><th>Mes</th><th class="r">Índice</th><th class="r evo-opt">Ingresos</th><th class="r evo-opt">Gastos</th><th class="r">Ahorro</th><th class="r evo-opt">Ahorros (US$)</th>' + (opciones.editable ? '<th></th>' : '') + '</tr></thead><tbody>';
      ps.slice().reverse().forEach(function (p) {
        h += '<tr><td>' + (p.fuente === 'diagnostico' ? 'Inicio <span class="muted">(' + periodoCorto(p.periodo) + ')</span>' : periodoTexto(p.periodo)) + '</td><td class="r">' + (p.indice == null ? '–' : p.indice) + '</td>' +
          '<td class="r evo-opt">' + D.pesos(p.ingresos) + '</td><td class="r evo-opt">' + D.pesos(p.gastos) + '</td><td class="r">' + D.pct(p.tasa) + '</td><td class="r evo-opt">' + usd(p.patrimonioUSD) + '</td>' +
          (opciones.editable ? '<td class="r">' + (p.fuente === 'cierre' ? '<a class="textlink" style="font-size:13px" href="/mi-cala/cierre/?periodo=' + p.periodo.slice(0, 7) + '">Editar</a>' : '') + '</td>' : '') + '</tr>';
        if (p.cierre && p.cierre.nota) h += '<tr><td colspan="' + (opciones.editable ? 7 : 6) + '" class="evo-nota" style="border-top:0;padding-top:0">“' + ESC(p.cierre.nota) + '”</td></tr>';
      });
      h += '</tbody></table></div>';
    }
    cont.innerHTML = h;
    var pat = cont.querySelector('#evo-pat');
    if (pat) {
      var dibujar = function (modo) {
        var etq = ps.map(function (p) { return p.etiqueta; });
        pat.innerHTML = modo === 'usd'
          ? graficoLinea(ps.map(function (p, i) { return { x: etq[i], y: Math.round(p.patrimonioUSD) }; }), { W: AW, piso: 0, color: '#2C66B5', fmt: usd, fmtEje: function (v) { return compacto(v); }, aria: 'Ahorros en dólares', alto: 180 })
          : graficoLinea(ps.map(function (p, i) { return { x: etq[i], y: Math.round(p.patrimonioReal) }; }), { W: AW, piso: 0, color: '#2C66B5', fmt: function (v) { return '$ ' + compacto(v); }, fmtEje: function (v) { return compacto(v); }, aria: 'Ahorros en pesos de hoy', alto: 180 });
        cont.querySelector('#evo-pat-sub').textContent = modo === 'usd'
          ? 'En dólares: lo que ' + (opciones.asesor ? 'tiene' : 'tenés') + ' en dólares más los pesos convertidos al dólar de cada mes.'
          : 'En pesos de hoy: todo convertido a pesos y ajustado por la inflación del INDEC, para comparar meses entre sí.';
      };
      dibujar('usd');
      cont.querySelectorAll('.evo-toggle button').forEach(function (b) {
        b.addEventListener('click', function () { cont.querySelectorAll('.evo-toggle button').forEach(function (x) { x.classList.toggle('on', x === b); }); dibujar(b.dataset.m); });
      });
    }
    return ps;
  }


  // ---------- Qué cambió entre dos versiones (diagnóstico o cierre) ----------
  var ETIQUETAS = (function () {
    var m = { ingresos: 'Ingresos totales' };
    D.INGRESOS.forEach(function (i) { m[i.k] = i.t; });
    D.FIJOS.concat(D.VARIABLES).forEach(function (g) { g.items.forEach(function (i) { m[i.k] = i.t; }); });
    GRUPOS_FIJOS.concat(GRUPOS_VARIABLES).forEach(function (g) { if (!m[g.k]) m[g.k] = g.t; });
    return m;
  })();
  var TARJETA_TXT = { pago_total: 'paga el total', pago_parcial: 'paga una parte', no_uso: 'no usa' };
  var RINDE_TXT = { si: 'sí', no: 'no', no_se: 'no sabe' };
  function montoTxt(x) { return x && Number(x.m) ? (x.c === 'USD' ? 'US$ ' : '$ ') + Math.round(Number(x.m)).toLocaleString('es-AR') : 'sin cargar'; }
  function igualMonto(a, b) { return (a && Number(a.m) || 0) === (b && Number(b.m) || 0) && ((a && Number(a.m) ? a.c : '') === (b && Number(b.m) ? b.c : '')); }
  function diferencias(antes, ahora) {
    antes = antes || {}; ahora = ahora || {};
    var out = [];
    [['ingresos', 'Ingresos'], ['gastos_fijos', 'Gastos fijos'], ['gastos_variables', 'Gastos variables']].forEach(function (par) {
      var a = antes[par[0]] || {}, b = ahora[par[0]] || {};
      Object.keys(Object.assign({}, a, b)).forEach(function (k) {
        if (igualMonto(a[k], b[k])) return;
        var base = k.replace(/__usd$/, ''), et = (ETIQUETAS[base] || base) + (/__usd$/.test(k) ? ' (en dólares)' : '');
        out.push(par[1] + ' · ' + et + ': ' + montoTxt(a[k]) + ' → ' + montoTxt(b[k]));
      });
    });
    var da = antes.deudas || {}, db = ahora.deudas || {};
    if ((da.tarjeta || null) !== (db.tarjeta || null)) out.push('Tarjeta: ' + (TARJETA_TXT[da.tarjeta] || 'sin responder') + ' → ' + (TARJETA_TXT[db.tarjeta] || 'sin responder'));
    [['tarjeta_saldo', 'Saldo de tarjeta'], ['cuotas_tarjeta', 'Cuotas de tarjeta'], ['prestamo_saldo', 'Saldo de préstamos']].forEach(function (par) {
      if (!igualMonto(da[par[0]], db[par[0]])) out.push(par[1] + ': ' + montoTxt(da[par[0]]) + ' → ' + montoTxt(db[par[0]]));
    });
    var n = function (v) { return v == null || v === '' ? null : Number(v); };
    if (n(antes.ahorro_ars) !== n(ahora.ahorro_ars)) out.push('Ahorros en pesos: ' + montoTxt({ m: antes.ahorro_ars, c: 'ARS' }) + ' → ' + montoTxt({ m: ahora.ahorro_ars, c: 'ARS' }));
    if (n(antes.ahorro_usd) !== n(ahora.ahorro_usd)) out.push('Ahorros en dólares: ' + montoTxt({ m: antes.ahorro_usd, c: 'USD' }) + ' → ' + montoTxt({ m: ahora.ahorro_usd, c: 'USD' }));
    if ((antes.ahorro_rinde || null) !== (ahora.ahorro_rinde || null) && ('ahorro_rinde' in ahora || 'ahorro_rinde' in antes)) out.push('¿Sus ahorros rinden?: ' + (RINDE_TXT[antes.ahorro_rinde] || '–') + ' → ' + (RINDE_TXT[ahora.ahorro_rinde] || '–'));
    if (n(antes.fondo_meses_objetivo) !== n(ahora.fondo_meses_objetivo) && ('fondo_meses_objetivo' in ahora)) out.push('Meta de fondo de emergencia: ' + (antes.fondo_meses_objetivo || '–') + ' → ' + (ahora.fondo_meses_objetivo || '–') + ' meses');
    if (n(antes.dolar_referencia) !== n(ahora.dolar_referencia)) out.push('Dólar de referencia: $ ' + (n(antes.dolar_referencia) || 0).toLocaleString('es-AR') + ' → $ ' + (n(ahora.dolar_referencia) || 0).toLocaleString('es-AR'));
    if ('objetivos' in ahora && JSON.stringify(antes.objetivos || []) !== JSON.stringify(ahora.objetivos || [])) {
      out.push('Objetivos: ' + ((ahora.objetivos || []).filter(function (o) { return o && o.que; }).map(function (o) {
        return o.que + (o.monto ? ' (' + (o.moneda === 'USD' ? 'US$ ' : '$ ') + Number(o.monto).toLocaleString('es-AR') + (o.fecha ? ', ' + (D.fechaTexto(o.fecha) || o.fecha) : '') + ')' : '');
      }).join('; ') || 'los borró'));
    }
    if ('aportes' in ahora && JSON.stringify(antes.aportes || {}) !== JSON.stringify(ahora.aportes || {})) out.push('Aportes a objetivos: cambiaron');
    [['edad_rango', 'Edad'], ['ocupacion', 'Ocupación'], ['convivencia', 'Convive'], ['personas_a_cargo', 'Personas a cargo'], ['vivienda_tipo', 'Vivienda'], ['vehiculo', 'Vehículo'], ['ingreso_tipo', 'Tipo de ingresos'], ['sentimiento', 'Cómo se siente (1 a 5)'], ['como_nos_conociste', 'Cómo nos conoció']].forEach(function (par) {
      if (!(par[0] in ahora)) return;
      var a = antes[par[0]], b = ahora[par[0]];
      if ((a == null ? '' : String(a)) !== (b == null ? '' : String(b))) out.push(par[1] + ': ' + (a == null || a === '' ? '–' : a) + ' → ' + (b == null || b === '' ? '–' : b));
    });
    if ((antes.preocupacion || '') !== (ahora.preocupacion || '') && 'preocupacion' in ahora) out.push('Cambió lo que escribió sobre lo que más le preocupa');
    if ((antes.nota || '') !== (ahora.nota || '') && 'nota' in ahora) out.push('Cambió la nota del mes');
    return out;
  }

  window.calaEvo = {
    VERSION_INDICE: VERSION_INDICE, GRUPOS_FIJOS: GRUPOS_FIJOS, GRUPOS_VARIABLES: GRUPOS_VARIABLES,
    periodoDe: periodoDe, sumarMeses: sumarMeses, mesAnterior: mesAnterior, periodoTexto: periodoTexto, periodoCorto: periodoCorto,
    precarga: precarga, aCierre: aCierre, combinar: combinar, fotoIndice: fotoIndice, serie: serie, logros: logros,
    progresoObjetivos: progresoObjetivos, factorIPC: factorIPC, diferencias: diferencias, render: render, graficoLinea: graficoLinea, graficoBarras: graficoBarras
  };
})();
