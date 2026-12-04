// Avisos cuando alguien termina su diagnóstico inicial.
// Lo dispara un trigger de la base (diagnosticos.estado -> 'completo').
// 1) Mail a Cala con un resumen y el informe completo en PDF adjunto.
// 2) Mail al usuario con su Índice CALA y cómo se calculó (activable con ENVIAR_AL_USUARIO).
// 3) { accion: "actualizaciones" } (pg_cron cada 5 min): si alguien editó su diagnóstico después del aviso y hace
//    10 minutos que no toca nada, manda a Cala un mail de actualización con qué cambió y el PDF nuevo.
// El cálculo usa el MISMO archivo que la web (cala-diagnostico.js), importado por commit.
// Secrets: RESEND_API_KEY, AVISO_EMAIL (uno o varios, separados por coma), AVISO_FROM (opcional).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import "./shim.ts";
// Mismo archivo que usa la web, fijado a un commit para que no cambie solo:
import "https://cdn.jsdelivr.net/gh/lautarogranda/somoscala-web@bcb76dc22e41e004c02a3d6fceae3288eebc0e50/public/assets/cala-diagnostico.js";
import "https://cdn.jsdelivr.net/gh/lautarogranda/somoscala-web@bcb76dc22e41e004c02a3d6fceae3288eebc0e50/public/assets/cala-evolucion.js";
import { createClient } from "npm:@supabase/supabase-js@2";
import * as PDFLib from "npm:pdf-lib@1.17.1";
import fontkit from "npm:@pdf-lib/fontkit@1.1.1";
// El informe se importa del repo por commit (así se despliega sin pegar el archivo entero):
import { generarInforme } from "https://cdn.jsdelivr.net/gh/lautarogranda/somoscala-web@a37c369570b27e0fb7bdee407a466490ee7f9b66/supabase/functions/aviso-onboarding/informe.js";

const ENVIAR_AL_USUARIO = true; // mail al usuario con su Índice CALA (aprobado por Cala el 27/11/2026)
const WEB = "https://somoscala.lat";
const WHATSAPP = "5491171722509";
const D = (globalThis as any).calaDiag;
const E = (globalThis as any).calaEvo;
const META = ["id", "user_id", "estado", "paso_actual", "creado_at", "actualizado_at", "completado_at", "aviso_enviado_at", "aviso_snapshot", "cambios_pendientes_at", "indice"];
const datosDe = (row: any) => Object.fromEntries(Object.entries(row || {}).filter(([k]) => !META.includes(k)));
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

function mailAsesor(p: any, d: any, a: any, extra = "") {
  const c = a.calc, ix = a.indice;
  const nombre = [p?.nombre, p?.apellido].filter(Boolean).join(" ") || p?.email || "Sin nombre";
  const tel = String(p?.telefono || "").replace(/\D/g, "");
  const wa = tel ? "https://wa.me/" + (tel.startsWith("54") ? tel : "549" + tel.replace(/^0/, "")) : "";
  const fila = (k: string, v: string) => `<tr><td style="padding:5px 0;color:#6b665a">${k}</td><td style="padding:5px 0;text-align:right;font-weight:600">${v}</td></tr>`;
  const revisar = a.revisar.slice(0, 3);
  return marco(`
  <p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#B58B73;margin:0">${extra ? "Diagnóstico actualizado" : "Nuevo diagnóstico"}</p>
  <h1 style="font-family:Georgia,serif;font-weight:normal;font-size:28px;margin:6px 0 4px">${esc(nombre)}</h1>
  <p style="margin:0 0 16px;color:#6b665a">${esc(p?.email || "")}${p?.telefono ? " · " + esc(p.telefono) : ""}</p>
  ${extra}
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
  ${a.revisar.length ? h2("Datos a revisar y preguntas (" + a.revisar.length + ")") + lista(revisar, "") + (a.revisar.length > 3 ? `<p style="margin:6px 0 0;font-size:13px;color:#8A8576">Y ${a.revisar.length - 3} más en el informe.</p>` : "") : ""}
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

function nombreDe(p: any, def = "Nuevo cliente") { return [p?.nombre, p?.apellido].filter(Boolean).join(" ") || p?.email || def; }
function archivoPDF(nombre: string, sufijo = "") {
  return ("Cala - Diagnostico - " + nombre + sufijo).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w .()-]/g, "") + ".pdf";
}
const fechaAR = (t: string | number | Date, conHora = false) => new Date(t).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric", ...(conHora ? { hour: "2-digit", minute: "2-digit" } : {}) });

function bloqueCambios(p: any, d: any, antes: any, cambios: string[] | null) {
  const nom = esc(p?.nombre || "La persona");
  const ixA = antes ? D.indiceCala(antes).total : null, ixN = D.indiceCala(d).total;
  const cA = antes ? D.calcular(antes) : null, cN = D.calcular(d);
  const lista = cambios && cambios.length
    ? "<ul style='margin:8px 0 0;padding-left:18px'>" + cambios.slice(0, 14).map((x) => `<li style="margin-bottom:4px">${esc(x)}</li>`).join("") + "</ul>" + (cambios.length > 14 ? `<p style="margin:6px 0 0;font-size:13px">Y ${cambios.length - 14} cambios más.</p>` : "")
    : "<p style='margin:8px 0 0'>No tenemos guardada la versión anterior, así que esta vez no podemos detallar qué cambió (desde ahora sí). Mirá el informe adjunto completo.</p>";
  return `<div style="border:1px solid #fbb315;background:#FFF7E3;border-radius:14px;padding:16px;margin:0 0 16px">
    <p style="margin:0;font-weight:bold">${nom} modificó sus respuestas después del último aviso.</p>
    <p style="margin:4px 0 0;font-size:14px">Este mail reemplaza al anterior: el PDF adjunto es el informe actualizado.</p>
    ${antes ? `<p style="margin:10px 0 0;font-size:14px"><b>Índice CALA:</b> ${ixA ?? "–"} → ${ixN ?? "–"} · <b>Le queda por mes:</b> ${D.pesos(cA.ahorro)} → ${D.pesos(cN.ahorro)}</p>` : ""}
    <p style="margin:12px 0 0;font-weight:bold;font-size:14px">Qué cambió</p>${lista}</div>`;
}

async function enviarAsesor(sb: any, key: string, from: string, para: string, d: any, p: any, actualizacion: null | { antes: any; cambios: string[] | null }) {
  const a = D.analizar(d);
  const nombre = nombreDe(p), ix = a.indice;
  const asunto = actualizacion
    ? `Actualizó su diagnóstico: ${nombre}` + (ix.total !== null ? ` · Índice ${ix.total}` + (actualizacion.antes && D.indiceCala(actualizacion.antes).total !== ix.total ? ` (antes ${D.indiceCala(actualizacion.antes).total})` : "") : "")
    : `Nuevo diagnóstico: ${nombre}` + (ix.total !== null ? ` · Índice ${ix.total}` : "");
  const fecha = fechaAR(d.completado_at || Date.now()) + (actualizacion ? " · actualizado el " + fechaAR(d.actualizado_at || Date.now(), true) : "");
  const fts = await fuentes();
  const pdf = await generarInforme({ PDFLib, fontkit: fts ? fontkit : undefined, fuentes: fts, D, p, d, a, fecha });
  const html = mailAsesor(p, d, a, actualizacion ? bloqueCambios(p, d, actualizacion.antes, actualizacion.cambios) : "");
  const err = await enviar(key, from, para.split(",").map((x) => x.trim()).filter(Boolean), asunto, html, [{ filename: archivoPDF(nombre, actualizacion ? " (actualizado)" : ""), content: base64(pdf) }]);
  if (err) return { err, fts };
  await sb.from("diagnosticos").update({ aviso_enviado_at: new Date().toISOString(), aviso_snapshot: datosDe(d), cambios_pendientes_at: null }).eq("user_id", d.user_id);
  return { err: null, fts, a };
}

Deno.serve(async (req: Request) => {
  try {
    const body = await req.json().catch(() => ({}));
    const key = Deno.env.get("RESEND_API_KEY"), para = Deno.env.get("AVISO_EMAIL");
    if (!key || !para) return Response.json({ omitido: "faltan RESEND_API_KEY o AVISO_EMAIL" });
    const from = Deno.env.get("AVISO_FROM") || "Cala <hola@somoscala.lat>";
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    // Cambios hechos después del aviso: un mail por persona cuando pasan 10 minutos sin nuevos cambios
    if (body?.accion === "actualizaciones") {
      const limite = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { data: lista } = await sb.from("diagnosticos").select("*").lt("cambios_pendientes_at", limite).eq("estado", "completo");
      const hechos: any[] = [];
      for (const d of lista || []) {
        const antes = d.aviso_snapshot || null;
        const cambios = antes ? E.diferencias(antes, d) : null;
        if (antes && !cambios.length) {
          await sb.from("diagnosticos").update({ cambios_pendientes_at: null }).eq("user_id", d.user_id);
          hechos.push({ user_id: d.user_id, omitido: "sin cambios reales" });
          continue;
        }
        const { data: p } = await sb.from("perfiles").select("*").eq("id", d.user_id).maybeSingle();
        const r = await enviarAsesor(sb, key, from, para, d, p, { antes, cambios });
        hechos.push({ user_id: d.user_id, enviado: !r.err, cambios: cambios ? cambios.length : null, error: r.err || undefined });
      }
      return Response.json({ ok: true, hechos });
    }

    const { user_id } = body || {};
    if (!user_id) return Response.json({ error: "falta user_id" }, { status: 400 });
    const { data: d } = await sb.from("diagnosticos").select("*").eq("user_id", user_id).maybeSingle();
    if (!d || d.estado !== "completo" || d.aviso_enviado_at) return Response.json({ omitido: "no corresponde" });
    const { data: p } = await sb.from("perfiles").select("*").eq("id", user_id).maybeSingle();

    const r = await enviarAsesor(sb, key, from, para, d, p, null);
    if (r.err) return Response.json({ error: "resend", detalle: r.err }, { status: 502 });
    const ix = r.a.indice;

    let usuario = "desactivado";
    if (ENVIAR_AL_USUARIO && p?.email && ix.total !== null) {
      const e2 = await enviar(key, from, [p.email], `Tu Índice CALA: ${ix.total}/100`, mailUsuario(p, ix));
      usuario = e2 ? "error: " + e2 : "enviado";
    }
    return Response.json({ ok: true, usuario, fuentes: r.fts ? "marca" : "estandar" });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
});
