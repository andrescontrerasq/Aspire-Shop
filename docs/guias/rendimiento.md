# Presupuesto de rendimiento

Decisión: [ADR 0002](../adr/0002-stack-base.md). La mayoría de clientes entra desde el celular: la CI falla si una página pesa o tarda demasiado.

## Qué se mide

Portada, deporte, producto, búsqueda, carrito e ingreso, en el build de producción, con un celular simulado (procesador 4 veces más lento y red de 1.6 Mbps con 150 ms de espera). Tres cargas por página, sin caché; cuenta la mediana.

| Medida                               | Al empezar (2026-12-28) | Tope   | ¿Bloquea?  |
| ------------------------------------ | ----------------------- | ------ | ---------- |
| JavaScript                           | 150–160 KB              | 170 KB | Sí         |
| CSS                                  | 7.8 KB                  | 12 KB  | Sí         |
| Fuentes                              | 95 KB                   | 110 KB | Sí         |
| Saltos de contenido (CLS)            | 0                       | 0.1    | Sí         |
| Contenido principal visible (LCP)    | 0.9–1.1 s               | 2.5 s  | Sí         |
| Tiempo sin responder al cargar (TBT) | 223–418 ms              | 600 ms | Solo avisa |

Los pesos son lo que viaja por la red, ya comprimido, incluido lo que la página adelanta para la siguiente. CLS y LCP usan el límite «bueno» de Core Web Vitals. Los valores de la tabla son de un equipo local; la primera corrida de la CI dio los mismos pesos, LCP de 0.7–0.8 s y TBT de 105–121 ms. TBT depende mucho de la máquina: solo avisa hasta tener más datos de la CI.

## Cómo se corre

`pnpm test:e2e` lo corre al final, con las demás e2e. Para correrlo solo:

```
pnpm test:e2e:rendimiento
```

En la CI, la tabla con los valores sale en el resumen de la corrida. Los topes están en `e2e-rendimiento/presupuesto.spec.ts`.

## Si falla

1. Mira qué medida y qué página. Si suben todas las páginas, el cambio está en algo compartido (layout, cabecera, una dependencia).
2. JavaScript: revisa qué pasó a ser componente de cliente y si puede volver al servidor.
3. Subir un tope es una decisión: se justifica en el PR con lo que gana la clienta.

## Límites

- El catálogo de ejemplo casi no tiene fotos: **el peso de las imágenes se informa, pero no tiene tope**. Se define en la W10 con fotos reales.
- Es una simulación en una máquina de la CI, no lo que viven las clientas. Eso se medirá con la tienda publicada.
