// Avisos cuando alguien termina su diagnóstico inicial.
// Lo dispara un trigger de la base (diagnosticos.estado -> 'completo').
// 1) Mail a Cala con un resumen y el informe completo en PDF adjunto.
// 2) Mail al usuario con su Índice CALA y cómo se calculó (activable con ENVIAR_AL_USUARIO).
// El cálculo usa el MISMO archivo que la web (cala-diagnostico.js), importado por commit.
// Secrets: RESEND_API_KEY, AVISO_EMAIL (uno o varios, separados por coma), AVISO_FROM (opcional).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import "./shim.ts";
// Mismo archivo que usa la web, fijado a un commit para que no cambie solo:
import "https://cdn.jsdelivr.net/gh/lautarogranda/somoscala-web@78daa49b4f1a00faa2c5b526eb5fb9efbb606884/public/assets/cala-diagnostico.js";
import { createClient } from "npm:@supabase/supabase-js@2";
import * as PDFLib from "npm:pdf-lib@1.17.1";
import fontkit from "npm:@pdf-lib/fontkit@1.1.1";
import { generarInforme } from "./informe.js";

const ENVIAR_AL_USUARIO = true; // mail al usuario con su Índice CALA (aprobado por Cala el 27/11/2026)
const WEB = "https://somoscala.lat";
const WHATSAPP = "5491171722509";
const D = (globalThis as any).calaDiag;
// Fuentes de la marca para el PDF (mismo commit que el script). Si fallan, el informe usa fuentes estándar.
const REPO = "https://cdn.jsdelivr.net/gh/lautarogranda/somoscala-web@78daa49b4f1a00faa2c5b526eb5fb9efbb606884/public/assets/fonts/pdf/";
let fuentesCache: any = null;
async function fuentes() {
  if (fuentesCache) return fuentesCache;
  try {
    const bajar = async (n: string) => { const r = await fetch(REPO + n + ".ttf"); if (!r.ok) throw new Error(n); return new Uint8Array(await r.arrayBuffer()); };
    const [serif, serifB, sans, sansM, sansB] = await Promise.all(["fraunces-400", "fraunces-600", "jakarta-400", "jakarta-600", "jakarta-700"].map(bajar));
    fuentesCache = { serif, serifB, sans, sansM, sansB };
  } catch (_) { fuentesCache = null; }
  return fuentesCache;
}

const esc = (t: unknown) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const h2 = (t: string) => `<h2 style="font-family:Georgia,serif;font-weight:normal;font-size:20px;margin:24px 0 8px">${t}</h2>`;
const lista = (xs: string[], vacio: string) => xs.length ? "<ul style='margin:0;padding-left:18px'>" + xs.map((x) => `<li style="margin-bottom:6px">${esc(x)}</li>`).join("") + "</ul>" : `<p style="margin:0">${vacio}</p>`;
const marco = (contenido: string) => `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:28px 22px;background:#F4F1EA;color:#383F45;line-height:1.55">${contenido}<p style="font-size:12px;color:#8A8576;margin:28px 0 0">Cala · Tu plata, con calma.</p></div>`;
const boton = (href: string, txt: string) => `<a href="${href}" style="display:inline-block;background:#383F45;color:#F4F1EA;text-decoration:none;padding:12px 22px;border-radius:100px;font-weight:bold">${txt}</a>`;

function pilaresHtml(ix: any) {
  return ix.pilares.map((p: any) => `<div style="padding:12px 0;border-top:1px solid #D8D1C4">
    <table style="width:100%;border-collapse:collapse"><tr><td style="font-weight:bold">${esc(p.nombre)}</td><td style="text-align:right;font-family:Georgia,serif;font-size:20px">${p.puntos ?? "–"}</td></tr></table>
    <div style="height:8px;background:#E7E1D5;border-radius:4px;margin:6px 0"><div style="height:8px;width:${p.puntos || 0}%;background:#2C66B5;border-radius:4px"></div></div>
    <div style="font-size:14px">${esc(p.dato)}</div><div style="font-size:12.5px;color:#8A8576">${esc(p.regla)}</div></div>`).join("");
}

function mailAsesor(p: any, d: any, a: any) {
  const c = a.calc, ix = a.indice;
  const nombre = [p?.nombre, p?.apellido].filter(Boolean).join(" ") || p?.email || "Sin nombre";
  const tel = String(p?.telefono || "").replace(/\D/g, "");
  const wa = tel ? "https://wa.me/" + (tel.startsWith("54") ? tel : "549" + tel.replace(/^0/, "")) : "";
  const fila = (k: string, v: string) => `<tr><td style="padding:5px 0;color:#6b665a">${k}</td><td style="padding:5px 0;text-align:right;font-weight:600">${v}</td></tr>`;
  const revisar = a.revisar.slice(0, 3);
  return marco(`
  <p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#B58B73;margin:0">Nuevo diagnóstico</p>
  <h1 style="font-family:Georgia,serif;font-weight:normal;font-size:28px;margin:6px 0 4px">${esc(nombre)}</h1>
  <p style="margin:0 0 16px;color:#6b665a">${esc(p?.email || "")}${p?.telefono ? " · " + esc(p.telefono) : ""}</p>
  <div style="border:1px solid #D8D1C4;border-radius:14px;padding:16px;background:#FBFAF6">
    ${ix.total !== null ? `<p style="margin:0 0 6px;font-weight:bold"><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${ix.banda.color};vertical-align:middle;margin-right:8px"></span>Índice CALA ${ix.total}/100 · ${esc(ix.banda.nombre)}</p>` : ""}
    <p style="margin:0;font-size:14px;color:#6b665a">Semáforo: ${esc(a.lectura)}</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;margin-top:10px">
      ${fila("Ingresos", D.pesos(c.ingresos))}${fila("Gastos fijos", D.pesos(c.fijos))}${fila("Gastos variables", D.pesos(c.variables))}
      ${fila("Capacidad de ahorro", D.pesos(c.ahorro) + " (" + D.pct(c.tasa) + ")")}
      ${fila("Ahorros", D.pesos(c.ahorros) + (c.mesesCubiertos !== null ? " · cubren " + String(Math.floor(c.mesesCubiertos * 10) / 10).replace(".", ",") + " meses" : ""))}
    </table>
  </div>
  ${h2("Conclusión")}<p style="margin:0">${esc(a.conclusion)}</p>
  ${h2("Principales puntos de mejora")}${lista(a.mejoras.slice(0, 3), "No aparecen puntos de mejora claros.")}
  ${a.revisar.length ? h2("Datos a revisar (" + a.revisar.length + ")") + lista(revisar, "") + (a.revisar.length > 3 ? `<p style="margin:6px 0 0;font-size:13px;color:#8A8576">Y ${a.revisar.length - 3} más en el informe.</p>` : "") : ""}
  <p style="margin:22px 0 0;font-size:14px">📎 El informe completo (Índice CALA paso a paso, números, todos los puntos de mejora, objetivos, deudas, perfil y detalle de gastos) va adjunto en PDF.</p>
  <p style="margin:20px 0 0">${boton(WEB + "/panel/?id=" + p?.id, "Ver ficha completa")}
    ${wa ? `<a href="${wa}" style="display:inline-block;margin-left:10px;color:#383F45;font-weight:bold">Escribirle por WhatsApp</a>` : ""}</p>`);
}

function mailUsuario(p: any, ix: any) {
  const nombre = p?.nombre ? ", " + esc(p.nombre) : "";
  const wa = "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent("¡Hola Cala! Completé mi diagnóstico y quiero reservar mi charla.");
  return marco(`
  <p style="font-family:Georgia,serif;font-size:30px;margin:0 0 20px">cala<span style="color:#B58B73">.</span></p>
  <h1 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;margin:0 0 10px">Gracias${nombre}. Este es tu Índice CALA.</h1>
  <p style="margin:0 0 18px">Es un número de 0 a 100 que resume tu salud financiera a partir de cuatro pilares. Lo calculamos con lo que cargaste en tu diagnóstico.</p>
  <div style="border:1px solid #D8D1C4;border-radius:14px;padding:18px;background:#FBFAF6">
    <p style="font-family:Georgia,serif;font-size:56px;line-height:1;margin:0">${ix.total}<span style="font-size:20px;color:#8A8576"> /100</span></p>
    <p style="margin:8px 0 0;font-weight:bold"><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${ix.banda.color};vertical-align:middle;margin-right:8px"></span>${esc(ix.banda.nombre)}</p>
    <p style="margin:4px 0 0;font-size:12.5px;color:#8A8576">80 a 100: excelente · 60 a 79: buena · 40 a 59: requiere ajustes · menos de 40: crítica</p>
  </div>
  ${h2("Cómo llegamos a tu número")}
  ${pilaresHtml(ix)}
  <p style="font-size:13px;color:#8A8576;margin:12px 0 0">Tu Índice es el promedio de ${ix.contados === 4 ? "los cuatro pilares" : "los pilares que pudimos medir con tus datos"}. Es una referencia educativa sobre tu orden financiero, no una recomendación de inversión.</p>
  ${h2("¿Y ahora?")}
  <p style="margin:0 0 18px">En una charla gratuita repasamos juntos tu diagnóstico y armamos un plan para mejorar tu Índice mes a mes.</p>
  <p style="margin:0">${boton(wa, "Reservar mi charla")} <a href="${WEB}/mi-cala/" style="display:inline-block;margin-left:10px;color:#383F45;font-weight:bold">Ver Mi Cala</a></p>`);
}

function base64(u8: Uint8Array) {
  let s = "";
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s);
}

async function enviar(key: string, from: string, to: string[], subject: string, html: string, adjuntos?: { filename: string; content: string }[]) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html, reply_to: "hola@somoscala.lat", ...(adjuntos ? { attachments: adjuntos } : {}) }),
  });
  return r.ok ? null : await r.text();
}

Deno.serve(async (req: Request) => {
  try {
    const { user_id } = await req.json();
    if (!user_id) return Response.json({ error: "falta user_id" }, { status: 400 });
    const key = Deno.env.get("RESEND_API_KEY"), para = Deno.env.get("AVISO_EMAIL");
    if (!key || !para) return Response.json({ omitido: "faltan RESEND_API_KEY o AVISO_EMAIL" });
    const from = Deno.env.get("AVISO_FROM") || "Cala <hola@somoscala.lat>";

    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: d } = await sb.from("diagnosticos").select("*").eq("user_id", user_id).maybeSingle();
    if (!d || d.estado !== "completo" || d.aviso_enviado_at) return Response.json({ omitido: "no corresponde" });
    const { data: p } = await sb.from("perfiles").select("*").eq("id", user_id).maybeSingle();

    const a = D.analizar(d);
    const nombre = [p?.nombre, p?.apellido].filter(Boolean).join(" ") || p?.email || "Nuevo cliente";
    const ix = a.indice;
    const asunto = `Nuevo diagnóstico: ${nombre}` + (ix.total !== null ? ` · Índice ${ix.total}` : "");
    const fecha = new Date(d.completado_at || Date.now()).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" });
    const fts = await fuentes();
    const pdf = await generarInforme({ PDFLib, fontkit: fts ? fontkit : undefined, fuentes: fts, D, p, d, a, fecha });
    const archivo = ("Cala - Diagnostico - " + nombre).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w .-]/g, "") + ".pdf";
    const err = await enviar(key, from, para.split(",").map((x) => x.trim()).filter(Boolean), asunto, mailAsesor(p, d, a), [{ filename: archivo, content: base64(pdf) }]);
    if (err) return Response.json({ error: "resend", detalle: err }, { status: 502 });

    let usuario = "desactivado";
    if (ENVIAR_AL_USUARIO && p?.email && ix.total !== null) {
      const e2 = await enviar(key, from, [p.email], `Tu Índice CALA: ${ix.total}/100`, mailUsuario(p, ix));
      usuario = e2 ? "error: " + e2 : "enviado";
    }
    await sb.from("diagnosticos").update({ aviso_enviado_at: new Date().toISOString() }).eq("user_id", user_id);
    return Response.json({ ok: true, usuario, fuentes: fts ? "marca" : "estandar" });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
});
