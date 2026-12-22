"""Cálculo independiente de los números de Cala, escrito desde las reglas y las fuentes oficiales,
sin copiar el código de la plataforma. Compara contra lo que exporta la plataforma (js.json).

Diferencias de método a propósito (para que un error no se repita igual en los dos lados):
- Escala de Ganancias: usa la columna "Pagarán" + alícuota marginal de la tabla de ARCA, no la suma por tramos.
- Ahorro necesario para los objetivos: fórmula cerrada (valor futuro de una renta), no búsqueda binaria.
- Bruto desde neto: método de la secante, no bisección.
"""
import json, math, sys

HOY = (2026, 12)  # mes en curso al correr la verificación

# ---------- Parámetros oficiales (copiados de las fuentes, no del código) ----------
# ARCA, deducciones art. 30, período anual 2026 (liquidación anual):
GNI, ESPECIAL_EMPL, HIJO = 6_019_671.36, 28_894_422.56, 2_859_060.31
# ARCA, escala art. 94, período anual 2026: (desde, pagarán fijo, % sobre el excedente)
ESCALA = [(0.00, 0.00, 5), (2_336_953.69, 116_847.68, 9), (4_673_907.36, 327_173.52, 12), (7_010_861.05, 607_607.96, 15),
          (10_516_291.59, 1_133_422.54, 19), (21_032_583.18, 3_131_517.94, 23), (31_548_874.77, 5_550_265.01, 27),
          (47_323_312.16, 9_809_363.10, 31), (70_984_968.25, 17_144_476.49, 35)]
TOPE_SIPA = 4_967_183.95  # ANSES Res. 327/2026, diciembre 2026
APORTES = 0.11 + 0.03 + 0.03  # jubilación + PAMI + obra social
CBT_HOGAR2_NOV = 1_697_128  # INDEC, noviembre 2026
CBA_AE_NOV = 245_193.09
TASA_USD = 0.015  # BNA plazo fijo en dólares 180-269 días, 1,50% (15/12/2026)
IVA, PERCEPCION, IIBB = 0.21, 0.30, 0.02  # Ley 27.430, RG 5617, IIBB CABA servicios digitales

def impuesto(gnsi):
    if gnsi <= 0: return 0.0
    tramo = [t for t in ESCALA if gnsi > t[0]][-1]
    return tramo[1] + (gnsi - tramo[0]) * tramo[2] / 100

def gn_anual(bruto, tope=TOPE_SIPA):
    return 13 * bruto - 13 * min(bruto, tope) * APORTES

def ganancias_anual(bruto, deducciones=0.0, hijos=0, tope=TOPE_SIPA):
    personales = (GNI + ESPECIAL_EMPL + hijos * HIJO) * (1 + 1 / 12)  # + doceava parte (tabla anual ARCA)
    return impuesto(gn_anual(bruto, tope) - deducciones - personales)

def bruto_desde_neto(neto):
    f = lambda b: (gn_anual(b) - ganancias_anual(b)) / 13 - neto
    x0, x1 = neto, neto * 1.6
    for _ in range(100):
        f0, f1 = f(x0), f(x1)
        if f1 == f0: break
        x2 = x1 - f1 * (x1 - x0) / (f1 - f0)
        x0, x1 = x1, x2
        if abs(x1 - x0) < 1e-6: break
    return x1

# ---------- Diagnóstico ----------
def pesos(x, dl):
    if not x or x.get('m') is None: return 0.0
    return float(x['m']) * (dl if x.get('c') == 'USD' else 1)

def totales(d):
    dl = float(d.get('dolar_referencia') or 1520)
    s = lambda o: sum(pesos(v, dl) for v in (o or {}).values())
    ing = s(d.get('ingresos'))
    fij = s(d.get('gastos_fijos')) + pesos((d.get('deudas') or {}).get('cuotas_tarjeta'), dl)
    var = s(d.get('gastos_variables'))
    gas = fij + var
    aho = ing - gas
    ahorros = float(d.get('ahorro_ars') or 0) + float(d.get('ahorro_usd') or 0) * dl
    return dict(dl=dl, ingresos=ing, fijos=fij, variables=var, gastos=gas, ahorro=aho,
                tasa=aho / ing if ing > 0 else None, ahorros=ahorros, meses=ahorros / gas if gas > 0 else None)

def redondeo_js(x):  # Math.round de JavaScript (mitades hacia arriba)
    return math.floor(x + 0.5)

def meses_hasta(f):
    if not f or len(f) != 7: return None
    y, m = int(f[:4]), int(f[5:])
    return (y - HOY[0]) * 12 + (m - HOY[1])

def objetivos(d):
    xs = [(i, o) for i, o in enumerate(d.get('objetivos') or []) if o and o.get('que') and float(o.get('monto') or 0) > 0]
    xs.sort(key=lambda t: (meses_hasta(t[1].get('fecha')) if meses_hasta(t[1].get('fecha')) is not None else math.inf, t[0]))
    return [o for _, o in xs]

def meta_usd(o, dl): return float(o['monto']) if o.get('moneda') == 'USD' else float(o['monto']) / dl

def necesario(d, t):
    """Ahorro mensual mínimo (pesos) para cumplir a tiempo los objetivos con fecha dentro de 10 años,
    pagando cada uno en su fecha. Fórmula cerrada del valor futuro, objetivo por objetivo."""
    dl, r = t['dl'], (1 + TASA_USD) ** (1 / 12) - 1
    obs = [o for o in objetivos(d) if meses_hasta(o.get('fecha')) is not None and 0 < meses_hasta(o.get('fecha')) <= 120]
    if not obs: return None
    S = max(0, t['ahorros']) / dl
    req = 0.0
    for k, o in enumerate(obs):
        p = meses_hasta(o['fecha'])
        deuda = meta_usd(o, dl) + sum(meta_usd(q, dl) * (1 + r) ** (p - meses_hasta(q['fecha'])) for q in obs[:k]) - S * (1 + r) ** p
        A = ((1 + r) ** p - 1) / r
        req = max(req, deuda / A)
    return max(0.0, req) * dl

def simular(d, t, mensual):
    """Mes a mes: rinde, suma el ahorro y paga cada objetivo en orden cuando llega su fecha y alcanza la plata."""
    dl, r = t['dl'], (1 + TASA_USD) ** (1 / 12) - 1
    obs, saldo, hitos, k = objetivos(d), t['ahorros'] / dl, [], 0
    for m in range(0, 121):
        if m: saldo = saldo * (1 + r) + mensual / dl
        while k < len(obs):
            pz = meses_hasta(obs[k].get('fecha'))
            if saldo + 0.005 >= meta_usd(obs[k], dl) and (pz is None or pz <= m):
                saldo -= meta_usd(obs[k], dl); hitos.append(m); k += 1
            else: break
    return hitos + [None] * (len(obs) - len(hitos))

def indice(d):
    t = totales(d)
    if not t['gastos'] > 0 or not t['ingresos'] > 0:  # sin gastos o sin ingresos no se puede medir
        p1 = p2 = None
    else:
        x = t['tasa']
        p1 = 0 if x <= 0 else 400 * x if x <= .2 else 80 + 100 * (x - .2) if x <= .4 else 100
        f, v = t['fijos'] / t['ingresos'], t['variables'] / t['ingresos']
        p2 = 100 - 200 * (max(0, f - .5) + max(0, v - .3))
    p3 = None if t['meses'] is None else t['meses'] / 6 * 100
    nec = necesario(d, t)
    p4 = None if nec is None else 100 if nec <= 0.5 else 0 if t['ahorro'] <= 0 else min(1, t['ahorro'] / nec) * 100
    lim = lambda v: None if v is None else max(0, min(100, redondeo_js(v)))
    pil = dict(ahorro=lim(p1), gastos=lim(p2), patrimonio=lim(p3), objetivo=lim(p4))
    vals = [v for v in pil.values() if v is not None]
    return pil, (redondeo_js(sum(vals) / len(vals)) if vals else None), nec

def recuperables(d):
    t, dl, out = totales(d), totales(d)['dl'], {}
    F = d.get('gastos_fijos') or {}
    g = lambda k: pesos(F.get(k), dl)
    paga = False
    if d.get('ocupacion') == 'En relación de dependencia' and pesos((d.get('ingresos') or {}).get('sueldo'), dl) > 0:
        b = bruto_desde_neto(pesos(d['ingresos']['sueldo'], dl))
        hijos = min(int(d.get('personas_a_cargo') or 0), 4)
        sin = ganancias_anual(b)
        paga = sin > 0
        if paga:
            gn = gn_anual(b)
            ded = 0.0
            if d.get('vivienda_tipo') == 'alquilada' and g('alquiler') > 0: ded += min(0.4 * 12 * g('alquiler'), GNI)
            if g('domestico') > 0: ded += min(12 * g('domestico'), GNI)
            if g('prepaga') > 0: ded += min(12 * g('prepaga'), 0.05 * gn)
            if hijos and g('cuota_escolar') + g('gastos_escolares') > 0: ded += min(12 * (g('cuota_escolar') + g('gastos_escolares')), 0.4 * GNI)
            if g('psicologo') > 0: ded += min(0.4 * 12 * g('psicologo'), 0.05 * gn)
            ahorro = round(sin - ganancias_anual(b, ded, hijos))
            if ahorro > 0 or hijos: out['siradig'] = ahorro if ahorro > 0 else None
    perc = sum(pesos(x, dl) / (1 + IVA + PERCEPCION + IIBB) * PERCEPCION for x in F.values()
               if x and x.get('sub') and x['sub'].get('pago') == 'pesos' and x['sub'].get('imp') != 'incluidos' and pesos(x, dl) > 0)
    if perc > 0: out['percepciones'] = round(perc * 12)
    if 0 < t['ingresos'] <= 3 * CBT_HOGAR2_NOV and (g('luz') > 0 or g('gas') > 0): out['subsidio'] = None
    return out, paga

# Inflación personal: canasta propia (gastos en pesos) con las variaciones de cada división del IPC del INDEC.
DIV = {'01': ['supermercado'], '03': ['indumentaria'], '04': ['alquiler', 'expensas', 'luz', 'gas', 'agua'],
       '05': ['mantenimiento', 'domestico', 'ninera', 'lavanderia'], '06': ['prepaga', 'psicologo', 'medicamentos'],
       '07': ['nafta', 'transporte_publico', 'uber', 'peajes', 'service_auto', 'cochera'], '08': ['internet', 'celular', 'cable', 'nube'],
       '09': ['gimnasio', 'deportes', 'salidas', 'viajes', 'extraescolares', 'netflix', 'hbo', 'prime', 'disney', 'appletv', 'paramount', 'spotify', 'youtube', 'diarios', 'mascota_alimento', 'veterinaria', 'otras_suscripciones'],
       '10': ['cuota_escolar', 'gastos_escolares', 'cursos'], '11': ['comidas_afuera', 'delivery', 'delivery_plus'],
       '12': ['peluqueria', 'insumos_hijos', 'seguro_auto', 'seguro_hogar', 'seguro_vida', 'chatgpt', 'claude', 'linkedin'],
       '0': ['compras_impulsivas', 'hormiga', 'regalos']}
def inflacion(d, ipc):
    todo = dict(d.get('gastos_fijos') or {}); todo.update(d.get('gastos_variables') or {})
    if d.get('vivienda_tipo') == 'propia': todo.pop('alquiler', None)
    w = {c: sum(float(todo[k]['m']) for k in ks if todo.get(k) and todo[k].get('c') != 'USD' and todo[k].get('m')) for c, ks in DIV.items()}
    w = {c: v for c, v in w.items() if v > 0}
    if not w: return None
    hasta = max(p for (c, p) in ipc if c == '0'); y, m = int(hasta[:4]), int(hasta[5:]); desde = f'{y-1}-{m:02d}'
    tot = sum(w.values())
    personal = sum(v / tot * (ipc[(c, hasta)] / ipc[(c, desde)] - 1) for c, v in w.items())
    return dict(personal=personal, general=ipc[('0', hasta)] / ipc[('0', desde)] - 1)

if __name__ == '__main__':
    C = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'clientes.json'))
    J = json.load(open(sys.argv[2] if len(sys.argv) > 2 else 'js.json'))
    ipc = {}
    for x in open(__import__('os').path.join(__import__('os').path.dirname(__file__), 'ipc.txt')).read().strip().split(','):
        c, p, v = x.split(':'); ipc[(c, p)] = float(v)
    fallas, chequeos = [], 0
    def cmp(n, campo, a, b, tol=0.5):
        global chequeos
        chequeos += 1
        if a is None or b is None:
            if a is not b and not (a is None and b is None): fallas.append((n, campo, a, b))
        elif abs(a - b) > tol: fallas.append((n, campo, a, b))
    for n, d in C.items():
        t, j = totales(d), J[n]
        for k in ['ingresos', 'fijos', 'variables', 'gastos', 'ahorro', 'ahorros']: cmp(n, k, t[k], j[k])
        cmp(n, 'tasa', t['tasa'], j['tasa'], 1e-9); cmp(n, 'meses', t['meses'], j['meses'], 1e-9)
        pil, tot, nec = indice(d)
        for k, v in pil.items(): cmp(n, 'pilar ' + k, v, j['pilares'][k], 0)
        cmp(n, 'Índice', tot, j['total'], 0)
        cmp(n, 'ahorro necesario', nec, j['necesita'], 10)
        h = simular(d, t, t['ahorro'])
        for k, (a, b) in enumerate(zip(h, j['hitos'])): cmp(n, f'objetivo {k+1}: mes', a, b, 0)
        rec, paga = recuperables(d)
        cmp(n, 'paga Ganancias', float(paga), float(j['pagaGanancias']), 0)
        for k in set(rec) | set(j['recuperables']):
            cmp(n, 'recuperable ' + k, rec.get(k, -1) if k in rec else -1, j['recuperables'].get(k, -1) if k in j['recuperables'] else -1, 1)
        inf = inflacion(d, ipc)
        if inf or j['inflacion']:
            cmp(n, 'inflación personal', inf and inf['personal'], j['inflacion'] and j['inflacion']['personal'], 1e-9)
            cmp(n, 'inflación general', inf and inf['general'], j['inflacion'] and j['inflacion']['general'], 1e-9)
    print(f'{chequeos} comparaciones, {len(fallas)} diferencias')
    for f in fallas: print('  DIFERENCIA', f)
    sys.exit(1 if fallas else 0)
