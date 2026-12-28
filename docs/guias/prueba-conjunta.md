# Prueba conjunta con el ERP

La tienda y el ERP real funcionando juntos, con ventas en caja al mismo tiempo y apagando cada sistema a mitad de una compra (W10). **Se repite en el VPS antes de publicar.**

## Resultado del 2026-12-28

Copia desechable del ERP (`8f1c403`: API, worker y base) y la tienda, en un equipo local de 4 núcleos y 8 GB. Pasarela y SUNAT simuladas.

### Caja y web por las mismas unidades

16 unidades en una tienda. A la vez: dos cajas vendiendo de una en una, seis personas reservando en la web y 20 visitas sin pausa. Dos corridas, con el mismo resultado:

- 10 vendidas en caja y 6 reservadas en la web: **16 exactas, ninguna de más**. A las cajas que llegaron tarde el ERP les dijo que no había stock.
- Más de 760 visitas por corrida, ninguna con error.
- Cada venta en caja tardó 0.16 s sin carga y 0.24 s con carga (mediana); en la segunda corrida, con el equipo casi sin memoria, 0.28 s y 0.67 s. Todo compartía el mismo equipo: en el VPS hay que volver a medirlo.

### Un sistema se cae a mitad de la compra

| Qué se cae                                      | Qué ve la clienta                     | Al volver                            |
| ----------------------------------------------- | ------------------------------------- | ------------------------------------ |
| La API del ERP, justo al reservar               | «No sabemos si llegó tu pedido»       | Reintenta: un solo pedido            |
| La base del ERP, al reservar                    | El botón espera                       | Un solo pedido                       |
| La tienda, al reservar                          | La página de error propia             | El pedido ya aparece reservado: uno  |
| La base de la tienda, al reservar               | El botón espera                       | Un solo pedido                       |
| La API del ERP, después de pagar                | «No pagues otra vez»                  | Reenvía: una venta y un cobro        |
| La tienda, después de pagar (avisa la pasarela) | Al volver a entrar, «Pago confirmado» | Una venta y un cobro                 |
| La base del ERP, después de pagar               | «No sabemos si se registró tu pago»   | Reenvía: una venta y un cobro        |
| La tienda, mientras la caja agota un producto   | —                                     | Recibe lo pendiente y dice «Agotado» |

Al final, los dos sistemas tenían los mismos pedidos, la reconciliación encontró 0 diferencias y ninguna existencia quedó negativa ni reservada de más.

## Lo que no cubre

- Izipay y SUNAT reales, el correo real y dos servidores separados por internet.
- Los pagos se probaron con `next dev`: el build de producción rechaza la pasarela simulada. La caja, las reservas y la carga, con el build de producción.
- Cortes de luz del servidor o pérdida del disco: eso es de los respaldos del ERP y del VPS.

## Cómo repetirla en el VPS

Con datos de prueba y antes de abrir al público:

1. Elegir un producto con pocas unidades en **una** tienda y anotar cuántas hay. La web ofrece una menos: es la del exhibidor.
2. Correr la carga contra la tienda y, a la vez, vender en dos cajas y reservar desde varios celulares hasta agotarlo. Ventas + reservas debe dar las unidades que había, y la caja debe sentirse normal.
3. Repetir la tabla de arriba deteniendo un contenedor cada vez. Después de cada caso: un solo pedido, una sola venta y un solo cobro.
4. Correr `pnpm reconciliar`: 0 diferencias. `/api/salud`: 200.
5. Anotar aquí la fecha y los números.
