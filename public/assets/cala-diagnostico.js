/* Diagnóstico de Cala: categorías (alineadas con la planilla "Finanzas Personales Cala"),
   cálculos y el panel visual que se actualiza en tiempo real. */
(function () {
  // ---------- Categorías ----------
  var INGRESOS = [
    { k: 'sueldo', t: 'Sueldo (en mano)' },
    { k: 'independiente', t: 'Trabajos independientes u honorarios' },
    { k: 'bono', t: 'Bonos y extras', h: 'promedio por mes' },
    { k: 'rentas', t: 'Alquileres que cobrás' },
    { k: 'intereses', t: 'Intereses o rendimientos' },
    { k: 'otros', t: 'Otros ingresos', h: 'ayuda familiar, changas…' }
  ];

  var FIJOS = [
    { g: 'Vivienda', items: [
      { k: 'alquiler', t: 'Alquiler o hipoteca' }, { k: 'expensas', t: 'Expensas' },
      { k: 'mantenimiento', t: 'Mantenimiento del hogar' }, { k: 'domestico', t: 'Servicio doméstico' }] },
    { g: 'Servicios', items: [
      { k: 'luz', t: 'Luz' }, { k: 'gas', t: 'Gas' }, { k: 'agua', t: 'Agua' },
      { k: 'internet', t: 'Internet' }, { k: 'celular', t: 'Celular' }, { k: 'cable', t: 'Cable o TV' }] },
    { g: 'Educación e hijos', items: [
      { k: 'cuota_escolar', t: 'Cuotas escolares o universitarias' }, { k: 'gastos_escolares', t: 'Gastos escolares fijos' },
      { k: 'ninera', t: 'Niñera o babysitter' }, { k: 'extraescolares', t: 'Actividades extraescolares' },
      { k: 'insumos_hijos', t: 'Insumos (pañales, etc.)' }] },
    { g: 'Salud y bienestar', items: [
      { k: 'prepaga', t: 'Obra social o prepaga' }, { k: 'psicologo', t: 'Psicólogo/a o terapia' },
      { k: 'medicamentos', t: 'Medicamentos y estudios no cubiertos' }, { k: 'gimnasio', t: 'Gimnasio o actividad física' }] },
    { g: 'Préstamos', items: [
      { k: 'cuota_auto', t: 'Cuota del auto' }, { k: 'cuota_prestamo', t: 'Préstamo personal' }] },
    { g: 'Auto', items: [
      { k: 'seguro_auto', t: 'Seguro del auto' }, { k: 'patente', t: 'Patente' }, { k: 'cochera', t: 'Cochera o estacionamiento' }] },
    { g: 'Otros seguros', items: [
      { k: 'seguro_vida', t: 'Seguro de vida' }, { k: 'seguro_hogar', t: 'Seguro del hogar' }] },
    { g: 'Impuestos y bancos', items: [
      { k: 'impuestos', t: 'Impuestos (ABL, ARBA, monotributo…)' }, { k: 'comisiones', t: 'Comisiones y gastos bancarios' }] },
    { g: 'Mascotas', items: [
      { k: 'mascota_alimento', t: 'Alimento' }, { k: 'veterinaria', t: 'Veterinaria y vacunas' }] },
    { g: 'Suscripciones', items: [
      { k: 'netflix', t: 'Netflix' }, { k: 'hbo', t: 'HBO Max' }, { k: 'prime', t: 'Amazon Prime Video' },
      { k: 'disney', t: 'Disney+' }, { k: 'appletv', t: 'Apple TV+' }, { k: 'paramount', t: 'Paramount+' },
      { k: 'spotify', t: 'Spotify' }, { k: 'youtube', t: 'YouTube Premium' },
      { k: 'chatgpt', t: 'ChatGPT' }, { k: 'claude', t: 'Claude' }, { k: 'nube', t: 'Almacenamiento (Google One, iCloud)' },
      { k: 'linkedin', t: 'LinkedIn Premium' }, { k: 'diarios', t: 'Diarios digitales' },
      { k: 'delivery_plus', t: 'Pedidos Ya o Rappi (suscripción)' }, { k: 'otras_suscripciones', t: 'Otras suscripciones' }] }
  ];

  var VARIABLES = [
    { g: 'Comida', items: [
      { k: 'supermercado', t: 'Supermercado y bebidas' }, { k: 'comidas_afuera', t: 'Comidas afuera' }, { k: 'delivery', t: 'Delivery' }] },
    { g: 'Transporte', items: [
      { k: 'nafta', t: 'Nafta' }, { k: 'transporte_publico', t: 'Transporte público' }, { k: 'uber', t: 'Uber, taxi o remis' },
      { k: 'peajes', t: 'Peajes' }, { k: 'service_auto', t: 'Service del auto' }] },
    { g: 'Personales', items: [
      { k: 'indumentaria', t: 'Ropa y calzado' }, { k: 'peluqueria', t: 'Peluquería y cuidado personal' },
      { k: 'lavanderia', t: 'Lavandería' }, { k: 'compras_impulsivas', t: 'Compras personales o impulsivas' }] },
    { g: 'Salidas y ocio', items: [
      { k: 'salidas', t: 'Salidas y eventos' }, { k: 'deportes', t: 'Deportes y hobbies' },
      { k: 'viajes', t: 'Viajes y escapadas' }, { k: 'regalos', t: 'Regalos y celebraciones' }, { k: 'cursos', t: 'Cursos y capacitaciones' }] },
    { g: 'Otros', items: [{ k: 'hormiga', t: 'Otros gastos (los "hormiga")' }] }
  ];

  var DOLAR_POR_DEFECTO = 1520;

  // ---------- Cálculos ----------
  function aPesos(item, dolar) {
    if (!item || item.m === null || item.m === undefined) return 0;
    var m = Number(item.m) || 0;
    return item.c === 'USD' ? m * dolar : m;
  }
  function sumar(obj, dolar) {
    obj = obj || {};
    return Object.keys(obj).reduce(function (t, k) { return t + aPesos(obj[k], dolar); }, 0);
  }

  // d: fila de diagnóstico (o el estado del formulario con el mismo formato)
  function calcular(d) {
    var dolar = Number(d.dolar_referencia) || DOLAR_POR_DEFECTO;
    var deudas = d.deudas || {};
    var ingresos = sumar(d.ingresos, dolar);
    var cuotasTarjeta = aPesos(deudas.cuotas_tarjeta, dolar);
    var fijos = sumar(d.gastos_fijos, dolar) + cuotasTarjeta;
    var variables = sumar(d.gastos_variables, dolar);
    var gastos = fijos + variables;
    var ahorro = ingresos - gastos;
    var tasa = ingresos > 0 ? ahorro / ingresos : null;
    var ahorros = (Number(d.ahorro_ars) || 0) + (Number(d.ahorro_usd) || 0) * dolar;
    var semaforo = null;
    if (tasa !== null) {
      if (tasa >= 0.20) semaforo = { nivel: 'verde', color: '#0aac23', icono: '✓', titulo: 'Vas muy bien', texto: 'Te queda el 20% o más de tus ingresos. Es una gran base para armar tu fondo de tranquilidad y tus objetivos.' };
      else if (tasa >= 0.05) semaforo = { nivel: 'amarillo', color: '#fbb315', icono: '!', titulo: 'Ahorrás, pero poco', texto: 'Hay margen para ganar espacio, sobre todo en los gastos variables y de impulso.' };
      else if (tasa >= 0) semaforo = { nivel: 'naranja', color: '#f18a59', icono: '!', titulo: 'Casi no te queda margen', texto: 'Llegás justo a fin de mes. El primer paso es revisar los gastos fijos y los hábitos.' };
      else semaforo = { nivel: 'rojo', color: '#dc3c3d', icono: '✕', titulo: 'Gastás más de lo que ganás', texto: 'Es más común de lo que parece, y justo el punto de partida para ordenar. Lo trabajamos juntos.' };
    }
    return {
      dolar: dolar, ingresos: ingresos, fijos: fijos, variables: variables, gastos: gastos, ahorro: ahorro, tasa: tasa,
      pctFijosGastos: gastos > 0 ? fijos / gastos : null,
      pctFijosIngresos: ingresos > 0 ? fijos / ingresos : null,
      ahorros: ahorros, mesesCubiertos: gastos > 0 ? ahorros / gastos : null,
      fondoMeses: Number(d.fondo_meses_objetivo) || 0,
      semaforo: semaforo
    };
  }

  // ---------- Panel visual ----------
  var COLORES = { fijos: '#2C66B5', variables: '#C46E36', ahorro: '#119B7F' }; // paleta validada (CVD y contraste)
  var CSS = '' +
    '.cp{font-family:Jakarta,sans-serif;color:var(--tinta)}' +
    '.cp-empty{font-size:14px;color:var(--muted);line-height:1.5}' +
    '.cp-sem{display:flex;gap:12px;align-items:flex-start;padding:14px;border-radius:14px;background:#fff;border:1px solid var(--linea)}' +
    '.cp-sem i{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;color:#fff;font-style:normal;font-weight:700;font-size:14px}' +
    '.cp-sem i.osc{color:#0b0b0b}' +
    '.cp-sem b{display:block;font-size:15px;margin-bottom:2px}.cp-sem span{font-size:13px;opacity:.82;line-height:1.45;display:block}' +
    '.cp-k{font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:22px 0 6px}' +
    '.cp-hero{font-family:Fraunces,serif;font-variation-settings:"opsz" 144,"wght" 400;font-size:34px;line-height:1.1}' +
    '.cp-sub{font-size:13.5px;color:var(--muted);margin-top:4px}' +
    '.cp-bar{position:relative;display:flex;gap:2px;height:22px;margin-top:14px;background:var(--bruma);border-radius:4px}' +
    '.cp-bar s{display:block;height:100%;text-decoration:none;transition:width .45s ease;min-width:0}' +
    '.cp-bar s:first-child{border-radius:4px 0 0 4px}.cp-bar s.fin{border-radius:0 4px 4px 0}.cp-bar s:first-child.fin{border-radius:4px}' +
    '.cp-mark{position:absolute;top:-5px;bottom:-5px;width:2px;background:var(--tinta)}' +
    '.cp-mark em{position:absolute;top:-18px;left:50%;transform:translateX(-50%);font-size:11px;font-style:normal;white-space:nowrap;color:var(--tinta)}' +
    '.cp-leg{margin-top:12px;font-size:13.5px}' +
    '.cp-leg div{display:flex;align-items:center;gap:8px;padding:5px 0}' +
    '.cp-leg i{width:10px;height:10px;border-radius:3px;flex:none}' +
    '.cp-leg span{flex:1}.cp-leg b{font-weight:600}.cp-leg small{color:var(--muted);width:38px;text-align:right}' +
    '.cp-meter{height:8px;background:var(--bruma);border-radius:4px;margin-top:10px;overflow:hidden}' +
    '.cp-meter s{display:block;height:100%;background:' + COLORES.fijos + ';border-radius:0 4px 4px 0;transition:width .45s ease}' +
    '.cp-flag{font-size:12.5px;margin-top:8px;color:var(--tinta);background:#fff;border:1px solid var(--linea);border-radius:10px;padding:8px 10px}' +
    '.cp-tip{position:fixed;pointer-events:none;background:var(--tinta2);color:var(--papel);font-size:12.5px;padding:7px 10px;border-radius:8px;z-index:99;opacity:0;transition:opacity .12s}';

  function pct(x) { return x === null || x === undefined ? '–' : Math.round(x * 100) + '%'; }
  function pesos(n) { return (n < 0 ? '−$ ' : '$ ') + Math.round(Math.abs(n)).toLocaleString('es-AR'); }

  var tip;
  function asegurarEstilos() {
    if (document.getElementById('cp-css')) return;
    var st = document.createElement('style'); st.id = 'cp-css'; st.textContent = CSS; document.head.appendChild(st);
    tip = document.createElement('div'); tip.className = 'cp-tip'; document.body.appendChild(tip);
  }
  function conTooltip(el, texto) {
    el.addEventListener('mousemove', function (e) { tip.textContent = texto; tip.style.opacity = 1; tip.style.left = (e.clientX + 12) + 'px'; tip.style.top = (e.clientY - 34) + 'px'; });
    el.addEventListener('mouseleave', function () { tip.style.opacity = 0; });
  }

  function render(cont, c, opciones) {
    asegurarEstilos();
    opciones = opciones || {};
    if (!(c.ingresos > 0)) {
      cont.innerHTML = '<div class="cp"><div class="cp-k" style="margin-top:0">Tu foto en vivo</div>' +
        '<p class="cp-empty">' + (c.gastos > 0 ? 'Cargá tus ingresos para ver cuánto te queda por mes.' : 'A medida que cargues tus ingresos y gastos, acá vas a ver cómo queda tu situación: tu capacidad de ahorro, el peso de tus gastos fijos y tu semáforo.') + '</p></div>';
      return;
    }
    var s = c.semaforo;
    var escala = Math.max(c.ingresos, c.gastos) || 1;
    var w = function (v) { return Math.max(0, v) / escala * 100; };
    var segs = [
      { n: 'Gastos fijos', v: c.fijos, col: COLORES.fijos },
      { n: 'Gastos variables', v: c.variables, col: COLORES.variables }
    ];
    if (c.ahorro > 0) segs.push({ n: 'Te queda', v: c.ahorro, col: COLORES.ahorro });
    var visibles = segs.filter(function (x) { return x.v > 0; });

    var h = '<div class="cp">';
    if (!opciones.sinTitulo) h += '<div class="cp-k" style="margin-top:0">Tu foto en vivo</div>';
    if (c.gastos > 0) h += '<div class="cp-sem" role="status"><i class="' + (s.nivel === 'amarillo' ? 'osc' : '') + '" style="background:' + s.color + '" aria-hidden="true">' + s.icono + '</i><div><b>' + s.titulo + '</b><span>' + s.texto + '</span></div></div>';
    else h += '<p class="cp-empty">Ya cargaste tus ingresos. Cuando sumes tus gastos, acá aparece tu semáforo.</p>';
    h += '<div class="cp-k">Capacidad de ahorro</div>';
    h += '<div class="cp-hero">' + pesos(c.ahorro) + '<span style="font-size:16px;font-family:Jakarta;color:var(--muted)"> /mes</span></div>';
    h += '<div class="cp-sub">' + (c.ahorro >= 0 ? 'Es el ' + pct(c.tasa) + ' de tus ingresos' : 'Te faltan ' + pesos(-c.ahorro) + ' por mes') + '</div>';
    h += '<div class="cp-k">En qué se van tus ingresos</div>';
    h += '<div class="cp-bar" aria-hidden="true">';
    visibles.forEach(function (x, i) { h += '<s data-i="' + i + '" class="' + (i === visibles.length - 1 ? 'fin' : '') + '" style="width:calc(' + w(x.v) + '% - 2px);background:' + x.col + '"></s>'; });
    if (c.gastos > c.ingresos) h += '<span class="cp-mark" style="left:' + w(c.ingresos) + '%"><em>Tus ingresos</em></span>';
    h += '</div><div class="cp-leg">';
    segs.forEach(function (x) { h += '<div><i style="background:' + x.col + '"></i><span>' + x.n + '</span><b>' + pesos(x.v) + '</b><small>' + pct(x.v / c.ingresos) + '</small></div>'; });
    h += '<div style="border-top:1px solid var(--linea);margin-top:4px;padding-top:9px"><i style="background:transparent"></i><span>Tus ingresos</span><b>' + pesos(c.ingresos) + '</b><small></small></div>';
    h += '</div>';
    if (c.pctFijosGastos !== null) {
      h += '<div class="cp-k">Gastos fijos sobre tus gastos totales</div>';
      h += '<div style="display:flex;justify-content:space-between;align-items:baseline"><span class="cp-hero" style="font-size:26px">' + pct(c.pctFijosGastos) + '</span><span class="cp-sub">' + pesos(c.fijos) + ' de ' + pesos(c.gastos) + '</span></div>';
      h += '<div class="cp-meter"><s style="width:' + Math.min(100, c.pctFijosGastos * 100) + '%"></s></div>';
      if (c.pctFijosIngresos > 0.5) h += '<div class="cp-flag">Tus gastos fijos ya ocupan más de la mitad de tus ingresos (' + pct(c.pctFijosIngresos) + '). Es lo primero que conviene revisar.</div>';
    }
    if (opciones.mostrarFondo && c.ahorros > 0 && c.gastos > 0) {
      var meses = c.mesesCubiertos;
      h += '<div class="cp-k">Fondo de tranquilidad</div>';
      h += '<div class="cp-sub" style="color:var(--tinta);font-size:14px">Tus ahorros cubren <b>' + (meses < 1 ? 'menos de 1 mes' : (Math.floor(meses * 10) / 10).toLocaleString('es-AR') + ' meses') + '</b> de gastos.</div>';
      if (c.fondoMeses > 0) {
        var avance = Math.min(1, meses / c.fondoMeses);
        h += '<div class="cp-meter"><s style="width:' + (avance * 100) + '%;background:' + COLORES.ahorro + '"></s></div>';
        h += '<div class="cp-sub">' + pct(avance) + ' de tu meta de ' + c.fondoMeses + ' meses</div>';
      }
    }
    h += '</div>';
    cont.innerHTML = h;
    cont.querySelectorAll('.cp-bar s').forEach(function (el) {
      var x = visibles[Number(el.dataset.i)];
      conTooltip(el, x.n + ': ' + pesos(x.v) + ' (' + pct(x.v / c.ingresos) + ' de tus ingresos)');
    });
  }

  // Cotización de referencia (dólar oficial, venta). Si falla, usamos el valor por defecto.
  async function dolarHoy() {
    try {
      var ctrl = new AbortController(); var t = setTimeout(function () { ctrl.abort(); }, 4000);
      var r = await fetch('https://dolarapi.com/v1/dolares/oficial', { signal: ctrl.signal });
      clearTimeout(t);
      if (!r.ok) throw new Error('http');
      var j = await r.json();
      var v = Number(j.venta);
      return v > 0 ? Math.round(v) : DOLAR_POR_DEFECTO;
    } catch (e) { return DOLAR_POR_DEFECTO; }
  }


  // ---------- Objetivos con fecha ----------
  var MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  function fechaTexto(f) {
    if (!f || !/^\d{4}-\d{2}$/.test(f)) return '';
    var p = f.split('-'); return MESES[Number(p[1]) - 1] + ' ' + p[0];
  }
  function mesesHasta(f) {
    if (!f || !/^\d{4}-\d{2}$/.test(f)) return null;
    var p = f.split('-'), hoy = new Date();
    return (Number(p[0]) - hoy.getFullYear()) * 12 + (Number(p[1]) - 1 - hoy.getMonth());
  }

  // ---------- Análisis para el asesor (reglas del "Panel Asesor" de la planilla) ----------
  function nombreDe(catalogo, k) {
    for (var i = 0; i < catalogo.length; i++) for (var j = 0; j < catalogo[i].items.length; j++) if (catalogo[i].items[j].k === k) return catalogo[i].items[j].t;
    return k;
  }
  function ranking(obj, catalogo, dolar) {
    return Object.keys(obj || {}).map(function (k) { return { k: k, t: nombreDe(catalogo, k), v: aPesos(obj[k], dolar) }; })
      .filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; });
  }
  function analizar(d) {
    var c = calcular(d);
    var deudas = d.deudas || {};
    var mesesMeta = c.fondoMeses > 0 ? c.fondoMeses : 3;
    var objetivoFondo = c.gastos * mesesMeta;
    var banderas = [
      { t: 'Déficit: gasta más de lo que gana', on: c.ingresos > 0 && c.ahorro < 0, grave: true },
      { t: 'Sin fondo de emergencia armado', on: objetivoFondo > 0 && c.ahorros < objetivoFondo * 0.1 },
      { t: 'Gastos fijos altos (más del 50% del ingreso)', on: c.pctFijosIngresos !== null && c.pctFijosIngresos > 0.5 },
      { t: 'Gastos variables mayores que los fijos', on: c.variables > c.fijos },
      { t: 'Tasa de ahorro baja (menos del 5%)', on: c.tasa !== null && c.tasa < 0.05 },
      { t: 'Arrastra saldo de tarjeta de crédito', on: deudas.tarjeta === 'pago_parcial' },
      { t: 'Tiene préstamos pendientes', on: aPesos(deudas.prestamo_saldo, c.dolar) > 0 }
    ];
    var lectura;
    if (c.tasa === null) lectura = 'Sin ingresos cargados: no se puede medir la tasa de ahorro.';
    else if (c.tasa >= 0.20) lectura = 'VERDE: ahorra 20% o más. Buen momento para hablar de fondo de emergencia y de los primeros pasos para invertir.';
    else if (c.tasa >= 0.05) lectura = 'AMARILLO: ahorra poco. Foco en recortar gastos de impulso.';
    else if (c.tasa >= 0) lectura = 'NARANJA: casi no ahorra. Revisar gastos fijos y hábitos antes de hablar de inversión.';
    else lectura = 'ROJO: gasta más de lo que gana. Prioridad: frenar el déficit; nada de inversión todavía.';
    var topV = ranking(d.gastos_variables, VARIABLES, c.dolar), topF = ranking(d.gastos_fijos, FIJOS, c.dolar);
    var objetivos = (Array.isArray(d.objetivos) ? d.objetivos : []).filter(function (o) { return o && o.que; }).map(function (o) {
      var montoARS = o.monto ? (o.moneda === 'USD' ? o.monto * c.dolar : o.monto) : null;
      var meses = mesesHasta(o.fecha);
      var porMes = montoARS && meses && meses > 0 ? montoARS / meses : null;
      return { que: o.que, moneda: o.moneda, monto: o.monto, fecha: o.fecha, fechaTexto: fechaTexto(o.fecha) || o.plazo || '',
        meses: meses, porMes: porMes, alcanza: porMes !== null ? c.ahorro >= porMes : null };
    });
    var conclusion = [];
    if (topV.length) conclusion.push('El gasto variable de mayor peso es ' + topV[0].t.toLowerCase() + ' (' + pesos(topV[0].v) + ', ' + pct(c.variables ? topV[0].v / c.variables : 0) + ' de los variables).');
    if (topF.length) conclusion.push('El gasto fijo más grande es ' + topF[0].t.toLowerCase() + ' (' + pesos(topF[0].v) + ').');
    var activas = banderas.filter(function (b) { return b.on; });
    if (activas.length) conclusion.push('Temas para la charla: ' + activas.map(function (b) { return b.t.toLowerCase(); }).join('; ') + '.');
    else conclusion.push('No aparecen banderas de alerta.');
    return { calc: c, banderas: banderas, lectura: lectura, topVariables: topV, topFijos: topF, objetivos: objetivos,
      objetivoFondo: objetivoFondo, mesesMeta: mesesMeta, conclusion: conclusion.join(' ') };
  }

  window.calaDiag = {
    INGRESOS: INGRESOS, FIJOS: FIJOS, VARIABLES: VARIABLES, DOLAR_POR_DEFECTO: DOLAR_POR_DEFECTO,
    calcular: calcular, render: render, dolarHoy: dolarHoy, pesos: pesos, pct: pct,
    analizar: analizar, fechaTexto: fechaTexto, mesesHasta: mesesHasta, MESES: MESES
  };
})();
