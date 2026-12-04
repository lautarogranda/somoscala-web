// Cierres mensuales de Cala. Tres tareas, según { accion }:
//  - "aviso": alguien guardó un cierre (lo dispara un trigger). Si su plan es Acompañamiento u Hogar, mail al asesor.
//  - "recordatorios": el día 1 y el día 5 (pg_cron) recuerda el cierre del mes anterior a quien no lo hizo.
//  - "actualizaciones": (pg_cron cada 5 min) si alguien editó un cierre ya avisado y hace 10 minutos que no lo toca,
//    manda al asesor el aviso actualizado con qué cambió (solo planes Acompañamiento y Hogar).
//  - "resumenes": (pg_cron cada 5 min) "Tu mes en una página": mail al cliente con plan 10 minutos después de su cierre.
//  - "vista_resumen": { user_id, periodo? } devuelve el HTML de ese mail sin mandarlo.
//  - "ipc": actualiza la tabla ipc con la serie oficial del INDEC (para mostrar montos en pesos de hoy).
// Todo es idempotente: llamarla de más no manda mails repetidos.
// Secrets: RESEND_API_KEY, AVISO_EMAIL, AVISO_FROM (opcional).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import "./shim.ts";
import "https://cdn.jsdelivr.net/gh/lautarogranda/somoscala-web@639ed926c2ecb94d4d373d16eec7d373dace355f/public/assets/cala-diagnostico.js";
import "https://cdn.jsdelivr.net/gh/lautarogranda/somoscala-web@639ed926c2ecb94d4d373d16eec7d373dace355f/public/assets/cala-evolucion.js";
import { mailResumen, asuntoResumen } from "https://cdn.jsdelivr.net/gh/lautarogranda/somoscala-web@639ed926c2ecb94d4d373d16eec7d373dace355f/supabase/functions/cierres-mensuales/resumen.js";
import { createClient } from "npm:@supabase/supabase-js@2";

const WEB = "https://somoscala.lat";
const D = (globalThis as any).calaDiag;
const E = (globalThis as any).calaEvo;
const META = ["id", "user_id", "estado", "paso_actual", "creado_at", "actualizado_at", "completado_at", "aviso_enviado_at", "aviso_snapshot", "cambios_pendientes_at", "indice", "resumen_enviado_at"];
const datosDe = (row: any) => Object.fromEntries(Object.entries(row || {}).filter(([k]) => !META.includes(k)));
// Serie del IPC nacional, nivel general (INDEC, base dic-2016), en la API de series de tiempo del Estado.
const IPC_URL = "https://apis.datos.gob.ar/series/api/series/?ids=148.3_INIVELNAL_DICI_M_26&format=json&limit=1000";

const esc = (t: unknown) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const marco = (contenido: string) => `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:28px 22px;background:#F4F1EA;color:#383F45;line-height:1.55">${contenido}<p style="font-size:12px;color:#8A8576;margin:28px 0 0">Cala · Tu plata, con calma.</p></div>`;
const boton = (href: string, txt: string) => `<a href="${href}" style="display:inline-block;background:#383F45;color:#F4F1EA;text-decoration:none;padding:12px 22px;border-radius:100px;font-weight:bold">${txt}</a>`;
const fila = (k: string, v: string) => `<tr><td style="padding:5px 0;color:#6b665a">${k}</td><td style="padding:5px 0;text-align:right;font-weight:600">${v}</td></tr>`;
const usd = (v: number) => "US$ " + Math.round(v || 0).toLocaleString("es-AR");
const PLANES: Record<string, string> = { esencial: "Esencial", acompanamiento: "Acompañamiento", hogar: "Hogar" };

async function enviar(key: string, from: string, to: string[], subject: string, html: string) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html, reply_to: "hola@somoscala.lat" }),
  });
  return r.ok ? null : await r.text();
}
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Fecha de hoy en Argentina
function hoyAR() {
  const s = new Date().toLocaleString("en-CA", { timeZone: "America/Argentina/Buenos_Aires", hour12: false });
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return { y, m, d };
}

function mailAviso(p: any, c: any, serie: any[], diag: any, extra = "") {
  const nombre = [p?.nombre, p?.apellido].filter(Boolean).join(" ") || p?.email || "Cliente";
  const u = serie[serie.length - 1], ant = serie.length > 1 ? serie[serie.length - 2] : null, ini = serie[0];
  const dl = (a: number | null, b: number | null) => (a == null || b == null) ? "" : (b - a > 0 ? " (▲ +" + (b - a) + ")" : b - a < 0 ? " (▼ " + (b - a) + ")" : " (igual)");
  const alertas: string[] = [];
  if (u.tasa !== null && u.tasa < 0) alertas.push("Gastó más de lo que ganó este mes.");
  if (u.tarjeta === "pago_parcial") alertas.push("Pagó solo una parte de la tarjeta.");
  if (ant && ant.indice != null && u.indice != null && u.indice < ant.indice - 5) alertas.push("Su Índice bajó más de 5 puntos respecto del mes anterior.");
  if (ant && ant.tasa != null && u.tasa != null && u.tasa < ant.tasa - 0.1) alertas.push("Su ahorro cayó más de 10 puntos respecto del mes anterior.");
  return marco(`
  <p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#B58B73;margin:0">Cierre de ${esc(E.periodoTexto(c.periodo))}</p>
  <h1 style="font-family:Georgia,serif;font-weight:normal;font-size:28px;margin:6px 0 4px">${esc(nombre)}</h1>
  <p style="margin:0 0 16px;color:#6b665a">${esc(PLANES[p?.plan] || "")} · ${serie.length - 1} ${serie.length - 1 === 1 ? "cierre cargado" : "cierres cargados"}</p>
  ${extra}
  <div style="border:1px solid #D8D1C4;border-radius:14px;padding:16px;background:#FBFAF6">
    <table style="width:100%;border-collapse:collapse;font-size:14px">
      ${fila("Índice CALA", (u.indice ?? "–") + dl(ant?.indice ?? null, u.indice) + " · al inicio " + (ini.indice ?? "–"))}
      ${fila("Ingresos", D.pesos(u.ingresos))}${fila("Gastos", D.pesos(u.gastos))}
      ${fila("Le quedó", D.pesos(u.ahorro) + " (" + D.pct(u.tasa) + ")" + (ant ? " · mes anterior " + D.pct(ant.tasa) : ""))}
      ${fila("Ahorros", usd(u.patrimonioUSD) + " · cubren " + (u.meses == null ? "–" : (Math.floor(u.meses * 10) / 10).toLocaleString("es-AR") + " meses"))}
      ${fila("Tarjeta", ({ pago_total: "Pagó el total", pago_parcial: "Pagó una parte", no_uso: "No usó" } as any)[u.tarjeta] || "–")}
    </table>
  </div>
  ${alertas.length ? `<h2 style="font-family:Georgia,serif;font-weight:normal;font-size:20px;margin:22px 0 8px">Para mirar</h2><ul style="margin:0;padding-left:18px">${alertas.map((a) => `<li style="margin-bottom:6px">${esc(a)}</li>`).join("")}</ul>` : ""}
  ${c.nota ? `<h2 style="font-family:Georgia,serif;font-weight:normal;font-size:20px;margin:22px 0 8px">Lo que contó</h2><p style="margin:0;font-style:italic">“${esc(c.nota)}”</p>` : ""}
  <p style="margin:22px 0 0">${boton(WEB + "/panel/?id=" + p?.id, "Ver su evolución")}</p>`);
}

function mailRecordatorio(nombre: string | null, periodo: string, ronda: number) {
  const mes = E.periodoTexto(periodo, false);
  return marco(`
  <p style="font-family:Georgia,serif;font-size:30px;margin:0 0 20px">cala<span style="color:#B58B73">.</span></p>
  <h1 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;margin:0 0 10px">${nombre ? esc(nombre) + ", t" : "T"}e toca cerrar ${esc(mes)}</h1>
  <p style="margin:0 0 18px">${ronda === 1
    ? "Arrancó un mes nuevo. Contanos cómo te fue en " + esc(mes) + ": te dejamos cargados los números del mes anterior, así que solo cambiás lo que se movió. Son unos minutos."
    : "Todavía no cargaste tu cierre de " + esc(mes) + ". Hacelo ahora y mirá cómo viene tu Índice CALA: cada cierre suma a tu evolución."}</p>
  <p style="margin:0 0 24px">${boton(WEB + "/mi-cala/cierre/?periodo=" + periodo.slice(0, 7), "Cerrar " + esc(mes))}</p>
  <p style="font-size:12.5px;color:#8A8576;margin:0">¿No querés recibir estos recordatorios? Desactivalos en Mi Cala, en la sección Mis datos.</p>`);
}

Deno.serve(async (req: Request) => {
  try {
    const body = await req.json().catch(() => ({}));
    const accion = body?.accion;
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const key = Deno.env.get("RESEND_API_KEY"), para = Deno.env.get("AVISO_EMAIL");
    const from = Deno.env.get("AVISO_FROM") || "Cala <hola@somoscala.lat>";

    if (accion === "ipc") {
      const r = await fetch(IPC_URL, { headers: { Accept: "application/json" } });
      if (!r.ok) return Response.json({ error: "ipc", status: r.status }, { status: 502 });
      const j = await r.json();
      const filas = (j?.data || []).filter((x: any) => x && x[0] && Number(x[1]) > 0).map((x: any) => ({ periodo: String(x[0]).slice(0, 7) + "-01", indice: Number(x[1]), actualizado_at: new Date().toISOString() }));
      if (!filas.length) return Response.json({ error: "ipc vacío" }, { status: 502 });
      const { error } = await sb.from("ipc").upsert(filas, { onConflict: "periodo" });
      if (error) return Response.json({ error: error.message }, { status: 500 });
      return Response.json({ ok: true, meses: filas.length, ultimo: filas[filas.length - 1] });
    }

    // Datos para "Tu mes en una página"
    const resumenDe = async (userId: string, periodo: string | null) => {
      const [{ data: p }, { data: diag }, { data: cs }, { data: ipc }, { data: pres }] = await Promise.all([
        sb.from("perfiles").select("*").eq("id", userId).maybeSingle(),
        sb.from("diagnosticos").select("*").eq("user_id", userId).maybeSingle(),
        sb.from("cierres").select("*").eq("user_id", userId).order("periodo"),
        sb.from("ipc").select("periodo, indice"),
        sb.from("presupuestos").select("topes, desde").eq("user_id", userId).maybeSingle(),
      ]);
      if (!diag || !cs || !cs.length) return null;
      const r = E.resumenMes(diag, cs, ipc || [], periodo, pres || null);
      return r ? { p, r } : null;
    };
    if (accion === "vista_resumen") {
      // Muestra datos de una persona: solo con la clave de servicio (nunca con la clave pública de la web)
      if (req.headers.get("Authorization") !== "Bearer " + Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) return Response.json({ error: "no autorizado" }, { status: 403 });
      const x = await resumenDe(String(body.user_id), body.periodo || null);
      if (!x) return Response.json({ omitido: "sin cierres" });
      return new Response(mailResumen(x.p?.nombre || "", x.r), { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }

    if (!key) return Response.json({ omitido: "falta RESEND_API_KEY" });

    if (accion === "resumenes") {
      const limite = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const desde = new Date(Date.now() - 20 * 86400000).toISOString();
      const { data: lista } = await sb.from("cierres").select("id, user_id, periodo").is("resumen_enviado_at", null).lt("actualizado_at", limite).gt("creado_at", desde);
      const ids = [...new Set((lista || []).map((c: any) => c.user_id))];
      const { data: conAcceso } = ids.length ? await sb.rpc("usuarios_con_acceso", { p_ids: ids }) : { data: [] };
      const ok = new Set((conAcceso || []).map((x: any) => typeof x === "string" ? x : x.usuarios_con_acceso));
      const hechos: any[] = [];
      for (const c of lista || []) {
        if (!ok.has(c.user_id)) continue;
        // Reserva el envío antes de mandar (si la función corre dos veces, no duplica)
        const { data: res } = await sb.from("cierres").update({ resumen_enviado_at: new Date().toISOString() }).eq("id", c.id).is("resumen_enviado_at", null).select("id");
        if (!res || !res.length) continue;
        const x = await resumenDe(c.user_id, c.periodo);
        if (!x || !x.p?.email) { hechos.push({ cierre: c.id, omitido: "sin datos" }); continue; }
        const err = await enviar(key, from, [x.p.email], asuntoResumen(x.r), mailResumen(x.p.nombre || "", x.r));
        if (err) { await sb.from("cierres").update({ resumen_enviado_at: null }).eq("id", c.id); hechos.push({ cierre: c.id, error: err }); }
        else hechos.push({ cierre: c.id, enviado: true });
        await pausa(600);
      }
      return Response.json({ ok: true, hechos });
    }

    // Aviso al asesor de un cierre (nuevo o actualizado)
    const avisar = async (c: any, actualizacion: null | { antes: any; cambios: string[] | null }) => {
      const { data: p } = await sb.from("perfiles").select("*").eq("id", c.user_id).maybeSingle();
      let enviado = false;
      if (para && (p?.plan === "acompanamiento" || p?.plan === "hogar")) {
        const [{ data: diag }, { data: cs }, { data: ipc }] = await Promise.all([
          sb.from("diagnosticos").select("*").eq("user_id", c.user_id).maybeSingle(),
          sb.from("cierres").select("*").eq("user_id", c.user_id).lte("periodo", c.periodo).order("periodo"),
          sb.from("ipc").select("periodo, indice"),
        ]);
        if (diag) {
          const serie = E.serie(diag, cs || [], ipc || []);
          const nombre = [p?.nombre, p?.apellido].filter(Boolean).join(" ") || p?.email || "Cliente";
          const u = serie[serie.length - 1];
          let extra = "";
          if (actualizacion) {
            const cambios = actualizacion.cambios;
            extra = `<div style="border:1px solid #fbb315;background:#FFF7E3;border-radius:14px;padding:16px;margin:0 0 16px">
              <p style="margin:0;font-weight:bold">${esc(p?.nombre || "La persona")} corrigió su cierre después del último aviso.</p>
              <p style="margin:4px 0 0;font-size:14px">Estos son los números actualizados; reemplazan a los del mail anterior.</p>
              ${actualizacion.antes && actualizacion.antes.indice?.total != null ? `<p style="margin:10px 0 0;font-size:14px"><b>Índice CALA:</b> ${actualizacion.antes.indice.total} → ${u.indice ?? "–"}</p>` : ""}
              <p style="margin:12px 0 0;font-weight:bold;font-size:14px">Qué cambió</p>
              ${cambios && cambios.length ? "<ul style='margin:8px 0 0;padding-left:18px'>" + cambios.slice(0, 14).map((x) => `<li style="margin-bottom:4px">${esc(x)}</li>`).join("") + "</ul>" : "<p style='margin:8px 0 0'>No tenemos guardada la versión anterior para detallarlo.</p>"}</div>`;
          }
          const err = await enviar(key, from, para.split(",").map((x) => x.trim()).filter(Boolean),
            (actualizacion ? "Corrigió su cierre de " : "Cierre de ") + `${E.periodoTexto(c.periodo, false)}: ${nombre}` + (u.indice != null ? ` · Índice ${u.indice}` : ""), mailAviso(p, c, serie, diag, extra));
          if (err) return { err };
          enviado = true;
        }
      }
      await sb.from("cierres").update({ aviso_enviado_at: new Date().toISOString(), aviso_snapshot: Object.assign(datosDe(c), { indice: c.indice }), cambios_pendientes_at: null }).eq("id", c.id);
      return { err: null, enviado, plan: p?.plan || null };
    };

    if (accion === "aviso") {
      const { data: c } = await sb.from("cierres").select("*").eq("id", body.cierre_id).maybeSingle();
      if (!c || c.aviso_enviado_at) return Response.json({ omitido: "no corresponde" });
      const r = await avisar(c, null);
      if (r.err) return Response.json({ error: "resend", detalle: r.err }, { status: 502 });
      return Response.json({ ok: true, enviado: r.enviado, plan: r.plan });
    }

    if (accion === "actualizaciones") {
      const limite = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { data: lista } = await sb.from("cierres").select("*").lt("cambios_pendientes_at", limite);
      const hechos: any[] = [];
      for (const c of lista || []) {
        const antes = c.aviso_snapshot || null;
        const cambios = antes ? E.diferencias(antes, c) : null;
        if (antes && !cambios.length) { await sb.from("cierres").update({ cambios_pendientes_at: null }).eq("id", c.id); continue; }
        const r = await avisar(c, { antes, cambios });
        hechos.push({ cierre: c.id, enviado: r.enviado, error: r.err || undefined });
      }
      return Response.json({ ok: true, hechos });
    }

    if (accion === "recordatorios") {
      const h = hoyAR();
      const ronda = h.d <= 4 ? 1 : h.d <= 12 ? 2 : 0;
      if (!ronda && !body.forzar_ronda) return Response.json({ omitido: "fuera de fecha" });
      const r = body.forzar_ronda ? Number(body.forzar_ronda) : ronda;
      const periodo = E.sumarMeses(`${h.y}-${String(h.m).padStart(2, "0")}-01`, -1);
      const { data: lista, error } = await sb.rpc("pendientes_recordatorio", { p_periodo: periodo, p_ronda: r });
      if (error) return Response.json({ error: error.message }, { status: 500 });
      const solo = body.solo_user ? String(body.solo_user) : null;
      let enviados = 0;
      for (const u of (lista || []).filter((x: any) => !solo || x.user_id === solo)) {
        const mes = E.periodoTexto(periodo, false);
        const err = await enviar(key, from, [u.email], r === 1 ? `Te toca cerrar ${mes}` : `Tu cierre de ${mes} está pendiente`, mailRecordatorio(u.nombre, periodo, r));
        if (!err) { await sb.rpc("marcar_recordatorio", { p_user: u.user_id, p_periodo: periodo, p_ronda: r }); enviados++; }
        await pausa(600);
      }
      return Response.json({ ok: true, periodo, ronda: r, enviados });
    }

    return Response.json({ error: "acción desconocida" }, { status: 400 });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
});
