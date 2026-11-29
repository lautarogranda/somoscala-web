// Datos de mercado para somoscala.lat. Según { accion }:
//  - "actualizar" (pg_cron cada 15 min): guarda la última cotización de cada tipo de dólar del día (para calcular
//    la variación contra el día anterior) y los titulares recientes de los medios (solo título, fuente, link y hora).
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
const RUIDO = /(d[óo]lar (blue )?hoy|minuto a minuto|cotizaci[óo]n (del|de hoy)|bitcoin hoy|precio del btc|ethereum hoy|a cu[áa]nto cotiza|hor[óo]scopo|quiniela)/i;

const ENTIDADES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'", "&nbsp;": " " };
function limpiar(t: string) {
  return t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&[a-z#0-9]+;/gi, (e) => ENTIDADES[e] ?? e)
    .replace(/\s+/g, " ").trim();
}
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
    return { fuente: f.fuente, titulo: etiqueta(it, "title"), link, publicado_at: d && !isNaN(d.getTime()) ? d.toISOString() : null };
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
        try { const its = await leerFeed(f); return { ...f, ok: true, items: its.length, ejemplo: its[0]?.titulo || null, fecha: its[0]?.publicado_at || null }; }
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
      .map((t) => ({ link: t.link.slice(0, 990), fuente: t.fuente, titulo: t.titulo.slice(0, 390), publicado_at: t.publicado_at || new Date().toISOString() }));
    if (filasT.length) {
      const { error } = await sb.from("titulares").upsert(filasT, { onConflict: "link", ignoreDuplicates: true });
      if (!error) out.titulares = filasT.length; else out.error_tit = error.message;
    }
    await sb.from("titulares").delete().lt("publicado_at", new Date(Date.now() - 4 * 86400000).toISOString());
    return Response.json({ ok: true, ...out });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
});
