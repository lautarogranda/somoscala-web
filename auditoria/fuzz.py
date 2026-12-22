import json, random
random.seed(7)
F=['alquiler','expensas','domestico','luz','gas','agua','internet','celular','prepaga','psicologo','medicamentos','gimnasio','cuota_auto','cuota_escolar','gastos_escolares','seguro_auto','patente','mascota_alimento']
V=['supermercado','comidas_afuera','delivery','nafta','uber','indumentaria','compras_impulsivas','salidas','viajes','hormiga','regalos']
SUBS=['netflix','spotify','chatgpt','disney','hbo','nube']
def m(lo,hi): return {'c':'ARS','m':random.randint(lo,hi)//1000*1000}
C={}
for i in range(400):
    dl=random.choice([1450,1520,1625,1650,1700])
    d={'dolar_referencia':dl,'ocupacion':random.choice(['En relación de dependencia','En relación de dependencia','Monotributista o independiente','Jubilado/a']),
       'convivencia':random.choice(['Solo/a','En pareja','En pareja con hijos']),'personas_a_cargo':random.choice([0,0,1,2,5]),
       'vivienda_tipo':random.choice(['alquilada','propia',None]),'fondo_meses_objetivo':random.choice([0,3,6,None]),
       'ahorro_ars':random.choice([None,0,random.randint(0,60_000_000)]),'ahorro_usd':random.choice([None,0,random.randint(0,80_000)]),
       'deudas':{'tarjeta':random.choice(['pago_total','pago_parcial','no_uso',None]),'cuotas_tarjeta':random.choice([None,m(0,800000)])},
       'ingresos':{},'gastos_fijos':{},'gastos_variables':{},'objetivos':[]}
    if random.random()<0.95:
        d['ingresos']['sueldo']=m(300_000,15_000_000)
        if d['ocupacion']=='En relación de dependencia': d['ingresos']['aguinaldo']={'c':'ARS','m':round(d['ingresos']['sueldo']['m']/12),'auto':True}
    if random.random()<0.3: d['ingresos']['independiente']={'c':'USD','m':random.randint(100,6000)}
    for k in random.sample(F,random.randint(0,len(F))):
        d['gastos_fijos'][k]= {'c':'USD','m':random.randint(200,2500)} if k=='alquiler' and random.random()<0.2 else m(5000,1_500_000)
    for k in random.sample(SUBS,random.randint(0,len(SUBS))):
        d['gastos_fijos'][k]={'c':'ARS','m':random.randint(5000,60000),'sub':{'imp':random.choice(['exterior','exterior','incluidos']),'pago':random.choice(['pesos','pesos','dolares']),'plan':'x'}}
    for k in random.sample(V,random.randint(0,len(V))): d['gastos_variables'][k]=m(5000,2_000_000)
    for j in range(random.choice([0,1,2,3])):
        y=random.choice([2026,2027,2027,2028,2029,2031,2036,2040,2055]); mo=random.randint(1,12)
        d['objetivos'].append({'que':'Obj %d'%j,'fecha':random.choice(['%d-%02d'%(y,mo),'%d-%02d'%(y,mo),None]),
            'monto':random.choice([None,random.randint(1000,300000)]),'moneda':random.choice(['USD','ARS'])})
        if d['objetivos'][-1]['moneda']=='ARS' and d['objetivos'][-1]['monto']: d['objetivos'][-1]['monto']*=1000
    C['caso %d'%i]=d
json.dump(C,open('fuzz.json','w'))
