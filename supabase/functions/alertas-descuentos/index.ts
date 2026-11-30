// Alertas de descuentos (campanita de somoscala.lat/descuentos).
// pg_cron la llama todos los días a las 08:20 (Argentina), después de que se cargan las promos del día.
// Arma un solo mail por persona con las promos que marcó y que valen hoy. Las que valen todos los días se recuerdan
// solo los lunes. Nunca manda dos mails el mismo día a la misma persona (tabla alertas_envios).
// { accion: "vista", user_id? } devuelve el HTML del mail sin mandarlo (para revisar el diseño).
// Secrets: RESEND_API_KEY y, opcional, AVISO_FROM.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const WEB = "https://somoscala.lat";
const TZ = "America/Argentina/Buenos_Aires";
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const PER: Record<string, string> = { compra: "por compra", dia: "por día", semana: "por semana", mes: "por mes", promo: "en total" };
const pesos = (v: number) => "$ " + Math.round(v).toLocaleString("es-AR");
const esc = (t: unknown) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

function hoy() {
  const fecha = new Date().toLocaleDateString("en-CA", { timeZone: TZ });
  const [a, m, d] = fecha.split("-").map(Number);
  const dia = new Date(Date.UTC(a, m - 1, d, 12)).getUTCDay();
  return { fecha, dia, texto: DIAS[dia] + " " + d + " de " + MESES[m - 1] };
}
const visible = (p: any, fecha: string) => !p.oculto && (!p.hasta || p.hasta >= fecha) && Date.now() - new Date(p.verificado_at).getTime() < 7 * 86400000;
// Las promos de todos los días se recuerdan los lunes; el resto, el día que valen.
const tocaHoy = (p: any, dia: number) => (!p.dias || !p.dias.length) ? dia === 1 : p.dias.includes(dia);

function cuantoAhorra(p: any) {
  const verbo = p.tipo === "descuento" ? "te descuentan" : "te devuelven";
  if (p.tope_por === "sin_tope") return `Sin tope: ${verbo} el ${Math.round(p.porcentaje)}% de lo que gastes.`;
  if (p.tope && p.porcentaje) {
    const gasto = p.tope / (p.porcentaje / 100);
    return `Gastando hasta <b>${pesos(gasto)}</b> ahorrás <b>${pesos(p.tope)}</b>${p.tope_periodo ? " " + PER[p.tope_periodo] : ""}${p.tope_por && p.tope_por !== "sin_tope" ? " (tope por " + esc(p.tope_por) + ")" : ""}.`;
  }
  return "El tope lo ves en la app antes de pagar.";
}

function bloque(p: any) {
  const extra: string[] = [];
  if (p.minimo) extra.push("Compra mínima " + pesos(p.minimo));
  if (p.hasta) { const [, m, d] = p.hasta.split("-").map(Number); extra.push("Vale hasta el " + d + "/" + m); }
  return `<tr><td style="padding:16px 0;border-top:1px solid #D8D1C4;vertical-align:top;width:86px">
      <div style="font-family:Georgia,serif;font-size:34px;line-height:1;color:#383F45">${Math.round(p.porcentaje)}%</div>
      <div style="font-size:10.5px;letter-spacing:1px;text-transform:uppercase;color:#8A8576;margin-top:4px">${p.tipo === "descuento" ? "descuento" : "reintegro"}</div></td>
    <td style="padding:16px 0 16px 10px;border-top:1px solid #D8D1C4;vertical-align:top">
      <div style="font-size:17px;font-weight:bold;color:#383F45">${esc(p.comercio)}</div>
      <div style="font-size:15px;color:#383F45">con ${esc(p.medio)}</div>
      ${p.como_pagar && p.como_pagar.toLowerCase() !== ("con " + p.medio).toLowerCase() ? `<div style="font-size:13.5px;color:#6b665a;margin-top:2px">${esc(p.como_pagar)}</div>` : ""}
      <div style="font-size:14.5px;color:#383F45;margin-top:8px;background:#F1ECE2;border-radius:10px;padding:8px 10px">${cuantoAhorra(p)}</div>
      ${extra.length ? `<div style="font-size:12.5px;color:#8A8576;margin-top:6px">${extra.join(" · ")}</div>` : ""}
      ${p.detalle ? `<div style="font-size:12.5px;color:#8A8576;margin-top:4px">${esc(p.detalle)}</div>` : ""}
    </td></tr>`;
}

function mail(nombre: string, h: { texto: string; dia: number }, promos: any[]) {
  const semanal = promos.some((p) => !p.dias || !p.dias.length);
  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:28px 22px;background:#F4F1EA;color:#383F45;line-height:1.5">
  <p style="font-family:Georgia,serif;font-size:28px;margin:0 0 18px">cala<span style="color:#B58B73">.</span></p>
  <p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#B58B73;margin:0">Tus descuentos de hoy</p>
  <h1 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;margin:6px 0 6px">${nombre ? esc(nombre) + ", estos" : "Estos"} son tus descuentos para hoy, ${esc(h.texto)}</h1>
  <p style="margin:0 0 8px;font-size:15px;color:#6b665a">Son las promos que marcaste con la campanita.${semanal ? " Las que valen todos los días te las recordamos los lunes." : ""} Conviene usarlas solo para lo que ibas a comprar igual.</p>
  <table style="width:100%;border-collapse:collapse;margin-top:8px">${promos.map(bloque).join("")}</table>
  <p style="margin:22px 0 0"><a href="${WEB}/descuentos/" style="display:inline-block;background:#383F45;color:#F4F1EA;text-decoration:none;padding:12px 22px;border-radius:100px;font-weight:bold">Ver todos mis descuentos</a></p>
  <p style="font-size:12.5px;color:#8A8576;margin:24px 0 0">Las promos cambian seguido: confirmá en la app de tu banco o billetera antes de pagar. Cala no tiene acuerdos con estos bancos ni comercios. Si pagás con tarjeta de crédito, pagá el total del resumen.</p>
  <p style="font-size:12.5px;color:#8A8576;margin:10px 0 0">Recibís este mail porque activaste alertas en Cala. Para dejar de recibirlas, entrá a <a href="${WEB}/descuentos/#alertas" style="color:#8A8576">tus alertas</a> y desactivalas.</p>
  <p style="font-size:12px;color:#8A8576;margin:20px 0 0">Cala · Tu plata, con calma.</p></div>`;
}

function asunto(promos: any[]) {
  const p = promos[0];
  return "Hoy: " + Math.round(p.porcentaje) + "% en " + p.comercio + (promos.length > 1 ? " y " + (promos.length - 1) + (promos.length === 2 ? " descuento más" : " descuentos más") : "");
}

Deno.serve(async (req: Request) => {
  try {
    const body = await req.json().catch(() => ({}));
    const accion = body?.accion || "enviar";
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const h = hoy();

    const [{ data: alertas }, { data: todas }] = await Promise.all([
      sb.from("alertas_descuento").select("*"),
      sb.from("descuentos").select("*"),
    ]);
    const vigentes = (todas || []).filter((p: any) => visible(p, h.fecha));
    const porId = new Map(vigentes.map((p: any) => [p.id, p]));
    // Si la promo marcada cambió de condiciones (otra fila), se usa la vigente del mismo comercio, medio y rubro.
    const actual = (a: any) => porId.get(a.descuento_id) ||
      vigentes.filter((p: any) => p.rubro === a.rubro && p.comercio === a.comercio && p.medio === a.medio).sort((x: any, y: any) => y.porcentaje - x.porcentaje)[0] || null;

    const porUsuario = new Map<string, any[]>();
    for (const a of alertas || []) {
      const p = actual(a);
      if (!p || !tocaHoy(p, h.dia)) continue;
      const l = porUsuario.get(a.user_id) || [];
      if (!l.some((x) => x.id === p.id)) l.push(p);
      porUsuario.set(a.user_id, l);
    }

    if (accion === "vista") {
      let promos = body.user_id ? porUsuario.get(body.user_id) || [] : [];
      if (!promos.length) promos = vigentes.filter((p: any) => p.dias && p.dias.length).slice(0, 3);
      return new Response(mail(body.nombre || "", h, promos), { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }

    const key = Deno.env.get("RESEND_API_KEY");
    if (!key) return Response.json({ omitido: "falta RESEND_API_KEY" });
    const from = Deno.env.get("AVISO_FROM") || "Cala <hola@somoscala.lat>";
    // Solo usuarios con plan (o asesores): las alertas son parte de los planes
    const todos = [...porUsuario.keys()];
    const { data: conAcceso } = todos.length ? await sb.rpc("usuarios_con_acceso", { p_ids: todos }) : { data: [] };
    const ids = (conAcceso || []).map((x: any) => typeof x === "string" ? x : x.usuarios_con_acceso);
    if (!ids.length) return Response.json({ ok: true, fecha: h.fecha, enviados: 0 });
    const { data: perfiles } = await sb.from("perfiles").select("id,email,nombre").in("id", ids);
    const res: any[] = [];
    for (const pf of perfiles || []) {
      const promos = (porUsuario.get(pf.id) || []).sort((x: any, y: any) => y.porcentaje - x.porcentaje);
      if (!pf.email || !promos.length) continue;
      // Reserva el envío del día antes de mandar (evita duplicados si la función corre dos veces)
      const { data: reservado } = await sb.from("alertas_envios").upsert({ user_id: pf.id, fecha: h.fecha, promos: promos.length }, { onConflict: "user_id,fecha", ignoreDuplicates: true }).select();
      if (!reservado || !reservado.length) { res.push({ user_id: pf.id, omitido: "ya enviado hoy" }); continue; }
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [pf.email], subject: asunto(promos), html: mail(pf.nombre || "", h, promos), reply_to: "hola@somoscala.lat" }),
      });
      if (!r.ok) { await sb.from("alertas_envios").delete().eq("user_id", pf.id).eq("fecha", h.fecha); res.push({ user_id: pf.id, error: await r.text() }); }
      else res.push({ user_id: pf.id, enviado: promos.length });
    }
    return Response.json({ ok: true, fecha: h.fecha, resultados: res });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
});
