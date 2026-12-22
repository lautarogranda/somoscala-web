/* Diagnóstico de Cala: categorías (alineadas con la planilla "Finanzas Personales Cala"),
   cálculos y el panel visual que se actualiza en tiempo real. */
(function () {
  // ---------- Categorías ----------
  var INGRESOS = [
    { k: 'sueldo', t: 'Sueldo (en mano)' },
    // Lo calcula el formulario (relación de dependencia): un sueldo por año, repartido en los 12 meses
    { k: 'aguinaldo', t: 'Aguinaldo', h: 'proporcional por mes', auto: true },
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

  // ---------- Plan de objetivos en secuencia ----------
  // Los objetivos se ordenan por fecha y se cumplen uno detrás del otro: cada uno se paga en su fecha (o apenas junta
  // la plata, si llega tarde) y ese gasto baja el ahorro con el que arranca el siguiente. Mientras la plata espera,
  // rinde 1,5% anual en dólares (referencia: plazo fijo en dólares de Banco Nación a 180-269 días, 1,50% TNA al
  // 15/12/2026; el sistema paga hasta 1,80%). Todo en dólares al tipo de cambio cargado.
  var MAX_MESES = 120, TASA_ANUAL = 0.015, TASA_MES = Math.pow(1 + TASA_ANUAL, 1 / 12) - 1;
  // Objetivos válidos, ordenados por fecha (los que no tienen fecha van al final, en el orden en que los cargó)
  function objetivosOrdenados(diag) {
    var objs = (Array.isArray(diag && diag.objetivos) ? diag.objetivos : []).map(function (o, i) { return { o: o, i: i }; })
      .filter(function (x) { return x.o && x.o.que && Number(x.o.monto) > 0; });
    objs.sort(function (a, b) {
      var pa = mesesHasta(a.o.fecha), pb = mesesHasta(b.o.fecha);
      pa = pa == null ? Infinity : pa; pb = pb == null ? Infinity : pb;
      return pa - pb || a.i - b.i;
    });
    return objs.map(function (x) { return x.o; });
  }
  // Simula mes a mes. Devuelve la serie del ahorro (con la baja en cada objetivo cumplido) y un hito por objetivo.
  function planObjetivos(objs, base, factor, op) {
    op = op || {};
    var dl = base.dolar || DOLAR_POR_DEFECTO;
    var mensual = (base.ahorroMensual / dl) * factor, saldo = base.ahorros / dl;
    var metas = objs.map(function (o) {
      var usd = o.moneda === 'USD';
      return { o: o, meta: usd ? Number(o.monto) : Number(o.monto) / dl, plazo: op.sinFechas ? null : mesesHasta(o.fecha) };
    });
    var serie = [], hitos = [], k = 0, junto = null, ultimoHito = null;
    for (var m = 0; m <= MAX_MESES; m++) {
      if (m > 0) saldo = saldo * (1 + TASA_MES) + mensual;
      var antes = saldo;
      while (k < metas.length) {
        var g = metas[k];
        if (saldo + 0.005 >= g.meta && junto == null) junto = m;
        var enFecha = g.plazo == null || g.plazo <= m;
        if (saldo + 0.005 >= g.meta && enFecha) {
          hitos.push({ o: g.o, meta: g.meta, mes: m, plazo: g.plazo, junto: junto, desde: ultimoHito == null ? 0 : ultimoHito });
          saldo -= g.meta; ultimoHito = m; k++; junto = null;
        } else break;
      }
      serie.push({ m: m, antes: antes, despues: saldo });
      if (k >= metas.length && m >= (ultimoHito || 0) + 3) break;
    }
    return { mensual: mensual, inicio: base.ahorros / dl, dolar: dl, serie: serie, hitos: hitos, metas: metas, completo: hitos.length === metas.length };
  }

  // Cuánto hay que ahorrar por mes (en pesos) para llegar a tiempo a todos los objetivos con fecha, usando el mismo
  // plan en secuencia que se muestra en el informe y en Mi Cala (incluye lo que ya tiene ahorrado).
  // Los objetivos con fecha pasada o a más de 10 años no entran (no se pueden simular). Devuelve null si no hay
  // ninguno que medir, 0 si ya le alcanza con lo ahorrado.
  function ahorroNecesario(objs, ahorros, dolar) {
    dolar = Number(dolar) || DOLAR_POR_DEFECTO;
    var medibles = (objs || []).filter(function (o) { var pz = mesesHasta(o.fecha); return pz != null && pz > 0 && pz <= MAX_MESES; });
    if (!medibles.length) return null;
    var ok = function (mensual) {
      var pl = planObjetivos(medibles, { ahorroMensual: mensual, ahorros: Math.max(0, ahorros || 0), dolar: dolar }, 1);
      return pl.metas.every(function (m, k) { var h = pl.hitos[k]; return h && h.mes <= m.plazo; });
    };
    if (ok(0)) return 0;
    var bajo = 0, alto = 1000 * dolar;
    while (!ok(alto)) alto *= 2; // siempre termina: con plazo de al menos un mes, un monto suficiente llega
    for (var i = 0; i < 40; i++) { var mid = (bajo + alto) / 2; if (ok(mid)) alto = mid; else bajo = mid; }
    return alto;
  }

  // ---------- Índice CALA (0 a 100): promedio de cuatro pilares ----------
  // P1 Capacidad de ahorro: 0% → 0, 20% (lo recomendado) → 80, 40% o más → 100.
  // P2 Control de gastos (regla 50/30/20): 100 menos 2 puntos por cada punto % que los fijos superen el 50%
  //    del ingreso o los variables superen el 30%.
  // P3 Patrimonio: meses de gastos que cubren los ahorros; 6 meses → 100.
  // P4 Progreso hacia el objetivo: lo que le queda por mes sobre lo que necesita ahorrar por mes para llegar a tiempo
  //    a todos sus objetivos (plan en secuencia, contando lo que ya tiene ahorrado). Alcanza → 100; la mitad → 50.
  //    Si no hay objetivos con monto y fecha (dentro de 10 años), el pilar no se cuenta.
  var BANDAS = [
    { min: 80, nombre: 'Excelente salud financiera', color: '#0aac23', icono: '✓' },
    { min: 60, nombre: 'Buena salud financiera', color: '#fbb315', icono: '!' },
    { min: 40, nombre: 'Requiere ajustes', color: '#f18a59', icono: '!' },
    { min: -1, nombre: 'Situación crítica', color: '#dc3c3d', icono: '✕' }
  ];
  function lim(x) { return Math.max(0, Math.min(100, Math.round(x))); }
  function indiceCala(d) {
    var c = calcular(d);
    var p = [];
    // P1
    // Sin gastos cargados no se puede medir ni el ahorro ni el control de gastos (daría 100 sin datos)
    var t = c.tasa === null || !(c.gastos > 0) ? null : c.tasa;
    var p1 = t === null ? null : t <= 0 ? 0 : t <= 0.20 ? t / 0.20 * 80 : t <= 0.40 ? 80 + (t - 0.20) / 0.20 * 20 : 100;
    p.push({ k: 'ahorro', nombre: 'Capacidad de ahorro', puntos: p1 === null ? null : lim(p1),
      dato: t === null ? (c.ingresos > 0 ? 'Sin gastos cargados' : 'Sin ingresos cargados') : 'Te queda el ' + pct(Math.max(t, -9.99)) + ' de tus ingresos',
      regla: 'Cuánto de tus ingresos te queda después de todos tus gastos. Ahorrar el 20% es lo recomendado y vale 80 puntos; el 40% o más vale 100.',
      dato3: t === null ? (c.ingresos > 0 ? 'Sin gastos cargados' : 'Sin ingresos cargados') : (t >= 0 ? 'Le queda el ' + pct(t) + ' de sus ingresos' : 'Gasta ' + pct(-t) + ' más de lo que gana'),
      regla3: 'Lo que le queda después de todos sus gastos, sobre sus ingresos. 20% vale 80 puntos; 40% o más, 100.' });
    // P2
    var p2 = null, dato2 = c.ingresos > 0 ? 'Sin gastos cargados' : 'Sin ingresos cargados', dato2b = dato2;
    if (c.ingresos > 0 && c.gastos > 0) {
      var f = c.fijos / c.ingresos, v = c.variables / c.ingresos;
      p2 = 100 - 200 * (Math.max(0, f - 0.50) + Math.max(0, v - 0.30));
      dato2 = 'Gastos fijos: ' + pct(f) + ' de tus ingresos · variables: ' + pct(v);
      var dato2b = 'Fijos: ' + pct(f) + ' de sus ingresos (tope 50%) · variables: ' + pct(v) + ' (tope 30%)';
    }
    p.push({ k: 'gastos', nombre: 'Control de gastos', puntos: p2 === null ? null : lim(p2), dato: dato2,
      regla: 'Usamos la regla 50/30/20: hasta el 50% de tus ingresos en gastos fijos y hasta el 30% en variables. Cada punto por encima de esos límites resta 2 puntos.',
      dato3: dato2b, regla3: 'Regla 50/30/20: hasta 50% del ingreso en fijos y 30% en variables. Cada punto por encima resta 2.' });
    // P3
    var p3 = c.mesesCubiertos === null ? null : c.mesesCubiertos / 6 * 100;
    p.push({ k: 'patrimonio', nombre: 'Patrimonio', puntos: p3 === null ? null : lim(p3),
      dato: c.mesesCubiertos === null ? 'Sin gastos cargados' : 'Tus ahorros cubren ' + mesesTexto(c.mesesCubiertos) + ' de gastos',
      regla: 'Cuántos meses podrías cubrir tus gastos con lo que tenés ahorrado. Tener 6 meses cubiertos vale 100 puntos.',
      dato3: c.mesesCubiertos === null ? 'Sin gastos cargados' : 'Sus ahorros cubren ' + mesesTexto(c.mesesCubiertos) + ' de gastos',
      regla3: 'Meses de gastos que cubren sus ahorros. 6 meses o más vale 100.' });
    // P4
    var p4 = null, dato4 = 'Cargá monto y fecha en tus objetivos para medir este pilar', dato4b = 'No cargó objetivos con monto y fecha';
    var necesita = ahorroNecesario(objetivosOrdenados(d), c.ahorros, c.dolar);
    if (necesita !== null) {
      p4 = necesita === 0 ? 100 : c.ahorro <= 0 ? 0 : Math.min(1, c.ahorro / necesita) * 100;
      if (necesita === 0) {
        dato4 = 'Con lo que ya tenés ahorrado llegás a tus objetivos';
        dato4b = 'Con lo que ya tiene ahorrado llega a sus objetivos';
      } else {
        dato4 = 'Para llegar a tiempo a tus objetivos necesitás ahorrar ' + pesos(necesita) + ' por mes; hoy te quedan ' + pesos(Math.max(0, c.ahorro));
        dato4b = 'Para llegar a tiempo necesita ahorrar ' + pesos(necesita) + ' por mes; hoy le quedan ' + pesos(Math.max(0, c.ahorro));
      }
    }
    p.push({ k: 'objetivo', nombre: 'Progreso hacia tus objetivos', puntos: p4 === null ? null : lim(p4), dato: dato4,
      regla: 'Si lo que te queda por mes alcanza para llegar a tus objetivos en la fecha que elegiste, contando lo que ya tenés ahorrado. Si alcanza, son 100 puntos; si alcanza la mitad, 50.',
      dato3: dato4b, regla3: 'Si lo que le queda por mes alcanza para todos sus objetivos en las fechas elegidas, contando lo que ya tiene ahorrado. Si alcanza la mitad, 50.' });
    var validos = p.filter(function (x) { return x.puntos !== null; });
    var total = validos.length ? Math.round(validos.reduce(function (s, x) { return s + x.puntos; }, 0) / validos.length) : null;
    var banda = total === null ? null : BANDAS.filter(function (b) { return total >= b.min; })[0];
    return { total: total, banda: banda, pilares: p, contados: validos.length };
  }
  function mesesTexto(m) { return m < 1 ? 'menos de 1 mes' : (Math.floor(m * 10) / 10).toLocaleString('es-AR') + ' meses'; }

  // ---------- Objetivos ----------
  function objetivosDe(d, c) {
    return (Array.isArray(d.objetivos) ? d.objetivos : []).filter(function (o) { return o && o.que; }).map(function (o) {
      var montoARS = o.monto ? (o.moneda === 'USD' ? o.monto * c.dolar : o.monto) : null;
      var meses = mesesHasta(o.fecha);
      return { ref: o, que: o.que, moneda: o.moneda, monto: o.monto, fecha: o.fecha, fechaTexto: fechaTexto(o.fecha) || o.plazo || '',
        meses: meses, montoARS: montoARS };
    });
  }

  // ---------- Análisis para el asesor ----------
  // Canasta Básica Alimentaria del INDEC por adulto equivalente (GBA, noviembre 2026: $245.193,09). Actualizar cada mes.
  var CBA_ADULTO = 245193, CBA_PERIODO = 'noviembre 2026';
  // Referencias para comparar servicios (revisar cada tanto, como la canasta):
  // - Agua: factura media residencial de AySA, $27.156 sin impuestos (valores de septiembre 2026, propuesta tarifaria de AySA).
  // - Celular: planes de 15 a 30 GB con la promoción por portabilidad de Movistar, Personal y Claro: de $23.850 (Movistar 15 GB)
  //   a $61.495 (Claro 30 GB), relevamiento de iProfesional, junio 2026. Sin promoción, cuestan bastante más.
  // - Dólar tarjeta: percepción del 30% a cuenta de Ganancias; pagando con dólares propios se ahorra 30/130 ≈ 23%.
  var REF = { periodo: 'noviembre 2026', agua: 27156, celularMin: 23850, celularMax: 61495, celularPeriodo: 'junio 2026', ahorroDolaresPropios: 0.23 };
  // ---------- Suscripciones: el cliente solo tilda; el monto sale del catálogo (tabla precios_suscripciones) ----------
  // Servicios del exterior: IVA 21% + percepción del 30% a cuenta de Ganancias si se paga en pesos + IIBB (~2%, varía por provincia).
  // Pagando con dólares propios (tarjeta o cuenta en dólares) no hay percepción.
  var IMP = { iva: 0.21, percepcion: 0.30, iibb: 0.02 };
  var SUSCRIPCIONES = ['netflix', 'disney', 'hbo', 'prime', 'paramount', 'appletv', 'spotify', 'youtube', 'chatgpt', 'claude', 'nube', 'linkedin', 'diarios', 'delivery_plus', 'otras_suscripciones'];
  // p: fila del catálogo. pago: 'pesos' | 'dolares'. Devuelve el gasto mensual como { m, c }.
  function precioSuscripcion(p, pago, dolar) {
    dolar = Number(dolar) || DOLAR_POR_DEFECTO;
    var precio = Number(p.precio) || 0;
    if (p.impuestos === 'incluidos') return { m: Math.round(p.moneda === 'USD' ? precio * dolar : precio), c: 'ARS' };
    if (pago === 'dolares') {
      var usd = (p.moneda === 'USD' ? precio : precio / dolar) * (1 + IMP.iva + IMP.iibb);
      return { m: Math.round(usd * 100) / 100, c: 'USD' };
    }
    var ars = (p.moneda === 'USD' ? precio * dolar : precio) * (1 + IMP.iva + IMP.percepcion + IMP.iibb);
    return { m: Math.round(ars), c: 'ARS' };
  }
  // Valor a guardar en gastos_fijos[servicio] cuando el cliente tilda (plan por defecto, pago en pesos)
  function suscripcionTildada(catalogo, servicio, dolar) {
    var planes = (catalogo || []).filter(function (x) { return x.servicio === servicio; });
    var p = planes.filter(function (x) { return x.por_defecto; })[0] || planes[0];
    if (!p) return null;
    var v = precioSuscripcion(p, 'pesos', dolar);
    v.sub = { plan: p.plan, pago: 'pesos', imp: p.impuestos, auto: true, confirmado: false };
    return v;
  }
  function nombreDe(catalogo, k) {
    for (var i = 0; i < catalogo.length; i++) for (var j = 0; j < catalogo[i].items.length; j++) if (catalogo[i].items[j].k === k) return catalogo[i].items[j].t;
    return k;
  }
  function ranking(obj, catalogo, dolar) {
    return Object.keys(obj || {}).map(function (k) { return { k: k, t: nombreDe(catalogo, k), v: aPesos(obj[k], dolar) }; })
      .filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; });
  }
  // Adultos equivalentes del hogar, para la canasta del INDEC (tabla de equivalencias: varón adulto 1; mujer adulta 0,76;
  // chicos de 6 a 8 años 0,64 a 0,68). Con 2 adultos y 2 chicos da 3,08, como el hogar tipo 2 del INDEC (3,09).
  function adultosEquivalentes(d) {
    var pac = Number(d.personas_a_cargo) || 0, otros = 0;
    switch (d.convivencia) {
      case 'En pareja': case 'Con mi familia': otros = 1; break;
      case 'En pareja con hijos': otros = 1; pac = Math.max(pac, 1); break;
      case 'Solo/a': case 'Comparto con otras personas': pac = 0; break;
    }
    return 1 + otros * 0.76 + pac * 0.66;
  }
  function personasHogar(d) {
    var pac = Number(d.personas_a_cargo) || 0;
    switch (d.convivencia) {
      case 'Solo/a': return 1;
      case 'Comparto con otras personas': return 1;
      case 'En pareja': return 2 + pac;
      case 'En pareja con hijos': return 2 + Math.max(pac, 1);
      case 'Con mi familia': return 2 + pac;
      default: return 1 + pac;
    }
  }
  function analizar(d) {
    var c = calcular(d), dl = c.dolar;
    var g = function (obj, k) { return aPesos((obj || {})[k], dl); };
    var F = d.gastos_fijos || {}, V = d.gastos_variables || {}, deudas = d.deudas || {};
    var sumaK = function (obj, ks) { return ks.reduce(function (t, k) { return t + g(obj, k); }, 0); };
    var idx = indiceCala(d);
    var objetivos = objetivosDe(d, c);
    var mesesMeta = c.fondoMeses > 0 ? c.fondoMeses : 3;
    var objetivoFondo = c.gastos * mesesMeta;

    var banderas = [
      { t: 'Déficit: gasta más de lo que gana', on: c.ingresos > 0 && c.ahorro < 0, grave: true },
      { t: 'Sin fondo de emergencia armado', on: objetivoFondo > 0 && c.ahorros < objetivoFondo * 0.1 },
      { t: 'Gastos fijos altos (más del 50% del ingreso)', on: c.pctFijosIngresos !== null && c.pctFijosIngresos > 0.5 },
      { t: 'Gastos variables mayores que los fijos', on: c.variables > c.fijos },
      { t: 'Tasa de ahorro baja (menos del 5%)', on: c.tasa !== null && c.tasa < 0.05 },
      { t: 'Arrastra saldo de tarjeta de crédito', on: deudas.tarjeta === 'pago_parcial' },
      { t: 'Tiene préstamos pendientes', on: g(deudas, 'prestamo_saldo') > 0 }
    ];
    var lectura;
    if (c.tasa === null) lectura = 'Sin ingresos cargados: no se puede medir la tasa de ahorro.';
    else if (!(c.gastos > 0)) lectura = 'Sin gastos cargados: no se puede medir la tasa de ahorro. Completar el diagnóstico antes de la charla.';
    else if (c.tasa >= 0.20) lectura = 'VERDE: ahorra 20% o más. ' + (objetivoFondo > 0 && c.ahorros >= objetivoFondo
      ? 'Ya tiene cubierto su fondo de emergencia: buen momento para ordenar sus objetivos y hablar de los primeros pasos para invertir.'
      : 'Buen momento para completar el fondo de emergencia y hablar de los primeros pasos para invertir.');
    else if (c.tasa >= 0.05) lectura = 'AMARILLO: ahorra poco. Foco en recortar gastos de impulso.';
    else if (c.tasa >= 0) lectura = 'NARANJA: casi no ahorra. Revisar gastos fijos y hábitos antes de hablar de inversión.';
    else lectura = 'ROJO: gasta más de lo que gana. Prioridad: frenar el déficit; nada de inversión todavía.';
    var topV = ranking(V, VARIABLES, dl), topF = ranking(F, FIJOS, dl);

    // --- Datos a revisar (posibles errores o faltantes) ---
    var revisar = [];
    if (c.ingresos > 0 && !(c.gastos > 0)) revisar.push('No cargó ningún gasto: el Índice y la capacidad de ahorro no se pueden calcular hasta que complete esa parte.');
    var personas = personasHogar(d);
    var comida = sumaK(V, ['supermercado', 'comidas_afuera', 'delivery']);
    var ae = adultosEquivalentes(d);
    var minimoComida = CBA_ADULTO * ae * 0.8;
    var canastaHogar = CBA_ADULTO * ae;
    if (g(V, 'supermercado') === 0) revisar.push('No cargó gasto de supermercado.');
    else if (g(V, 'supermercado') < canastaHogar && comida >= minimoComida) revisar.push('Supermercado: ' + pesos(g(V, 'supermercado')) + ' por mes para un hogar de ' + personas + (personas === 1 ? ' persona' : ' personas') +
      ', por debajo de la canasta básica alimentaria del INDEC para ese hogar (unos ' + pesos(canastaHogar) + ', ' + CBA_PERIODO + '). ¿Incluye todo el rubro alimentos (carnicería, verdulería, pollería, pescadería, congelados, almacén) o solo el súper? ¿Tiene sentido para su nivel de ingresos?');
    else if (comida < minimoComida) revisar.push('Gasta ' + pesos(comida) + ' por mes en comida para un hogar de ' + personas + (personas === 1 ? ' persona' : ' personas') +
      ': está por debajo de la canasta básica alimentaria del INDEC para ese hogar (unos ' + pesos(canastaHogar) + ', ' + CBA_PERIODO + '). Puede faltar cargar algo o estar subestimado.');
    var servFaltan = ['luz', 'gas', 'agua', 'internet', 'celular'].filter(function (k) { return g(F, k) === 0; });
    if (servFaltan.length >= 3) revisar.push('Faltan varios servicios (' + servFaltan.map(function (k) { return nombreDe(FIJOS, k).toLowerCase(); }).join(', ') + '). ¿Están incluidos en el alquiler o las expensas, o no los cargó?');
    else if (servFaltan.indexOf('celular') >= 0) revisar.push('No cargó gasto de celular.');
    if (g(F, 'agua') > 0 && g(F, 'agua') < REF.agua * 0.4) revisar.push('Agua: ' + pesos(g(F, 'agua')) + ' por mes parece poco (la factura media residencial de AySA ronda ' + pesos(REF.agua) + ' por mes sin impuestos). ¿La factura es bimestral, la paga otra persona o está incluida en las expensas?');
    if (g(F, 'celular') > REF.celularMax) revisar.push('Celular: ' + pesos(g(F, 'celular')) + ' por mes. Con la promoción por portabilidad, un plan de 15 a 30 GB en las principales compañías cuesta entre ' + pesos(REF.celularMin) + ' y ' + pesos(REF.celularMax) + ' por línea (' + REF.celularPeriodo + '). ¿Cuántas líneas son y qué plan tiene? Si es una sola, se puede comparar y bajar.');
    var vivienda = sumaK(F, ['alquiler', 'expensas']);
    if (d.vivienda_tipo === 'alquilada' && g(F, 'alquiler') === 0) revisar.push('Dice que alquila, pero no cargó el alquiler.');
    else if (!d.vivienda_tipo && vivienda === 0) revisar.push('No cargó alquiler ni expensas: confirmar si vive en una vivienda propia o familiar.');
    var gastosAuto = { seguro_auto: g(F, 'seguro_auto'), patente: g(F, 'patente'), nafta: g(V, 'nafta') };
    var algoAuto = gastosAuto.seguro_auto + gastosAuto.patente + gastosAuto.nafta + g(F, 'cochera') + g(F, 'cuota_auto') + g(V, 'service_auto') + g(V, 'peajes') > 0;
    if (d.vehiculo === 'auto' || d.vehiculo === 'ambos' || d.vehiculo === 'moto') {
      var faltan = [];
      if (!gastosAuto.seguro_auto) faltan.push('seguro');
      if (!gastosAuto.patente) faltan.push('patente');
      if (!gastosAuto.nafta) faltan.push('nafta');
      if (faltan.length) revisar.push('Tiene ' + (d.vehiculo === 'moto' ? 'moto' : 'auto') + ', pero cargó en cero: ' + faltan.join(', ') + '. ¿No lo paga (por ejemplo, lo paga otra persona o está exento) o se olvidó de cargarlo?');
    } else if (d.vehiculo === 'no' && algoAuto) revisar.push('Dice que no tiene vehículo, pero cargó gastos de auto.');
    else if (!d.vehiculo && algoAuto && (!gastosAuto.seguro_auto || !gastosAuto.patente)) revisar.push('Cargó gastos de auto, pero falta ' + (!gastosAuto.seguro_auto ? 'el seguro' : 'la patente') + '.');
    var hijos = (Number(d.personas_a_cargo) || 0) > 0 || d.convivencia === 'En pareja con hijos';
    var gastosHijos = sumaK(F, ['cuota_escolar', 'gastos_escolares', 'ninera', 'extraescolares', 'insumos_hijos']);
    if (hijos && gastosHijos === 0) revisar.push('Tiene hijos o personas a cargo, pero no cargó ningún gasto de educación ni de hijos.');
    if (d.ocupacion && d.ocupacion !== 'En relación de dependencia' && d.ocupacion !== 'Jubilado/a' && g(F, 'prepaga') === 0) revisar.push('No registra obra social ni prepaga (' + d.ocupacion.toLowerCase() + '): confirmar si tiene cobertura de salud.');
    if (d.ocupacion === 'Monotributista o independiente' && g(F, 'impuestos') === 0) revisar.push('Es monotributista o independiente, pero no cargó el monotributo ni impuestos.');
    if (deudas.tarjeta === 'no_uso' && g(deudas, 'cuotas_tarjeta') > 0) revisar.push('Dice que no usa tarjeta, pero cargó cuotas de tarjeta.');
    if (deudas.tarjeta === 'pago_parcial' && !g(deudas, 'tarjeta_saldo')) revisar.push('Arrastra saldo de tarjeta, pero no cargó cuánto.');
    var cuotasPrest = g(F, 'cuota_prestamo') + g(F, 'cuota_auto');
    if (g(deudas, 'prestamo_saldo') > 0 && cuotasPrest === 0) revisar.push('Tiene saldo de préstamos, pero no cargó ninguna cuota.');
    if (c.ahorros === 0 && d.ahorro_rinde === 'si') revisar.push('Dice que sus ahorros rinden, pero cargó ahorros en cero.');
    if (c.tasa !== null && c.gastos > 0 && c.tasa > 0.6) revisar.push('Le queda más del 60% de sus ingresos: es posible que falten gastos por cargar.');
    if (c.ingresos > 0 && c.gastos > 0 && c.variables < c.ingresos * 0.10) revisar.push('Los gastos variables son menos del 10% de sus ingresos (' + pesos(c.variables) + '): suelen subestimarse.');
    if (d.ingreso_tipo === 'variable') revisar.push('Sus ingresos son variables: confirmar que cargó un promedio y no un mes bueno.');
    [['cuota_auto', 'Cuota del auto'], ['cuota_prestamo', 'Cuota del préstamo personal']].forEach(function (x) {
      var v = g(F, x[0]);
      if (v > 0) revisar.push(x[1] + ': ' + pesos(v) + ' por mes' + (c.ingresos > 0 ? ' (' + pct(v / c.ingresos) + ' de sus ingresos)' : '') + '. ¿Hasta cuándo la paga' + (!g(deudas, 'prestamo_saldo') ? ' y cuánto debe en total' : '') + '? Cuando termine, libera esa plata: conviene decidir desde ahora a qué objetivo la destina.');
    });
    var aConfirmar = ['netflix', 'disney', 'hbo', 'prime', 'spotify', 'youtube', 'chatgpt', 'claude', 'nube'].filter(function (k) { return F[k] && F[k].sub && !F[k].sub.confirmado; });
    if (aConfirmar.length) revisar.push('Suscripciones a confirmar en la llamada (las calculamos con el plan más común, pagado con tarjeta en pesos): ' +
      aConfirmar.map(function (k) { return nombreDe(FIJOS, k) + ' (' + F[k].sub.plan + ')'; }).join(', ') + '. Preguntar siempre el plan (individual o familiar) y con qué las paga (tarjeta en pesos o dólares propios). Se ajusta en el panel.');
    if (g(F, 'psicologo') === 0 && g(F, 'medicamentos') === 0) revisar.push('No cargó gastos de salud fuera de la obra social o prepaga (consultas particulares, odontólogo, psicólogo, medicamentos). ¿No tiene, o no los cargó?');
    if (g(deudas, 'cuotas_tarjeta') > 0) revisar.push('Cuotas de tarjeta: ' + pesos(g(deudas, 'cuotas_tarjeta')) + ' por mes. ¿De qué compras son y hasta cuándo las paga? Cuando terminen, libera esa plata.');
    // ¿Los ahorros cierran con lo que dice que le queda por mes? Si en un año juntaría más de lo que tiene, preguntar.
    if (c.tasa !== null && c.gastos > 0 && c.tasa >= 0.3 && c.ahorro > 0 && c.ahorros < c.ahorro * 12) revisar.push('Le queda ' + pesos(c.ahorro) + ' por mes (' + pct(c.tasa) + '): en un año juntaría ' + pesos(c.ahorro * 12) +
      ', y hoy tiene ahorrados ' + pesos(c.ahorros) + '. ¿Cobra este sueldo hace poco, tuvo un gasto grande o faltan gastos por cargar (salidas, regalos, viajes, salud)? Confirmar antes de tomar el ' + pct(c.tasa) + ' como dato.');
    var rec = recuperables(d);
    rec.items.forEach(function (x) { revisar.push('Plata para recuperar — preguntale: "' + x.pregunta + '" ' + x.nota); });
    objetivos.forEach(function (o) {
      if (o.meses !== null && o.meses <= 0) revisar.push('El objetivo "' + o.que + '" tiene una fecha que ya pasó.');
      if (!o.monto) revisar.push('El objetivo "' + o.que + '" no tiene monto.');
      else if (/por mes|mensual|x mes|al mes/i.test(o.que || '')) revisar.push('El objetivo "' + o.que + '" parece un ahorro por mes, no un monto total (cargó ' + (o.moneda === 'USD' ? 'US$ ' : '$ ') + Number(o.monto).toLocaleString('es-AR') + '). Preguntarle cuánto quiere juntar en total.');
    });

    // --- Puntos de mejora ---
    // Cada punto lleva una prioridad: el de menor número es el "primer tema para la charla".
    var lista = [];
    var add = function (prio, t) { lista.push({ p: prio, t: t, i: lista.length }); };
    if (deudas.tarjeta === 'pago_parcial') add(1, 'Cancelar el saldo de tarjeta' + (g(deudas, 'tarjeta_saldo') ? ' (' + pesos(g(deudas, 'tarjeta_saldo')) + ')' : '') + ' antes de cualquier otro objetivo, por los intereses.');
    if (c.ingresos > 0 && c.gastos > 0 && c.tasa < 0.20) add(2, 'Para llegar a ahorrar el 20% de sus ingresos necesita liberar ' + pesos(c.ingresos * 0.20 - c.ahorro) + ' por mes.');
    if (c.pctFijosIngresos > 0.5 && topF.length) add(4, 'Sus gastos fijos son el ' + pct(c.pctFijosIngresos) + ' de sus ingresos. Los más pesados: ' + topF.slice(0, 3).map(function (x) { return x.t.toLowerCase() + ' (' + pesos(x.v) + ')'; }).join(', ') + '.');
    // Solo se proponen recortes sobre gastos opcionales; supermercado, transporte y otros básicos no se restringen.
    var OPCIONALES = ['comidas_afuera', 'delivery', 'uber', 'indumentaria', 'peluqueria', 'compras_impulsivas', 'salidas', 'deportes', 'viajes', 'regalos', 'hormiga'];
    var opc = ranking(OPCIONALES.reduce(function (o, k) { if (V[k]) o[k] = V[k]; return o; }, {}), VARIABLES, dl);
    var opcTotal = opc.reduce(function (t, x) { return t + x.v; }, 0);
    // La variable de ajuste más grande suele estar en gastos hormiga, ropa, compras impulsivas, delivery y comidas afuera.
    // Se propone presupuesto si pesan al menos el 5% del ingreso y la persona ahorra menos del 20%, o si pesan 10% o más.
    var NUCLEO = ['hormiga', 'indumentaria', 'compras_impulsivas', 'delivery', 'comidas_afuera'];
    var nucleo = ranking(NUCLEO.reduce(function (o, k) { if (V[k]) o[k] = V[k]; return o; }, {}), VARIABLES, dl);
    var nucleoTotal = nucleo.reduce(function (t, x) { return t + x.v; }, 0);
    var pesoNucleo = c.ingresos > 0 ? nucleoTotal / c.ingresos : 0;
    var hayNucleo = c.ingresos > 0 && ((pesoNucleo >= 0.05 && c.tasa < 0.20) || pesoNucleo >= 0.10);
    if (hayNucleo) add(3, 'La variable de ajuste más grande: ' + nucleo.map(function (x) { return x.t.toLowerCase() + ' (' + pesos(x.v) + ')'; }).join(', ').replace(/, ([^,]*)$/, ' y $1') +
      ' suman ' + pesos(nucleoTotal) + ' por mes (' + pct(pesoNucleo) + ' de sus ingresos). Armar un presupuesto mensual para estos rubros.');
    else if (c.ingresos > 0 && opcTotal > 0 && (c.variables / c.ingresos > 0.30 || opcTotal / c.ingresos > 0.15)) add(3, 'Los gastos opcionales suman ' + pesos(opcTotal) + ' por mes (' + pct(opcTotal / c.ingresos) + ' de sus ingresos). Los más grandes: ' + opc.slice(0, 3).map(function (x) { return x.t.toLowerCase() + ' (' + pesos(x.v) + ')'; }).join(', ') + '. Conviene ponerles un presupuesto mensual.');
    if (objetivoFondo > 0 && c.ahorros < objetivoFondo) {
      var falta = objetivoFondo - c.ahorros;
      add(2, 'Para completar un fondo de emergencia de ' + mesesMeta + ' meses le faltan ' + pesos(falta) + (c.ahorro > 0 ? ': con lo que le queda hoy, lo logra en ' + (Math.ceil(falta / c.ahorro) === 1 ? 'un mes' : 'unos ' + Math.ceil(falta / c.ahorro) + ' meses') + '.' : '.'));
    }
    var afuera = sumaK(V, ['comidas_afuera', 'delivery']);
    if (!hayNucleo && comida > 0 && afuera / comida > 0.4) add(6, 'El ' + pct(afuera / comida) + ' de lo que gasta en comida es delivery o comidas afuera (' + pesos(afuera) + ' por mes).');
    var subsKeys = ['netflix', 'hbo', 'prime', 'disney', 'appletv', 'paramount', 'spotify', 'youtube', 'chatgpt', 'claude', 'nube', 'linkedin', 'diarios', 'delivery_plus', 'otras_suscripciones'];
    var subs = subsKeys.filter(function (k) { return g(F, k) > 0; });
    var subsTotal = sumaK(F, subsKeys);
    if (subs.length >= 4 || (c.ingresos > 0 && subsTotal / c.ingresos > 0.03)) add(7, 'Paga ' + subs.length + ' suscripciones por ' + pesos(subsTotal) + ' al mes (' + pesos(subsTotal * 12) + ' al año): revisar cuáles usa de verdad.');
    // Servicios del exterior pagados en pesos: llevan la percepción del 30% (RG 5617); con dólares propios no.
    // Es la misma plata que figura en "Plata para recuperar": acá se explica cómo evitarla de ahora en más.
    var conSub = subsKeys.filter(function (k) { return F[k] && F[k].sub; });
    var subsExt = conSub.length
      ? conSub.filter(function (k) { return F[k].sub.imp === 'exterior' && F[k].sub.pago !== 'dolares' && g(F, k) > 0; })
      : ['netflix', 'youtube', 'appletv', 'chatgpt', 'claude', 'nube', 'linkedin'].filter(function (k) { return g(F, k) > 0; });
    var subsExtTotal = sumaK(F, subsExt);
    if (subsExtTotal > 0) {
      var ahorroSubs = subsExtTotal * (conSub.length ? IMP.percepcion / (1 + IMP.iva + IMP.percepcion + IMP.iibb) : REF.ahorroDolaresPropios);
      add(8, 'Suscripciones de servicios del exterior pagadas en pesos (' + subsExt.map(function (k) { return nombreDe(FIJOS, k); }).join(', ') + '): ' + pesos(subsExtTotal) + ' por mes, de los que unos ' + pesos(ahorroSubs) +
        ' (' + pesos(ahorroSubs * 12) + ' al año) son la percepción del 30% a cuenta de Ganancias. ' +
        (rec.pagaGanancias ? 'Como paga Ganancias, no la pierde si la carga en el SIRADIG (ver "Plata para recuperar"); pagándolas con dólares propios directamente no se la cobran.'
          : 'Puede pedir la devolución en ARCA desde enero del año siguiente (ver "Plata para recuperar"), o evitarla pagándolas con dólares propios.'));
    }
    // Tarjeta de crédito bien usada: todo queda registrado y la plata del mes puede rendir hasta el vencimiento.
    if (deudas.tarjeta === 'no_uso') add(9, 'No usa tarjeta de crédito. Bien usada (pagando siempre el total) le da entre 20 y 50 días sin costo, deja todos sus gastos registrados en el resumen y le permite tener la plata del mes en una cuenta remunerada o un fondo money market hasta el vencimiento. Explicarle cómo usarla sin endeudarse.');
    var impulso = sumaK(V, ['compras_impulsivas', 'hormiga']);
    if (!hayNucleo && c.variables > 0 && impulso / c.variables > 0.10 && c.tasa < 0.20) add(6, 'Compras impulsivas y gastos hormiga: ' + pesos(impulso) + ' por mes (' + pct(impulso / c.variables) + ' de los variables).');
    if (c.ahorros > 0 && (d.ahorro_rinde === 'no' || d.ahorro_rinde === 'no_se')) add(9, 'Tiene ' + pesos(c.ahorros) + ' ahorrados que ' + (d.ahorro_rinde === 'no' ? 'no generan rendimiento' : 'no sabe si rinden') + ': buen tema para el módulo educativo de primeros pasos.');
    var usdGastos = 0, usdIngresos = 0;
    [F, V].forEach(function (o) { Object.keys(o).forEach(function (k) { if (o[k] && o[k].c === 'USD') usdGastos += aPesos(o[k], dl); }); });
    Object.keys(d.ingresos || {}).forEach(function (k) { var x = d.ingresos[k]; if (x && x.c === 'USD') usdIngresos += aPesos(x, dl); });
    if (usdGastos > 0 && usdIngresos < usdGastos) add(7, 'Tiene ' + pesos(usdGastos) + ' de gastos en dólares y ' + (usdIngresos ? 'menos ingresos en dólares' : 'todos sus ingresos en pesos') + ': si sube el dólar, sus gastos suben. Conviene armar una reserva en dólares para cubrirlos.');
    // Objetivos: plan en secuencia (el mismo cálculo que el informe, Mi Cala y el pilar del Índice)
    var ordenados = objetivosOrdenados(d), planInfo = null;
    if (ordenados.length) {
      var plan = planObjetivos(ordenados, { ahorroMensual: c.ahorro, ahorros: c.ahorros, dolar: dl }, 1);
      var mesTxtP = function (n) { var f = new Date(); f.setDate(1); f.setMonth(f.getMonth() + n); return MESES[f.getMonth()] + ' ' + f.getFullYear(); };
      var usd = function (v) { return 'US$ ' + Math.round(v).toLocaleString('es-AR'); };
      var tarde = function (pl) { return pl.metas.map(function (g2, k) { return { g: g2, k: k, hi: pl.hitos[k] }; }).filter(function (x) { return x.g.plazo != null && x.g.plazo > 0 && x.g.plazo <= MAX_MESES && (!x.hi || x.hi.mes > x.g.plazo); }); };
      var partes = plan.metas.map(function (g2, k) {
        var hi = plan.hitos[k];
        if (!hi) return '"' + g2.o.que + '" ' + (g2.plazo != null && g2.plazo > MAX_MESES ? '(para ' + fechaTexto(g2.o.fecha) + '): está a más de 10 años, no se proyecta' : 'no llega en 10 años');
        var t = '"' + g2.o.que + '" en ' + mesTxtP(hi.mes);
        if (g2.plazo != null && g2.plazo > 0) t += hi.mes <= g2.plazo ? ' (a tiempo)' : ' (' + (hi.mes - g2.plazo) + (hi.mes - g2.plazo === 1 ? ' mes' : ' meses') + ' después de su fecha)';
        return t;
      });
      var tardes = tarde(plan);
      var necesitaP = ahorroNecesario(ordenados, c.ahorros, dl);
      // Si llega a tiempo, ¿llega también sin tocar el fondo de emergencia?
      var sinFondo = null;
      if (!tardes.length && objetivoFondo > 0 && c.ahorros > 0) {
        var plan2 = planObjetivos(ordenados, { ahorroMensual: c.ahorro, ahorros: Math.max(0, c.ahorros - objetivoFondo), dolar: dl }, 1);
        var t2 = tarde(plan2);
        if (t2.length) sinFondo = { x: t2[0], hi: plan2.hitos[t2[0].k], necesita: ahorroNecesario(ordenados, Math.max(0, c.ahorros - objetivoFondo), dl) };
      }
      var txtP = (ordenados.length > 1 ? 'Objetivos en orden de fecha, uno detrás del otro: ' : 'Objetivo: ') + partes.join('; ') + '.';
      if (tardes.length && necesitaP) txtP += ' Para llegar a tiempo a todos necesita ahorrar unos ' + pesos(necesitaP) + ' por mes (' + usd(necesitaP / dl) + '); hoy le quedan ' + pesos(Math.max(0, c.ahorro)) + '.';
      if (sinFondo) txtP += ' Llega usando parte de su fondo de emergencia. Si lo deja intacto (' + mesesMeta + ' meses de gastos), "' + sinFondo.x.g.o.que + '" ' +
        (sinFondo.hi ? 'se atrasa ' + (sinFondo.hi.mes - sinFondo.x.g.plazo) + (sinFondo.hi.mes - sinFondo.x.g.plazo === 1 ? ' mes' : ' meses') : 'no llega') +
        (sinFondo.necesita ? ', o necesita ahorrar ' + pesos(sinFondo.necesita) + ' por mes' : '') + '.';
      if (c.ahorro > 0 && (tardes.length || !plan.completo)) add(2, txtP);
      else if (sinFondo) add(5, txtP);
      else if (plan.completo && plan.metas.some(function (m) { return m.plazo != null; })) add(10, txtP + ' Le alcanza con lo que ahorra hoy.');
      planInfo = { plan: plan, necesita: necesitaP, tardes: tardes.length, sinFondo: sinFondo };
    }
    // Ahorra bien, tiene el fondo y llega a sus objetivos: el tema pasa a ser qué hacer con el excedente.
    if (c.tasa >= 0.20 && objetivoFondo > 0 && c.ahorros >= objetivoFondo && planInfo && !planInfo.tardes && !planInfo.sinFondo)
      add(5, 'Ahorra el ' + pct(c.tasa) + ', tiene cubierto su fondo de emergencia y llega a sus objetivos: buen momento para el módulo educativo sobre cómo hacer rendir el excedente según sus plazos.');
    lista.sort(function (a2, b2) { return a2.p - b2.p || a2.i - b2.i; });
    var mejoras = lista.map(function (x) { return x.t; });

    // --- Conclusión ---
    var nombre = '';
    var conPuntos = idx.pilares.filter(function (x) { return x.puntos !== null; });
    var fuerte = conPuntos.slice().sort(function (a, b) { return b.puntos - a.puntos; })[0];
    var debil = conPuntos.slice().sort(function (a, b) { return a.puntos - b.puntos; })[0];
    var conclusion = [];
    if (idx.total !== null) conclusion.push('Índice CALA ' + idx.total + '/100 (' + idx.banda.nombre.toLowerCase() + ').');
    if (c.tasa !== null && c.gastos > 0) conclusion.push(c.ahorro >= 0 ? 'Le queda el ' + pct(c.tasa) + ' de sus ingresos (' + pesos(c.ahorro) + ' por mes).' : 'Gasta ' + pesos(-c.ahorro) + ' por mes más de lo que gana.');
    var suyo = function (t) { return t.toLowerCase().replace(/\btus\b/g, 'sus').replace(/\btu\b/g, 'su'); };
    if (fuerte && debil && fuerte !== debil) conclusion.push('Su punto más fuerte es ' + suyo(fuerte.nombre) + ' (' + fuerte.puntos + ') y el más débil, ' + suyo(debil.nombre) + ' (' + debil.puntos + ').');
    if (mejoras.length) conclusion.push('Primer tema para la charla: ' + mejoras[0].charAt(0).toLowerCase() + mejoras[0].slice(1));
    if (revisar.length) conclusion.push('Antes de la charla, revisar ' + revisar.length + (revisar.length === 1 ? ' dato que puede estar incompleto.' : ' datos que pueden estar incompletos.'));

    return { calc: c, indice: idx, banderas: banderas, lectura: lectura, topVariables: topV, topFijos: topF, objetivos: objetivos, plan: planInfo,
      objetivoFondo: objetivoFondo, mesesMeta: mesesMeta, revisar: revisar, mejoras: mejoras, conclusion: conclusion.join(' '), personas: personas };
  }

  // ---------- Tarjeta del Índice CALA para el usuario ----------
  function renderIndice(cont, idx) {
    asegurarEstilos();
    if (idx.total === null) { cont.innerHTML = '<p class="muted">Completá tus ingresos y gastos para calcular tu Índice CALA.</p>'; return; }
    var b = idx.banda;
    var h = '<div style="display:flex;align-items:center;gap:22px;flex-wrap:wrap">' +
      '<div style="font-family:Fraunces,serif;font-variation-settings:\'opsz\' 144,\'wght\' 380;font-size:72px;line-height:1">' + idx.total + '<span style="font-size:24px;color:var(--muted)"> /100</span></div>' +
      '<div class="cp-sem" style="flex:1;min-width:220px"><i class="' + (b.color === '#fbb315' ? 'osc' : '') + '" style="background:' + b.color + '" aria-hidden="true">' + b.icono + '</i><div><b>' + b.nombre + '</b>' +
      '<span>80 a 100: excelente · 60 a 79: buena · 40 a 59: requiere ajustes · menos de 40: crítica</span></div></div></div>';
    h += '<div style="margin-top:24px">';
    idx.pilares.forEach(function (p) {
      h += '<div style="padding:14px 0;border-top:1px solid var(--linea)">' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px"><b style="font-size:15px">' + p.nombre + '</b>' +
        '<span style="font-family:Fraunces,serif;font-size:22px">' + (p.puntos === null ? '–' : p.puntos) + '</span></div>' +
        '<div class="cp-meter"><s style="width:' + (p.puntos || 0) + '%;background:#2C66B5"></s></div>' +
        '<div style="font-size:13.5px;margin-top:8px">' + p.dato + '</div>' +
        '<div class="muted" style="font-size:12.5px;margin-top:3px">' + p.regla + '</div></div>';
    });
    h += '</div><p class="muted" style="font-size:13px;margin-top:14px">Tu Índice CALA es el promedio de ' + (idx.contados === 4 ? 'los cuatro pilares' : 'los pilares que pudimos medir con tus datos') + '. Lo vamos a ir actualizando a medida que avances.</p>';
    cont.innerHTML = h;
  }



  // ---------- Plata para recuperar (sin pedirle datos nuevos al cliente) ----------
  // Ganancias, período fiscal 2026 (valores anuales de ARCA para la liquidación anual, RG 4003). Se actualizan en enero y julio.
  var GANANCIAS = { anio: 2026, gni: 6019671.36, especial: 28894422.56, conyuge: 5669323.06, hijo: 2859060.31, aportes: 0.17,
    // Escala del art. 94, período anual 2026 (tabla de ARCA para la liquidación anual y final)
    tramos: [[2336953.69, 0.05], [4673907.36, 0.09], [7010861.05, 0.12], [10516291.59, 0.15], [21032583.18, 0.19],
      [31548874.77, 0.23], [47323312.16, 0.27], [70984968.25, 0.31], [Infinity, 0.35]],
    // Aportes (jubilación 11% + PAMI 3% + obra social 3%) solo hasta la base imponible máxima del SIPA:
    // $4.967.183,95 por mes desde diciembre 2026 (ANSES, Res. 327/2026). Al aguinaldo se le aplica la mitad.
    topeAportes: 4967183.95 };
  // Subsidios Energéticos Focalizados (Decreto 943/2025): ingresos netos del hogar de hasta 3 Canastas Básicas Totales
  // del hogar tipo 2 del INDEC. CBT hogar 2, noviembre 2026: $1.697.128 → tope $5.091.384. Actualizar cada mes.
  var SEF = { tope: 5091384, periodo: 'noviembre 2026' };
  function escalaGanancias(gnsi) {
    var imp = 0, desde = 0;
    for (var i = 0; i < GANANCIAS.tramos.length && gnsi > desde; i++) {
      var hasta = GANANCIAS.tramos[i][0];
      imp += (Math.min(gnsi, hasta) - desde) * GANANCIAS.tramos[i][1];
      desde = hasta;
    }
    return imp;
  }
  // Aportes anuales de un bruto mensual b: 12 sueldos y 2 medios aguinaldos, cada uno hasta su tope.
  function aportesAnuales(b) { return 13 * Math.min(b, GANANCIAS.topeAportes) * GANANCIAS.aportes; }
  // Ganancia neta anual de un empleado: 13 sueldos (con aguinaldo) menos aportes.
  function gananciaNetaEmpleado(b) { return 13 * b - aportesAnuales(b); }
  // Impuesto anual de un empleado: ganancia neta, menos deducciones generales y personales (estas, incrementadas
  // en una doceava parte, art. 30 de la ley, como figura en la tabla anual de ARCA).
  function gananciasEmpleado(b, gen, hijos) {
    var gn = gananciaNetaEmpleado(b);
    var pers = (GANANCIAS.gni + GANANCIAS.especial + (hijos || 0) * GANANCIAS.hijo) * 13 / 12;
    return escalaGanancias(Math.max(0, gn - (gen || 0) - pers));
  }
  // Del sueldo en mano (lo que carga el cliente) al bruto, suponiendo que hoy no tiene deducciones cargadas.
  function brutoDesdeNeto(neto) {
    var f = function (b) { return gananciaNetaEmpleado(b) / 13 - gananciasEmpleado(b, 0, 0) / 13 - neto; };
    var lo = neto, hi = neto * 3;
    for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (f(mid) < 0) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  // Devuelve { items, total } con lo que el cliente podría estar dejando pasar. Cada item:
  // { k, t, anual (pesos por año o null), cliente (texto para el cliente), pregunta (para la reunión), pasos }
  function recuperables(d) {
    if (!d) return { items: [], total: 0 };
    var c = calcular(d), dl = c.dolar, F = d.gastos_fijos || {}, I = d.ingresos || {};
    var g = function (k) { return aPesos(F[k], dl); };
    var items = [];
    var dep = d.ocupacion === 'En relación de dependencia';
    var pareja = /pareja/i.test(d.convivencia || '');
    var hijos = Math.min(Number(d.personas_a_cargo) || 0, 4);
    var paga = false, bruto = 0;
    // 1) Deducciones de Ganancias que se cargan en el SIRADIG
    if (dep && aPesos(I.sueldo, dl) > 0) {
      bruto = brutoDesdeNeto(aPesos(I.sueldo, dl));
      var sin = gananciasEmpleado(bruto, 0, 0);
      paga = sin > 0;
      if (paga) {
        var gn = gananciaNetaEmpleado(bruto), ded = [];
        if (d.vivienda_tipo === 'alquilada' && g('alquiler') > 0) ded.push({ t: 'Alquiler', v: Math.min(0.4 * g('alquiler') * 12, GANANCIAS.gni), como: 'el 40% de lo que pagás (con contrato y factura del dueño, y si no tenés ningún inmueble a tu nombre)' });
        if (g('domestico') > 0) ded.push({ t: 'Servicio doméstico', v: Math.min(g('domestico') * 12, GANANCIAS.gni), como: 'el sueldo y los aportes de la persona registrada' });
        if (g('prepaga') > 0) ded.push({ t: 'Prepaga', v: Math.min(g('prepaga') * 12, gn * 0.05), como: 'lo que pagás de tu bolsillo, hasta el 5% de tu ganancia del año' });
        var educ = g('cuota_escolar') + g('gastos_escolares');
        if (educ > 0 && hijos) ded.push({ t: 'Educación', v: Math.min(educ * 12, 0.4 * GANANCIAS.gni), como: 'cuotas del colegio, útiles y uniformes de hijos de hasta 24 años, hasta el 40% de la ganancia no imponible' });
        if (g('psicologo') > 0) ded.push({ t: 'Psicólogo/a o terapia', v: Math.min(0.4 * g('psicologo') * 12, gn * 0.05), como: 'el 40% de lo facturado que no te reintegra la prepaga' });
        var gen = ded.reduce(function (t, x) { return t + x.v; }, 0);
        var con = gananciasEmpleado(bruto, gen, hijos);
        var ahorro = Math.round(sin - con);
        var ART = { 'Alquiler': 'el alquiler', 'Servicio doméstico': 'el sueldo de la empleada doméstica', 'Prepaga': 'la prepaga', 'Educación': 'las cuotas del colegio', 'Psicólogo/a o terapia': 'el psicólogo' };
        var lista = function (xs) { return xs.join(', ').replace(/, ([^,]*)$/, ' y $1'); };
        var cargas = [];
        if (hijos) cargas.push(hijos === 1 ? 'a tu hijo como carga de familia' : 'a tus hijos como carga de familia');
        var notas = [];
        if (hijos) notas.push('Cada hijo menor de 18 resta ' + pesos(GANANCIAS.hijo) + ' por año (si el otro progenitor también trabaja, lo carga uno solo o se reparte).');
        if (pareja) notas.push('Si su pareja no tiene ingresos o gana menos que el mínimo no imponible, también la puede cargar.');
        if (ahorro > 0 || cargas.length) items.push({ k: 'siradig', t: 'Deducciones de Ganancias', anual: ahorro > 0 ? ahorro : null,
          cliente: 'Con tu sueldo pagás Ganancias. Si cargás en el SIRADIG ' + (ded.length ? lista(ded.map(function (x) { return ART[x.t]; })) : 'tus cargas de familia') +
            ', tu empleador te retiene menos todos los meses' + (ahorro > 0 ? ' (estimamos unos ' + pesos(ahorro) + ' por año)' : '') + '.',
          pregunta: (ded.length ? '¿Cargaste en el SIRADIG ' + lista(ded.map(function (x) { return ART[x.t]; })) + '?' : '') +
            (cargas.length ? (ded.length ? ' ¿Y ' : '¿Cargaste en el SIRADIG ') + lista(cargas) + '?' : ''),
          nota: 'Si no lo cargó, le retienen de más' + (ahorro > 0 ? ': estimamos ' + pesos(ahorro) + ' por año (con su sueldo en mano y las tablas de ARCA ' + GANANCIAS.anio + ').' : '.') + (notas.length ? ' ' + notas.join(' ') : ''),
          detalle: ded.map(function (x) { return x.t + ': se deduce ' + x.como + '.'; }),
          pasos: ['Entrar a ARCA con clave fiscal al servicio "SIRADIG – Trabajador".', 'Elegir el período ' + GANANCIAS.anio + ' y cargar cada deducción con su comprobante (factura, recibo o CUIT del que cobra).', 'Enviar el formulario 572 al empleador. Se puede cargar hasta el 31 de marzo del año siguiente: lo retenido de más vuelve en la liquidación anual.'] });
      }
    }
    // 2) Percepción del 30% de suscripciones del exterior pagadas en pesos
    var perc = 0, subs = [];
    SUSCRIPCIONES.forEach(function (k) {
      var x = F[k]; if (!x || !x.sub || x.sub.pago !== 'pesos' || x.sub.imp === 'incluidos') return;
      var m = aPesos(x, dl); if (m <= 0) return;
      perc += m / (1 + IMP.iva + IMP.percepcion + IMP.iibb) * IMP.percepcion; subs.push(nombreDe(FIJOS, k));
    });
    if (perc > 0) {
      var anualP = Math.round(perc * 12), emp = d.ocupacion === 'Empresario/a o comerciante';
      items.push({ k: 'percepciones', t: 'Percepción del 30% en compras del exterior', anual: anualP,
        cliente: 'Cuando pagás ' + subs.slice(0, 3).join(', ') + (subs.length > 3 ? ' y otras' : '') + ' con tarjeta en pesos te cobran un 30% extra "a cuenta de Ganancias". Esa plata se puede recuperar: unos ' + pesos(anualP) + ' por año, más lo que gastes en viajes o compras del exterior.',
        pregunta: '¿Pediste la devolución del 30% que te cobran en tus suscripciones y compras del exterior?',
        nota: 'Son unos ' + pesos(anualP) + ' por año solo en suscripciones. ' + (paga ? 'Como paga Ganancias, va por el SIRADIG.' : emp ? 'Si está inscripto en Ganancias, lo descuenta el contador en la declaración jurada.' : 'Lo pide directo en ARCA.'),
        pasos: paga ? ['En el SIRADIG, sección "Retenciones, percepciones y pagos a cuenta", cargar las percepciones que figuran en el resumen de la tarjeta.', 'Hay tiempo hasta el 31 de marzo del año siguiente; el empleador las devuelve en la liquidación anual.']
          : emp ? ['Si está inscripto en Ganancias o Bienes Personales, las percepciones se descuentan en la declaración jurada anual: avisarle al contador.']
          : ['Desde enero, entrar a ARCA con clave fiscal al servicio "Devolución de percepciones".', 'El sistema muestra las percepciones del año anterior; se confirma la cuenta bancaria (CBU) y la devolución llega a esa cuenta.'] });
    }
    // 3) Subsidio de luz y gas
    if (c.ingresos > 0 && c.ingresos <= SEF.tope && (g('luz') > 0 || g('gas') > 0)) items.push({ k: 'subsidio', t: 'Subsidio de luz y gas', anual: null,
      cliente: 'Con los ingresos que cargaste, tu hogar podría tener subsidio en la luz y el gas. Se pide gratis en argentina.gob.ar/subsidios.',
      pregunta: '¿Estás inscripto en los subsidios de luz y gas (ReSEF)?',
      nota: 'Con ' + pesos(c.ingresos) + ' de ingresos podría calificar: el tope es ' + pesos(SEF.tope) + ' para todo el hogar (' + SEF.periodo + ')' + (pareja ? '; hay que sumar los ingresos de la pareja.' : '.'),
      pasos: ['Entrar a argentina.gob.ar/subsidios y completar el formulario (tiene carácter de declaración jurada).', 'Tener a mano el número de medidor y de cliente de las facturas, y el CUIL de cada adulto del hogar.', 'No califican los hogares con 3 o más inmuebles o 3 o más autos de menos de 5 años. Quien ya estaba en el registro anterior (RASE) no necesita volver a anotarse.'] });
    var total = items.reduce(function (t, x) { return t + (x.anual || 0); }, 0);
    return { items: items, total: total, pagaGanancias: paga };
  }

  // ---------- Presupuesto de gastos variables (topes que propone el asesor) ----------
  // Referencia: máximo razonable de cada gasto opcional, como parte del ingreso. El súper nunca lleva tope.
  var TOPES_REF = { comidas_afuera: 0.05, delivery: 0.03, uber: 0.02, indumentaria: 0.04, peluqueria: 0.02, compras_impulsivas: 0.03,
    salidas: 0.04, deportes: 0.03, viajes: 0.05, regalos: 0.02, hormiga: 0.02 };
  var SIN_TOPE = ['supermercado'];
  var META_AHORRO = 0.2, RECORTE_MAX = 0.25;
  var NOMBRE_V = {}; VARIABLES.forEach(function (g) { g.items.forEach(function (it) { NOMBRE_V[it.k] = it.t; }); });
  function redondeo(v) { return v >= 100000 ? Math.round(v / 5000) * 5000 : Math.round(v / 1000) * 1000; }
  // d: datos del mes (diagnóstico o cierre combinado). Devuelve una propuesta de topes.
  // 1) Cada gasto opcional, como mucho su referencia. 2) Si con eso no llega al 20% de ahorro, recorta parejo
  //    los opcionales (hasta un 25% cada uno) para acercarse. Lo que no alcance, hay que buscarlo en los fijos.
  function presupuestoSugerido(d) {
    var c = calcular(d), dl = c.dolar, ing = c.ingresos, gv = d.gastos_variables || {};
    var filas = [];
    VARIABLES.forEach(function (g) { g.items.forEach(function (it) {
      if (SIN_TOPE.indexOf(it.k) >= 0) return;
      var gasto = aPesos(gv[it.k], dl), ref = TOPES_REF[it.k] || null;
      var f = { k: it.k, t: it.t, g: g.g, gasto: gasto, pct: ing > 0 ? gasto / ing : null, ref: ref, opcional: !!ref, sugerido: gasto };
      if (ref && ing > 0) f.sugerido = Math.min(gasto, ref * ing);
      filas.push(f);
    }); });
    var ahorro1 = c.ahorro + filas.reduce(function (t, f) { return t + f.gasto - f.sugerido; }, 0);
    if (ing > 0 && ahorro1 / ing < META_AHORRO) {
      var falta = META_AHORRO * ing - ahorro1;
      var recortable = filas.reduce(function (t, f) { return t + (f.opcional ? f.sugerido * RECORTE_MAX : 0); }, 0);
      var factor = recortable > 0 ? Math.min(1, falta / recortable) : 0;
      filas.forEach(function (f) { if (f.opcional) f.sugerido = f.sugerido * (1 - RECORTE_MAX * factor); });
    }
    filas.forEach(function (f) {
      f.sugerido = Math.min(f.gasto, redondeo(f.sugerido));
      f.propone = f.opcional && f.gasto - f.sugerido >= 1000;
    });
    var extra = filas.reduce(function (t, f) { return t + (f.propone ? f.gasto - f.sugerido : 0); }, 0);
    return { ingresos: ing, ahorro: c.ahorro, tasa: c.tasa, extra: extra, tasaNueva: ing > 0 ? (c.ahorro + extra) / ing : null, meta: META_AHORRO,
      filas: filas.filter(function (f) { return f.gasto > 0; }) };
  }
  // topes: { k: { pct } } (parte del ingreso). d: datos del mes. Devuelve cada tope en pesos y lo gastado.
  function evaluarPresupuesto(topes, d) {
    if (!topes || !Object.keys(topes).length || !d) return null;
    var c = calcular(d), gv = d.gastos_variables || {};
    var items = Object.keys(topes).filter(function (k) { return NOMBRE_V[k] && topes[k] && topes[k].pct > 0; }).map(function (k) {
      var tope = redondeo(topes[k].pct * c.ingresos), gasto = aPesos(gv[k], c.dolar);
      return { k: k, t: NOMBRE_V[k], tope: tope, gasto: gasto, ok: gasto <= tope + 500, dif: gasto - tope };
    });
    if (!items.length) return null;
    return { items: items, cumplidos: items.filter(function (i) { return i.ok; }).length, total: items.length,
      excedidos: items.filter(function (i) { return !i.ok; }).sort(function (a, b) { return b.dif - a.dif; }) };
  }

  window.calaDiag = {
    INGRESOS: INGRESOS, FIJOS: FIJOS, VARIABLES: VARIABLES, DOLAR_POR_DEFECTO: DOLAR_POR_DEFECTO, aPesos: aPesos,
    calcular: calcular, render: render, dolarHoy: dolarHoy, pesos: pesos, pct: pct,
    analizar: analizar, fechaTexto: fechaTexto, mesesHasta: mesesHasta, MESES: MESES,
    indiceCala: indiceCala, renderIndice: renderIndice, CBA_ADULTO: CBA_ADULTO, CBA_PERIODO: CBA_PERIODO, REF: REF,
    planObjetivos: planObjetivos, objetivosOrdenados: objetivosOrdenados, ahorroNecesario: ahorroNecesario, PLAN: { MAX_MESES: MAX_MESES, TASA_ANUAL: TASA_ANUAL },
    IMP: IMP, SUSCRIPCIONES: SUSCRIPCIONES, precioSuscripcion: precioSuscripcion, suscripcionTildada: suscripcionTildada,
    GANANCIAS: GANANCIAS, SEF: SEF, gananciasEmpleado: gananciasEmpleado, gananciaNetaEmpleado: gananciaNetaEmpleado, escalaGanancias: escalaGanancias, brutoDesdeNeto: brutoDesdeNeto, recuperables: recuperables,
    TOPES_REF: TOPES_REF, presupuestoSugerido: presupuestoSugerido, evaluarPresupuesto: evaluarPresupuesto
  };
})();
