// Exporta lo que calcula la plataforma (JS) para cada cliente, para compararlo con el cálculo independiente
globalThis.window=globalThis; globalThis.document={getElementById(){return null},createElement(){return {}},head:{appendChild(){}},body:{appendChild(){}}};
require(__dirname + '/../public/assets/cala-diagnostico.js'); require(__dirname + '/../public/assets/cala-evolucion.js');
const D=calaDiag,E=calaEvo, fs=require('fs');
const C=JSON.parse(fs.readFileSync(process.argv[2]||'clientes.json'));
const ipc=fs.readFileSync(__dirname + '/ipc.txt','utf8').trim().split(',').map(x=>{const [d,p,i]=x.split(':');return {division:d,periodo:p+'-01',indice:Number(i)}});
const out={};
for (const [n,d] of Object.entries(C)) {
  const c=D.calcular(d), ix=D.indiceCala(d), a=D.analizar(d), r=D.recuperables(d);
  const objs=D.objetivosOrdenados(d), pl=D.planObjetivos(objs,{ahorroMensual:c.ahorro,ahorros:c.ahorros,dolar:c.dolar},1);
  const inf=E.inflacionPersonal(d, ipc);
  out[n]={ingresos:c.ingresos,fijos:c.fijos,variables:c.variables,gastos:c.gastos,ahorro:c.ahorro,tasa:c.tasa,ahorros:c.ahorros,meses:c.mesesCubiertos,
    pilares:Object.fromEntries(ix.pilares.map(p=>[p.k,p.puntos])), total:ix.total, banda: ix.banda&&ix.banda.nombre,
    necesita:D.ahorroNecesario(objs,c.ahorros,c.dolar),
    hitos:pl.metas.map((m,k)=>pl.hitos[k]?pl.hitos[k].mes:null),
    recuperables:Object.fromEntries(r.items.map(i=>[i.k,i.anual])), pagaGanancias:r.pagaGanancias,
    bruto:d.ocupacion==='En relación de dependencia'&&d.ingresos.sueldo?D.brutoDesdeNeto(D.aPesos(d.ingresos.sueldo,c.dolar)):null,
    inflacion: inf? {personal:inf.personal, general:inf.general}: null,
    mejoras:a.mejoras, revisar:a.revisar, conclusion:a.conclusion, lectura:a.lectura};
}
console.log(JSON.stringify(out));
