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
      // El aguinaldo prorrateado del diagnóstico no se precarga: en el cierre va lo que entró ese mes
      ingresos: totalesMoneda(Object.assign({}, fuente.ingresos, { aguinaldo: null })),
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
      '.pr-controles{display:flex;gap:12px;flex-wrap:wrap;margin:6px 0 16px}.pr-controles label{display:flex;flex-direction:column;gap:6px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}.pr-controles select{width:auto;min-width:220px;text-transform:none;letter-spacing:0;font-size:15px;font-weight:500;color:var(--tinta)}' +
      '.pr-titular{font-size:15.5px;line-height:1.5;margin-bottom:10px;display:flex;gap:14px;align-items:baseline;flex-wrap:wrap}.pr-n{font-family:Fraunces,serif;font-variation-settings:"opsz" 144,"wght" 400;font-size:44px;line-height:1;white-space:nowrap}.pr-titular>span:last-child{flex:1;min-width:240px}.pr-ok{color:#2f6b3b;font-weight:600}.pr-mal{color:#A4513B;font-weight:600}' +
      '.pr-objs{list-style:none;margin:16px 0 0;padding:0;display:grid;gap:10px}.pr-objs li{background:#fff;border:1px solid var(--linea);border-radius:14px;padding:12px 14px}.pr-o-cab{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;font-size:15px}.pr-o-cab .muted{font-size:13px}.pr-num{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;color:#fff;font-size:12px;font-weight:700;flex:none;align-self:center}.pr-o-txt{font-size:14.5px;line-height:1.5;margin-top:6px}.pr-chip b i{font-style:normal;color:var(--muted);font-weight:600}' +
      '.pr-esc{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:14px}.pr-chip{font:inherit;text-align:left;cursor:pointer;background:#fff;border:1px solid var(--linea);border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:2px;color:var(--tinta)}.pr-chip span{font-size:12px;color:var(--muted);font-weight:700;text-transform:uppercase;letter-spacing:.05em}.pr-chip b{font-size:15px}.pr-chip small{font-size:12px;color:var(--muted)}.pr-chip.on{border-color:var(--tinta);box-shadow:inset 0 0 0 1px var(--tinta)}' +
      '@media(max-width:720px){.pr-esc{gap:6px}.pr-chip{padding:9px 8px}.pr-chip b{font-size:13.5px;white-space:nowrap}.pr-chip small{white-space:nowrap;font-size:11px}.pr-chip span{font-size:10.5px;letter-spacing:.03em}}' +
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


  // ---------- Proyección: ¿cuándo llega a cada objetivo? ----------
  // Plan en secuencia: los objetivos se ordenan por fecha y se cumplen uno detrás del otro. Cada uno se "paga"
  // en su fecha (o apenas junta la plata, si llega tarde) y ese gasto baja el ahorro con el que arranca el siguiente.
  // Mientras la plata espera, suponemos que rinde 4% anual en dólares. Todo se calcula en dólares al tipo de cambio
  // de hoy (los objetivos en pesos se convierten). Escenarios: realista (lo cargado), optimista (+10%), pesimista (-10%).
  var ESCENARIOS = [
    { k: 'realista', t: 'Escenario realista', f: 1, c: '#2C66B5' },
    { k: 'optimista', t: 'Escenario optimista', f: 1.1, c: '#119B7F' },
    { k: 'pesimista', t: 'Escenario pesimista', f: 0.9, c: '#C46E36' }
  ];
  var MAX_MESES = D.PLAN.MAX_MESES;
  function baseProyeccion(diag, cierres) {
    var ultimo = (cierres || []).slice().sort(function (a, b) { return a.periodo < b.periodo ? -1 : 1; }).pop() || null;
    var d = combinar(diag, ultimo), c = D.calcular(d);
    return { ahorroMensual: c.ahorro, ahorros: c.ahorros, dolar: c.dolar || D.DOLAR_POR_DEFECTO, fuente: ultimo ? 'cierre' : 'diagnostico', periodo: ultimo ? ultimo.periodo : null };
  }
  // La simulación vive en cala-diagnostico.js (la usan también el informe PDF y el panel)
  var objetivosOrdenados = D.objetivosOrdenados, planObjetivos = D.planObjetivos;
  function mesDesdeHoy(n) { var f = new Date(); f.setDate(1); f.setMonth(f.getMonth() + n); return f; }
  function mesTxt(f, corto) { var t = MESES[f.getMonth()]; return (corto ? t.slice(0, 3) : t) + ' ' + (corto ? String(f.getFullYear()).slice(2) : f.getFullYear()); }
  function corto(t, n) { t = String(t || ''); return t.length > n ? t.slice(0, n - 1).trim() + '…' : t; }
  function graficoPlan(plan, o) {
    var W = o.W || 640, multi = plan.metas.length > 1, angosto = W < 480;
    var filas = multi ? 2 : 1, H = 250 + (filas - 1) * 28, L = 52, R = 18, T = 20 + filas * 28, B = 30, w = W - L - R, h = H - T - B;
    var col = o.color || COLOR.linea, hitos = plan.hitos;
    var ultimo = hitos.length ? hitos[hitos.length - 1].mes : null;
    var maxPlazo = plan.metas.reduce(function (t, g) { return g.plazo != null && g.plazo > 0 ? Math.max(t, g.plazo) : t; }, 0);
    var horizonte = Math.min(MAX_MESES, Math.max(6, plan.completo ? ultimo + 3 : plan.serie.length - 1, maxPlazo + 1));
    var max = 0;
    plan.serie.forEach(function (p) { if (p.m <= horizonte) max = Math.max(max, p.antes); });
    plan.metas.forEach(function (g) { max = Math.max(max, g.meta); });
    max *= 1.12;
    var x = function (m) { return L + m / horizonte * w; }, y = function (v) { return T + h - Math.max(0, Math.min(v, max)) / max * h; };
    var usd = function (v) { return 'US$ ' + Math.round(v).toLocaleString('es-AR'); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="' + ESC('Plan de ahorro para ' + plan.metas.map(function (g) { return g.o.que; }).join(' y ')) + '" style="display:block;overflow:visible;font-variant-numeric:tabular-nums">';
    [0, 0.5, 1].forEach(function (k) { var v = max * k; s += '<line x1="' + L + '" x2="' + (L + w) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="' + COLOR.grid + '"/><text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="11" fill="' + COLOR.texto + '">' + ESC(compacto(v)) + '</text>'; });
    s += '<text x="' + (L - 8) + '" y="' + (T - 8) + '" text-anchor="end" font-size="10.5" font-weight="700" fill="' + COLOR.texto + '">US$</text>';
    // Meta de cada objetivo: tramo punteado mientras se junta la plata para ese objetivo
    plan.metas.forEach(function (g, k) {
      var hi = hitos[k], desde = k === 0 ? 0 : (hitos[k - 1] ? hitos[k - 1].mes : null);
      if (desde == null) return;
      var hasta = hi ? hi.mes : horizonte;
      if (hasta <= desde) hasta = Math.min(horizonte, desde + 1);
      s += '<line x1="' + x(desde) + '" x2="' + x(hasta) + '" y1="' + y(g.meta) + '" y2="' + y(g.meta) + '" stroke="' + COLOR.tinta + '" stroke-width="1.2" stroke-dasharray="5 4" opacity=".7"/>' +
        '<text x="' + (x(desde) + 4) + '" y="' + (y(g.meta) - 6) + '" font-size="11" font-weight="600" fill="' + COLOR.tinta + '">' + (multi ? (k + 1) + '. ' : 'Meta: ') + ESC(usd(g.meta)) + '</text>';
    });
    // Fecha elegida de cada objetivo: marca arcilla sobre el eje
    plan.metas.forEach(function (g, k) {
      if (g.plazo == null || g.plazo <= 0 || g.plazo > horizonte) return;
      var px = x(g.plazo);
      s += '<line x1="' + px + '" x2="' + px + '" y1="' + T + '" y2="' + (T + h) + '" stroke="#B58B73" stroke-width="1" stroke-dasharray="2 4" opacity=".8"/>' +
        '<path d="M' + (px - 5) + ' ' + (T + h + 1) + 'L' + (px + 5) + ' ' + (T + h + 1) + 'L' + px + ' ' + (T + h - 7) + 'Z" fill="#B58B73"><title>' + ESC('Tu fecha para ' + g.o.que + ': ' + D.fechaTexto(g.o.fecha)) + '</title></path>';
    });
    // Eje x
    var paso = horizonte <= 12 ? 2 : horizonte <= 24 ? 4 : horizonte <= 48 ? 6 : 12;
    if (angosto) paso *= 2;
    for (var m = 0; m <= horizonte; m += paso) {
      if (hitos.some(function (hi) { return m !== 0 && Math.abs(x(m) - x(hi.mes)) < 36; })) continue;
      s += '<text x="' + x(m) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="' + COLOR.texto + '">' + (m === 0 ? 'hoy' : ESC(mesTxt(mesDesdeHoy(m), true))) + '</text>';
    }
    s += '<line x1="' + L + '" x2="' + (L + w) + '" y1="' + (T + h) + '" y2="' + (T + h) + '" stroke="' + COLOR.base + '"/>';
    // Ahorro mes a mes: sube con el ahorro y el rendimiento, baja en vertical cuando se usa para un objetivo
    var linea = '', area = 'M' + x(0) + ' ' + (T + h);
    plan.serie.forEach(function (p, i) {
      if (p.m > horizonte) return;
      linea += (i ? 'L' : 'M') + x(p.m) + ' ' + y(p.antes); area += 'L' + x(p.m) + ' ' + y(p.antes);
      if (p.despues < p.antes - 0.005) { linea += 'L' + x(p.m) + ' ' + y(p.despues); area += 'L' + x(p.m) + ' ' + y(p.despues); }
    });
    var finM = Math.min(horizonte, plan.serie[plan.serie.length - 1].m);
    area += 'L' + x(finM) + ' ' + (T + h) + 'Z';
    s += '<path d="' + area + '" fill="' + col + '" opacity=".08"/><path d="' + linea + '" fill="none" stroke="' + col + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>';
    s += '<circle cx="' + x(0) + '" cy="' + y(plan.serie[0].antes) + '" r="4" fill="' + col + '" stroke="#FBFAF6" stroke-width="2"><title>Hoy: ' + ESC(usd(plan.serie[0].antes)) + '</title></circle>';
    // Cada objetivo cumplido: línea vertical, etiqueta arriba (en dos filas si se pisan) y mes resaltado en el eje
    var ocupado = [[], []];
    hitos.forEach(function (hi, k) {
      var lx = x(hi.mes), fecha = mesTxt(mesDesdeHoy(hi.mes), true);
      var etq = (multi ? (k + 1) + '. ' + corto(hi.o.que, angosto ? 12 : 22) + ' · ' : (o.asesor ? 'Llega en ' : 'Llegás en ')) + (multi ? fecha : mesTxt(mesDesdeHoy(hi.mes)) + ' · ' + hi.mes + (hi.mes === 1 ? ' mes' : ' meses'));
      var pw = Math.round(etq.length * 6.6 + 22), ph = 22, pxp = Math.max(L, Math.min(lx - pw / 2, L + w - pw));
      var fila = 0;
      if (ocupado[0].some(function (r) { return pxp < r[1] + 6 && pxp + pw > r[0] - 6; })) fila = 1;
      ocupado[fila].push([pxp, pxp + pw]);
      var py = 6 + fila * 28, top = hitos.length ? y(hi.meta + (plan.serie[hi.mes] ? plan.serie[hi.mes].despues : 0)) : T;
      s += '<line x1="' + lx + '" x2="' + lx + '" y1="' + (py + ph) + '" y2="' + (T + h) + '" stroke="' + col + '" stroke-width="1.5" opacity=".9"/>' +
        '<rect x="' + pxp + '" y="' + py + '" width="' + pw + '" height="' + ph + '" rx="11" fill="' + col + '"/>' +
        '<text x="' + (pxp + pw / 2) + '" y="' + (py + 15) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="#fff">' + ESC(etq) + '</text>' +
        '<circle cx="' + lx + '" cy="' + top + '" r="6" fill="' + col + '" stroke="#FBFAF6" stroke-width="2.5"><title>' + ESC(hi.o.que + ': ' + mesTxt(mesDesdeHoy(hi.mes)) + ' · usa ' + usd(hi.meta)) + '</title></circle>' +
        '<rect x="' + (lx - 26) + '" y="' + (H - 21) + '" width="52" height="18" rx="9" fill="' + col + '" opacity=".14"/>' +
        '<text x="' + lx + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" font-weight="700" fill="' + COLOR.tinta + '">' + ESC(fecha) + '</text>';
    });
    return s + '</svg>';
  }
  function renderProyeccion(cont, diag, cierres, opciones) {
    opciones = opciones || {};
    asegurarEstilos();
    var as = !!opciones.asesor, V = function (vos, el) { return as ? el : vos; };
    var objs = objetivosOrdenados(diag);
    var base = baseProyeccion(diag, cierres);
    if (!objs.length) {
      cont.innerHTML = '<p class="muted" style="max-width:60ch">' + (as ? 'No cargó objetivos con monto.' : 'Cargá un objetivo con su monto (por ejemplo, un auto o un viaje) y te mostramos cuándo llegás con lo que ahorrás hoy.') + '</p>' +
        (as ? '' : '<a href="/mi-cala/diagnostico/?paso=7" class="textlink" style="font-size:14px">Agregar un objetivo</a>');
      return;
    }
    var idEsc = 'pr-esc-' + Math.random().toString(36).slice(2, 7), multi = objs.length > 1;
    cont.innerHTML = '<div class="pr-controles"><label>Escenario<select id="' + idEsc + '">' + ESCENARIOS.map(function (e) { return '<option value="' + e.k + '">' + e.t + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="pr-titular"></div><div class="pr-graf"></div><div class="pr-lista"></div><div class="pr-esc"></div>' +
      '<p class="muted" style="font-size:12.5px;margin-top:12px">' +
      (multi ? 'Los objetivos se cumplen en orden de fecha: cada uno usa su plata en ' + V('tu', 'su') + ' fecha (o cuando la junta, si no llega) y lo que queda sigue para el siguiente. ' : '') +
      'Suponemos que ' + V('destinás', 'destina') + ' a ' + (multi ? 'tus objetivos' : 'este objetivo').replace('tus', V('tus', 'sus')) + ' todo lo que ' + V('tenés', 'tiene') + ' ahorrado y lo que ' + V('te', 'le') + ' queda por mes' +
      (base.fuente === 'cierre' ? ' (según el cierre de ' + periodoTexto(base.periodo, false) + ')' : ' (según el diagnóstico)') +
      ', y que esa plata, mientras espera, rinde un 4% anual en dólares. Calculado en dólares a US$ 1 = $ ' + Math.round(base.dolar).toLocaleString('es-AR') + '. Es una referencia para planificar, no una recomendación de inversión.</p>';
    var AW = Math.max(320, Math.min(640, cont.clientWidth || (window.innerWidth ? window.innerWidth - 90 : 640)));
    var selE = cont.querySelector('#' + idEsc);
    var plata = function (o, v) { return (o.moneda === 'USD' ? 'US$ ' : '$ ') + Math.round(v).toLocaleString('es-AR'); };
    var usd = function (v) { return 'US$ ' + Math.round(v).toLocaleString('es-AR'); };
    function dibujar() {
      var esc = ESCENARIOS.filter(function (e) { return e.k === selE.value; })[0];
      var plan = planObjetivos(objs, base, esc.f);
      var tit;
      if (plan.mensual <= 0 && !plan.hitos.length) {
        tit = '<b>Con los números de hoy no ' + V('llegás', 'llega') + '.</b> ' + V('No te', 'No le') + ' queda margen de ahorro por mes: el primer paso es ordenar los gastos para que sobre algo.';
      } else if (!plan.completo && !plan.hitos.length) {
        tit = '<b>' + V('Tardarías', 'Tardaría') + ' más de 10 años</b> ahorrando ' + usd(plan.mensual) + ' por mes. Vale la pena revisar el monto o cómo aumentar el ahorro.';
      } else {
        var ult = plan.hitos[plan.hitos.length - 1];
        if (!multi) tit = '<span class="pr-n">' + (ult.mes === 0 ? 'Hoy' : ult.mes + (ult.mes === 1 ? ' mes' : ' meses')) + '</span><span>Ahorrando ' + usd(plan.mensual) + ' por mes, ' + V('llegás', 'llega') + ' a “' + ESC(ult.o.que) + '” en <b>' + mesTxt(mesDesdeHoy(ult.mes)) + '</b>.</span>';
        else if (plan.completo) tit = '<span class="pr-n">' + mesTxt(mesDesdeHoy(ult.mes), true) + '</span><span>Ahorrando ' + usd(plan.mensual) + ' por mes, ' + V('cumplís', 'cumple') + ' ' + (objs.length === 2 ? 'los dos objetivos' : 'los ' + objs.length + ' objetivos') + ' para <b>' + mesTxt(mesDesdeHoy(ult.mes)) + '</b>, uno detrás del otro.</span>';
        else tit = '<span>Ahorrando ' + usd(plan.mensual) + ' por mes ' + V('llegás', 'llega') + ' a ' + plan.hitos.length + ' de ' + objs.length + ' objetivos en los próximos 10 años.</span>';
      }
      cont.querySelector('.pr-titular').innerHTML = tit;
      cont.querySelector('.pr-graf').innerHTML = (plan.mensual > 0 || plan.hitos.length) ? graficoPlan(plan, { W: AW, asesor: as, color: esc.c }) : '';
      // Detalle por objetivo
      cont.querySelector('.pr-lista').innerHTML = (plan.mensual > 0 || plan.hitos.length) ? '<ol class="pr-objs">' + plan.metas.map(function (g, k) {
        var hi = plan.hitos[k], o = g.o, li = '<li><div class="pr-o-cab"><span class="pr-num" style="background:' + esc.c + '">' + (k + 1) + '</span><b>' + ESC(o.que) + '</b><span class="muted">' + plata(o, Number(o.monto)) + (o.moneda !== 'USD' ? ' ≈ ' + usd(g.meta) : '') + (o.fecha ? ' · ' + V('tu', 'su') + ' fecha: ' + D.fechaTexto(o.fecha) : '') + '</span></div>';
        if (!hi) return li + '<div class="pr-o-txt"><span class="pr-mal">No ' + V('llegás', 'llega') + ' en los próximos 10 años con este ritmo.</span></div></li>';
        var txt = V('Lo cumplís', 'Lo cumple') + ' en <b>' + mesTxt(mesDesdeHoy(hi.mes)) + '</b>';
        if (g.plazo != null && g.plazo > 0) {
          var dif = hi.mes - g.plazo;
          txt += dif <= 0 ? ', <span class="pr-ok">a tiempo</span>' : ', <span class="pr-mal">' + dif + (dif === 1 ? ' mes' : ' meses') + ' después de ' + V('tu', 'su') + ' fecha</span>';
        }
        txt += '.';
        if (hi.junto != null && hi.junto < hi.mes) txt += ' ' + V('Juntás', 'Junta') + ' la plata en ' + mesTxt(mesDesdeHoy(hi.junto)) + ' y queda rindiendo hasta ' + V('tu', 'su') + ' fecha.';
        if (k > 0) {
          var solo = planObjetivos([o], base, esc.f, { sinFechas: true }).hitos[0];
          var sinFecha = planObjetivos(objs.slice(0, k).concat([o]), base, esc.f, { sinFechas: true }).hitos[k];
          if (solo && sinFecha && sinFecha.mes > solo.mes) {
            var corre = sinFecha.mes - solo.mes, previos = objs.slice(0, k).map(function (p) { return '“' + p.que + '”'; }).join(' y ');
            txt += ' Sin ' + previos + ' ' + V('juntarías', 'juntaría') + ' esta plata en ' + mesTxt(mesDesdeHoy(solo.mes)) + ': ' + (k === 1 ? 'el objetivo anterior lo corre' : 'los objetivos anteriores lo corren') + ' ' + corre + (corre === 1 ? ' mes' : ' meses') + '.';
          }
        }
        if (g.plazo != null && g.plazo > 0 && hi.mes > g.plazo) {
          // Cuánto haría falta por mes para llegar a tiempo (búsqueda simple sobre el ahorro mensual)
          var bajo = plan.mensual, alto = plan.mensual * 4 + g.meta, n = 0;
          while (n++ < 30) { var mid = (bajo + alto) / 2, pr = planObjetivos(objs, { ahorroMensual: mid * base.dolar, ahorros: base.ahorros, dolar: base.dolar }, 1).hitos[k]; if (pr && pr.mes <= g.plazo) alto = mid; else bajo = mid; }
          var prA = planObjetivos(objs, { ahorroMensual: alto * base.dolar, ahorros: base.ahorros, dolar: base.dolar }, 1).hitos[k];
          if (prA && prA.mes <= g.plazo) txt += ' Para llegar a tiempo ' + V('necesitás', 'necesita') + ' ahorrar unos ' + usd(alto) + ' por mes.';
        }
        return li + '<div class="pr-o-txt">' + txt + '</div></li>';
      }).join('') + '</ol>' : '';
      // Escenarios: cuándo se cumple cada objetivo en cada uno
      cont.querySelector('.pr-esc').innerHTML = plan.mensual > 0 ? ESCENARIOS.map(function (e) {
        var q = planObjetivos(objs, base, e.f);
        return '<button type="button" class="pr-chip' + (e.k === esc.k ? ' on' : '') + '" data-k="' + e.k + '"><span>' + e.t.replace('Escenario ', '') + '</span><small>' + usd(q.mensual) + '/mes</small>' +
          q.metas.map(function (g, k) { var hi = q.hitos[k]; return '<b>' + (multi ? '<i>' + (k + 1) + '.</i> ' : '') + (hi ? mesTxt(mesDesdeHoy(hi.mes), true) : '+10 años') + '</b>'; }).join('') + '</button>';
      }).join('') : '';
      cont.querySelectorAll('.pr-chip').forEach(function (b) { b.addEventListener('click', function () { selE.value = b.dataset.k; dibujar(); }); });
    }
    selE.addEventListener('change', dibujar);
    dibujar();
  }

  // ---------- Tu mes en una página ----------
  // Resumen de un cierre: qué cambió contra el mes anterior (o el diagnóstico), cómo viene contra su plan,
  // cuándo llega a cada objetivo y una sola acción para el mes siguiente. Lo usan Mi Cala y el mail del servidor.
  // Nunca propone recortar el súper ni la comida de la casa: las acciones de gasto son solo sobre gastos opcionales.
  var OPCIONALES = { afuera: 'comidas afuera y delivery', personales: 'ropa y cuidado personal', ocio: 'salidas, ocio y viajes', hormiga: 'otros gastos y gastos hormiga' };
  function enPesos(par, dl) { return par ? (par.ars || 0) + (par.usd || 0) * dl : 0; }
  function mesesEntre(m) { return m === 1 ? '1 mes' : m + ' meses'; }
  // Racha de ahorro: cuántos meses seguidos (sin saltear meses) crecieron sus ahorros.
  // Se compara con el dólar del mes que se mide, así una suba del dólar no le corta la racha a quien ahorra en pesos.
  function rachaAhorro(diag, cierres) {
    var cs = (cierres || []).slice().sort(function (a, b) { return a.periodo < b.periodo ? -1 : 1; });
    var meses = [], actual = 0, mejor = 0, prev = diag, prevPer = null;
    cs.forEach(function (c) {
      var dl = Number(c.dolar_referencia) || Number(diag.dolar_referencia) || D.DOLAR_POR_DEFECTO;
      var valor = function (x) { return (Number(x && x.ahorro_ars) || 0) + (Number(x && x.ahorro_usd) || 0) * dl; };
      var seguido = !prevPer || sumarMeses(prevPer, 1) === c.periodo;
      var sumo = valor(c) > valor(prev) + 1;
      actual = sumo ? (seguido ? actual + 1 : 1) : 0;
      if (actual > mejor) mejor = actual;
      meses.push({ periodo: c.periodo, sumo: sumo });
      prev = c; prevPer = c.periodo;
    });
    return { meses: actual, mejor: mejor, historia: meses.slice(-6) };
  }
  function rachaTexto(r) {
    if (!r) return '';
    if (r.meses >= 2) return r.meses + ' meses seguidos sumando a tu colchón' + (r.mejor > r.meses ? ' (tu récord es ' + r.mejor + ')' : r.meses >= 3 ? ': es tu récord' : '') + '.';
    if (r.meses === 1) return 'Este mes sumaste a tu colchón. Si el mes que viene también sumás, arrancás una racha.';
    return r.mejor ? 'Este mes no sumaste a tu colchón y se cortó tu racha de ' + r.mejor + (r.mejor === 1 ? ' mes' : ' meses') + '. Con lo que sea que separes el mes que viene, arranca de nuevo.' : 'Todavía no arrancaste tu racha: el mes que tus ahorros crezcan, aunque sea un poco, empieza a contar.';
  }

  function resumenMes(diag, cierres, ipc, periodo, pres) {
    var cs = (cierres || []).slice().sort(function (a, b) { return a.periodo < b.periodo ? -1 : 1; });
    if (!diag || !cs.length) return null;
    var idx = periodo ? cs.map(function (c) { return c.periodo; }).indexOf(periodo) : cs.length - 1;
    if (idx < 0) return null;
    var hasta = cs.slice(0, idx + 1), cierre = cs[idx], previo = idx > 0 ? cs[idx - 1] : null;
    var ps = serie(diag, hasta, ipc), u = ps[ps.length - 1], a = ps[ps.length - 2];
    var vs = previo ? periodoTexto(previo.periodo, false) : 'tu diagnóstico';
    var dl = u.dolar || D.DOLAR_POR_DEFECTO;
    var r = { periodo: cierre.periodo, mes: periodoTexto(cierre.periodo, false), mesAnio: periodoTexto(cierre.periodo), siguiente: periodoTexto(sumarMeses(cierre.periodo, 1), false), vs: vs, nota: cierre.nota || null };

    // Índice
    r.indice = { v: u.indice, ant: a.indice, d: u.indice != null && a.indice != null ? u.indice - a.indice : null, banda: u.banda, color: u.color };

    // Números del mes contra el anterior
    function kpi(k, t, v, ant, fmt, masEsMejor) {
      var d = v != null && ant != null ? v - ant : null;
      return { k: k, t: t, v: v, ant: ant, txt: v == null ? '–' : fmt(v), antTxt: ant == null ? '–' : fmt(ant), d: d,
        bien: d == null || Math.abs(d) < 1e-9 ? null : (masEsMejor ? d > 0 : d < 0) };
    }
    r.kpis = [
      kpi('ingresos', 'Ingresos', u.ingresos, a.ingresos, D.pesos, true),
      kpi('gastos', 'Gastos', u.gastos, a.gastos, D.pesos, false),
      kpi('ahorro', 'Te quedó', u.ahorro, a.ahorro, D.pesos, true),
      kpi('patrimonio', 'Tus ahorros', u.patrimonioUSD, a.patrimonioUSD, usd, true)
    ];
    r.tasa = u.tasa; r.tasaAnt = a.tasa;
    r.fondo = { meses: u.meses, ant: a.meses, meta: Number(diag.fondo_meses_objetivo) || 3 };

    // Qué se movió: grupos de gasto con cambios relevantes
    var antesFuente = previo || diag;
    var cambios = [];
    [[GRUPOS_VARIABLES, 'gastos_variables'], [GRUPOS_FIJOS, 'gastos_fijos']].forEach(function (par) {
      var ahora = porGrupo(cierre[par[1]], par[0]), antes = porGrupo(antesFuente[par[1]], par[0]);
      par[0].forEach(function (g) {
        var v = enPesos(ahora[g.k], dl), w = enPesos(antes[g.k], dl), d = v - w;
        if (Math.abs(d) >= 10000 && (w === 0 || Math.abs(d) / w >= 0.05)) cambios.push({ k: g.k, t: g.t, v: v, ant: w, d: d, pct: w ? d / w : null, opcional: !!OPCIONALES[g.k] });
      });
    });
    cambios.sort(function (x, y) { return Math.abs(y.d) - Math.abs(x.d); });
    r.cambios = cambios.slice(0, 3);

    // Objetivos: cuándo llega a cada uno con lo que ahorró este mes, y si se movió contra el mes anterior
    var objs = objetivosOrdenados(diag);
    var baseHoy = { ahorroMensual: u.ahorro, ahorros: D.calcular(combinar(diag, cierre)).ahorros, dolar: dl };
    var baseAnt = { ahorroMensual: a.ahorro, ahorros: D.calcular(combinar(diag, previo)).ahorros, dolar: a.dolar || dl };
    r.objetivos = [];
    r.plan = null;
    if (objs.length) {
      var p = planObjetivos(objs, baseHoy, 1), q = planObjetivos(objs, baseAnt, 1);
      objs.forEach(function (o, k) {
        var h = p.hitos[k], h0 = q.hitos[k];
        var item = { que: o.que, monto: Number(o.monto), moneda: o.moneda === 'USD' ? 'USD' : 'ARS', fecha: D.fechaTexto(o.fecha) || null };
        if (!h) { item.estado = 'lejos'; item.txt = 'Con lo que ahorraste este mes, tardarías más de 10 años.'; }
        else {
          item.cuando = mesTxt(mesDesdeHoy(h.mes));
          item.tarde = h.plazo != null && h.mes > h.plazo ? h.mes - h.plazo : 0;
          item.estado = item.tarde ? 'tarde' : 'ok';
          item.txt = h.plazo == null ? 'Lo cumplís en ' + item.cuando + '.' : item.tarde ? 'Llegás en ' + item.cuando + ': ' + mesesEntre(item.tarde) + ' después de tu fecha.' : 'Llegás a tiempo (' + item.cuando + ').';
          if (h0) { var mov = h.mes - h0.mes; item.mov = mov; if (mov) item.txt += ' ' + (mov < 0 ? 'Se adelantó ' + mesesEntre(-mov) : 'Se atrasó ' + mesesEntre(mov)) + ' respecto de ' + vs + '.'; }
        }
        r.objetivos.push(item);
      });
      // Cuánto haría falta ahorrar por mes (en dólares) para llegar a tiempo a todos los que tienen fecha
      // Solo los objetivos con fecha dentro del horizonte de la simulación (10 años): uno a 2053 no se puede
      // simular y antes hacía que la búsqueda no encontrara nunca un monto y devolviera un número absurdo.
      var cortos = objs.filter(function (o) { var pz = D.mesesHasta ? D.mesesHasta(o.fecha) : null; return pz == null || pz <= MAX_MESES; });
      var conFecha = cortos.length && planObjetivos(cortos, baseHoy, 1).metas.some(function (m) { return m.plazo != null; });
      var alto = null;
      if (conFecha) {
        var ok = function (mensualUSD) {
          var pl = planObjetivos(cortos, { ahorroMensual: mensualUSD * dl, ahorros: baseHoy.ahorros, dolar: dl }, 1);
          return pl.metas.every(function (m, k) { var h = pl.hitos[k]; return h && (m.plazo == null || h.mes <= m.plazo); });
        };
        var bajo = 0, n = 0; alto = 1;
        while (!ok(alto) && n++ < 30) alto *= 2;
        if (ok(alto)) { n = 0; while (n++ < 30) { var mid = (bajo + alto) / 2; if (ok(mid)) alto = mid; else bajo = mid; } }
        else alto = null; // no hay monto razonable que alcance: mejor no mostrar nada que un número sin sentido
      }
      if (alto != null) {
        var necesita = Math.ceil(alto * dl / 1000) * 1000, tiene = Math.max(0, u.ahorro);
        r.plan = { necesita: necesita, tiene: tiene, ok: tiene >= necesita,
          txt: tiene >= necesita
            ? 'Para llegar a tiempo a tus objetivos necesitás ahorrar ' + D.pesos(necesita) + ' por mes. Este mes te quedaron ' + D.pesos(tiene) + ': vas en plan.'
            : 'Para llegar a tiempo a tus objetivos necesitás ahorrar ' + D.pesos(necesita) + ' por mes. Este mes te quedaron ' + D.pesos(tiene) + ': te faltaron ' + D.pesos(Math.ceil((necesita - tiene) / 1000) * 1000) + '.' };
      }
    }
    if (!r.plan && u.tasa != null) {
      r.plan = { ok: u.tasa >= 0.2, txt: 'Lo recomendado es ahorrar el 20% de lo que ganás. Este mes te quedó el ' + D.pct(Math.max(u.tasa, -9.99)) + (u.tasa >= 0.2 ? ': vas muy bien.' : '.') };
    }

    // Presupuesto: cómo le fue con los topes que le propuso su asesor
    // pres: { topes, desde }. Solo se compara desde el mes en que empezó a regir.
    r.presupuesto = pres && pres.topes && (!pres.desde || cierre.periodo >= pres.desde) ? D.evaluarPresupuesto(pres.topes, combinar(diag, cierre)) : null;
    if (r.presupuesto) {
      var pr = r.presupuesto;
      pr.txt = pr.cumplidos === pr.total ? (pr.total === 1 ? 'Respetaste tu tope.' : 'Respetaste los ' + pr.total + ' topes de tu presupuesto.')
        : 'Respetaste ' + pr.cumplidos + ' de ' + pr.total + ' topes.';
    }

    // Una sola acción para el mes que viene
    var sig = r.siguiente, ac = null;
    var pasado = r.presupuesto && r.presupuesto.excedidos[0];
    var subeOpc = cambios.filter(function (c) { return c.opcional && c.d >= 20000 && (c.pct == null || c.pct >= 0.15); })[0];
    var tarde = r.objetivos.filter(function (o) { return o.estado === 'tarde' || o.estado === 'lejos'; })[0];
    if (u.tasa != null && u.tasa < 0) {
      ac = { t: 'Volvé a ponerte en positivo', b: 'En ' + r.mes + ' gastaste ' + D.pesos(-u.ahorro) + ' más de lo que ganaste. Para ' + sig + ', elegí uno de tus gastos opcionales (salidas, delivery, ropa) y decidí hoy cuánto vas a gastar ahí en todo el mes.' };
    } else if (u.tarjeta === 'pago_parcial') {
      ac = { t: 'Pagá el total de la tarjeta', b: 'Pagar solo una parte hace que el resto genere intereses muy altos. En ' + sig + ', antes de sumar ahorro, usá lo que te quede para cancelar el saldo.' };
    } else if (pasado) {
      ac = { t: 'Volvé a tu tope en ' + pasado.t.toLowerCase(), b: 'En ' + r.mes + ' fueron ' + D.pesos(pasado.gasto) + ' y tu tope es ' + D.pesos(pasado.tope) + '. Para ' + sig + ', fijate a mitad de mes cuánto llevás gastado ahí: si ya vas por la mitad, frená un poco.' };
    } else if (subeOpc) {
      ac = { t: 'Ponele un tope a ' + OPCIONALES[subeOpc.k], b: 'En ' + r.mes + ' fueron ' + D.pesos(subeOpc.v) + ', ' + D.pesos(subeOpc.d) + ' más que en ' + vs + '. No hace falta dejarlo: decidí cuánto querés gastar ahí en ' + sig + ' y anotalo donde lo veas.' };
    } else if (tarde && r.plan && r.plan.necesita && !r.plan.ok) {
      ac = { t: 'Sumá ' + D.pesos(Math.ceil((r.plan.necesita - r.plan.tiene) / 1000) * 1000) + ' por mes a tu ahorro', b: 'Es lo que te falta para llegar a tiempo a ' + (tarde.que || 'tus objetivos') + '. Si no se puede todo junto, empezá por la mitad y separalo el mismo día que cobrás.' };
    } else if (u.meses != null && u.meses < r.fondo.meta && u.ahorro > 0) {
      var faltaFondo = (r.fondo.meta - u.meses) * u.gastos, mesesF = Math.ceil(faltaFondo / u.ahorro);
      ac = { t: 'Seguí armando tu fondo de emergencia', b: 'Hoy tus ahorros cubren ' + mesesTxt(u.meses) + ' de gastos y tu meta es ' + r.fondo.meta + '. Si separás lo que te quedó este mes, en unos ' + mesesEntre(mesesF) + ' lo completás.' };
    } else {
      var cm = consejoDelMes(diag, hasta, new Date(Number(cierre.periodo.slice(0, 4)), Number(cierre.periodo.slice(5, 7)), 1));
      ac = { t: cm.t, b: cm.b };
    }
    r.accion = ac;

    // Logros de este mes
    r.logros = logros(diag, ps).hechos.filter(function (l) { return l.cuando === cierre.periodo; }).map(function (l) { return l.t; });
    r.racha = rachaAhorro(diag, hasta); r.racha.txt = rachaTexto(r.racha);
    return r;
  }
  function flecha(d, bien, fmt) {
    if (d == null || Math.abs(d) < 1e-9) return '<span class="rm-d">igual</span>';
    return '<span class="rm-d ' + (bien ? 'up' : 'down') + '">' + (d > 0 ? '▲ ' : '▼ ') + fmt(Math.abs(d)) + '</span>';
  }


  // ---------- Inflación personal: el IPC del INDEC pesado con lo que gasta cada uno ----------
  // Cada gasto del diagnóstico va a su división del IPC (COICOP). Las cuotas, préstamos e impuestos no son consumo: quedan afuera.
  var DIV_IPC = {
    '01': { t: 'Alimentos', k: ['supermercado'] },
    '03': { t: 'Ropa y calzado', k: ['indumentaria'] },
    '04': { t: 'Vivienda y servicios', k: ['alquiler', 'expensas', 'luz', 'gas', 'agua'] },
    '05': { t: 'Mantenimiento y personal del hogar', k: ['mantenimiento', 'domestico', 'ninera', 'lavanderia'] },
    '06': { t: 'Salud', k: ['prepaga', 'psicologo', 'medicamentos'] },
    '07': { t: 'Transporte', k: ['nafta', 'transporte_publico', 'uber', 'peajes', 'service_auto', 'cochera'] },
    '08': { t: 'Celular e internet', k: ['internet', 'celular', 'cable', 'nube'] },
    '09': { t: 'Recreación', k: ['gimnasio', 'deportes', 'salidas', 'viajes', 'extraescolares', 'netflix', 'hbo', 'prime', 'disney', 'appletv', 'paramount', 'spotify', 'youtube', 'diarios', 'mascota_alimento', 'veterinaria', 'otras_suscripciones'] },
    '10': { t: 'Educación', k: ['cuota_escolar', 'gastos_escolares', 'cursos'] },
    '11': { t: 'Comidas afuera y delivery', k: ['comidas_afuera', 'delivery', 'delivery_plus'] },
    '12': { t: 'Otros bienes y servicios', k: ['peluqueria', 'insumos_hijos', 'seguro_auto', 'seguro_hogar', 'seguro_vida', 'chatgpt', 'claude', 'linkedin'] },
    '0': { t: 'Otros gastos', k: ['compras_impulsivas', 'hormiga', 'regalos'] }
  };
  function tablaIpc(filas) { var t = {}; (filas || []).forEach(function (f) { (t[f.division] = t[f.division] || {})[String(f.periodo).slice(0, 10)] = Number(f.indice); }); return t; }
  function pesosIpc(diag) {
    var c = D.calcular(diag), dl = c.dolar, todo = Object.assign({}, diag.gastos_fijos || {}, diag.gastos_variables || {});
    if (diag.vivienda_tipo === 'propia') delete todo.alquiler; // si es dueño, ese renglón es la cuota de la hipoteca: no es consumo
    var p = {}, tot = 0;
    Object.keys(DIV_IPC).forEach(function (cod) {
      var v = DIV_IPC[cod].k.reduce(function (t, k) { var x = todo[k]; return t + (x && x.c !== 'USD' ? Number(x.m) || 0 : 0); }, 0);
      if (v > 0) { p[cod] = v; tot += v; }
    });
    if (!tot) return null;
    Object.keys(p).forEach(function (cod) { p[cod] = p[cod] / tot; });
    return p;
  }
  // Variación de precios entre dos meses con la canasta de esta persona (y la del INDEC, para comparar)
  function variacionPersonal(pesos, t, desde, hasta) {
    var ok = function (cod) { return t[cod] && t[cod][desde] && t[cod][hasta]; };
    if (!ok('0')) return null;
    var cods = Object.keys(pesos).filter(ok), suma = cods.reduce(function (s, c) { return s + pesos[c]; }, 0);
    if (!suma) return null;
    var divs = cods.map(function (cod) {
      var v = t[cod][hasta] / t[cod][desde] - 1, w = pesos[cod] / suma;
      return { cod: cod, t: DIV_IPC[cod].t, peso: w, variacion: v, aporte: w * v };
    }).sort(function (a, b) { return b.aporte - a.aporte; });
    return { personal: divs.reduce(function (s, x) { return s + x.aporte; }, 0), general: t['0'][hasta] / t['0'][desde] - 1, divisiones: divs };
  }
  function ultimoIpc(t) { return t['0'] ? Object.keys(t['0']).sort().pop() : null; }
  function inflacionPersonal(diag, filas) {
    var t = tablaIpc(filas), hasta = ultimoIpc(t), pesos = diag && pesosIpc(diag);
    if (!hasta || !pesos) return null;
    var desde = sumarMeses(hasta, -12), r = variacionPersonal(pesos, t, desde, hasta);
    if (!r) return null;
    r.desde = desde; r.hasta = hasta;
    return r;
  }
  // ¿El ingreso le ganó a su inflación? Compara el primer dato (diagnóstico o primer cierre) con el último cierre.
  function ingresoVsInflacion(diag, cierres, filas) {
    var t = tablaIpc(filas), ultimo = ultimoIpc(t), pesos = diag && pesosIpc(diag);
    if (!ultimo || !pesos) return null;
    var ingresoDe = function (x) { var dl = Number(x.dolar_referencia) || D.DOLAR_POR_DEFECTO; var o = Object.assign({}, x.ingresos || {}); delete o.aguinaldo;
      return Object.keys(o).reduce(function (s, k) { return s + D.aPesos(o[k], dl); }, 0); };
    var puntos = [];
    if (diag.completado_at) puntos.push({ periodo: periodoDe(diag.completado_at), ing: ingresoDe(diag) });
    (cierres || []).forEach(function (c) { puntos.push({ periodo: String(c.periodo).slice(0, 10), ing: ingresoDe(c) }); });
    puntos = puntos.filter(function (p) { return p.ing > 0; }).sort(function (a, b) { return a.periodo < b.periodo ? -1 : 1; });
    if (puntos.length < 2) return null;
    var ini = puntos[0], fin = puntos[puntos.length - 1];
    var hastaIpc = fin.periodo < ultimo ? fin.periodo : ultimo;
    var meses = (Number(hastaIpc.slice(0, 4)) - Number(ini.periodo.slice(0, 4))) * 12 + Number(hastaIpc.slice(5, 7)) - Number(ini.periodo.slice(5, 7));
    if (meses < 3) return null;
    var r = variacionPersonal(pesos, t, ini.periodo, hastaIpc);
    if (!r) return null;
    var ingVar = fin.ing / ini.ing - 1;
    return { desde: ini.periodo, hasta: fin.periodo, hastaIpc: hastaIpc, ingreso: ingVar, inflacion: r.personal, general: r.general, poder: (1 + ingVar) / (1 + r.personal) - 1 };
  }
  function pctUno(v) { return (Math.round(v * 1000) / 10).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'; }
  function renderInflacion(cont, diag, cierres, filas, opciones) {
    opciones = opciones || {};
    var inf = inflacionPersonal(diag, filas);
    if (!inf) { cont.classList.add('hidden'); return null; }
    var vs = ingresoVsInflacion(diag, cierres, filas), quien = opciones.asesor ? 'Su' : 'Tu', vos = opciones.asesor ? 'gasta' : 'gastás';
    var dif = inf.personal - inf.general, top = inf.divisiones[0];
    var por = top && top.peso >= 0.15 ? ' Lo que más pesa en ' + (opciones.asesor ? 'su' : 'tu') + ' bolsillo es ' + top.t.toLowerCase() + ' (' + Math.round(top.peso * 100) + '% de lo que ' + vos + '), que subió ' + pctUno(top.variacion) + '.' : '';
    var max = Math.max.apply(null, inf.divisiones.map(function (x) { return x.variacion; }).concat([inf.general, 0.01]));
    var h = '<p class="eyebrow" style="margin:0">' + quien + ' inflación personal</p>' +
      '<div style="display:flex;gap:28px;flex-wrap:wrap;align-items:flex-end;margin-top:6px">' +
      '<div><div style="font-family:Fraunces,serif;font-variation-settings:\'opsz\' 144,\'wght\' 360;font-size:clamp(34px,6vw,46px);line-height:1">' + pctUno(inf.personal) + '</div><div class="muted" style="font-size:13.5px;margin-top:4px">' + (opciones.asesor ? 'la suya' : 'la tuya') + ', en 12 meses</div></div>' +
      '<div><div style="font-family:Fraunces,serif;font-variation-settings:\'opsz\' 144,\'wght\' 360;font-size:clamp(24px,4vw,30px);line-height:1;color:var(--muted)">' + pctUno(inf.general) + '</div><div class="muted" style="font-size:13.5px;margin-top:4px">la del INDEC</div></div></div>' +
      '<p style="margin:14px 0 0;font-size:14.5px;max-width:64ch">' + (Math.abs(dif) < 0.01 ? 'Prácticamente igual a la oficial.' : dif > 0 ? 'Es <b>' + pctUno(dif).replace('%', ' puntos') + ' más alta</b> que la oficial.' : 'Es <b>' + pctUno(-dif).replace('%', ' puntos') + ' más baja</b> que la oficial.') + por + '</p>' +
      '<div style="display:grid;gap:9px;margin-top:14px">' + inf.divisiones.filter(function (x) { return x.peso >= 0.03; }).slice(0, 6).map(function (x) {
        return '<div><div style="display:flex;justify-content:space-between;gap:10px;font-size:13.5px"><span>' + ESC(x.t) + ' <span class="muted">· ' + Math.round(x.peso * 100) + '% de lo que ' + vos + '</span></span><b>' + pctUno(x.variacion) + '</b></div>' +
          '<div style="height:7px;border-radius:100px;background:var(--bruma,#ECE7DD);margin-top:5px;overflow:hidden"><div style="height:100%;width:' + Math.max(2, Math.round(x.variacion / max * 100)) + '%;background:' + (x.variacion > inf.general ? '#C46E36' : '#119B7F') + ';border-radius:100px"></div></div></div>';
      }).join('') + '</div>' +
      '<p class="muted" style="font-size:12.5px;margin:10px 0 0">De ' + periodoTexto(inf.desde) + ' a ' + periodoTexto(inf.hasta) + ', con los precios del INDEC por rubro y ' + (opciones.asesor ? 'sus' : 'tus') + ' gastos del diagnóstico. En naranja, lo que subió más que la inflación oficial.</p>';
    h += '<div style="border-top:1px solid var(--linea);margin-top:16px;padding-top:14px"><b style="font-size:15.5px">¿' + (opciones.asesor ? 'Su' : 'Tu') + ' ingreso le ganó a ' + (opciones.asesor ? 'su' : 'tu') + ' inflación?</b>';
    if (vs) {
      var gano = vs.poder >= 0;
      h += '<p style="margin:6px 0 0;font-size:14.5px;max-width:64ch">Desde ' + periodoTexto(vs.desde) + ', ' + (opciones.asesor ? 'su' : 'tu') + ' ingreso ' + (vs.ingreso >= 0 ? 'subió ' : 'bajó ') + pctUno(Math.abs(vs.ingreso)) + ' y ' + (opciones.asesor ? 'su' : 'tu') + ' inflación fue ' + pctUno(vs.inflacion) + '. ' +
        (Math.abs(vs.poder) < 0.005 ? 'Empataste: ' + (opciones.asesor ? 'mantuvo' : 'mantuviste') + ' tu poder de compra.' : gano ? '<b style="color:#0E7D66">Le ' + (opciones.asesor ? 'ganó' : 'ganaste') + ': ' + (opciones.asesor ? 'su' : 'tu') + ' poder de compra subió ' + pctUno(vs.poder) + '.</b>' : '<b style="color:#B4572A">Le ' + (opciones.asesor ? 'ganó la inflación' : 'ganó la inflación') + ': ' + (opciones.asesor ? 'su' : 'tu') + ' poder de compra bajó ' + pctUno(-vs.poder) + '.</b>' + (opciones.asesor ? ' Buen dato para que lo use al pedir un aumento.' : ' Es un buen dato para llevar a una charla de aumento.')) + '</p>' +
        (vs.hastaIpc < vs.hasta ? '<p class="muted" style="font-size:12.5px;margin:6px 0 0">La inflación llega hasta ' + periodoTexto(vs.hastaIpc) + ', el último dato del INDEC.</p>' : '');
    } else h += '<p class="muted" style="margin:6px 0 0;font-size:14px">' + (opciones.asesor ? 'Cuando tenga' : 'Cuando tengas') + ' al menos tres meses de cierres te mostramos si ' + (opciones.asesor ? 'su' : 'tu') + ' ingreso le gana a ' + (opciones.asesor ? 'su' : 'tu') + ' inflación.</p>';
    h += '</div>';
    cont.innerHTML = h; cont.classList.remove('hidden');
    return { inflacion: inf, ingreso: vs };
  }

  // "Plata que podés recuperar": con plan, el detalle; sin plan, el total y qué es (el detalle se ve contratando).
  function renderRecuperar(cont, diag, opciones) {
    opciones = opciones || {};
    var r = D.recuperables(diag);
    if (!r.items.length) { cont.classList.add('hidden'); return null; }
    if (!document.getElementById('rec-css')) {
      var st = document.createElement('style'); st.id = 'rec-css';
      st.textContent = '.rec-tot{font-family:Fraunces,serif;font-variation-settings:\'opsz\' 144,\'wght\' 360;font-size:clamp(30px,5vw,40px);line-height:1.1;margin:6px 0 2px}' +
        '.rec-l{display:grid;gap:10px;margin-top:16px}.rec-i{background:#fff;border:1px solid var(--linea);border-radius:14px;padding:14px 16px}' +
        '.rec-i .t{display:flex;justify-content:space-between;gap:12px;align-items:baseline}.rec-i .t b{font-size:15.5px}.rec-i .t span{font-weight:700;white-space:nowrap}' +
        '.rec-i p{margin:6px 0 0;font-size:14px;line-height:1.5}.rec-i details{margin-top:8px;font-size:13.5px}.rec-i summary{cursor:pointer;font-weight:600;color:var(--tinta)}' +
        '.rec-i ol,.rec-i ul{margin:8px 0 0;padding-left:20px;line-height:1.5}.rec-i.lock{color:var(--muted)}';
      document.head.appendChild(st);
    }
    var anual = function (x) { return x.anual ? D.pesos(x.anual) + ' por año' : 'a confirmar'; };
    var h = '<p class="eyebrow" style="margin:0">Plata que podés recuperar</p>' +
      (r.total > 0 ? '<p class="rec-tot">Hasta ' + D.pesos(r.total) + ' <span style="font-size:16px;color:var(--muted)">por año</span></p>' : '<h2 style="margin:6px 0 2px">Encontramos plata que podrías recuperar</h2>') +
      '<p class="muted" style="margin:0;font-size:14px;max-width:62ch">Lo calculamos con lo que ya cargaste: impuestos que te cobran de más y beneficios que quizás no pediste. Son estimaciones; en la charla lo confirmamos y te ayudamos a hacer cada trámite.</p>';
    if (opciones.completo) {
      h += '<div class="rec-l">' + r.items.map(function (x) {
        return '<div class="rec-i"><div class="t"><b>' + ESC(x.t) + '</b><span>' + anual(x) + '</span></div><p>' + ESC(x.cliente) + '</p>' +
          '<details><summary>Cómo se hace</summary>' + (x.detalle && x.detalle.length ? '<ul>' + x.detalle.map(function (y) { return '<li>' + ESC(y) + '</li>'; }).join('') + '</ul>' : '') +
          '<ol>' + x.pasos.map(function (y) { return '<li>' + ESC(y) + '</li>'; }).join('') + '</ol></details></div>';
      }).join('') + '</div>';
    } else {
      h += '<div class="rec-l">' + r.items.map(function (x) {
        return '<div class="rec-i lock"><div class="t"><b>' + ESC(x.t) + '</b><span>' + anual(x) + '</span></div></div>';
      }).join('') + '</div>' +
        '<p style="margin:16px 0 0;font-size:14.5px"><b>Con un plan de Cala te mostramos el detalle y lo resolvemos juntos en la charla.</b></p>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><a class="btn" href="/#planes">Ver los planes</a>' +
        (opciones.activar ? '<a class="btn ghost" href="' + opciones.activar + '">Ya contraté: activar mi cuenta</a>' : '') + '</div>';
    }
    cont.innerHTML = h; cont.classList.remove('hidden');
    return r;
  }

  // Barras de gasto contra tope (las usa el resumen y la tarjeta de presupuesto de Mi Cala)
  function barrasPresupuesto(pr, asesor) {
    if (!document.getElementById('pres-css')) {
      var st = document.createElement('style'); st.id = 'pres-css';
      st.textContent = '.pres-l{display:grid;gap:12px;margin-top:12px}.pres-i .t{display:flex;justify-content:space-between;gap:10px;font-size:14px}.pres-i .t span{color:var(--muted);font-size:13px;white-space:nowrap}' +
        '.pres-b{height:8px;border-radius:100px;background:var(--bruma,#ECE7DD);margin-top:6px;overflow:hidden}.pres-b s{display:block;height:100%;border-radius:100px;background:#119B7F}.pres-i.mal .pres-b s{background:#C46E36}';
      document.head.appendChild(st);
    }
    return '<div class="pres-l">' + pr.items.map(function (i) {
      var w = i.tope > 0 ? Math.min(100, Math.round(i.gasto / i.tope * 100)) : 100;
      return '<div class="pres-i ' + (i.ok ? 'ok' : 'mal') + '"><div class="t"><b>' + ESC(i.t) + '</b><span>' + D.pesos(i.gasto) + ' de ' + D.pesos(i.tope) + (i.ok ? '' : (asesor ? ' · se pasó ' : ' · te pasaste ') + D.pesos(i.dif)) + '</span></div><div class="pres-b"><s style="width:' + w + '%"></s></div></div>';
    }).join('') + '</div>';
  }
  function renderResumen(cont, diag, cierres, ipc, opciones) {
    opciones = opciones || {};
    asegurarEstilos();
    if (!document.getElementById('rm-css')) {
      var st = document.createElement('style'); st.id = 'rm-css';
      st.textContent = '.rm-cab{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap}.rm-cab select{width:auto;min-width:170px}' +
        '.rm-top{display:grid;grid-template-columns:auto minmax(0,1fr);gap:26px;align-items:center;margin-top:18px}.rm-ix{text-align:center;min-width:120px}.rm-ix .n{font-family:Fraunces,serif;font-variation-settings:"opsz" 144,"wght" 380;font-size:64px;line-height:1}.rm-ix small{display:block;font-size:12px;color:var(--muted);font-weight:600;margin-top:4px}' +
        '.rm-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.rm-kpi{background:#fff;border:1px solid var(--linea);border-radius:14px;padding:12px 14px}.rm-kpi .k{font-size:12px;color:var(--muted);font-weight:600}.rm-kpi .v{font-family:Fraunces,serif;font-variation-settings:"opsz" 144,"wght" 420;font-size:20px;white-space:nowrap;margin:2px 0}' +
        '.rm-d{display:inline-block;font-size:12px;font-weight:600;border-radius:100px;padding:2px 9px;background:var(--bruma);white-space:nowrap}.rm-d.up{background:#E5EEE6;color:#2f6b3b}.rm-d.down{background:#F6E7E1;color:#A4513B}' +
        '.rm-sec{margin-top:24px}.rm-sec h3{font-size:14px;font-weight:700;margin-bottom:8px}.rm-sec ul{list-style:none;padding:0;margin:0;display:grid;gap:8px}.rm-sec li{font-size:14.5px;line-height:1.5;padding-left:16px;position:relative}.rm-sec li:before{content:"";position:absolute;left:0;top:.6em;width:7px;height:7px;border-radius:50%;background:var(--arcilla)}' +
        '.rm-sec li.ok:before{background:#119B7F}.rm-sec li.mal:before{background:#C46E36}.rm-plan{font-size:15px;line-height:1.55;padding:12px 16px;border-radius:14px;background:#fff;border:1px solid var(--linea)}' +
        '.rm-accion{margin-top:24px;background:var(--tinta2,#383F45);color:var(--papel,#F4F1EA);border-radius:18px;padding:20px 22px}.rm-accion .e{font-size:11.5px;letter-spacing:.18em;text-transform:uppercase;font-weight:700;color:#DCC9BA}.rm-accion h3{font-family:Fraunces,serif;font-weight:400;font-size:24px;margin:6px 0 6px;color:inherit}.rm-accion p{opacity:.9;max-width:62ch;margin:0}' +
        '.rm-logros{display:flex;flex-wrap:wrap;gap:8px}' +
        '.rm-racha{display:flex;gap:16px;align-items:center;background:#fff;border:1px solid var(--linea);border-radius:14px;padding:12px 16px}.rm-r-n{text-align:center;min-width:54px}.rm-r-n b{display:block;font-family:Fraunces,serif;font-variation-settings:"opsz" 144,"wght" 420;font-size:34px;line-height:1}.rm-r-n span{font-size:12px;color:var(--muted)}' +
        '.rm-dots{display:flex;gap:6px;margin-bottom:6px}.rm-dots i{width:14px;height:14px;border-radius:50%;border:2px solid var(--linea);display:block}.rm-dots i.on{background:var(--arcilla);border-color:var(--arcilla)}.rm-racha p{margin:0;font-size:14.5px;line-height:1.5}' +
        '@media(max-width:720px){.rm-top{grid-template-columns:1fr;gap:14px}.rm-ix{text-align:left;display:flex;align-items:baseline;gap:12px}.rm-ix .n{font-size:52px}.rm-kpis{grid-template-columns:1fr 1fr}}';
      document.head.appendChild(st);
    }
    var cs = (cierres || []).slice().sort(function (x, y) { return x.periodo < y.periodo ? -1 : 1; });
    var per = opciones.periodo || (cs.length ? cs[cs.length - 1].periodo : null);
    var r = resumenMes(diag, cs, ipc, per, opciones.presupuesto);
    if (!r) { cont.innerHTML = ''; return null; }
    var quien = opciones.asesor ? 'Su' : 'Tu';
    var h = '<div class="rm-cab"><div><div class="eyebrow" style="margin-bottom:6px">' + quien + ' mes en una página</div><h2>' + ESC(r.mesAnio) + '</h2>' +
      '<p class="muted" style="font-size:13.5px;margin-top:4px">Comparado con ' + ESC(r.vs) + '.</p></div>' +
      (cs.length > 1 ? '<label class="muted" style="font-size:13px">Ver otro mes <select class="rm-sel">' + cs.slice().reverse().map(function (c) { return '<option value="' + c.periodo + '"' + (c.periodo === r.periodo ? ' selected' : '') + '>' + periodoTexto(c.periodo) + '</option>'; }).join('') + '</select></label>' : '') + '</div>';
    h += '<div class="rm-top"><div class="rm-ix"><span class="n">' + (r.indice.v == null ? '–' : r.indice.v) + '</span><small>Índice CALA' + (r.indice.banda ? '<br><span style="color:' + r.indice.color + '">●</span> ' + ESC(r.indice.banda) : '') + '</small>' +
      (r.indice.d == null ? '' : '<div style="margin-top:6px">' + flecha(r.indice.d, r.indice.d > 0, function (v) { return v + (v === 1 ? ' punto' : ' puntos'); }) + '</div>') + '</div>' +
      '<div class="rm-kpis">' + r.kpis.map(function (k) {
        return '<div class="rm-kpi"><div class="k">' + k.t + '</div><div class="v">' + k.txt + '</div>' + flecha(k.d, k.bien, k.k === 'patrimonio' ? usd : D.pesos) + '</div>';
      }).join('') + '</div></div>';
    if (r.plan) h += '<div class="rm-sec"><h3>Respecto de ' + (opciones.asesor ? 'su' : 'tu') + ' plan</h3><div class="rm-plan">' + ESC(r.plan.txt) + '</div></div>';
    if (r.objetivos.length) h += '<div class="rm-sec"><h3>' + quien + 's objetivos</h3><ul>' + r.objetivos.map(function (o) {
      return '<li class="' + (o.estado === 'ok' ? 'ok' : 'mal') + '"><b>' + ESC(o.que) + '</b>' + (o.fecha ? ' <span class="muted">(meta: ' + ESC(o.fecha) + ')</span>' : '') + ' · ' + ESC(o.txt) + '</li>';
    }).join('') + '</ul></div>';
    if (r.cambios.length) h += '<div class="rm-sec"><h3>Qué se movió</h3><ul>' + r.cambios.map(function (c) {
      return '<li><b>' + ESC(c.t) + ':</b> ' + D.pesos(c.v) + ' <span class="muted">(' + (c.d > 0 ? '+' : '−') + D.pesos(Math.abs(c.d)) + (c.pct != null ? ', ' + (c.d > 0 ? '+' : '−') + Math.round(Math.abs(c.pct) * 100) + '%' : '') + ')</span></li>';
    }).join('') + '</ul></div>';
    if (r.presupuesto) h += '<div class="rm-sec"><h3>' + quien + ' presupuesto</h3><div class="rm-plan">' + ESC(opciones.asesor ? r.presupuesto.txt.replace('Respetaste', 'Respetó').replace('tu ', 'su ') : r.presupuesto.txt) + '</div>' + barrasPresupuesto(r.presupuesto, opciones.asesor) + '</div>';
    if (r.racha) h += '<div class="rm-sec"><h3>Tu racha de ahorro</h3><div class="rm-racha"><div class="rm-r-n"><b>' + r.racha.meses + '</b><span>' + (r.racha.meses === 1 ? 'mes' : 'meses') + '</span></div><div><div class="rm-dots" aria-hidden="true">' +
      r.racha.historia.map(function (m) { return '<i class="' + (m.sumo ? 'on' : '') + '" title="' + periodoTexto(m.periodo, false) + '"></i>'; }).join('') + '</div><p>' + ESC(opciones.asesor ? r.racha.txt.replace('tu colchón', 'su colchón').replace('tu récord', 'su récord') : r.racha.txt) + '</p></div></div></div>';
    if (r.logros.length) h += '<div class="rm-sec"><h3>Logros de este mes</h3><div class="rm-logros">' + r.logros.map(function (l) { return '<span class="evo-logro"><b aria-hidden="true">✓</b>' + ESC(l) + '</span>'; }).join('') + '</div></div>';
    h += '<div class="rm-accion"><div class="e">' + (opciones.asesor ? 'Su acción para ' : 'Tu acción para ') + ESC(r.siguiente) + '</div><h3>' + ESC(r.accion.t) + '</h3><p>' + ESC(r.accion.b) + '</p></div>';
    cont.innerHTML = h;
    var sel = cont.querySelector('.rm-sel');
    if (sel) sel.addEventListener('change', function () { renderResumen(cont, diag, cierres, ipc, Object.assign({}, opciones, { periodo: sel.value })); });
    return r;
  }


  // ---------- Consejo del mes: según el pilar más flojo del Índice, rota cada mes ----------
  var CONSEJOS = {
    ahorro: [
      { t: 'Ahorrá primero, gastá después', b: 'El día que cobrás, pasá a otra cuenta el monto que querés ahorrar. Si esperás a fin de mes para ver qué sobra, casi nunca sobra.', h: '/herramientas/regla-50-30-20/', hl: 'Calculá tu 50/30/20' },
      { t: 'Empezá con un porcentaje chico', b: 'Si hoy no ahorrás nada, arrancá con el 5% de lo que cobrás. Cuando te acostumbres, subilo de a poco hasta llegar al 20%.', h: '/herramientas/regla-50-30-20/', hl: 'Calculá tu 50/30/20' },
      { t: 'Cada aumento, una parte al ahorro', b: 'Cuando te aumenten el sueldo, destiná la mitad del aumento al ahorro antes de acostumbrarte a gastarlo.', h: '/herramientas/cuanto-tardo/', hl: 'Calculá cuánto tardás en juntar' }
    ],
    gastos: [
      { t: 'Revisá tus suscripciones', b: 'Mirá el resumen de la tarjeta y anotá cada débito automático. Las plataformas y apps que no usás en el último mes son plata que se va sola.', h: '/herramientas/regla-50-30-20/', hl: 'Mirá cómo repartís tu ingreso' },
      { t: 'Ponele un tope a los gastos opcionales', b: 'Delivery, salidas, ropa: no hace falta dejarlos, sino decidir cuánto querés gastar por mes en cada uno y respetarlo.', h: '/herramientas/regla-50-30-20/', hl: 'Mirá cómo repartís tu ingreso' },
      { t: 'Antes de comprar en cuotas, hacé la cuenta', b: 'Sumá todas las cuotas que ya pagás: son un gasto fijo más. Y compará contra el precio de contado con descuento.', h: '/herramientas/cuotas-o-contado/', hl: 'Calculá cuotas o contado' }
    ],
    patrimonio: [
      { t: 'Armá tu fondo de emergencia', b: 'Es el primer objetivo de todos: tener entre 3 y 6 meses de gastos a mano para un imprevisto, separado de la plata del día a día.', h: '/herramientas/fondo-de-emergencia/', hl: 'Calculá tu fondo de emergencia' },
      { t: 'Separá el fondo del resto', b: 'Tené el fondo de emergencia en una cuenta distinta a la que usás para gastar. Lo que no ves, no lo gastás sin querer.', h: '/herramientas/fondo-de-emergencia/', hl: 'Calculá tu fondo de emergencia' },
      { t: 'Si lo usás, volvé a llenarlo', b: 'Después de un imprevisto, la prioridad es reconstruir el fondo antes de avanzar con otros objetivos.', h: '/herramientas/fondo-de-emergencia/', hl: 'Calculá tu fondo de emergencia' }
    ],
    objetivo: [
      { t: 'Ponele monto y fecha a tu objetivo', b: '“Ahorrar para un viaje” es un deseo; “US$ 2.000 para julio” es un plan. Con monto y fecha sabés cuánto apartar por mes.', h: '/herramientas/cuanto-tardo/', hl: 'Calculá cuánto tardás' },
      { t: 'Priorizá tus objetivos', b: 'Si tenés varios, ordenalos. Repartir el ahorro entre todos hace que tardes más en cada uno.', h: '/herramientas/cuanto-tardo/', hl: 'Calculá cuánto tardás' },
      { t: 'Si no llegás, ajustá: no abandones', b: 'Si un mes ahorrás menos, estirá un poco la fecha o bajá el monto, pero seguí. Lo que cuenta es la constancia.', h: '/herramientas/cuanto-tardo/', hl: 'Calculá cuánto tardás' }
    ],
    bien: [
      { t: 'Revisá tu plan una vez por mes', b: 'Vas muy bien. Hacé tu cierre todos los meses: así detectás a tiempo si algo se desvía.', h: '/mi-cala/cierre/', hl: 'Hacer mi cierre' },
      { t: 'Pensá en tu próximo objetivo', b: 'Con el orden y el fondo armados, es buen momento para planificar el siguiente objetivo con monto y fecha.', h: '/herramientas/cuanto-tardo/', hl: 'Calculá cuánto tardás' },
      { t: 'Aprendé antes de dar el próximo paso', b: 'Cuando tengas todo en orden, el paso siguiente es entender cómo cuidar tu ahorro de la inflación. Charlalo con nosotros en tu próximo encuentro.', h: '/mi-cala/', hl: 'Ir a Mi Cala' }
    ]
  };
  function consejoDelMes(diag, cierres, hoy) {
    var ultimo = (cierres || []).slice().sort(function (a, b) { return a.periodo < b.periodo ? -1 : 1; }).pop() || null;
    var ix = D.indiceCala(combinar(diag, ultimo));
    var conPuntos = ix.pilares.filter(function (p) { return p.puntos !== null; });
    var flojo = conPuntos.sort(function (a, b) { return a.puntos - b.puntos; })[0];
    var clave = !flojo || flojo.puntos >= 80 ? 'bien' : flojo.k;
    var f = hoy || new Date(), n = f.getFullYear() * 12 + f.getMonth();
    var lista = CONSEJOS[clave] || CONSEJOS.bien;
    // Quien no usa tarjeta de crédito: un mes sí y uno no, el consejo es usarla bien (pagando siempre el total)
    var tarjeta = ((ultimo && ultimo.deudas) || diag.deudas || {}).tarjeta;
    if (tarjeta === 'no_uso' && n % 2 === 0) return { pilar: null, mes: MESES[f.getMonth()], t: 'Usá la tarjeta de crédito a tu favor',
      b: 'Si pagás tus gastos con tarjeta de crédito y cancelás siempre el total del resumen, ganás entre 20 y 50 días sin costo, tenés todos tus gastos registrados en un solo lugar y, mientras tanto, tu plata puede estar en una cuenta remunerada o en un fondo money market generando algo de interés. La regla de oro: nunca pagues el mínimo y no gastes más de lo que tenés en la cuenta.',
      h: '/descuentos/', hl: 'Mirá los descuentos de tus bancos y billeteras' };
    return Object.assign({ pilar: clave === 'bien' ? null : flojo.nombre, mes: MESES[f.getMonth()] }, lista[n % lista.length]);
  }
  function renderConsejo(cont, diag, cierres) {
    var c = consejoDelMes(diag, cierres);
    cont.innerHTML = '<div class="eyebrow" style="margin-bottom:6px">Tu consejo de ' + c.mes + '</div>' +
      '<h2 style="margin-bottom:8px">' + ESC(c.t) + '</h2>' +
      (c.pilar ? '<p class="muted" style="font-size:13.5px;margin-bottom:10px">Lo elegimos porque “' + ESC(c.pilar) + '” es hoy el pilar más bajo de tu Índice CALA.</p>' : '') +
      '<p style="max-width:62ch;margin-bottom:16px">' + ESC(c.b) + '</p>' +
      '<a class="textlink" href="' + c.h + '">' + ESC(c.hl) + '</a>';
  }

  window.calaEvo = {
    VERSION_INDICE: VERSION_INDICE, GRUPOS_FIJOS: GRUPOS_FIJOS, GRUPOS_VARIABLES: GRUPOS_VARIABLES,
    periodoDe: periodoDe, sumarMeses: sumarMeses, mesAnterior: mesAnterior, periodoTexto: periodoTexto, periodoCorto: periodoCorto,
    precarga: precarga, aCierre: aCierre, combinar: combinar, fotoIndice: fotoIndice, serie: serie, logros: logros,
    progresoObjetivos: progresoObjetivos, factorIPC: factorIPC, diferencias: diferencias, planObjetivos: planObjetivos, objetivosOrdenados: objetivosOrdenados, baseProyeccion: baseProyeccion, renderProyeccion: renderProyeccion, consejoDelMes: consejoDelMes, renderConsejo: renderConsejo, resumenMes: resumenMes, renderRecuperar: renderRecuperar, inflacionPersonal: inflacionPersonal, ingresoVsInflacion: ingresoVsInflacion, renderInflacion: renderInflacion, barrasPresupuesto: barrasPresupuesto, rachaAhorro: rachaAhorro, renderResumen: renderResumen, render: render, graficoLinea: graficoLinea, graficoBarras: graficoBarras
  };
})();
