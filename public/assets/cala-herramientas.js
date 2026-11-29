/* Base común de las calculadoras públicas de Cala (sin dependencias). */
(function () {
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function aNumero(t) {
    if (t == null) return 0;
    var s = String(t).replace(/[^\d,.-]/g, '');
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/\./g, '');
    var n = parseFloat(s); return isNaN(n) ? 0 : n;
  }
  function fmt(n, dec) { return Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 }); }
  function plata(n, moneda) { return (moneda === 'USD' ? 'US$ ' : '$ ') + fmt(Math.round(n || 0)); }
  function pct(x, dec) { return (x * 100).toLocaleString('es-AR', { minimumFractionDigits: dec == null ? 1 : dec, maximumFractionDigits: dec == null ? 1 : dec }) + '%'; }
  function mesDesdeHoy(n) { var f = new Date(); f.setDate(1); f.setMonth(f.getMonth() + n); return MESES[f.getMonth()] + ' ' + f.getFullYear(); }
  // Inputs de plata: formatea con puntos de miles mientras escribís
  function activarMontos(raiz) {
    (raiz || document).querySelectorAll('input[data-monto]').forEach(function (inp) {
      inp.setAttribute('inputmode', 'numeric');
      inp.addEventListener('input', function () {
        var n = aNumero(inp.value);
        var fin = inp.value.length - inp.selectionStart;
        inp.value = n ? fmt(n) : '';
        var pos = Math.max(0, inp.value.length - fin); try { inp.setSelectionRange(pos, pos); } catch (e) {}
      });
    });
  }
  function val(id) { var el = document.getElementById(id); return el ? aNumero(el.value) : 0; }
  // Barras horizontales simples (valores en texto, color solo como apoyo)
  function barras(items, op) {
    op = op || {};
    var max = Math.max.apply(null, items.map(function (i) { return Math.abs(i.v); }).concat([1]));
    return '<div class="hz-barras">' + items.map(function (i) {
      return '<div class="hz-b"><div class="hz-l"><span>' + i.t + '</span><b>' + (op.fmt ? op.fmt(i.v, i) : fmt(i.v)) + '</b></div>' +
        '<div class="hz-track"><i style="width:' + Math.max(1.5, Math.abs(i.v) / max * 100) + '%;background:' + (i.c || '#2C66B5') + '"></i>' +
        (i.ref != null ? '<em style="left:' + Math.min(100, i.ref / max * 100) + '%" title="' + (i.refT || '') + '"></em>' : '') + '</div>' +
        (i.s ? '<div class="hz-s">' + i.s + '</div>' : '') + '</div>';
    }).join('') + '</div>';
  }
  // Inflación mensual del último dato del INDEC (de la tabla ipc de Cala)
  function ultimaInflacion() {
    var SB = 'https://gqwmhywtmapyqwllsihr.supabase.co/rest/v1/', KEY = 'sb_publishable_HpC-5awYogRwtrAscGOG7A_wA1blBjp';
    return fetch(SB + 'ipc?select=periodo,indice&order=periodo.desc&limit=2', { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } })
      .then(function (r) { return r.json(); })
      .then(function (a) {
        if (!a || a.length < 2) return null;
        var p = a[0].periodo.split('-');
        return { tasa: a[0].indice / a[1].indice - 1, mes: MESES[Number(p[1]) - 1] + ' ' + p[0] };
      }).catch(function () { return null; });
  }
  window.calaTools = { aNumero: aNumero, fmt: fmt, plata: plata, pct: pct, mesDesdeHoy: mesDesdeHoy, activarMontos: activarMontos, val: val, barras: barras, ultimaInflacion: ultimaInflacion };
})();
