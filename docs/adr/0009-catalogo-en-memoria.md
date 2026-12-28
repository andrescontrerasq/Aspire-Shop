# 0009. Catálogo en la memoria del servidor

**Estado:** Aceptada (2026-12-28) · **Aplica a:** `Aspire-Shop` · **Ajusta:** 0002 (escalabilidad) y 0006 (caché de datos)

## Contexto

La ADR 0006 decidió guardar en caché los datos y no el HTML, e invalidar con _cache tags_ de Next. Nunca se construyó: cada visita leía siete tablas. Con 120 productos y 40 visitas a la vez, el 95 % de las páginas tardaba hasta 2 segundos, y con la base apagada la tienda entera daba error.

## Decisión

- **El catálogo ya armado vive en la memoria del proceso** (`src/catalogo/memoria.ts`). Next parte el servidor en paquetes: cada uno guarda su copia y comparten solo un contador de cambios.
- **Se renueva** en la visita siguiente a un evento del ERP o a una foto nueva, y como máximo cada 60 segundos. Los comandos que corren aparte (reconciliación, `fotos:sincronizar`) no pueden avisar: sus cambios se ven en ese plazo.
- **Si la base falla o tarda más de 1 segundo, se muestra la última copia** y se reintenta cada 5 segundos.
- **Los listados y la búsqueda muestran 24 productos por página**, con `?pagina=`.
- La regla no cambia: precio y stock los confirma el ERP al comprar. La copia solo es lo que se muestra.

## Alternativas descartadas

- **Caché de datos de Next (_cache tags_).** Guarda texto: habría que convertir y rearmar los importes en cada visita, y no da la última copia buena cuando la base falla.
- **Redis.** Otro servicio que mantener y que también se puede caer, para una sola instancia.
- **Consultas más finas por página.** Bajan el tiempo, pero la tienda sigue cayendo con la base.

## Consecuencias

- Medido en un equipo local de 4 núcleos con 300 productos y 40 visitas sin pausa: 95 % en 0.94 s y 72 páginas por segundo. Casi todo el tiempo restante es generar la página.
- La copia muere con el proceso: si la tienda arranca con la base apagada, el catálogo da error hasta que vuelva.
- Con varias instancias, solo se entera al instante la que recibe el evento; las demás, en 60 segundos. Si se escala así, se revisa.
- Lo prueban `memoria.test.ts`, `e2e-fallos/catalogo.spec.ts` y `pnpm medir:carga`.
