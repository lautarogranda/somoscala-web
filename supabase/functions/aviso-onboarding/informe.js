// Informe completo del diagnóstico inicial en PDF (para el asesor).
// Recibe pdf-lib desde afuera para poder usarse igual en la función (Deno) y en pruebas locales (Node).
export async function generarInforme({ PDFLib, D, p, d, a, fecha }) {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.create();
  const F = {
    reg: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    serif: await doc.embedFont(StandardFonts.TimesRoman),
  };
  const hex = (h) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  const C = { tinta: hex('#383F45'), arcilla: hex('#B58B73'), muted: hex('#8A8576'), linea: hex('#D8D1C4'), bruma: hex('#E7E1D5'), azul: hex('#2C66B5'), papel: hex('#F4F1EA') };
  // Las fuentes estándar del PDF solo aceptan caracteres latinos: reemplazamos los demás.
  const limpio = (t) => String(t ?? '').replace(/−/g, '-').replace(/[✓✔]/g, 'OK').replace(/[✕✖]/g, 'x')
    .replace(/[^\u0000-ÿ–—‘’“”•…€]/g, '');

  const W = 595, H = 842, M = 52, ancho = W - 2 * M;
  let page, y, nro = 0;
  const nuevaPagina = () => {
    page = doc.addPage([W, H]); nro++; y = H - M;
    page.drawText(limpio('cala. · Informe de diagnóstico inicial · página ' + nro), { x: M, y: 26, size: 8, font: F.reg, color: C.muted });
  };
  const espacio = (h) => { if (y - h < M) nuevaPagina(); };
  const lineas = (t, font, size, w) => {
    const out = [];
    limpio(t).split('\n').forEach((parr) => {
      let linea = '';
      parr.split(' ').forEach((pal) => {
        const prueba = linea ? linea + ' ' + pal : pal;
        if (font.widthOfTextAtSize(prueba, size) > w && linea) { out.push(linea); linea = pal; } else linea = prueba;
      });
      out.push(linea);
    });
    return out;
  };
  const texto = (t, { font = F.reg, size = 10.5, color = C.tinta, x = M, w = ancho, gap = 4 } = {}) => {
    lineas(t, font, size, w).forEach((l) => { espacio(size + gap); page.drawText(l, { x, y: y - size, size, font, color }); y -= size + gap; });
  };
  const titulo = (t) => { espacio(48); y -= 16; page.drawText(limpio(t), { x: M, y: y - 17, size: 17, font: F.serif, color: C.tinta }); y -= 26;
    page.drawLine({ start: { x: M, y }, end: { x: M + ancho, y }, thickness: 0.7, color: C.linea }); y -= 10; };
  const sub = (t) => { espacio(26); y -= 6; page.drawText(limpio(t), { x: M, y: y - 11, size: 11, font: F.bold, color: C.tinta }); y -= 18; };
  const fila = (k, v, { bold = false } = {}) => {
    espacio(16);
    page.drawText(limpio(k), { x: M, y: y - 10, size: 10, font: F.reg, color: C.muted });
    const vv = limpio(v), f = bold ? F.bold : F.bold;
    page.drawText(vv, { x: M + ancho - f.widthOfTextAtSize(vv, 10), y: y - 10, size: 10, font: f, color: C.tinta });
    y -= 15;
  };
  const vineta = (t, marca = '•') => {
    const ls = lineas(t, F.reg, 10.5, ancho - 16);
    ls.forEach((l, i) => { espacio(15); if (i === 0) page.drawText(limpio(marca), { x: M + 2, y: y - 10.5, size: 10.5, font: F.bold, color: C.arcilla });
      page.drawText(l, { x: M + 16, y: y - 10.5, size: 10.5, font: F.reg, color: C.tinta }); y -= 14.5; });
    y -= 3;
  };
  const barra = (pct, color = C.azul) => {
    espacio(12);
    page.drawRectangle({ x: M, y: y - 7, width: ancho, height: 6, color: C.bruma });
    page.drawRectangle({ x: M, y: y - 7, width: Math.max(0, Math.min(1, pct)) * ancho, height: 6, color });
    y -= 13;
  };

  const c = a.calc, ix = a.indice;
  const nombre = [p?.nombre, p?.apellido].filter(Boolean).join(' ') || p?.email || 'Sin nombre';
  const plata = (x) => x ? (x.c === 'USD' ? 'US$ ' : '$ ') + Math.round(Number(x.m) || 0).toLocaleString('es-AR') : '–';

  // ---------- Portada / resumen ----------
  nuevaPagina();
  page.drawRectangle({ x: 0, y: H - 150, width: W, height: 150, color: C.papel });
  page.drawText('cala', { x: M, y: H - 70, size: 30, font: F.serif, color: C.tinta });
  page.drawText('.', { x: M + F.serif.widthOfTextAtSize('cala', 30), y: H - 70, size: 30, font: F.serif, color: C.arcilla });
  page.drawText(limpio('INFORME DE DIAGNÓSTICO INICIAL'), { x: M, y: H - 98, size: 9, font: F.bold, color: C.arcilla });
  page.drawText(limpio(nombre), { x: M, y: H - 124, size: 20, font: F.serif, color: C.tinta });
  const contacto = [p?.email, p?.telefono, 'Completado el ' + fecha].filter(Boolean).join(' · ');
  page.drawText(limpio(contacto), { x: M, y: H - 140, size: 9, font: F.reg, color: C.muted });
  y = H - 180;

  if (ix.total !== null) {
    page.drawText(String(ix.total), { x: M, y: y - 46, size: 52, font: F.serif, color: C.tinta });
    const wNum = F.serif.widthOfTextAtSize(String(ix.total), 52);
    page.drawText('/100', { x: M + wNum + 4, y: y - 46, size: 16, font: F.serif, color: C.muted });
    page.drawCircle({ x: M + wNum + 60, y: y - 26, size: 5, color: hex(ix.banda.color) });
    page.drawText(limpio('Índice CALA · ' + ix.banda.nombre), { x: M + wNum + 72, y: y - 30, size: 12, font: F.bold, color: C.tinta });
    page.drawText(limpio('80-100 excelente · 60-79 buena · 40-59 requiere ajustes · menos de 40 crítica'), { x: M + wNum + 72, y: y - 45, size: 8.5, font: F.reg, color: C.muted });
    y -= 66;
  }
  sub('Conclusión');
  texto(a.conclusion);
  sub('Lectura rápida (semáforo)');
  texto(a.lectura);

  // ---------- Números ----------
  titulo('Números del mes');
  fila('Ingresos', D.pesos(c.ingresos));
  fila('Gastos fijos (incluye cuotas de tarjeta)', D.pesos(c.fijos));
  fila('Gastos variables', D.pesos(c.variables));
  fila('Gastos totales', D.pesos(c.gastos));
  fila('Ahorro del mes (capacidad de ahorro)', D.pesos(c.ahorro) + ' · ' + D.pct(c.tasa));
  fila('Dólar usado para convertir', '$ ' + Math.round(c.dolar).toLocaleString('es-AR'));
  sub('Regla 50/30/20');
  const ing = c.ingresos || 0;
  [['Gastos fijos', 0.5, ing ? c.fijos / ing : null], ['Gastos variables', 0.3, ing ? c.variables / ing : null], ['Ahorro', 0.2, c.tasa]].forEach(([n, rec, act]) => {
    const ok = act === null ? '' : (n === 'Ahorro' ? act >= rec : act <= rec) ? '  (dentro de lo recomendado)' : '  (fuera de lo recomendado)';
    fila(n + ' · recomendado ' + D.pct(rec), (act === null ? '–' : D.pct(act)) + ok);
  });

  // ---------- Índice ----------
  titulo('Índice CALA: cómo se calculó');
  ix.pilares.forEach((pl) => {
    espacio(60);
    page.drawText(limpio(pl.nombre), { x: M, y: y - 11, size: 11, font: F.bold, color: C.tinta });
    const pts = pl.puntos === null ? '–' : String(pl.puntos);
    page.drawText(pts, { x: M + ancho - F.serif.widthOfTextAtSize(pts, 15), y: y - 12, size: 15, font: F.serif, color: C.tinta });
    y -= 18; barra((pl.puntos || 0) / 100);
    texto(pl.dato, { size: 10 }); texto(pl.regla, { size: 8.5, color: C.muted }); y -= 6;
  });
  texto('El Índice es el promedio de ' + (ix.contados === 4 ? 'los cuatro pilares.' : 'los pilares que se pudieron medir con los datos cargados.'), { size: 9, color: C.muted });

  // ---------- Mejoras, revisar, banderas ----------
  titulo('Puntos de mejora');
  if (a.mejoras.length) a.mejoras.forEach((m, i) => vineta(m, (i + 1) + '.')); else texto('No aparecen puntos de mejora claros.');
  titulo('Datos a revisar');
  texto('Pueden estar mal cargados o incompletos. Conviene preguntarlos en la charla.', { size: 9, color: C.muted });
  if (a.revisar.length) a.revisar.forEach((r) => vineta(r, '?')); else texto('No encontramos inconsistencias.');
  titulo('Banderas para la sesión');
  a.banderas.forEach((b) => fila(b.t, b.on ? 'SÍ' : 'no'));

  // ---------- Patrimonio, objetivos, deudas ----------
  titulo('Ahorros y fondo de emergencia');
  fila('Ahorros en pesos', D.pesos(Number(d.ahorro_ars) || 0));
  fila('Ahorros en dólares', 'US$ ' + Math.round(Number(d.ahorro_usd) || 0).toLocaleString('es-AR'));
  fila('Total en pesos', D.pesos(c.ahorros));
  fila('Cubren', c.mesesCubiertos === null ? '–' : (Math.floor(c.mesesCubiertos * 10) / 10).toLocaleString('es-AR') + ' meses de gastos');
  fila('Meta de fondo (' + a.mesesMeta + ' meses' + (c.fondoMeses ? '' : ', por defecto') + ')', D.pesos(a.objetivoFondo));
  fila('¿Sus ahorros rinden?', { si: 'Sí', no: 'No, están quietos', no_se: 'No sabe' }[d.ahorro_rinde] || '–');

  titulo('Objetivos');
  if (!a.objetivos.length) texto('No cargó objetivos.');
  a.objetivos.forEach((o) => {
    sub(o.que);
    const det = [o.monto ? (o.moneda === 'USD' ? 'US$ ' : '$ ') + Number(o.monto).toLocaleString('es-AR') : 'sin monto', o.fechaTexto ? 'para ' + o.fechaTexto : 'sin fecha'].join(' · ');
    texto(det, { size: 10, color: C.muted });
    if (o.porMes) texto('Necesita ahorrar ' + D.pesos(o.porMes) + ' por mes durante ' + o.meses + ' meses. ' + (o.alcanza ? 'Hoy le alcanza con su capacidad de ahorro.' : 'Hoy no le alcanza con su capacidad de ahorro.'), { size: 10 });
  });

  const de = d.deudas || {};
  titulo('Deudas');
  fila('Tarjeta de crédito', { pago_total: 'Paga el total', pago_parcial: 'A veces paga el mínimo o una parte', no_uso: 'No usa' }[de.tarjeta] || '–');
  fila('Saldo de tarjeta arrastrado', plata(de.tarjeta_saldo));
  fila('Cuotas de tarjeta por mes', plata(de.cuotas_tarjeta));
  fila('Saldo de préstamos', plata(de.prestamo_saldo));

  titulo('Perfil');
  fila('Edad', d.edad_rango || '–'); fila('Ocupación', d.ocupacion || '–'); fila('Convive', d.convivencia || '–');
  fila('Personas a cargo', d.personas_a_cargo == null ? '–' : String(d.personas_a_cargo));
  fila('Vivienda', { propia: 'Propia', alquilada: 'Alquilada', familiar: 'De un familiar o prestada', otra: 'Otra' }[d.vivienda_tipo] || '–');
  fila('Vehículo', { auto: 'Auto', moto: 'Moto', ambos: 'Auto y moto', no: 'No tiene' }[d.vehiculo] || '–');
  fila('Ingresos', { fijo: 'Fijos', variable: 'Variables', mixto: 'Fijos y variables' }[d.ingreso_tipo] || '–');
  fila('Cómo se siente con su plata', { 1: 'Me angustia', 2: 'Me preocupa', 3: 'Más o menos', 4: 'Bastante bien', 5: 'Tranquilo/a' }[d.sentimiento] || '–');
  fila('Cómo nos conoció', d.como_nos_conociste || '–');
  if (d.preocupacion) { sub('Lo que más le preocupa'); texto(d.preocupacion); }

  // ---------- Detalle ----------
  titulo('Detalle de lo cargado (moneda original)');
  const bloque = (nombreBloque, catalogo, obj) => {
    const grupos = catalogo.map((g) => ({ g: g.g, items: g.items.filter((it) => obj && obj[it.k] && Number(obj[it.k].m) > 0) })).filter((g) => g.items.length);
    sub(nombreBloque);
    if (!grupos.length) { texto('Sin datos.', { size: 10, color: C.muted }); return; }
    grupos.forEach((g) => { texto(g.g, { font: F.bold, size: 9.5, color: C.arcilla, gap: 3 }); g.items.forEach((it) => fila('   ' + it.t, plata(obj[it.k]))); });
  };
  bloque('Ingresos', [{ g: 'Ingresos', items: D.INGRESOS }], d.ingresos);
  bloque('Gastos fijos', D.FIJOS, d.gastos_fijos);
  bloque('Gastos variables', D.VARIABLES, d.gastos_variables);

  return await doc.save();
}
