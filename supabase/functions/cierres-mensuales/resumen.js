// "Tu mes en una página": mail al cliente después de su cierre (solo usuarios con plan).
// Usa el resumen que arma cala-evolucion.js (calaEvo.resumenMes), así la web y el mail dicen lo mismo.
// La función cierres-mensuales lo importa desde jsDelivr fijado a un commit.
const WEB = "https://somoscala.lat";
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const usd = (v) => "US$ " + Math.round(v || 0).toLocaleString("es-AR");
const pesos = (v) => (v < 0 ? "−$ " : "$ ") + Math.round(Math.abs(v || 0)).toLocaleString("es-AR");

function flecha(d, bien, fmt) {
  if (d == null || Math.abs(d) < 1e-9) return `<span style="font-size:12px;color:#8A8576">igual</span>`;
  const color = bien ? "#2f6b3b" : "#A4513B", fondo = bien ? "#E5EEE6" : "#F6E7E1";
  return `<span style="display:inline-block;font-size:12px;font-weight:bold;color:${color};background:${fondo};border-radius:100px;padding:2px 8px">${d > 0 ? "▲" : "▼"} ${esc(fmt(Math.abs(d)))}</span>`;
}
const titulo = (t) => `<p style="font-size:13px;font-weight:bold;margin:22px 0 8px;color:#383F45">${esc(t)}</p>`;

export function asuntoResumen(r) {
  return `Tu ${r.mes} en una página` + (r.indice.v != null ? ` · Índice CALA ${r.indice.v}` : "");
}

export function mailResumen(nombre, r) {
  const kpis = r.kpis.map((k) => `<td style="width:50%;padding:6px">
      <div style="background:#FFFFFF;border:1px solid #D8D1C4;border-radius:12px;padding:12px 14px">
        <div style="font-size:12px;color:#8A8576;font-weight:bold">${esc(k.t)}</div>
        <div style="font-family:Georgia,serif;font-size:20px;margin:3px 0 5px">${esc(k.txt)}</div>
        ${flecha(k.d, k.bien, k.k === "patrimonio" ? usd : pesos)}
      </div></td>`);
  const filasKpi = `<tr>${kpis[0]}${kpis[1]}</tr><tr>${kpis[2]}${kpis[3]}</tr>`;
  const ix = r.indice.v == null ? "" : `<div style="border:1px solid #D8D1C4;border-radius:14px;background:#FBFAF6;padding:16px 18px;margin:18px 0 6px">
      <span style="font-family:Georgia,serif;font-size:46px;line-height:1;color:#383F45">${r.indice.v}</span>
      <span style="font-size:14px;color:#6b665a;margin-left:8px">Índice CALA${r.indice.banda ? ` · <span style="color:${esc(r.indice.color || "#8A8576")}">●</span> ` + esc(r.indice.banda) : ""}</span>
      ${r.indice.d == null ? "" : `<div style="margin-top:8px">${flecha(r.indice.d, r.indice.d > 0, (v) => v + (v === 1 ? " punto" : " puntos"))} <span style="font-size:12.5px;color:#8A8576">contra ${esc(r.vs)}</span></div>`}
    </div>`;
  const objetivos = r.objetivos.length ? titulo("Tus objetivos") + `<ul style="margin:0;padding-left:18px">${r.objetivos.map((o) =>
    `<li style="margin-bottom:6px;font-size:14.5px"><b>${esc(o.que)}</b>${o.fecha ? ` <span style="color:#8A8576">(meta: ${esc(o.fecha)})</span>` : ""}: ${esc(o.txt)}</li>`).join("")}</ul>` : "";
  const cambios = r.cambios.length ? titulo("Qué se movió") + `<ul style="margin:0;padding-left:18px">${r.cambios.map((c) =>
    `<li style="margin-bottom:6px;font-size:14.5px"><b>${esc(c.t)}:</b> ${pesos(c.v)} <span style="color:#8A8576">(${c.d > 0 ? "+" : "−"}${pesos(Math.abs(c.d))}${c.pct != null ? ", " + (c.d > 0 ? "+" : "−") + Math.round(Math.abs(c.pct) * 100) + "%" : ""})</span></li>`).join("")}</ul>` : "";
  const racha = r.racha ? titulo("Tu racha de ahorro") + `<div style="background:#FFFFFF;border:1px solid #D8D1C4;border-radius:12px;padding:12px 14px"><span style="font-family:Georgia,serif;font-size:30px;vertical-align:middle">${r.racha.meses}</span> <span style="font-size:13px;color:#8A8576;vertical-align:middle;margin-right:10px">${r.racha.meses === 1 ? "mes" : "meses"}</span>${r.racha.historia.map((m) => `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:5px;vertical-align:middle;${m.sumo ? "background:#B58B73;border:2px solid #B58B73" : "border:2px solid #D8D1C4"}"></span>`).join("")}<div style="font-size:14.5px;margin-top:6px">${esc(r.racha.txt)}</div></div>` : "";
  const pres = r.presupuesto ? titulo("Tu presupuesto") + `<div style="background:#FFFFFF;border:1px solid #D8D1C4;border-radius:12px;padding:12px 14px"><div style="font-size:14.5px;margin-bottom:8px">${esc(r.presupuesto.txt)}</div>${r.presupuesto.items.map((i) => {
    const w = i.tope > 0 ? Math.min(100, Math.round(i.gasto / i.tope * 100)) : 100;
    return `<div style="margin-top:10px"><table style="width:100%;border-collapse:collapse;font-size:14px"><tr><td><b>${esc(i.t)}</b></td><td style="text-align:right;color:#8A8576;font-size:13px">${pesos(i.gasto)} de ${pesos(i.tope)}${i.ok ? "" : " · te pasaste " + pesos(i.dif)}</td></tr></table>
      <div style="height:8px;border-radius:100px;background:#ECE7DD;margin-top:5px"><div style="height:8px;border-radius:100px;width:${w}%;background:${i.ok ? "#119B7F" : "#C46E36"}"></div></div></div>`;
  }).join("")}</div>` : "";
  const logros = r.logros.length ? titulo("Logros de este mes") + `<p style="margin:0;font-size:14.5px">${r.logros.map((l) => "✓ " + esc(l)).join("<br>")}</p>` : "";
  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:28px 22px;background:#F4F1EA;color:#383F45;line-height:1.55">
  <p style="font-family:Georgia,serif;font-size:28px;margin:0 0 18px">cala<span style="color:#B58B73">.</span></p>
  <p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#B58B73;margin:0">Tu mes en una página</p>
  <h1 style="font-family:Georgia,serif;font-weight:normal;font-size:28px;margin:6px 0 4px">${nombre ? esc(nombre) + ", así" : "Así"} te fue en ${esc(r.mes)}</h1>
  <p style="margin:0;color:#6b665a;font-size:14.5px">Comparado con ${esc(r.vs)}.</p>
  ${ix}
  <table style="width:100%;border-collapse:collapse;margin:4px -6px 0">${filasKpi}</table>
  ${r.plan ? titulo("Respecto de tu plan") + `<p style="margin:0;font-size:14.5px;background:#FFFFFF;border:1px solid #D8D1C4;border-radius:12px;padding:12px 14px">${esc(r.plan.txt)}</p>` : ""}
  ${pres}${objetivos}${cambios}${racha}${logros}
  <div style="background:#383F45;color:#F4F1EA;border-radius:16px;padding:18px 20px;margin-top:24px">
    <div style="font-size:11.5px;letter-spacing:2px;text-transform:uppercase;font-weight:bold;color:#DCC9BA">Tu acción para ${esc(r.siguiente)}</div>
    <div style="font-family:Georgia,serif;font-size:22px;margin:6px 0">${esc(r.accion.t)}</div>
    <div style="font-size:14.5px;opacity:.9">${esc(r.accion.b)}</div>
  </div>
  <p style="margin:24px 0 0"><a href="${WEB}/mi-cala/" style="display:inline-block;background:#383F45;color:#F4F1EA;text-decoration:none;padding:12px 22px;border-radius:100px;font-weight:bold">Ver mi evolución</a></p>
  <p style="font-size:12.5px;color:#8A8576;margin:24px 0 0">Te llega este resumen cada vez que hacés tu cierre del mes. Contenido educativo: no es una recomendación de inversión.</p>
  <p style="font-size:12px;color:#8A8576;margin:16px 0 0">Cala · Tu plata, con calma.</p></div>`;
}
