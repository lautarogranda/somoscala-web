import json
V='mariovadillo.com.ar'; VU='https://mariovadillo.com.ar/nacion-macro-y-santander-descuentos-de-hasta-30-en-noviembre-dias-topes-y-que-revisar-antes/'
MP='https://www.eldestapeweb.com/sociedad/dias-hay-descuentos-mercado-pago-supermercados-noviembre-2026-obtenerlos-202611199120'
DNI='https://www.minutouno.com/lifestyle/descuentos-jubilados-como-acceder-rebajas-las-compras-supermercado-n6348470'
JUB='https://www.eldestapeweb.com/sociedad/descuentos-supermercados-jubilados-anses-noviembre-2026-obtenerlos-20261116102647'
JUB2='https://www.iprofesional.com/actualidad/468611-jubilados-como-ahorrar-hasta-35-en-supermercados-en-noviembre'
A24='https://www.a24.com/previsional/jubilados-anses-noviembre-2026-que-supermercados-y-bancos-devuelven-40000-n1619738'
AMB='https://www.ambito.com/energia/combustibles-todas-las-promociones-noviembre-ahorrar-30-naftas-y-gasoil-n6345846'
IPN='https://www.iprofesional.com/energia/468036-ahorros-en-nafta-noviembre-llega-con-descuentas-de-hasta-el-30'
CHO='https://elchorrillero.com/nota/2026/11/06/675899-nafta-y-gasoil-estos-son-los-descuentos-de-ypf-shell-axion-y-puma-en-noviembre-2026/amp/'
EXA='https://examedia.com.ar/portada/post/88190620'
TRA='https://www.iprofesional.com/economia/468097-colectivos-y-subtes-como-recuperar-hasta-100-por-ciento-del-boleto-en-noviembre'
DNIT='https://www.eleco.com.ar/economia/cuenta-dni-brinda-un-reintegro-del-50-en-viajes-en-colectivo-y-subte-como-acceder-al-beneficio'
FAR='https://www.vocessaludables.com.ar/farmacias-los-descuentos-que-podes-sumar-al-de-tu-obra-social-o-prepaga/'
HIP='https://www.cuidaelmango.com/promociones/farmacity/banco-hipotecario'
NOV='2026-11-30'; DIC='2026-12-31'
NAFTAS='YPF, Shell, Axion, Puma y Gulf'
def P(rubro, comercio, medio, medios, pct, dias=(), como=None, tope=None, per=None, por=None, minimo=None, hasta=NOV, det=None, fuente=None, url=None, tipo='reintegro', canal=None, publico=None):
    return dict(rubro=rubro, comercio=comercio, medio=medio, medios=list(medios), porcentaje=pct, dias=list(dias), como_pagar=como, tope=tope, tope_periodo=per, tope_por=por, minimo=minimo, hasta=hasta, detalle=det, fuente=fuente, fuente_url=url, tipo=tipo, canal=canal, publico=publico)
L=[
# ---------------- Supermercados ----------------
P('super','Coto','Banco Nación',['nacion'],25,[2],'Con MODO BNA+ y tarjeta Visa',por='sin_tope',fuente=V,url=VU),
P('super','Makro','Banco Nación',['nacion'],20,[4],'Con MODO BNA+ y tarjeta Visa',20000,'mes',fuente=V,url=VU),
P('super','Blow Max','Banco Nación',['nacion'],15,[],'Con MODO BNA+ y tarjeta Visa',10000,'semana',minimo=60000,hasta='2026-12-29',fuente=V,url=VU),
P('super','Supermercados adheridos','Banco Nación',['nacion'],5,[],'Con MODO BNA+, cobrando la jubilación en el Nación',5000,'semana',det='Adicional para jubilados que cobran en el Nación. Tope de $ 20.000 por mes.',publico='jubilados',fuente='a24.com',url=A24),
P('super','Coto','Banco Macro',['macro'],25,[2],'QR desde la app Macro o MODO, con débito o crédito',por='sin_tope',fuente=V,url=VU),
P('super','ChangoMás','Banco Macro',['macro'],20,[1],'QR desde la app Macro o MODO',25000,None,hasta=DIC,det='La fuente no aclara si el tope es por semana o por mes.',fuente=V,url=VU),
P('super','Makro','Banco Macro',['macro'],20,[4],'QR desde la app Macro o MODO',20000,None,det='La fuente no aclara si el tope es por semana o por mes.',fuente=V,url=VU),
P('super','Coto','Santander',['santander'],30,[4],'Visa sin contacto desde el celular (NFC, Apple Pay o Google Pay). No vale con la tarjeta física',por='sin_tope',fuente=V,url=VU),
P('super','Jumbo','MODO (bancos adheridos)',['modo'],20,[2,4],'Con MODO o la app de tu banco',25000,'mes','banco',minimo=100000,det='Ofrecida por Nación, Macro, Santander y otros bancos adheridos a MODO.',fuente=V,url=VU),
P('super','Vea','MODO (bancos adheridos)',['modo'],20,[5],'Con MODO o la app de tu banco',25000,'mes','banco',minimo=100000,det='Ofrecida por Nación, Macro, Santander y otros bancos adheridos a MODO.',fuente=V,url=VU),
P('super','Vea','Mercado Pago',['mercadopago'],20,[1],'Con QR de Mercado Pago',tipo='descuento',det='Tope según la promo en la app.',fuente='eldestapeweb.com',url=MP),
P('super','Carrefour','Mercado Pago',['mercadopago'],15,[1,4],'Con QR de Mercado Pago en la línea de cajas',tipo='descuento',det='Tope según la promo en la app.',fuente='eldestapeweb.com',url=MP),
P('super','ChangoMás','Mercado Pago',['mercadopago'],15,[2],'Con QR de Mercado Pago (también MasOnline)',tipo='descuento',det='Tope según la promo en la app.',fuente='eldestapeweb.com',url=MP),
P('super','Día','Mercado Pago',['mercadopago'],15,[3],'Con QR de Mercado Pago (también Día Online)',tipo='descuento',det='Tope según la promo en la app.',fuente='eldestapeweb.com',url=MP),
P('super','Coto','Mercado Pago',['mercadopago'],25,[5],'Con QR de Mercado Pago',tipo='descuento',det='Tope según la promo en la app.',fuente='eldestapeweb.com',url=MP),
P('super','Makro','Mercado Pago',['mercadopago'],10,[5],'Con QR de Mercado Pago',tipo='descuento',fuente='eldestapeweb.com',url=MP),
P('super','Día','Cuenta DNI',['cuentadni'],20,[1],'Pagando con NFC desde Cuenta DNI',por='sin_tope',fuente='minutouno.com',url=DNI),
P('super','Carrefour','Cuenta DNI',['cuentadni'],10,[3],'Con Cuenta DNI',por='sin_tope',minimo=15000,fuente='minutouno.com',url=DNI),
P('super','Coto','Cuenta DNI',['cuentadni'],30,[4],'Con Cuenta DNI',por='sin_tope',fuente='minutouno.com',url=DNI),
P('super','ChangoMás','Cuenta DNI',['cuentadni'],20,[4],'Con Cuenta DNI',por='sin_tope',fuente='minutouno.com',url=DNI),
P('super','Coto','Jubilados y pensionados de ANSES',['jubilado'],10,[1,2,3,4],'Con cualquier medio, presentando el carnet de ANSES',por='sin_tope',tipo='descuento',det='Con exclusiones (carnes, electro y marcas seleccionadas).',publico='jubilados',fuente='eldestapeweb.com',url=JUB),
P('super','Carrefour','Jubilados y pensionados de ANSES',['jubilado'],10,[1,2,3],'Con cualquier medio, presentando el carnet de ANSES',35000,'mes',tipo='descuento',det='No incluye carnes ni electrodomésticos.',publico='jubilados',fuente='eldestapeweb.com',url=JUB),
P('super','Jumbo, Disco y Vea','Jubilados y pensionados de ANSES',['jubilado'],10,[1,2,3,4],'Con cualquier medio, presentando el carnet de ANSES',por='sin_tope',tipo='descuento',det='20% en perfumería y limpieza. No incluye electrodomésticos.',publico='jubilados',fuente='iprofesional.com',url=JUB2),
P('super','Día','Jubilados y pensionados de ANSES',['jubilado'],10,[1],'Con cualquier medio, presentando el carnet de ANSES',2000,'compra',tipo='descuento',det='Acumulable con otras promociones.',publico='jubilados',fuente='a24.com',url=A24),
P('super','ChangoMás','Jubilados y pensionados de ANSES',['jubilado'],10,[],'Con cualquier medio, presentando el carnet de ANSES',12000,'compra',tipo='descuento',det='Tope de $ 50.000 por mes. No incluye carnes ni electro.',publico='jubilados',fuente='eldestapeweb.com',url=JUB),
# ---------------- Combustible ----------------
P('nafta',NAFTAS,'Banco Nación',['nacion'],20,[5],'Con MODO BNA+ y Visa o Mastercard',10000,None,'cuenta',det='Las fuentes no coinciden en si el tope es semanal o mensual: verificalo en BNA+.',fuente='ambito.com',url=AMB),
P('nafta',NAFTAS,'Banco Columbia',['columbia'],20,[5],'Con MODO y Visa o Mastercard',16000,'mes','cuenta',fuente='ambito.com',url=AMB),
P('nafta','YPF','Banco Macro',['macro'],20,[3],'Visa crédito, con QR desde la app Macro o MODO',10000,None,hasta='2027-03-31',fuente=V,url=VU),
P('nafta','YPF','Banco Ciudad',['ciudad'],10,[0],'Con MODO y Visa o Mastercard',10000,'mes',det='Si cobrás el sueldo o la jubilación en el Ciudad: 20% con tope de $ 20.000.',fuente='elchorrillero.com',url=CHO),
P('nafta','YPF','ICBC',['icbc'],15,[2],'Con MODO y Visa o Mastercard crédito',15000,'mes','cuenta',det='Solo para clientes con cuenta sueldo.',fuente='ambito.com',url=AMB),
P('nafta','YPF','Santander',['santander'],15,[4],'Visa crédito o débito desde la App YPF',20000,'mes',det='Solo para clientes suscriptos a Sorpresa Santander.',fuente='ambito.com',url=AMB),
P('nafta','YPF','App YPF',['mastercard'],10,[1],'Mastercard desde la App YPF',6000,'semana',fuente='ambito.com',url=AMB),
P('nafta','YPF','App YPF',['appypf'],6,[],'Pagando desde la App YPF, cargando entre las 0 y las 6',por='sin_tope',tipo='descuento',fuente='examedia.com.ar',url=EXA),
P('nafta','YPF','Personal Pay',['personalpay'],10,[2],'Con Personal Pay desde la App YPF',5000,'compra',det='Hasta 2 operaciones.',fuente='ambito.com',url=AMB),
P('nafta','Shell','Banco Supervielle',['supervielle'],10,[0],'Con MODO y Visa débito',10000,'mes','cuenta',fuente='ambito.com',url=AMB),
P('nafta','Shell (V-Power)','Shell Box',['shellbox'],10,[3],'Desde la app Shell Box',5000,'semana',det='Solo combustibles V-Power.',fuente='ambito.com',url=AMB),
P('nafta','Axion','Banco Galicia',['galicia'],10,[1],'Con MODO',10000,None,det='Clientes Éminent: 15% con tope de $ 15.000.',fuente='elchorrillero.com',url=CHO),
P('nafta','Axion','Banco Macro',['macro'],20,[3],'Desde la app ON, pagando con MODO',8000,'mes',det='Clientes Selecta: 30% con tope de $ 20.000 por mes.',fuente='iprofesional.com',url=IPN),
P('nafta','Axion (Quantium)','App ON',['appon'],10,[1,5],'Desde la app ON de Axion',7000,'mes',det='El tope va de $ 7.000 a $ 14.000 por mes según tu nivel en ON.',fuente='ambito.com',url=AMB),
P('nafta','Puma','Santander',['santander'],15,[2],'Desde la app Puma Pris con tarjeta de crédito',10000,'mes',fuente='iprofesional.com',url=IPN),
P('nafta','Gulf','Mercado Pago',['mercadopago'],10,[2,4],'Desde la app de Mercado Pago',7000,'mes','cuenta',minimo=40000,fuente='ambito.com',url=AMB),
P('nafta','Gulf','Naranja X',['naranjax'],10,[6,0],'Con tarjeta de crédito Naranja X',3000,'compra',fuente='ambito.com',url=AMB),
# ---------------- Farmacias ----------------
P('farmacia','Farmacity','Santander',['santander'],15,[2],'Visa desde MODO, con 3 cuotas sin interés',9000,'mes',det='Clientes Sorpresa: 25% con tope de $ 15.000 por mes.',fuente='vocessaludables.com.ar',url=FAR),
P('farmacia','Farmacity','Banco Hipotecario',['hipotecario'],25,[1],'Con tarjeta del Hipotecario',10000,None,fuente='cuidaelmango.com',url=HIP),
P('farmacia','Farmacias adheridas','Banco Nación',['nacion'],10,[],'Cobrando la jubilación en el Nación',None,None,det='Adicional para jubilados que cobran en el Nación.',publico='jubilados',fuente=V,url=VU),
# ---------------- Transporte ----------------
P('transporte','Colectivos y subte','Santander',['santander'],50,[],'QR Transporte desde la app Santander o MODO, con dinero en cuenta',8000,'mes',det='Clientes Sorpresa: 100% con tope de $ 16.000 por mes.',fuente='iprofesional.com',url=TRA),
P('transporte','Colectivos y subte','BBVA',['bbva'],100,[],'NFC con Mastercard crédito BBVA en Apple Pay o Google Pay',25000,'mes',fuente='iprofesional.com',url=TRA),
P('transporte','Colectivos y subte','Cuenta DNI',['cuentadni'],50,[],'"Pagar viaje con QR" desde Cuenta DNI',8000,'mes','persona',hasta=DIC,det='No hace falta inscribirse.',fuente='eleco.com.ar',url=DNIT),
P('transporte','Colectivos','Banco Galicia',['galicia'],50,[],'NFC desde el celular con Visa, Mastercard o débito Galicia',10000,'mes',fuente='iprofesional.com',url=TRA),
P('transporte','Colectivos y subte','Naranja X',['naranjax'],50,[],'QR Transporte desde la app, con dinero en cuenta',5000,'mes',hasta=DIC,det='El reintegro se acredita dentro de las 48 horas.',fuente='iprofesional.com',url=TRA),
P('transporte','Colectivos, subte y peajes','Naranja X',['naranjax'],50,[],'NFC con tarjeta Naranja X vinculada al celular',5000,'mes',hasta=DIC,det='Tope de $ 5.000 con Visa débito, $ 5.000 con Visa crédito y $ 15.000 con Mastercard.',fuente='iprofesional.com',url=TRA),
P('transporte','Colectivos y subte','Banco Macro',['macro'],20,[],'QR Transporte desde la app Macro o MODO, con dinero en cuenta',10000,'mes','persona',hasta=DIC,fuente='iprofesional.com',url=TRA),
P('transporte','Subte y colectivos adheridos','Banco Macro',['macro'],20,[],'NFC con Visa débito Macro en Apple Pay, Google Pay o MODO',10000,'mes','tarjeta',hasta=DIC,fuente='iprofesional.com',url=TRA),
]
for x in L: x['desde']=None
json.dump(L, open('/tmp/desc/lote.json','w'), ensure_ascii=False)
print(len(L))
