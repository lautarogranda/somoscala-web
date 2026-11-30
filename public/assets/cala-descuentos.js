/* Descuentos de Cala: catálogo de medios de pago, filtros y estimación de ahorro.
   Lo usan /descuentos/ y la tarjeta de Mi Cala. Los datos vienen de la tabla "descuentos" (solo usuarios con cuenta). */
(function () {
  // Medios de pago que la persona puede marcar. La clave tiene que coincidir con descuentos.medios.
  var MEDIOS = [
    { g: 'Bancos', items: [
      ['nacion', 'Banco Nación'], ['provincia', 'Banco Provincia'], ['ciudad', 'Banco Ciudad'], ['galicia', 'Galicia'],
      ['santander', 'Santander'], ['bbva', 'BBVA'], ['macro', 'Macro'], ['icbc', 'ICBC'], ['supervielle', 'Supervielle'],
      ['patagonia', 'Patagonia'], ['hipotecario', 'Hipotecario'], ['credicoop', 'Credicoop'], ['comafi', 'Comafi'],
      ['columbia', 'Columbia'], ['brubank', 'Brubank']
    ] },
    { g: 'Billeteras y apps', items: [
      ['modo', 'MODO'], ['mercadopago', 'Mercado Pago'], ['cuentadni', 'Cuenta DNI'], ['naranjax', 'Naranja X'],
      ['uala', 'Ualá'], ['personalpay', 'Personal Pay'], ['prex', 'Prex'], ['appypf', 'App YPF'], ['shellbox', 'Shell Box'], ['appon', 'App ON (Axion)']
    ] },
    { g: 'Tarjetas y otros', items: [
      ['visa', 'Visa'], ['mastercard', 'Mastercard'], ['clublanacion', 'Club La Nación'], ['ciudadania', 'Ciudadanía Porteña'],
      ['jubilado', 'Soy jubilado/a o pensionado/a de ANSES']
    ] },
    { g: 'Apps y clubes de supermercados', items: [
      ['clubdia', 'ClubDia (App Dia)'], ['cotoapp', 'SuperApp Coto'], ['masclub', 'MásClub (ChangoMás)'],
      ['tarjetacoto', 'Tarjeta Coto'], ['carrefour', 'App, Cuenta o Tarjeta Carrefour']
    ] }
  ];
  var BANCOS = MEDIOS[0].items.map(function (x) { return x[0]; });
  var NOMBRE = {}; MEDIOS.forEach(function (g) { g.items.forEach(function (x) { NOMBRE[x[0]] = x[1]; }); });
  var RUBROS = [['super', 'Súper'], ['nafta', 'Nafta'], ['farmacia', 'Farmacia'], ['transporte', 'Transporte']];
  var NOMBRE_RUBRO = { super: 'Supermercados', nafta: 'Combustible', farmacia: 'Farmacias', transporte: 'Transporte público' };
  var DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  var DIAS_CORTO = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  var SEMANAS_POR_MES = 4.3;

  function hoyAR() {
    var s = new Date().toLocaleString('en-US', { timeZone: 'America/Argentina/Buenos_Aires' });
    return new Date(s);
  }
  // ¿La persona puede usar esta promo con sus medios? MODO funciona con casi todos los bancos.
  // Apps y clubes gratuitos de las cadenas que aceptan cualquier medio de pago: los puede usar cualquiera.
  var ABIERTOS = ['clubdia', 'cotoapp', 'masclub'];
  function puedeUsar(p, mis) {
    if (!mis || !mis.length) return false;
    var tiene = function (k) { return ABIERTOS.indexOf(k) >= 0 || mis.indexOf(k) >= 0 || (k === 'modo' && mis.some(function (m) { return BANCOS.indexOf(m) >= 0; })); };
    if (p.publico === 'jubilados' && mis.indexOf('jubilado') < 0) return false;
    return (p.medios || []).some(tiene);
  }
  function aplicaDia(p, d) { return !p.dias || !p.dias.length || p.dias.indexOf(d) >= 0; }
  function diasTexto(p) {
    if (!p.dias || !p.dias.length) return 'Todos los días';
    var ds = p.dias.slice().sort(function (a, b) { return ((a + 6) % 7) - ((b + 6) % 7); }).map(function (d) { return DIAS[d].toLowerCase(); });
    var t = ds.length === 1 ? ds[0] : ds.slice(0, -1).join(', ') + ' y ' + ds[ds.length - 1];
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function pesos(v) { return '$ ' + Math.round(v).toLocaleString('es-AR'); }
  var PERIODO = { compra: 'por compra', dia: 'por día', semana: 'por semana', mes: 'por mes', promo: 'en total' };
  function topeTexto(p) {
    if (p.tope_por === 'sin_tope') return 'Sin tope';
    if (!p.tope) return 'Tope: consultalo en la app';
    var por = p.tope_por && p.tope_por !== 'sin_tope' ? ' por ' + p.tope_por : '';
    return 'Tope ' + pesos(p.tope) + (p.tope_periodo ? ' ' + PERIODO[p.tope_periodo] : '') + por;
  }
  // Cuánto gastar para aprovechar el tope entero (solo si hay tope informado)
  function gastoParaTope(p) { return p.tope && p.porcentaje ? p.tope / (p.porcentaje / 100) : null; }

  // Estimación de cuánto puede recuperar por mes en el súper, con sus medios y su gasto mensual.
  // Asigna el gasto a las promos de mayor porcentaje primero, respetando los topes. Las promos sin tope informado
  // (ni "sin tope") no se cuentan, para no inflar el número.
  function estimarSuper(promos, mis, gastoMes) { return estimarRubro(promos, mis, gastoMes, 'super'); }
  function estimarRubro(promos, mis, gastoMes, rubro) {
    if (!gastoMes || gastoMes <= 0) return null;
    var cands = promos.filter(function (p) { return p.rubro === rubro && puedeUsar(p, mis) && (p.tope || p.tope_por === 'sin_tope') && (!p.minimo || p.minimo <= gastoMes); })
      .map(function (p) {
        var nd = p.dias && p.dias.length ? p.dias.length : 7;
        var capMes = p.tope_por === 'sin_tope' ? Infinity
          : p.tope_periodo === 'semana' ? p.tope * SEMANAS_POR_MES
          : p.tope_periodo === 'compra' || p.tope_periodo === 'dia' ? p.tope * SEMANAS_POR_MES * nd
          : p.tope; // mes, promo o sin período: lo tomamos como mensual (lo más prudente)
        return { p: p, pct: p.porcentaje / 100, capMes: capMes };
      })
      .sort(function (a, b) { return b.pct - a.pct; });
    var resto = gastoMes, ahorro = 0, usadas = [], vistos = {};
    cands.forEach(function (c) {
      if (resto <= 0) return;
      // Una promo por comercio y medio (no se suman dos promos sobre la misma compra)
      var k = c.p.comercio + '|' + c.p.medio; if (vistos[k]) return; vistos[k] = 1;
      var maxGasto = c.capMes === Infinity ? Infinity : c.capMes / c.pct;
      var usa = Math.min(resto, maxGasto);
      if (usa <= 0) return;
      ahorro += usa * c.pct; resto -= usa;
      usadas.push({ p: c.p, gasto: usa, ahorro: usa * c.pct });
    });
    return { ahorro: ahorro, usadas: usadas, gasto: gastoMes };
  }

  async function cargar() {
    var r = await cala.sb.from('descuentos').select('*').order('porcentaje', { ascending: false });
    if (r.error) throw r.error;
    return r.data || [];
  }
  async function ultimaCorrida() {
    var r = await cala.sb.from('descuentos_corridas').select('hecho_at').order('hecho_at', { ascending: false }).limit(1);
    return r.data && r.data[0] ? r.data[0].hecho_at : null;
  }
  // Gasto mensual en supermercado del diagnóstico (en pesos)
  function gastoSuperDe(diag) { return gastoRubroDe(diag, 'super'); }
  // Gasto mensual del diagnóstico que corresponde a cada rubro de descuentos (en pesos)
  var GASTO_RUBRO = {
    super: [['gastos_variables', 'supermercado']],
    nafta: [['gastos_variables', 'nafta']],
    farmacia: [['gastos_fijos', 'medicamentos']],
    transporte: [['gastos_variables', 'transporte_publico']]
  };
  function gastoRubroDe(diag, rubro) {
    if (!diag) return 0;
    var dl = Number(diag.dolar_referencia) || 1500;
    return (GASTO_RUBRO[rubro] || []).reduce(function (t, k) {
      var x = diag[k[0]] && diag[k[0]][k[1]];
      return t + (x && Number(x.m) ? Number(x.m) * (x.c === 'USD' ? dl : 1) : 0);
    }, 0);
  }

  window.calaDescuentos = {
    MEDIOS: MEDIOS, ABIERTOS: ABIERTOS, NOMBRE: NOMBRE, RUBROS: RUBROS, NOMBRE_RUBRO: NOMBRE_RUBRO, DIAS: DIAS, DIAS_CORTO: DIAS_CORTO,
    hoyAR: hoyAR, puedeUsar: puedeUsar, aplicaDia: aplicaDia, diasTexto: diasTexto, topeTexto: topeTexto,
    gastoParaTope: gastoParaTope, estimarSuper: estimarSuper, estimarRubro: estimarRubro, gastoRubroDe: gastoRubroDe, cargar: cargar, ultimaCorrida: ultimaCorrida,
    gastoSuperDe: gastoSuperDe, pesos: pesos
  };
})();
