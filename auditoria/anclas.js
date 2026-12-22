// Comprobación contra cifras publicadas por terceros
globalThis.window=globalThis; globalThis.document={getElementById(){return null},createElement(){return {}},head:{appendChild(){}},body:{appendChild(){}}};
require(__dirname + '/../public/assets/cala-diagnostico.js');
const D=calaDiag, G=D.GANANCIAS; let ok=0, mal=0;
const chk=(t,a,b,tol)=>{ const bien=Math.abs(a-b)<=tol; bien?ok++:mal++; console.log((bien?'OK   ':'FALLA')+' '+t+': plataforma '+a.toFixed(2)+' · fuente '+b.toFixed(2)); };
// 1) Escala art. 94 anual 2026 (ARCA): impuesto en cada límite de tramo = columna "Pagarán" del tramo siguiente
[[2336953.69,116847.68],[4673907.36,327173.52],[7010861.05,607607.96],[10516291.59,1133422.54],[21032583.18,3131517.94],[31548874.77,5550265.01],[47323312.16,9809363.10],[70984968.25,17144476.49]]
  .forEach(([x,p])=>chk('Escala ARCA, impuesto a $'+x.toLocaleString('es-AR'),D.escalaGanancias(x),p,0.05));
// 2) Ejemplo publicado (richify.ai): bruto $6.000.000, soltero, tope SIPA de octubre $4.769.631,49 → impuesto anual $5.110.192
const t0=G.topeAportes; G.topeAportes=4769631.49;
chk('Ganancias anual, bruto $6.000.000 (richify.ai)',D.gananciasEmpleado(6000000,0,0),5110192,1);
G.topeAportes=t0;
// 3) Piso anual 2026 soltero sin hijos (iProfesional, 22/7/2026): bruto $3.504.574,20
let lo=2e6,hi=5e6; for(let i=0;i<80;i++){const m=(lo+hi)/2; if(D.gananciasEmpleado(m,0,0)>0) hi=m; else lo=m;}
chk('Piso de Ganancias, bruto mensual (iProfesional)',hi,3504574.20,1500);
// 4) Servicios digitales (calculadora cajatool.com): base $16.013,20 → IVA $3.362,77, percepción $4.803,96, IIBB $320,26
const tot=D.precioSuscripcion({precio:16013.2,moneda:'ARS',impuestos:'exterior'},'pesos',1650).m;
chk('Precio final de un servicio digital pagado en pesos',tot,16013.2+3362.77+4803.96+320.26,1);
// 5) INDEC: canasta y subsidio
chk('CBA adulto equivalente nov-2026 (INDEC)',D.CBA_ADULTO,245193,1);
chk('Tope SEF = 3 CBT hogar 2 nov-2026 (INDEC, Decreto 943/25)',D.SEF.tope,3*1697128,1);
console.log(ok+' OK, '+mal+' fallas');
