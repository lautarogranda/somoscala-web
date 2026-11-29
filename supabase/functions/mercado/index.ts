// Datos de mercado para somoscala.lat. Según { accion }:
//  - "actualizar" (pg_cron cada 15 min): guarda la última cotización de cada tipo de dólar del día (para calcular
//    la variación contra el día anterior) y los titulares recientes de los medios (título, fuente, link, hora, la foto
//    que el propio medio publica en su feed y un tema asignado por palabras clave).
//  - "historial": completa los últimos días de cotizaciones desde ArgentinaDatos (para tener variación desde el día 1).
//  - "probar": prueba los feeds de noticias y devuelve cuántos titulares trae cada uno.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const DOLARES = "https://dolarapi.com/v1/dolares";
const HISTORIAL = (casa: string) => `https://api.argentinadatos.com/v1/cotizaciones/dolares/${casa}`;
const CASAS = ["oficial", "blue", "bolsa", "contadoconliqui", "mayorista", "cripto", "tarjeta"];

// Feeds de economía y finanzas (secciones económicas: nada de policiales ni espectáculos)
const FEEDS: { fuente: string; url: string }[] = [
  { fuente: "El Cronista", url: "https://www.cronista.com/arc/outboundfeeds/rss/category/economia-politica/?outputType=xml" },
  { fuente: "El Cronista", url: "https://www.cronista.com/arc/outboundfeeds/rss/category/finanzas-mercados/?outputType=xml" },
  { fuente: "Ámbito", url: "https://www.ambito.com/rss/economia.xml" },
  { fuente: "Ámbito", url: "https://www.ambito.com/rss/finanzas.xml" },
  { fuente: "La Nación", url: "https://www.lanacion.com.ar/arc/outboundfeeds/rss/category/economia/?outputType=xml" },
  { fuente: "Clarín", url: "https://www.clarin.com/rss/economia/" },
  { fuente: "iProfesional", url: "https://www.iprofesional.com/rss/economia" },
];
// Titulares de servicio que se repiten todos los días (la web ya muestra esos datos en vivo)
const RUIDO = /(d[óo]lar (blue )?hoy|minuto a minuto|cotizaci[óo]n (del|de hoy)|bitcoin hoy|precio del btc|ethereum hoy|a cu[áa]nto cotiza|a cu[áa]nto abre|(euro|real|peso chileno|peso uruguayo) hoy|cotizaci[óo]n de la divisa|hor[óo]scopo|quiniela)/i;

const ENTIDADES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'", "&nbsp;": " " };
function limpiar(t: string) {
  return t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&[a-z#0-9]+;/gi, (e) => ENTIDADES[e] ?? e)
    .replace(/\s+/g, " ").trim();
}
// Foto que el medio incluye en el feed (media:content, media:thumbnail, enclosure o la primera <img> del cuerpo)
function imagenDe(it: string) {
  const pats = [
    /<media:content[^>]*url=["']([^"']+)["'][^>]*>/i,
    /<media:thumbnail[^>]*url=["']([^"']+)["']/i,
    /<enclosure[^>]*url=["']([^"']+)["'][^>]*type=["']image/i,
    /<enclosure[^>]*type=["']image[^"']*["'][^>]*url=["']([^"']+)["']/i,
    /<img[^>]*src=["']([^"']+)["']/i,
    /&lt;img[^&]*src=(?:&quot;|["'])([^"&]+)(?:&quot;|["'])/i,
  ];
  for (const p of pats) {
    const m = it.match(p);
    if (m && /^https:\/\//.test(m[1]) && !/\.(mp4|mp3|m3u8)(\?|$)/i.test(m[1])) return m[1].replace(/&amp;/g, "&").slice(0, 990);
  }
  return null;
}
// Tema por palabras clave, en orden: gana el primero que coincide (primero lo que toca el bolsillo)
const TEMAS: [string, RegExp][] = [
  ["ingresos", /(cu[áa]nto (cobr|gana)|salari|sueld|jubila|anses|auh|aguinaldo|paritari|\bbono\b|empleo|desemple|monotribut|ganancias|impuest|\barca\b|\bafip\b|\biva\b|ingresos brutos|indemniz|reforma laboral)/i],
  ["dolar", /(d[óo]lar|cambiari|\bbcra\b|banco central|cepo|devalu|tipo de cambio|\bmep\b|contado con liqui|\bccl\b|bandas)/i],
  ["precios", /(inflaci|\bipc\b|precio|aument|canasta|supermercad|tarifa|alquiler|prepaga|combustible|nafta|\bluz\b|\bgas\b|colectivo|transporte|consumo|cuota|tarjeta|cr[ée]dito|hipotecari|pr[ée]stamo)/i],
  ["mercados", /(acci[óo]n|acciones|\bbonos?\b|merval|riesgo pa[ií]s|plazo fijo|\btasas?\b|\bfci\b|wall street|bolsa|cripto|bitcoin|obligaciones negociables|licitaci)/i],
  ["mundo", /(ee\.? ?uu|estados unidos|\bfed\b|china|brasil|\bfmi\b|trump|mundial|global|europa|petr[óo]leo|aranceles)/i],
  // Política sin impacto directo en el bolsillo: se guarda pero la web no la muestra
  ["politica", /(encuesta|midieron|balotaje|elecci[óo]n|electoral|candidat|peronis|kirchner|macri|kicillof|libertari|piantavotos|\bpaso\b|oposici[óo]n|sesiones extraordinarias|\bmilei\b|karina)/i],
];
function temaDe(t: string) { for (const [k, re] of TEMAS) if (re.test(t)) return k; return "economia"; }
function etiqueta(xml: string, tag: string) { const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i")); return m ? limpiar(m[1]) : ""; }
async function leerFeed(f: { fuente: string; url: string }) {
  const r = await fetch(f.url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; CalaBot/1.0; +https://somoscala.lat)", Accept: "application/rss+xml, application/xml, text/xml" }, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const xml = await r.text();
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  return items.map((it) => {
    let link = etiqueta(it, "link");
    if (!link) { const g = it.match(/<guid[^>]*>([\s\S]*?)<\/guid>/i); link = g ? limpiar(g[1]) : ""; }
    const fecha = etiqueta(it, "pubDate") || etiqueta(it, "dc:date");
    const d = fecha ? new Date(fecha) : null;
    const titulo = etiqueta(it, "title");
    return { fuente: f.fuente, titulo, link, imagen: imagenDe(it), tema: temaDe(titulo), publicado_at: d && !isNaN(d.getTime()) ? d.toISOString() : null };
  }).filter((x) => x.titulo && /^https?:\/\//.test(x.link) && !RUIDO.test(x.titulo));
}
const fechaAR = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });

Deno.serve(async (req: Request) => {
  try {
    const body = await req.json().catch(() => ({}));
    const accion = body?.accion || "actualizar";
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    if (accion === "probar") {
      const res = await Promise.all(FEEDS.map(async (f) => {
        try { const its = await leerFeed(f); return { ...f, ok: true, items: its.length, con_foto: its.filter((x) => x.imagen).length, ejemplo: its[0]?.titulo || null, foto: its[0]?.imagen || null, tema: its[0]?.tema || null, fecha: its[0]?.publicado_at || null }; }
        catch (e) { return { ...f, ok: false, error: String(e) }; }
      }));
      return Response.json(res);
    }

    if (accion === "historial") {
      const desde = fechaAR(new Date(Date.now() - 12 * 86400000));
      const filas: any[] = [];
      for (const casa of CASAS) {
        try {
          const r = await fetch(HISTORIAL(casa), { signal: AbortSignal.timeout(20000) });
          if (!r.ok) continue;
          const arr = await r.json();
          (arr || []).filter((x: any) => x.fecha >= desde).forEach((x: any) => filas.push({ casa, fecha: x.fecha, compra: x.compra, venta: x.venta, actualizado_at: x.fecha + "T20:00:00Z" }));
        } catch (_) { /* sigue con la próxima */ }
      }
      if (filas.length) await sb.from("cotizaciones").upsert(filas, { onConflict: "casa,fecha", ignoreDuplicates: true });
      return Response.json({ ok: true, filas: filas.length });
    }

    // actualizar
    const out: any = { cotizaciones: 0, titulares: 0, feeds: {} };
    try {
      const r = await fetch(DOLARES, { signal: AbortSignal.timeout(12000) });
      if (r.ok) {
        const arr = await r.json();
        const filas = (arr || []).filter((x: any) => x.casa && (x.venta || x.compra)).map((x: any) => {
          const t = x.fechaActualizacion ? new Date(x.fechaActualizacion) : new Date();
          return { casa: x.casa, nombre: x.nombre, compra: x.compra, venta: x.venta, fecha: fechaAR(t), actualizado_at: t.toISOString() };
        });
        if (filas.length) { const { error } = await sb.from("cotizaciones").upsert(filas, { onConflict: "casa,fecha" }); if (!error) out.cotizaciones = filas.length; else out.error_cot = error.message; }
      }
    } catch (e) { out.error_cot = String(e); }

    const activos = body?.feeds ? FEEDS.filter((f) => body.feeds.includes(f.url)) : FEEDS;
    const todos: any[] = [];
    await Promise.all(activos.map(async (f) => {
      try { const its = await leerFeed(f); out.feeds[f.url] = its.length; todos.push(...its.slice(0, 25)); }
      catch (e) { out.feeds[f.url] = String(e); }
    }));
    const vistos = new Set<string>();
    const filasT = todos.filter((t) => { const k = t.link.split("?")[0]; if (vistos.has(k)) return false; vistos.add(k); return true; })
      .map((t) => ({ link: t.link.slice(0, 990), fuente: t.fuente, titulo: t.titulo.slice(0, 390), imagen: t.imagen, tema: t.tema, publicado_at: t.publicado_at || new Date().toISOString() }));
    if (filasT.length) {
      // Actualiza si ya existía (así los titulares viejos también reciben foto y tema)
      const { error } = await sb.from("titulares").upsert(filasT, { onConflict: "link" });
      if (!error) out.titulares = filasT.length; else out.error_tit = error.message;
    }
    await sb.from("titulares").delete().lt("publicado_at", new Date(Date.now() - 4 * 86400000).toISOString());
    return Response.json({ ok: true, ...out });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
});
