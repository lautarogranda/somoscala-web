// Aviso a Cala cuando alguien termina su diagnóstico inicial.
// Lo dispara un trigger de la base (diagnosticos.estado -> 'completo').
// Lee el diagnóstico con la clave de servicio, arma un análisis rápido y lo manda por mail con Resend.
// Variables (secrets): RESEND_API_KEY, AVISO_EMAIL (uno o varios, separados por coma), AVISO_FROM (opcional).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const ETIQUETAS: Record<string, string> = {"i.sueldo":"Sueldo (en mano)","i.independiente":"Trabajos independientes u honorarios","i.bono":"Bonos y extras","i.rentas":"Alquileres que cobrás","i.intereses":"Intereses o rendimientos","i.otros":"Otros ingresos","f.alquiler":"Alquiler o hipoteca","f.expensas":"Expensas","f.mantenimiento":"Mantenimiento del hogar","f.domestico":"Servicio doméstico","f.luz":"Luz","f.gas":"Gas","f.agua":"Agua","f.internet":"Internet","f.celular":"Celular","f.cable":"Cable o TV","f.cuota_escolar":"Cuotas escolares o universitarias","f.gastos_escolares":"Gastos escolares fijos","f.ninera":"Niñera o babysitter","f.extraescolares":"Actividades extraescolares","f.insumos_hijos":"Insumos (pañales, etc.)","f.prepaga":"Obra social o prepaga","f.psicologo":"Psicólogo/a o terapia","f.medicamentos":"Medicamentos y estudios no cubiertos","f.gimnasio":"Gimnasio o actividad física","f.cuota_auto":"Cuota del auto","f.cuota_prestamo":"Préstamo personal","f.seguro_auto":"Seguro del auto","f.patente":"Patente","f.cochera":"Cochera o estacionamiento","f.seguro_vida":"Seguro de vida","f.seguro_hogar":"Seguro del hogar","f.impuestos":"Impuestos (ABL, ARBA, monotributo…)","f.comisiones":"Comisiones y gastos bancarios","f.mascota_alimento":"Alimento","f.veterinaria":"Veterinaria y vacunas","f.netflix":"Netflix","f.hbo":"HBO Max","f.prime":"Amazon Prime Video","f.disney":"Disney+","f.appletv":"Apple TV+","f.paramount":"Paramount+","f.spotify":"Spotify","f.youtube":"YouTube Premium","f.chatgpt":"ChatGPT","f.claude":"Claude","f.nube":"Almacenamiento (Google One, iCloud)","f.linkedin":"LinkedIn Premium","f.diarios":"Diarios digitales","f.delivery_plus":"Pedidos Ya o Rappi (suscripción)","f.otras_suscripciones":"Otras suscripciones","v.supermercado":"Supermercado y bebidas","v.comidas_afuera":"Comidas afuera","v.delivery":"Delivery","v.nafta":"Nafta","v.transporte_publico":"Transporte público","v.uber":"Uber, taxi o remis","v.peajes":"Peajes","v.service_auto":"Service del auto","v.indumentaria":"Ropa y calzado","v.peluqueria":"Peluquería y cuidado personal","v.lavanderia":"Lavandería","v.compras_impulsivas":"Compras personales o impulsivas","v.salidas":"Salidas y eventos","v.deportes":"Deportes y hobbies","v.viajes":"Viajes y escapadas","v.regalos":"Regalos y celebraciones","v.cursos":"Cursos y capacitaciones","v.hormiga":"Otros gastos (los \"hormiga\")"};
const PANEL_URL = "https://somoscala.lat/panel/?id=";

type Monto = { m: number; c: "ARS" | "USD" };
const aPesos = (x: Monto | undefined, dolar: number) => !x ? 0 : (Number(x.m) || 0) * (x.c === "USD" ? dolar : 1);
const sumar = (o: Record<string, Monto> | null, dolar: number) => Object.values(o || {}).reduce((t, x) => t + aPesos(x, dolar), 0);
const pesos = (n: number) => (n < 0 ? "−$ " : "$ ") + Math.round(Math.abs(n)).toLocaleString("es-AR");
const pct = (x: number | null) => x === null ? "–" : Math.round(x * 100) + "%";
const esc = (t: unknown) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];

function analizar(d: any) {
  const dolar = Number(d.dolar_referencia) || 1520;
  const deudas = d.deudas || {};
  const ingresos = sumar(d.ingresos, dolar);
  const fijos = sumar(d.gastos_fijos, dolar) + aPesos(deudas.cuotas_tarjeta, dolar);
  const variables = sumar(d.gastos_variables, dolar);
  const gastos = fijos + variables;
  const ahorro = ingresos - gastos;
  const tasa = ingresos > 0 ? ahorro / ingresos : null;
  const ahorros = (Number(d.ahorro_ars) || 0) + (Number(d.ahorro_usd) || 0) * dolar;
  const mesesMeta = Number(d.fondo_meses_objetivo) || 3;
  const objetivoFondo = gastos * mesesMeta;
  let semaforo = "Sin datos", color = "#8A8576", lectura = "Sin ingresos cargados.";
  if (tasa !== null) {
    if (tasa >= 0.2) { semaforo = "Verde"; color = "#0aac23"; lectura = "Ahorra 20% o más. Buen momento para hablar de fondo de emergencia y de los primeros pasos para invertir."; }
    else if (tasa >= 0.05) { semaforo = "Amarillo"; color = "#fbb315"; lectura = "Ahorra poco. Foco en recortar gastos de impulso."; }
    else if (tasa >= 0) { semaforo = "Naranja"; color = "#f18a59"; lectura = "Casi no ahorra. Revisar gastos fijos y hábitos antes de hablar de inversión."; }
    else { semaforo = "Rojo"; color = "#dc3c3d"; lectura = "Gasta más de lo que gana. Prioridad: frenar el déficit."; }
  }
  const banderas = [
    ["Déficit: gasta más de lo que gana", ingresos > 0 && ahorro < 0],
    ["Sin fondo de emergencia armado", objetivoFondo > 0 && ahorros < objetivoFondo * 0.1],
    ["Gastos fijos altos (más del 50% del ingreso)", ingresos > 0 && fijos / ingresos > 0.5],
    ["Gastos variables mayores que los fijos", variables > fijos],
    ["Tasa de ahorro baja (menos del 5%)", tasa !== null && tasa < 0.05],
    ["Arrastra saldo de tarjeta de crédito", deudas.tarjeta === "pago_parcial"],
    ["Tiene préstamos pendientes", aPesos(deudas.prestamo_saldo, dolar) > 0],
  ].filter(([, on]) => on).map(([t]) => t as string);
  const ranking = (o: Record<string, Monto> | null, pref: string) => Object.entries(o || {})
    .map(([k, x]) => ({ t: ETIQUETAS[pref + "." + k] || k, v: aPesos(x, dolar) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const hoy = new Date();
  const objetivos = (Array.isArray(d.objetivos) ? d.objetivos : []).filter((o: any) => o?.que).map((o: any) => {
    const montoARS = o.monto ? (o.moneda === "USD" ? o.monto * dolar : o.monto) : null;
    let meses: number | null = null, fechaTxt = "";
    if (/^\d{4}-\d{2}$/.test(o.fecha || "")) {
      const [a, m] = o.fecha.split("-").map(Number);
      meses = (a - hoy.getFullYear()) * 12 + (m - 1 - hoy.getMonth());
      fechaTxt = MESES[m - 1] + " " + a;
    }
    const porMes = montoARS && meses && meses > 0 ? montoARS / meses : null;
    return { que: o.que, monto: o.monto, moneda: o.moneda, fechaTxt, meses, porMes, alcanza: porMes !== null ? ahorro >= porMes : null };
  });
  return { dolar, ingresos, fijos, variables, gastos, ahorro, tasa, ahorros, mesesMeta, objetivoFondo, semaforo, color, lectura, banderas,
    topV: ranking(d.gastos_variables, "v").slice(0, 3), topF: ranking(d.gastos_fijos, "f").slice(0, 3), objetivos,
    meses: gastos > 0 ? ahorros / gastos : null };
}

function mail(p: any, d: any, a: ReturnType<typeof analizar>) {
  const nombre = [p?.nombre, p?.apellido].filter(Boolean).join(" ") || p?.email || "Sin nombre";
  const fila = (k: string, v: string) => `<tr><td style="padding:6px 0;color:#6b665a">${k}</td><td style="padding:6px 0;text-align:right;font-weight:600">${v}</td></tr>`;
  const tel = String(p?.telefono || "").replace(/\D/g, "");
  const wa = tel ? "https://wa.me/" + (tel.startsWith("54") ? tel : "549" + tel.replace(/^0/, "")) : "";
  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#383F45;line-height:1.5">
  <p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#B58B73;margin:0">Nuevo diagnóstico · Cala</p>
  <h1 style="font-family:Georgia,serif;font-weight:normal;font-size:28px;margin:6px 0 4px">${esc(nombre)}</h1>
  <p style="margin:0 0 18px;color:#6b665a">${esc(p?.email || "")}${p?.telefono ? " · " + esc(p.telefono) : ""}</p>
  <div style="border:1px solid #D8D1C4;border-radius:14px;padding:16px;margin-bottom:16px;background:#FBFAF6">
    <p style="margin:0 0 6px;font-weight:bold"><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${a.color};vertical-align:middle;margin-right:8px"></span>Semáforo: ${a.semaforo}</p>
    <p style="margin:0">${esc(a.lectura)}</p>
  </div>
  <table style="width:100%;border-collapse:collapse;font-size:14px">
    ${fila("Ingresos", pesos(a.ingresos))}${fila("Gastos fijos", pesos(a.fijos))}${fila("Gastos variables", pesos(a.variables))}
    ${fila("Ahorro del mes", pesos(a.ahorro) + " (" + pct(a.tasa) + ")")}${fila("Fijos sobre ingreso", pct(a.ingresos ? a.fijos / a.ingresos : null))}
    ${fila("Ahorros totales", pesos(a.ahorros) + (a.meses !== null ? " · cubren " + a.meses.toFixed(1).replace(".", ",") + " meses" : ""))}
    ${fila("Dólar usado", "$ " + Math.round(a.dolar).toLocaleString("es-AR"))}
  </table>
  <h2 style="font-family:Georgia,serif;font-weight:normal;font-size:20px;margin:22px 0 6px">Banderas para la charla</h2>
  ${a.banderas.length ? "<ul style='margin:0;padding-left:18px'>" + a.banderas.map((b) => "<li>" + esc(b) + "</li>").join("") + "</ul>" : "<p style='margin:0'>Sin banderas de alerta.</p>"}
  <h2 style="font-family:Georgia,serif;font-weight:normal;font-size:20px;margin:22px 0 6px">Mayores gastos</h2>
  <p style="margin:0">Variables: ${a.topV.map((x) => esc(x.t) + " " + pesos(x.v)).join(" · ") || "–"}</p>
  <p style="margin:4px 0 0">Fijos: ${a.topF.map((x) => esc(x.t) + " " + pesos(x.v)).join(" · ") || "–"}</p>
  <h2 style="font-family:Georgia,serif;font-weight:normal;font-size:20px;margin:22px 0 6px">Objetivos</h2>
  ${a.objetivos.length ? "<ul style='margin:0;padding-left:18px'>" + a.objetivos.map((o: any) => "<li><b>" + esc(o.que) + "</b>" +
    (o.monto ? " · " + (o.moneda === "USD" ? "US$ " : "$ ") + Number(o.monto).toLocaleString("es-AR") : "") + (o.fechaTxt ? " · para " + o.fechaTxt : "") +
    (o.porMes ? "<br><span style='font-size:13px'>Necesita " + pesos(o.porMes) + "/mes · " + (o.alcanza ? "hoy le alcanza" : "hoy no le alcanza") + "</span>" : "") + "</li>").join("") + "</ul>" : "<p style='margin:0'>No cargó objetivos.</p>"}
  ${d.preocupacion ? "<h2 style=\"font-family:Georgia,serif;font-weight:normal;font-size:20px;margin:22px 0 6px\">Lo que más le preocupa</h2><p style='margin:0'>" + esc(d.preocupacion) + "</p>" : ""}
  <p style="margin:26px 0 0">
    <a href="${PANEL_URL}${p?.id}" style="display:inline-block;background:#383F45;color:#F4F1EA;text-decoration:none;padding:12px 22px;border-radius:100px;font-weight:bold">Ver ficha completa</a>
    ${wa ? `<a href="${wa}" style="display:inline-block;margin-left:10px;color:#383F45;font-weight:bold">Escribirle por WhatsApp</a>` : ""}
  </p>
</div>`;
}

Deno.serve(async (req: Request) => {
  try {
    const { user_id } = await req.json();
    if (!user_id) return new Response(JSON.stringify({ error: "falta user_id" }), { status: 400 });
    const key = Deno.env.get("RESEND_API_KEY"), para = Deno.env.get("AVISO_EMAIL");
    if (!key || !para) return new Response(JSON.stringify({ omitido: "faltan RESEND_API_KEY o AVISO_EMAIL" }), { status: 200 });

    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: d } = await sb.from("diagnosticos").select("*").eq("user_id", user_id).maybeSingle();
    if (!d || d.estado !== "completo" || d.aviso_enviado_at) return new Response(JSON.stringify({ omitido: "no corresponde" }), { status: 200 });
    const { data: p } = await sb.from("perfiles").select("*").eq("id", user_id).maybeSingle();

    const a = analizar(d);
    const nombre = [p?.nombre, p?.apellido].filter(Boolean).join(" ") || p?.email || "Nuevo cliente";
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: Deno.env.get("AVISO_FROM") || "Cala <onboarding@resend.dev>",
        to: para.split(",").map((x) => x.trim()).filter(Boolean),
        subject: `Nuevo diagnóstico: ${nombre} · semáforo ${a.semaforo.toLowerCase()}`,
        html: mail(p, d, a),
      }),
    });
    if (!r.ok) return new Response(JSON.stringify({ error: "resend", detalle: await r.text() }), { status: 502 });
    await sb.from("diagnosticos").update({ aviso_enviado_at: new Date().toISOString() }).eq("user_id", user_id);
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500 });
  }
});
