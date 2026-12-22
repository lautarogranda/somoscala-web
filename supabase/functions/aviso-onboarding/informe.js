// Informe del diagnóstico inicial en PDF, para el asesor.
// Estructura: 1) Resumen para la charla  2) Diagnóstico  3) Patrimonio, objetivos y perfil  4) Anexo con el detalle.
// Recibe pdf-lib (y opcionalmente fontkit + fuentes de la marca) desde afuera, así funciona igual en Deno y en Node.
export async function generarInforme({ PDFLib, fontkit, fuentes, D, p, d, a, fecha }) {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.create();
  doc.setTitle('Cala · Diagnóstico inicial · ' + ([p?.nombre, p?.apellido].filter(Boolean).join(' ') || ''));
  doc.setAuthor('Cala'); doc.setCreator('somoscala.lat');

  // ---------- Fuentes ----------
  let F;
  if (fontkit && fuentes) {
    doc.registerFontkit(fontkit);
    const emb = (b) => doc.embedFont(b, { subset: true });
    F = { serif: await emb(fuentes.serif), serifB: await emb(fuentes.serifB), sans: await emb(fuentes.sans), sansM: await emb(fuentes.sansM), sansB: await emb(fuentes.sansB) };
  } else {
    const std = (n) => doc.embedFont(n);
    F = { serif: await std(StandardFonts.TimesRoman), serifB: await std(StandardFonts.TimesRomanBold), sans: await std(StandardFonts.Helvetica), sansM: await std(StandardFonts.HelveticaBold), sansB: await std(StandardFonts.HelveticaBold) };
  }
  // Cada fuente solo dibuja los caracteres que tiene: el resto se reemplaza o se quita.
  const sets = new Map();
  const limpio = (t, font) => {
    if (!sets.has(font)) sets.set(font, new Set(font.getCharacterSet()));
    const ok = sets.get(font);
    return String(t ?? '').replace(/−/g, '-').replace(/[✓✔]/g, '').replace(/\s+/g, ' ')
      .split('').filter((ch) => ok.has(ch.codePointAt(0))).join('').replace(/ +([.,;:!?])/g, '$1').replace(/ {2,}/g, ' ').trim();
  };
  const ancho = (t, font, size) => font.widthOfTextAtSize(limpio(t, font), size);

  // ---------- Paleta (marca + gráficos validados) ----------
  const hex = (h) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  const C = {
    tinta: hex('#383F45'), suave: hex('#5E6369'), muted: hex('#8A8576'), arcilla: hex('#B58B73'),
    linea: hex('#D8D1C4'), bruma: hex('#E7E1D5'), papel: hex('#F4F1EA'), blanco: hex('#FBFAF6'),
    fijos: hex('#2C66B5'), variables: hex('#C46E36'), ahorro: hex('#119B7F'),
    good: hex('#0aac23'), warning: hex('#fbb315'), serious: hex('#f18a59'), critical: hex('#dc3c3d'),
  };

  // ---------- Página y flujo ----------
  const W = 595.28, H = 841.89, M = 48, AN = W - 2 * M, PIE = 44;
  const nombre = [p?.nombre, p?.apellido].filter(Boolean).join(' ') || p?.email || 'Sin nombre';
  let page, y, seccion = '', alContinuar = null;

  const rrect = (x, yTop, w, h, r, color, borde) => {
    if (w <= 0 || h <= 0) return;
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    const path = `M ${r} 0 H ${w - r} Q ${w} 0 ${w} ${r} V ${h - r} Q ${w} ${h} ${w - r} ${h} H ${r} Q 0 ${h} 0 ${h - r} V ${r} Q 0 0 ${r} 0 Z`;
    page.drawSvgPath(path, { x, y: yTop, color, ...(borde ? { borderColor: borde, borderWidth: 0.7 } : {}) });
  };
  const txt = (t, x, yBase, font, size, color = C.tinta) => { const s = limpio(t, font); if (s) page.drawText(s, { x, y: yBase, size, font, color }); };
  const txtDer = (t, xDer, yBase, font, size, color = C.tinta) => txt(t, xDer - ancho(t, font, size), yBase, font, size, color);
  const lineas = (t, font, size, w) => {
    const out = []; let l = '';
    limpio(t, font).split(' ').forEach((pal) => {
      const prueba = l ? l + ' ' + pal : pal;
      if (font.widthOfTextAtSize(prueba, size) > w && l) { out.push(l); l = pal; } else l = prueba;
    });
    if (l) out.push(l);
    return out;
  };
  const altoParrafo = (t, font, size, w, lh) => lineas(t, font, size, w).length * lh;

  const nuevaPagina = (titulo, kicker) => {
    page = doc.addPage([W, H]); y = H - M;
    if (titulo) {
      seccion = titulo;
      txt(kicker || '', M, y - 9, F.sansB, 8, C.arcilla);
      txt(titulo, M, y - 36, F.serif, 24, C.tinta);
      y -= 50;
      page.drawLine({ start: { x: M, y }, end: { x: M + AN, y }, thickness: 0.7, color: C.linea });
      y -= 18;
    } else {
      txt(nombre + ' · ' + seccion + ' (continuación)', M, y - 9, F.sans, 8.5, C.muted);
      y -= 26;
      if (alContinuar) alContinuar();
    }
  };
  const necesita = (h) => { if (y - h < PIE + 14) nuevaPagina(); };

  const subtitulo = (t, extra = 0) => { necesita(34 + extra); y -= 6; txt(t, M, y - 13, F.serifB, 14, C.tinta); y -= 24; };
  const parrafo = (t, { font = F.sans, size = 10, color = C.tinta, x = M, w = AN, lh = 14.5 } = {}) => {
    lineas(t, font, size, w).forEach((l) => { necesita(lh); txt(l, x, y - size, font, size, color); y -= lh; });
  };
  const item = (t, marca, { colorMarca = C.arcilla, size = 10, lh = 14.5, x = M, w = AN, gap = 5 } = {}) => {
    const ls = lineas(t, F.sans, size, w - 20);
    necesita(Math.min(ls.length, 3) * lh + 4);
    ls.forEach((l, i) => { necesita(lh); if (i === 0) txt(marca, x, y - size, F.sansB, size, colorMarca); txt(l, x + 20, y - size, F.sans, size, C.tinta); y -= lh; });
    y -= gap;
  };
  // Pares dato/valor en columnas angostas (para que la vista no tenga que cruzar toda la página).
  const kv = (pares, x, w, { size = 9.5, lh = 19 } = {}) => {
    let yy = y;
    pares.forEach(([k, v], i) => {
      txt(k, x, yy - 12, F.sans, size, C.muted);
      txtDer(v, x + w, yy - 12, F.sansM, size, C.tinta);
      if (i < pares.length - 1) page.drawLine({ start: { x, y: yy - lh + 1 }, end: { x: x + w, y: yy - lh + 1 }, thickness: 0.4, color: C.bruma });
      yy -= lh;
    });
    return y - yy;
  };

  // ---------- Datos ----------
  const c = a.calc, ix = a.indice, dl = c.dolar || D.DOLAR_POR_DEFECTO;
  const aPesos = (x) => !x ? 0 : (Number(x.m) || 0) * (x.c === 'USD' ? dl : 1);
  const plata = (x) => x && Number(x.m) ? (x.c === 'USD' ? 'US$ ' : '$ ') + Math.round(Number(x.m)).toLocaleString('es-AR') : '–';
  const pctDe = (v, base) => base > 0 ? Math.round(v / base * 100) + '%' : '–';
  const meses = (m) => m === null || m === undefined ? '–' : m < 1 ? 'menos de 1 mes' : (Math.floor(m * 10) / 10).toLocaleString('es-AR') + (Math.floor(m * 10) / 10 === 1 ? ' mes' : ' meses');
  const colorBanda = ix.banda ? hex(ix.banda.color) : C.muted;
  const alertas = a.banderas.filter((b) => b.on);

  // =====================================================================
  // 1) RESUMEN PARA LA CHARLA
  // =====================================================================
  page = doc.addPage([W, H]); seccion = 'Resumen';
  page.drawRectangle({ x: 0, y: H - 116, width: W, height: 116, color: C.papel });
  txt('cala', M, H - 56, F.serif, 28, C.tinta);
  txt('.', M + ancho('cala', F.serif, 28), H - 56, F.serif, 28, C.arcilla);
  txtDer('INFORME DE DIAGNÓSTICO INICIAL', M + AN, H - 50, F.sansB, 8, C.arcilla);
  txtDer('Completado el ' + fecha, M + AN, H - 63, F.sans, 8.5, C.muted);
  txt(nombre, M, H - 87, F.serif, 21, C.tinta);
  txt([p?.email, p?.telefono].filter(Boolean).join('  ·  '), M, H - 103, F.sans, 9, C.suave);
  y = H - 116 - 22;

  // Índice + pilares
  const yIdx = y;
  txt('ÍNDICE CALA', M, y - 8, F.sansB, 7.5, C.muted);
  if (ix.total !== null) {
    txt(String(ix.total), M - 2, y - 62, F.serif, 58, C.tinta);
    txt('/100', M + ancho(String(ix.total), F.serif, 58) + 2, y - 62, F.serif, 15, C.muted);
    page.drawCircle({ x: M + 4, y: y - 79, size: 4, color: colorBanda });
    txt(ix.banda.nombre, M + 13, y - 82.5, F.sansB, 10, C.tinta);
    // Escala 0-100 con las cuatro bandas y la marca del puntaje
    const sx = M, sw = 190, sy = y - 98;
    [[0, 40, C.critical], [40, 60, C.serious], [60, 80, C.warning], [80, 100, C.good]].forEach(([de, a2, col]) => {
      rrect(sx + de / 100 * sw + (de ? 1 : 0), sy, (a2 - de) / 100 * sw - (de ? 1 : 0) - (a2 < 100 ? 1 : 0), 5, 2, col);
    });
    const mx = sx + ix.total / 100 * sw;
    page.drawSvgPath(`M 0 0 L 4 -6 L -4 -6 Z`, { x: mx, y: sy + 1, color: C.tinta });
    [0, 40, 60, 80, 100].forEach((v) => { const t = String(v); txt(t, sx + v / 100 * sw - (v === 100 ? ancho(t, F.sans, 7) : v ? ancho(t, F.sans, 7) / 2 : 0), sy - 14, F.sans, 7, C.muted); });
  } else {
    txt('Sin datos suficientes', M, y - 40, F.serif, 16, C.muted);
  }
  // pilares a la derecha
  const px = M + 230, pw = AN - 230;
  let py = yIdx;
  txt('LOS CUATRO PILARES', px, py - 8, F.sansB, 7.5, C.muted); py -= 22;
  ix.pilares.forEach((pl) => {
    txt(pl.nombre, px, py - 9, F.sansM, 9.5, C.tinta);
    txtDer(pl.puntos === null ? 'sin datos' : String(pl.puntos), px + pw, py - 10, pl.puntos === null ? F.sans : F.serifB, pl.puntos === null ? 8.5 : 13, pl.puntos === null ? C.muted : C.tinta);
    rrect(px, py - 16, pw, 6, 3, C.bruma);
    if (pl.puntos) rrect(px, py - 16, Math.max(6, pw * pl.puntos / 100), 6, 3, C.fijos);
    py -= 27;
  });
  y = Math.min(yIdx - 122, py) - 6;

  // Tarjetas de números clave
  const tarjetas = [
    ['INGRESOS', D.pesos(c.ingresos), 'por mes'],
    ['GASTOS', D.pesos(c.gastos), c.ingresos ? pctDe(c.gastos, c.ingresos) + ' de sus ingresos' : ''],
    !(c.gastos > 0) ? ['LE QUEDA POR MES', '–', 'faltan cargar los gastos']
      : [c.ahorro >= 0 ? 'LE QUEDA POR MES' : 'DÉFICIT POR MES', D.pesos(Math.abs(c.ahorro)), c.tasa === null ? '' : c.ahorro >= 0 ? D.pct(c.tasa) + ' de sus ingresos' : 'gasta más de lo que gana'],
    ['FONDO DE EMERGENCIA', meses(c.mesesCubiertos), 'cubiertos · meta ' + a.mesesMeta + ' meses'],
  ];
  const tw = (AN - 3 * 10) / 4, th = 56;
  tarjetas.forEach(([k, v, s], i) => {
    const tx = M + i * (tw + 10);
    rrect(tx, y, tw, th, 8, C.blanco, C.linea);
    txt(k, tx + 11, y - 15, F.sansB, 6.8, C.muted);
    let size = 15; while (ancho(v, F.serifB, size) > tw - 22 && size > 10) size -= 0.5;
    txt(v, tx + 11, y - 33, F.serifB, size, C.tinta);
    txt(s, tx + 11, y - 46, F.sans, 7.6, C.suave);
  });
  y -= th + 18;

  // Reparto del ingreso vs 50/30/20
  if (c.ingresos > 0) {
    txt('CÓMO SE REPARTE SU INGRESO', M, y - 8, F.sansB, 7.5, C.muted);
    txtDer('Referencia: regla 50/30/20', M + AN, y - 8, F.sans, 7.5, C.muted);
    y -= 20;
    const base = Math.max(c.ingresos, c.gastos), bx = M + 78, bw = AN - 78, bh = 12;
    const barra = (etq, partes, yy) => {
      txt(etq, M, yy - 10.5, F.sansM, 9, C.tinta);
      let x = bx; const vivas = partes.filter(([v]) => v > 0);
      vivas.forEach(([v, col], i) => { const w = bw * v / base; rrect(x, yy, Math.max(0, w - (i < vivas.length - 1 ? 2 : 0)), bh, 3, col); x += w; });
    };
    barra('Hoy', [[c.fijos, C.fijos], [c.variables, C.variables], [Math.max(0, c.ahorro), C.ahorro]], y);
    if (c.ahorro < 0) { // marca donde termina el ingreso
      const ix2 = bx + bw * c.ingresos / base;
      page.drawLine({ start: { x: ix2, y: y + 4 }, end: { x: ix2, y: y - bh - 4 }, thickness: 1.2, color: C.tinta });
      txt('ingreso', ix2 + 3, y + 3, F.sans, 7, C.tinta);
    }
    y -= bh + 6;
    const ref = c.ingresos / base;
    barra('Referencia', [[c.ingresos * 0.5, C.fijos], [c.ingresos * 0.3, C.variables], [c.ingresos * 0.2, C.ahorro]], y);
    y -= bh + 12;
    // leyenda con valores (texto en tinta; el color lo lleva la muestra)
    const ley = [['Gastos fijos', c.fijos / c.ingresos, '50%', C.fijos], ['Gastos variables', c.variables / c.ingresos, '30%', C.variables], ['Ahorro', c.tasa, '20%', C.ahorro]];
    const lw = bw / 3;
    ley.forEach(([n, v, rec, col], i) => {
      const lx = bx + i * lw;
      rrect(lx, y - 1, 9, 9, 2, col);
      txt(n, lx + 14, y - 8.5, F.sansM, 8.5, C.tinta);
      txt('hoy ' + D.pct(v) + '  ·  ' + (i === 2 ? 'mínimo ' : 'tope ') + rec, lx + 14, y - 20, F.sans, 7.8, C.suave);
    });
    y -= 30;
    void ref;
  }

  // Para la charla
  const cajaTop = y;
  const ix0 = M + 16, iw = AN - 32;
  y -= 14;
  txt('Para la charla', ix0, y - 14, F.serif, 17, C.tinta); y -= 26;
  const mini = (t) => { necesita(22); txt(t, ix0, y - 8, F.sansB, 7.5, C.arcilla); y -= 14; };
  if (a.mejoras.length) {
    mini('TEMAS A TRATAR');
    a.mejoras.slice(0, 3).forEach((m, i) => item(m, (i + 1) + '.', { x: ix0, w: iw, size: 9.3, lh: 12.8, gap: 3 }));
    if (a.mejoras.length > 3) { txt('+ ' + (a.mejoras.length - 3) + ' puntos más en Diagnóstico', ix0 + 20, y - 7, F.sans, 8, C.muted); y -= 13; }
    y -= 3;
  }
  if (a.revisar.length) {
    mini('PREGUNTAS PARA HACERLE (DATOS A REVISAR)');
    a.revisar.slice(0, 3).forEach((r) => item(r, '?', { x: ix0, w: iw, size: 9.3, lh: 12.8, gap: 3 }));
    if (a.revisar.length > 3) { txt('+ ' + (a.revisar.length - 3) + ' más en Diagnóstico', ix0 + 20, y - 7, F.sans, 8, C.muted); y -= 13; }
    y -= 3;
  }
  if (alertas.length) {
    mini('ALERTAS');
    let cx = ix0, cy = y;
    alertas.forEach((b) => {
      const w = ancho(b.t, F.sansM, 8.2) + 26;
      if (cx + w > ix0 + iw) { cx = ix0; cy -= 22; }
      rrect(cx, cy, w, 17, 8.5, C.papel, C.linea);
      page.drawCircle({ x: cx + 10, y: cy - 8.5, size: 3, color: b.grave ? C.critical : C.serious });
      txt(b.t, cx + 18, cy - 11.5, F.sansM, 8.2, C.tinta);
      cx += w + 6;
    });
    y = cy - 25;
  }
  if (d.preocupacion) {
    mini('LO QUE MÁS LE PREOCUPA, EN SUS PALABRAS');
    let ls = lineas('“' + String(d.preocupacion).trim() + '”', F.serif, 11, iw - 14);
    if (ls.length > 3) { ls = ls.slice(0, 3); ls[2] = ls[2].replace(/[\s,.;:]*\S*$/, '') + '…”'; }
    page.drawLine({ start: { x: ix0 + 1, y: y + 1 }, end: { x: ix0 + 1, y: y - ls.length * 15 + 2 }, thickness: 2, color: C.arcilla });
    ls.forEach((l) => { txt(l, ix0 + 12, y - 11, F.serif, 11, C.tinta); y -= 15; });
    y -= 6;
  }
  // marco de la caja, si quedó en la misma página
  if (doc.getPageCount() === 1) {
    const h = cajaTop - y + 4;
    page.drawRectangle({ x: M, y: cajaTop - h, width: AN, height: h, borderColor: C.linea, borderWidth: 0.7 });
  }

  // =====================================================================
  // 2) DIAGNÓSTICO
  // =====================================================================
  nuevaPagina('Diagnóstico', 'ÍNDICE CALA, PUNTOS DE MEJORA Y DATOS A REVISAR');
  subtitulo('Lectura general');
  parrafo(a.conclusion);

  subtitulo('Índice CALA, pilar por pilar', 60);
  {
    const gw = (AN - 24) / 2;
    const alto = (pl) => 38 + altoParrafo(pl.dato3 || pl.dato, F.sans, 9.3, gw, 12.5) + altoParrafo(pl.regla3 || pl.regla, F.sans, 8, gw, 10.5);
    for (let i = 0; i < ix.pilares.length; i += 2) {
      const fila = ix.pilares.slice(i, i + 2), h = Math.max(...fila.map(alto));
      necesita(h);
      const y0 = y;
      fila.forEach((pl, j) => {
        const x = M + j * (gw + 24); y = y0;
        txt(pl.nombre, x, y - 10, F.sansB, 10, C.tinta);
        txtDer(pl.puntos === null ? 'sin datos' : pl.puntos + ' / 100', x + gw, y - 10, F.sansM, 9.5, pl.puntos === null ? C.muted : C.tinta);
        y -= 17;
        rrect(x, y, gw, 6, 3, C.bruma);
        if (pl.puntos) rrect(x, y, Math.max(6, gw * pl.puntos / 100), 6, 3, C.fijos);
        y -= 14;
        parrafo(pl.dato3 || pl.dato, { x, w: gw, size: 9.3, lh: 12.5 });
        parrafo(pl.regla3 || pl.regla, { x, w: gw, size: 8, color: C.muted, lh: 10.5 });
      });
      y = y0 - h - 6;
    }
  }
  parrafo(ix.contados === 4 ? 'El Índice es el promedio de los cuatro pilares.' : 'El Índice es el promedio de los pilares que se pudieron medir (' + ix.contados + ' de 4).', { size: 8.5, color: C.muted });

  subtitulo('Puntos de mejora', 30);
  if (a.mejoras.length) a.mejoras.forEach((m, i) => item(m, (i + 1) + '.', { size: 9.6, lh: 13.6, gap: 4 })); else parrafo('No aparecen puntos de mejora claros.');

  subtitulo('Datos a revisar y preguntas', 30);
  if (a.revisar.length) {
    parrafo('Datos que pueden estar mal cargados o incompletos, y preguntas para la charla.', { size: 8.5, color: C.muted }); y -= 4;
    a.revisar.forEach((r) => item(r, '?', { size: 9.6, lh: 13.6, gap: 4 }));
  } else parrafo('No encontramos inconsistencias en lo cargado.');

  // =====================================================================
  // 3) PATRIMONIO, OBJETIVOS Y PERFIL
  // =====================================================================
  nuevaPagina('Patrimonio, objetivos y perfil', 'AHORROS, FONDO DE EMERGENCIA, OBJETIVOS, DEUDAS Y PERFIL');

  subtitulo('Fondo de emergencia');
  {
    const meta = a.objetivoFondo, tiene = c.ahorros, falta = Math.max(0, meta - tiene);
    const frac = meta > 0 ? Math.min(1, tiene / meta) : 0;
    txt(D.pesos(tiene), M, y - 18, F.serifB, 20, C.tinta);
    txt('ahorrados · cubren ' + meses(c.mesesCubiertos) + ' de gastos', M + ancho(D.pesos(tiene), F.serifB, 20) + 8, y - 17, F.sans, 9.5, C.suave);
    y -= 32;
    rrect(M, y, AN, 10, 5, C.bruma);
    if (frac > 0) rrect(M, y, Math.max(10, AN * frac), 10, 5, C.ahorro);
    y -= 16;
    txt('0', M, y - 8, F.sans, 7.5, C.muted);
    txtDer('Meta: ' + a.mesesMeta + ' meses de gastos = ' + D.pesos(meta) + (c.fondoMeses ? '' : ' (meta por defecto)'), M + AN, y - 8, F.sans, 7.5, C.muted);
    y -= 20;
    parrafo(meta <= 0 ? 'Sin gastos cargados: no se puede calcular la meta.' : falta > 0
      ? 'Le faltan ' + D.pesos(falta) + (c.ahorro > 0 ? ': con lo que le queda hoy por mes, lo completa en ' + (Math.ceil(falta / c.ahorro) === 1 ? 'un mes.' : 'unos ' + Math.ceil(falta / c.ahorro) + ' meses.') : '. Hoy no le queda margen mensual para completarlo.')
      : 'Ya tiene cubierta la meta del fondo de emergencia.', { size: 9.5 });
    y -= 6;
    necesita(60);
    const h = kv([['En pesos', D.pesos(Number(d.ahorro_ars) || 0)], ['En dólares', 'US$ ' + Math.round(Number(d.ahorro_usd) || 0).toLocaleString('es-AR')]], M, AN / 2 - 14);
    kv([['Total en pesos', D.pesos(c.ahorros)], ['¿Sus ahorros rinden?', { si: 'Sí', no: 'No, están quietos', no_se: 'No sabe' }[d.ahorro_rinde] || '–']], M + AN / 2 + 14, AN / 2 - 14);
    y -= h + 6;
  }

  subtitulo('Objetivos', 60);
  {
    const objs = a.objetivos;
    if (!objs.length) parrafo('No cargó objetivos.');
    else {
      // Plan en secuencia: mismo cálculo que el gráfico de Mi Cala (orden por fecha, cada objetivo descuenta su plata del siguiente)
      const ordenados = D.objetivosOrdenados ? D.objetivosOrdenados(d) : [];
      const plan = ordenados.length && D.planObjetivos ? D.planObjetivos(ordenados, { ahorroMensual: c.ahorro, ahorros: c.ahorros, dolar: dl }, 1) : null;
      const MES = D.MESES || ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
      const mesTxt = (n) => { const f = new Date(); f.setDate(1); f.setMonth(f.getMonth() + n); return MES[f.getMonth()] + ' ' + f.getFullYear(); };
      const filas = [];
      if (plan) plan.metas.forEach((g, k) => {
        const hi = plan.hitos[k], o = g.o;
        let cumple = 'más de 10 años', estado = null;
        if (hi) {
          cumple = mesTxt(hi.mes);
          if (g.plazo != null && g.plazo > 0) estado = hi.mes <= g.plazo ? 'a tiempo' : '+' + (hi.mes - g.plazo) + (hi.mes - g.plazo === 1 ? ' mes' : ' meses');
        }
        filas.push({ que: o.que, monto: (o.moneda === 'USD' ? 'US$ ' : '$ ') + Number(o.monto).toLocaleString('es-AR'), para: D.fechaTexto(o.fecha) || 'sin fecha', cumple, estado, tarde: !!(estado && estado !== 'a tiempo') || !hi });
      });
      objs.filter((o) => !o.monto).forEach((o) => filas.push({ que: o.que, monto: 'sin monto', para: o.fechaTexto || 'sin fecha', cumple: '–', estado: null }));
      const col = [M, M + 200, M + 290, M + 390, M + AN];
      const cab = () => {
        necesita(22);
        [['Objetivo', 0, 'l'], ['Monto', 1, 'r'], ['Su fecha', 2, 'r'], ['Lo cumple', 3, 'r']].forEach(([t, i, al]) => {
          if (al === 'l') txt(t, col[i], y - 9, F.sansB, 7.8, C.muted); else txtDer(t, col[i + 1] - 6, y - 9, F.sansB, 7.8, C.muted);
        });
        y -= 15; page.drawLine({ start: { x: M, y }, end: { x: M + AN, y }, thickness: 0.7, color: C.linea }); y -= 2;
      };
      cab();
      filas.forEach((f, k) => {
        necesita(22);
        txt((plan && k < plan.metas.length && plan.metas.length > 1 ? (k + 1) + '. ' : '') + (lineas(f.que, F.sansM, 9.5, 185)[0] || ''), col[0], y - 13, F.sansM, 9.5, C.tinta);
        txtDer(f.monto, col[2] - 6, y - 13, F.sans, 9.5, f.monto === 'sin monto' ? C.muted : C.tinta);
        txtDer(f.para, col[3] - 6, y - 13, F.sans, 9.5, f.para === 'sin fecha' ? C.muted : C.tinta);
        const est = f.estado ? '  ' + f.estado : '';
        txtDer(f.cumple + est, col[4] - 6, y - 13, F.sansM, 9.5, f.tarde ? C.critical : f.estado ? C.ahorro : C.tinta);
        y -= 20; page.drawLine({ start: { x: M, y }, end: { x: M + AN, y }, thickness: 0.4, color: C.bruma });
      });
      y -= 6;
      if (plan) parrafo('Plan en secuencia: los objetivos se cumplen en orden de fecha y cada uno usa su plata antes del siguiente. Supone que ahorra lo que le queda por mes (' + D.pesos(Math.max(0, c.ahorro)) + ', unos US$ ' + Math.round(Math.max(0, plan.mensual)).toLocaleString('es-AR') + ') y que lo ahorrado rinde ' + (D.PLAN.TASA_ANUAL * 100).toLocaleString('es-AR') + '% anual en dólares mientras espera (como un plazo fijo en dólares). Es el mismo cálculo que ve en Mi Cala y el que usa el pilar de objetivos del Índice.', { size: 8.5, color: C.muted });
    }
  }

  // Deudas y perfil, en dos columnas
  {
    const de = d.deudas || {};
    const deudas = [
      ['Tarjeta de crédito', { pago_total: 'Paga el total', pago_parcial: 'Paga una parte', no_uso: 'No usa' }[de.tarjeta] || '–'],
      ['Saldo de tarjeta', plata(de.tarjeta_saldo)],
      ['Cuotas de tarjeta / mes', plata(de.cuotas_tarjeta)],
      ['Saldo de préstamos', plata(de.prestamo_saldo)],
    ];
    const perfil = [
      ['Edad', d.edad_rango || '–'], ['Ocupación', d.ocupacion || '–'], ['Convive', d.convivencia || '–'],
      ['Personas a cargo', d.personas_a_cargo == null ? '–' : String(d.personas_a_cargo)],
      ['Vivienda', { propia: 'Propia', alquilada: 'Alquilada', familiar: 'De un familiar', otra: 'Otra' }[d.vivienda_tipo] || '–'],
      ['Vehículo', { auto: 'Auto', moto: 'Moto', ambos: 'Auto y moto', no: 'No tiene' }[d.vehiculo] || '–'],
      ['Ingresos', { fijo: 'Fijos', variable: 'Variables', mixto: 'Fijos y variables' }[d.ingreso_tipo] || '–'],
      ['Cómo se siente', { 1: 'Le angustia', 2: 'Le preocupa', 3: 'Más o menos', 4: 'Bastante bien', 5: 'Tranquilo/a' }[d.sentimiento] || '–'],
      ['Cómo nos conoció', d.como_nos_conociste || '–'],
    ];
    const cw = AN / 2 - 14;
    necesita(24 + 19 * perfil.length + 20);
    y -= 10;
    txt('Deudas', M, y - 13, F.serifB, 14, C.tinta);
    txt('Perfil', M + AN / 2 + 14, y - 13, F.serifB, 14, C.tinta);
    y -= 24;
    const h1 = kv(deudas, M, cw), h2 = kv(perfil, M + AN / 2 + 14, cw);
    y -= Math.max(h1, h2) + 6;
  }

  // =====================================================================
  // 4) ANEXO: DETALLE DE LO CARGADO
  // =====================================================================
  nuevaPagina('Anexo: detalle de lo cargado', 'INGRESOS Y GASTOS, ORDENADOS DE MAYOR A MENOR');
  parrafo('Montos mensuales en su moneda original y convertidos a pesos con un dólar de $ ' + Math.round(dl).toLocaleString('es-AR') + '. El porcentaje es sobre el ingreso total.', { size: 8.5, color: C.muted });
  y -= 6;
  const cols = { orig: M + 330, pesos: M + 425, pct: M + AN };
  const cabTabla = () => {
    txt('Concepto', M, y - 9, F.sansB, 7.8, C.muted);
    txtDer('Moneda original', cols.orig, y - 9, F.sansB, 7.8, C.muted);
    txtDer('En pesos', cols.pesos, y - 9, F.sansB, 7.8, C.muted);
    txtDer('% ingreso', cols.pct, y - 9, F.sansB, 7.8, C.muted);
    y -= 14; page.drawLine({ start: { x: M, y }, end: { x: M + AN, y }, thickness: 0.7, color: C.linea }); y -= 2;
  };
  const bloque = (titulo, grupos, totalEtq) => {
    // grupos: [{ g, items: [{ t, x }] }]
    const conV = grupos.map((g) => {
      const items = g.items.map((it) => ({ t: it.t, x: it.x, v: aPesos(it.x) })).filter((it) => it.v > 0).sort((p1, p2) => p2.v - p1.v);
      return { g: g.g, items, v: items.reduce((s, it) => s + it.v, 0) };
    }).filter((g) => g.items.length).sort((g1, g2) => g2.v - g1.v);
    subtitulo(titulo, 60);
    if (!conV.length) { parrafo('Sin datos.', { size: 9, color: C.muted }); return; }
    alContinuar = cabTabla; cabTabla();
    let total = 0;
    conV.forEach((g) => {
      necesita(18 + 16 * Math.min(2, g.items.length));
      if (conV.length > 1) {
        page.drawRectangle({ x: M, y: y - 16, width: AN, height: 16, color: C.papel });
        txt(g.g, M + 6, y - 11.5, F.sansB, 8.6, C.tinta);
        txtDer(D.pesos(g.v), cols.pesos, y - 11.5, F.sansB, 8.6, C.tinta);
        txtDer(pctDe(g.v, c.ingresos), cols.pct, y - 11.5, F.sansB, 8.6, C.tinta);
        y -= 17;
      }
      g.items.forEach((it) => {
        necesita(14);
        const sx = conV.length > 1 ? 14 : 6;
        txt(it.t, M + sx, y - 10.5, F.sans, 9, C.tinta);
        txtDer(plata(it.x), cols.orig, y - 10.5, F.sans, 9, C.suave);
        txtDer(D.pesos(it.v), cols.pesos, y - 10.5, F.sans, 9, C.tinta);
        txtDer(pctDe(it.v, c.ingresos), cols.pct, y - 10.5, F.sans, 9, C.suave);
        y -= 14.5;
      });
      total += g.v;
    });
    necesita(20);
    page.drawLine({ start: { x: M, y: y - 1 }, end: { x: M + AN, y: y - 1 }, thickness: 0.7, color: C.tinta });
    txt(totalEtq, M, y - 14, F.sansB, 9.5, C.tinta);
    txtDer(D.pesos(total), cols.pesos, y - 14, F.sansB, 9.5, C.tinta);
    txtDer(pctDe(total, c.ingresos), cols.pct, y - 14, F.sansB, 9.5, C.tinta);
    y -= 26;
    alContinuar = null;
  };
  const conCat = (catalogo, obj) => catalogo.map((g) => ({ g: g.g, items: g.items.map((it) => ({ t: it.t, x: (obj || {})[it.k] })) }));
  bloque('Ingresos', [{ g: 'Ingresos', items: D.INGRESOS.map((it) => ({ t: it.t, x: (d.ingresos || {})[it.k] })) }], 'Total ingresos');
  const fijos = conCat(D.FIJOS, d.gastos_fijos);
  if (aPesos((d.deudas || {}).cuotas_tarjeta) > 0) fijos.push({ g: 'Deudas', items: [{ t: 'Cuotas de tarjeta', x: d.deudas.cuotas_tarjeta }] });
  bloque('Gastos fijos', fijos, 'Total gastos fijos');
  bloque('Gastos variables', conCat(D.VARIABLES, d.gastos_variables), 'Total gastos variables');

  // ---------- Pie en todas las páginas ----------
  const paginas = doc.getPages(), N = paginas.length;
  paginas.forEach((pg, i) => {
    page = pg;
    page.drawLine({ start: { x: M, y: 34 }, end: { x: M + AN, y: 34 }, thickness: 0.5, color: C.linea });
    txt('cala.  ·  Diagnóstico inicial de ' + nombre, M, 22, F.sans, 7.5, C.muted);
    txtDer('Confidencial  ·  página ' + (i + 1) + ' de ' + N, M + AN, 22, F.sans, 7.5, C.muted);
  });

  return await doc.save();
}
