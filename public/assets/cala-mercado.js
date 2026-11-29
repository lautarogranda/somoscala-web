/* Cotizaciones del dólar, titulares y "La economía del día" para las páginas públicas de Cala.
   Liviano a propósito (sin la librería de Supabase) para no hacer pesada la home. */
(function () {
  var SB = 'https://gqwmhywtmapyqwllsihr.supabase.co/rest/v1/';
  var KEY = 'sb_publishable_HpC-5awYogRwtrAscGOG7A_wA1blBjp';
  var DOLARES = 'https://dolarapi.com/v1/dolares';

  var CASAS = [
    { casa: 'oficial', t: 'Oficial', d: 'El que venden los bancos (por ejemplo, el Nación) para comprar por homebanking, sin impuestos.' },
    { casa: 'blue', t: 'Blue', d: 'El del mercado informal, en cuevas y arbolitos. No es legal ni tiene respaldo de ninguna entidad.' },
    { casa: 'bolsa', t: 'MEP', d: 'Se compra y vende con bonos en una cuenta de inversión, de forma legal. También se lo llama “dólar bolsa”.' },
    { casa: 'contadoconliqui', t: 'Contado con liqui', corto: 'CCL', d: 'Como el MEP, pero los dólares quedan en una cuenta del exterior. Lo usan sobre todo empresas.' },
    { casa: 'tarjeta', t: 'Tarjeta', d: 'El oficial más impuestos: es lo que pagás por gastos en dólares con tarjeta (viajes, suscripciones, compras en el exterior).' },
    { casa: 'cripto', t: 'Cripto', d: 'El precio implícito al comprar dólares digitales (stablecoins como USDT) con pesos.' },
    { casa: 'mayorista', t: 'Mayorista', d: 'El que usan bancos y empresas entre sí y el Banco Central. Es la referencia del mercado, no se compra en ventanilla.' }
  ];

  // Las noticias son solo para usuarios registrados: la página pasa el token de la sesión con calaMercado.usarToken().
  var TOKEN = null;
  function usarToken(t) { TOKEN = t || null; }
  function rest(path) {
    return fetch(SB + path, { headers: { apikey: KEY, Authorization: 'Bearer ' + (TOKEN || KEY) } }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var num = function (v, dec) { return v == null ? '–' : Number(v).toLocaleString('es-AR', { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 }); };
  var precio = function (v) { return v == null ? '–' : '$\u00a0' + num(v, Number(v) % 1 ? 2 : 0); };
  function fechaAR(d) { return new Date(d).toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }); }
  function esHabil(f) { var d = new Date(f + 'T12:00:00Z').getUTCDay(); return d !== 0 && d !== 6; }
  function hora(d) { return new Date(d).toLocaleTimeString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', minute: '2-digit' }); }
  function cuando(d) {
    var f = fechaAR(d), hoy = fechaAR(new Date()), ayer = fechaAR(Date.now() - 86400000);
    if (f === hoy) return 'hoy ' + hora(d);
    if (f === ayer) return 'ayer ' + hora(d);
    return new Date(d).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: 'numeric', month: 'short' }) + ' ' + hora(d);
  }

  // ---------- Dólar ----------
  // Valor actual (en vivo, de DolarApi) + historial de nuestra base para calcular la variación contra el día hábil anterior.
  function dolares() {
    var desde = fechaAR(Date.now() - 16 * 86400000);
    return Promise.all([
      fetch(DOLARES).then(function (r) { return r.json(); }).catch(function () { return null; }),
      rest('cotizaciones?select=casa,fecha,compra,venta,actualizado_at&fecha=gte.' + desde + '&order=fecha.asc').catch(function () { return []; })
    ]).then(function (res) {
      var vivo = res[0], hist = res[1] || [];
      var porCasa = {}; hist.forEach(function (h) { (porCasa[h.casa] = porCasa[h.casa] || []).push(h); });
      return CASAS.map(function (m) {
        var v = (vivo || []).filter(function (x) { return x.casa === m.casa; })[0];
        var serie = porCasa[m.casa] || [];
        if (!v && serie.length) { var u = serie[serie.length - 1]; v = { compra: u.compra, venta: u.venta, fechaActualizacion: u.actualizado_at }; }
        if (!v) return null;
        var fAct = fechaAR(v.fechaActualizacion || new Date());
        var ref = serie.filter(function (h) { return h.fecha < fAct && esHabil(h.fecha); }).pop();
        var variacion = ref && ref.venta && v.venta ? (v.venta / ref.venta - 1) : null;
        var habiles = serie.filter(function (h) { return esHabil(h.fecha) && h.fecha < fAct; }).slice(-9).map(function (h) { return Number(h.venta); });
        if (v.venta) habiles.push(Number(v.venta));
        return { casa: m.casa, t: m.t, corto: m.corto, d: m.d, compra: v.compra, venta: v.venta, actualizado: v.fechaActualizacion, variacion: variacion, ref: ref ? ref.fecha : null, serie: habiles };
      }).filter(Boolean);
    });
  }
  function chipVar(v) {
    if (v == null) return '';
    var p = Math.round(v * 1000) / 10;
    if (p === 0) return '<span class="mk-var igual">= 0,0%</span>';
    return '<span class="mk-var ' + (p > 0 ? 'sube' : 'baja') + '">' + (p > 0 ? '▲ ' : '▼ ') + Math.abs(p).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%</span>';
  }
  function sparkline(vals) {
    if (!vals || vals.length < 2) return '';
    var W = 120, H = 30, min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), r = max - min || 1;
    var pts = vals.map(function (v, i) { return (i / (vals.length - 1) * (W - 4) + 2).toFixed(1) + ',' + (H - 3 - (v - min) / r * (H - 6)).toFixed(1); });
    var ult = pts[pts.length - 1].split(',');
    return '<svg class="mk-spark" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true"><polyline points="' + pts.join(' ') + '" fill="none" stroke="#2C66B5" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="' + ult[0] + '" cy="' + ult[1] + '" r="2.6" fill="#2C66B5"/></svg>';
  }
  function asegurarEstilos() {
    if (document.getElementById('mk-css')) return;
    var st = document.createElement('style'); st.id = 'mk-css';
    st.textContent = '.mk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px}' +
      '.mk-card{background:#fff;border:1px solid var(--linea,#D8D1C4);border-radius:18px;padding:18px 18px 14px;display:flex;flex-direction:column;gap:4px;font-variant-numeric:tabular-nums}' +
      '.mk-card .n{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--muted,#8A8576)}' +
      '.mk-card .v{font-family:Fraunces,serif;font-variation-settings:"opsz" 144,"wght" 420;font-size:30px;line-height:1.1;color:var(--tinta,#383F45)}' +
      '.mk-card .v small{font-family:inherit;font-size:13px;color:var(--muted,#8A8576);margin-left:4px;font-variation-settings:normal}' +
      '.mk-card .c{font-size:13px;color:var(--muted,#8A8576)}.mk-card .b{font-size:12.5px;color:var(--muted,#8A8576);margin-top:2px}' +
      '.mk-card .pie{display:flex;justify-content:space-between;align-items:flex-end;margin-top:6px;gap:8px}' +
      '.mk-var{display:inline-flex;align-items:center;font-size:12.5px;font-weight:700;border-radius:100px;padding:3px 9px;letter-spacing:0;text-transform:none}' +
      '.mk-var.sube{background:#E5EEE6;color:#2f6b3b}.mk-var.baja{background:#F6E7E1;color:#A4513B}.mk-var.igual{background:#EDE8DE;color:#6b665a}' +
      '.mk-card.compacta{padding:14px 16px}.mk-card.compacta .v{font-size:24px}' +
      '.mk-tit{list-style:none;margin:0;padding:0}.mk-tit li{padding:12px 0;border-top:1px solid var(--linea,#D8D1C4)}.mk-tit li:first-child{border-top:0}' +
      '.mk-tit a{color:var(--tinta,#383F45);text-decoration:none;font-weight:500;line-height:1.4}.mk-tit a:hover{text-decoration:underline;text-decoration-color:var(--arcilla,#B58B73)}' +
      '.mk-tit .meta{display:block;font-size:12px;color:var(--muted,#8A8576);margin-bottom:3px;font-weight:600;letter-spacing:.02em}' +
      '.mk-resumen{font-size:16.5px;line-height:1.65}.mk-resumen h3{font-family:Fraunces,serif;font-variation-settings:"opsz" 144,"wght" 420;font-size:21px;margin:26px 0 8px;font-weight:400}' +
      '.mk-resumen ul{margin:0 0 6px;padding-left:20px}.mk-resumen li{margin-bottom:10px}.mk-resumen p{margin:0 0 10px}.mk-resumen .bolsillo{display:block;margin-top:4px;padding:8px 12px;background:#F1ECE2;border-radius:10px;font-size:15px}' +
      '.mk-resumen .aviso{font-size:13px;color:var(--muted,#8A8576);font-style:italic;margin-top:18px}' +
      '@media(max-width:600px){.mk-grid{grid-template-columns:1fr 1fr;gap:10px}.mk-card{padding:14px 14px 12px}.mk-card .v{font-size:21px}.mk-card .v small{display:none}.mk-card .n{font-size:11.5px;flex-wrap:wrap}.mk-card .c{font-size:12px}.mk-card .pie{flex-direction:column;align-items:flex-start;gap:4px}.mk-card .b{font-size:11.5px}.mk-spark{width:100%;height:26px}}';
    document.head.appendChild(st);
  }
  function renderDolares(cont, lista, op) {
    op = op || {};
    asegurarEstilos();
    var ofi = lista.filter(function (x) { return x.casa === 'oficial'; })[0];
    var items = op.casas ? lista.filter(function (x) { return op.casas.indexOf(x.casa) >= 0; }) : lista;
    cont.innerHTML = '<div class="mk-grid">' + items.map(function (x) {
      var brecha = ofi && ofi.venta && x.venta && ['blue', 'bolsa', 'contadoconliqui', 'cripto'].indexOf(x.casa) >= 0 ? Math.round((x.venta / ofi.venta - 1) * 1000) / 10 : null;
      return '<div class="mk-card' + (op.compacto ? ' compacta' : '') + '"><div class="n"><span title="' + esc(x.t) + '">' + esc(x.corto || x.t) + '</span>' + chipVar(x.variacion) + '</div>' +
        '<div class="v">' + precio(x.venta) + '<small>venta</small></div>' +
        (x.compra && x.casa !== 'tarjeta' ? '<div class="c">Compra ' + precio(x.compra) + '</div>' : '<div class="c">&nbsp;</div>') +
        (op.compacto ? '' : '<div class="pie"><span class="b">' + (brecha !== null ? 'Brecha con el oficial: ' + brecha.toLocaleString('es-AR', { maximumFractionDigits: 1 }) + '%' : '&nbsp;') + '</span>' + sparkline(x.serie) + '</div>') +
        '</div>';
    }).join('') + '</div>';
    var ult = lista.map(function (x) { return x.actualizado; }).filter(Boolean).sort().pop();
    return ult;
  }

  // ---------- Titulares ----------
  function titulares(n) {
    return rest('titulares?select=fuente,titulo,link,imagen,tema,publicado_at&or=(tema.is.null,tema.neq.politica)&order=publicado_at.desc&limit=' + (n || 30));
  }
  function renderTitulares(cont, lista) {
    asegurarEstilos();
    if (!lista || !lista.length) { cont.innerHTML = '<p class="muted">Todavía no hay titulares.</p>'; return; }
    cont.innerHTML = '<ul class="mk-tit">' + lista.map(function (t) {
      return '<li><span class="meta">' + esc(t.fuente) + ' · ' + esc(cuando(t.publicado_at)) + '</span><a href="' + esc(t.link) + '" target="_blank" rel="noopener">' + esc(t.titulo) + '</a></li>';
    }).join('') + '</ul>';
  }

  // ---------- La economía del día ----------
  function resumenes(n) { return rest('economia_dia?select=fecha,texto,publicado_at&publicado=eq.true&order=fecha.desc&limit=' + (n || 30)); }
  // Convierte el formato de WhatsApp (*negrita*, _cursiva_, viñetas) en HTML prolijo
  function waHtml(texto) {
    var lineas = String(texto || '').replace(/\r/g, '').split('\n');
    var inline = function (t) {
      return esc(t).replace(/\$ (?=\d)/g, '$\u00a0').replace(/US\$ (?=\d)/g, 'US$\u00a0').replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>').replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
    };
    var html = '', enLista = false;
    lineas.forEach(function (l, i) {
      var s = l.trim();
      if (!s) { if (enLista) { html += '</ul>'; enLista = false; } return; }
      var vin = s.match(/^([-•·▪︎*]\s+|\d+[.)]\s+)(.*)$/);
      var bols = s.match(/^(?:→|👉|➡️?)?\s*_?(?:En tu bolsillo|Tu bolsillo|¿Y en tu bolsillo\?)_?:?\s*_?(.*)$/i);
      if (bols && enLista && !/^¿Y en tu bolsillo/i.test(s.replace(/[*_]/g, ''))) { html = html.replace(/<\/li>$/, '') + '<span class="bolsillo"><strong>En tu bolsillo:</strong> ' + inline(bols[1].replace(/_$/, '')) + '</span></li>'; return; }
      if (vin && !/^\*[^*]+\*$/.test(s)) { if (!enLista) { html += '<ul>'; enLista = true; } html += '<li>' + inline(vin[2]) + '</li>'; return; }
      if (enLista) { html += '</ul>'; enLista = false; }
      var soloNegrita = s.match(/^\*([^*]+)\*$/);
      if (i === 0 && /economía del día/i.test(s)) return; // el título lo pone la página
      if (soloNegrita) { html += '<h3>' + esc(soloNegrita[1]) + '</h3>'; return; }
      if (/^_.*_$/.test(s)) { html += '<p class="aviso">' + esc(s.slice(1, -1)) + '</p>'; return; }
      html += '<p>' + inline(s) + '</p>';
    });
    if (enLista) html += '</ul>';
    return html;
  }
  function fechaLarga(f) {
    var d = new Date(f + 'T12:00:00Z');
    var t = d.toLocaleDateString('es-AR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  window.calaMercado = {
    CASAS: CASAS, dolares: dolares, renderDolares: renderDolares, titulares: titulares, renderTitulares: renderTitulares,
    resumenes: resumenes, waHtml: waHtml, fechaLarga: fechaLarga, cuando: cuando, hora: hora, esc: esc, asegurarEstilos: asegurarEstilos,
    usarToken: usarToken
  };
})();
