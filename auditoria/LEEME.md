# Auditoría de fórmulas (diciembre 2026)

Dos controles para cada número que muestran el panel, Mi Cala y el informe PDF:

1. **Contra fuentes oficiales y publicadas** (`anclas.js`): escala del art. 94 de ARCA (columna "Pagarán"),
   un cálculo de Ganancias publicado, el piso de Ganancias publicado, los impuestos de un servicio digital,
   la canasta del INDEC y el tope de los subsidios de luz y gas.
2. **Contra un cálculo independiente** (`verificar.py`): reescrito desde las reglas, con métodos distintos
   (fórmula cerrada para los objetivos, columna "Pagarán" para la escala, secante para bruto/neto).
   Se corre sobre los clientes reales y sobre 400 casos al azar (`fuzz.py`).

Cómo correrlo (Node y Python, sin dependencias):

    node auditoria/js_out.js clientes.json > js.json && python3 auditoria/verificar.py clientes.json js.json
    python3 auditoria/fuzz.py && node auditoria/js_out.js fuzz.json > fuzz_js.json && python3 auditoria/verificar.py fuzz.json fuzz_js.json
    node auditoria/anclas.js

Los parámetros que cambian (tablas de ARCA, tope SIPA, canastas del INDEC, tasa de referencia en dólares)
están en `cala-diagnostico.js` con su fuente al lado, y repetidos a mano en `verificar.py`: si se actualiza uno
y no el otro, la verificación falla.
