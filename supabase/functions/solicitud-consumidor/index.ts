// Botón de arrepentimiento y Botón de baja de servicio (Disposición 954/2025, SSDCyLC).
// Recibe el pedido desde /arrepentimiento/ o /baja/ (sin cuenta ni login), lo guarda,
// le manda a la persona el código de su trámite y avisa a Cala.
// Es un formulario público a propósito (la norma no permite pedir registro), por eso no exige JWT:
// valida los datos, frena bots con un campo trampa y limita a 5 pedidos por mail por día.
// Secrets: RESEND_API_KEY, AVISO_EMAIL, AVISO_FROM (opcional). Usa SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const limpiar = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);

const TIPOS = {
  arrepentimiento: { pref: "ARR", titulo: "Botón de arrepentimiento", asunto: "Recibimos tu pedido de arrepentimiento" },
  baja: { pref: "BAJA", titulo: "Botón de baja de servicio", asunto: "Recibimos tu pedido de baja" },
} as const;

function codigo(pref: string) {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const r = crypto.getRandomValues(new Uint8Array(6));
  const y = new Date().toLocaleString("en-US", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric" });
  return `${pref}-${y}-` + Array.from(r, (b) => abc[b % abc.length]).join("");
}

async function enviar(key: string, from: string, to: string[], subject: string, html: string) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html, reply_to: "hola@somoscala.lat" }),
  });
  return r.ok ? null : await r.text();
}

const marco = (cuerpo: string) => `<div style="font-family:Arial,Helvetica,sans-serif;color:#383F45;background:#F4F1EA;padding:24px">
<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;padding:28px">
<div style="font-family:Georgia,serif;font-size:26px;font-weight:600;margin-bottom:18px">cala<span style="color:#B58B73">.</span></div>
${cuerpo}
<p style="margin:24px 0 0;font-size:13px;color:#6b7075">Cala · hola@somoscala.lat · somoscala.lat</p></div></div>`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "método" }, 405);
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "No pudimos leer el pedido." }, 400); }

  if (b.web) return json({ ok: true, codigo: "" }); // campo trampa para bots
  const tipo = b.tipo as keyof typeof TIPOS;
  if (!TIPOS[tipo]) return json({ error: "Tipo de pedido inválido." }, 400);
  const nombre = limpiar(b.nombre, 120), email = limpiar(b.email, 160).toLowerCase();
  const telefono = limpiar(b.telefono, 40) || null, servicio = limpiar(b.servicio, 80) || null, detalle = limpiar(b.detalle, 1500) || null;
  if (nombre.length < 2) return json({ error: "Escribí tu nombre y apellido." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "Revisá el mail: parece que no está completo." }, 400);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const desde = new Date(Date.now() - 86400000).toISOString();
  const { count } = await sb.from("solicitudes_consumidor").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", desde);
  if ((count ?? 0) >= 5) return json({ error: "Ya recibimos varios pedidos con este mail hoy. Si necesitás algo más, escribinos a hola@somoscala.lat." }, 429);

  const T = TIPOS[tipo];
  let cod = "", fila: any = null;
  for (let i = 0; i < 4 && !fila; i++) {
    cod = codigo(T.pref);
    const { data, error } = await sb.from("solicitudes_consumidor").insert({ codigo: cod, tipo, nombre, email, telefono, servicio, detalle }).select("id, created_at").single();
    if (!error) fila = data; else if (!String(error.message).includes("duplicate")) return json({ error: "No pudimos guardar el pedido. Probá de nuevo o escribinos a hola@somoscala.lat." }, 500);
  }
  if (!fila) return json({ error: "No pudimos guardar el pedido. Probá de nuevo." }, 500);

  const cuando = new Date(fila.created_at).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const queSigue = tipo === "arrepentimiento"
    ? "Vamos a dejar sin efecto la contratación y a devolverte lo que pagaste por el mismo medio de pago, sin costo para vos. Si hace falta algún dato para el reintegro, te escribimos a este mail."
    : "Vamos a dar de baja el servicio y no se van a generar nuevos cobros. Te escribimos a este mail para confirmarte la fecha en que queda hecha.";
  const key = Deno.env.get("RESEND_API_KEY"), from = Deno.env.get("AVISO_FROM") || "Cala <hola@somoscala.lat>", aviso = Deno.env.get("AVISO_EMAIL");
  let errMail: string | null = "falta RESEND_API_KEY";
  if (key) {
    errMail = await enviar(key, from, [email], `${T.asunto} · ${cod}`, marco(`
<p style="margin:0 0 12px">Hola ${esc(nombre.split(" ")[0])}:</p>
<p style="margin:0 0 12px">Recibimos tu pedido hecho desde el <b>${T.titulo}</b> el ${cuando}.</p>
<p style="margin:0 0 6px">El código de tu trámite es:</p>
<p style="margin:0 0 16px;font-size:22px;font-weight:700;letter-spacing:1px">${cod}</p>
<p style="margin:0 0 12px">${queSigue}</p>
<p style="margin:0">Guardá este mail. Si tenés alguna duda, respondelo y lo vemos.</p>`));
    if (aviso) await enviar(key, from, aviso.split(",").map((s) => s.trim()).filter(Boolean), `[${T.titulo}] ${nombre} · ${cod}`, marco(`
<p style="margin:0 0 12px"><b>${esc(nombre)}</b> pidió ${tipo === "baja" ? "la baja del servicio" : "arrepentirse de la contratación"}.</p>
<p style="margin:0 0 4px">Código: <b>${cod}</b> · ${cuando}</p>
<p style="margin:0 0 4px">Mail: ${esc(email)}${telefono ? " · Tel: " + esc(telefono) : ""}</p>
${servicio ? `<p style="margin:0 0 4px">Servicio: ${esc(servicio)}</p>` : ""}
${detalle ? `<p style="margin:8px 0 0;white-space:pre-wrap">${esc(detalle)}</p>` : ""}
<p style="margin:14px 0 0;font-size:13px">Por la Disposición 954/2025 hay que hacer efectivo el pedido y confirmarlo dentro de las 24 horas.</p>`));
  }
  if (!errMail) await sb.from("solicitudes_consumidor").update({ mail_enviado_at: new Date().toISOString() }).eq("id", fila.id);
  return json({ ok: true, codigo: cod, fecha: cuando, mail: !errMail });
});
