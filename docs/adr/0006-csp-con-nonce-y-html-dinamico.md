# 0006. CSP con nonce y HTML dinámico con caché de datos

**Estado:** Propuesta (2026-11-28) · **Aplica a:** `Aspire-Shop` · **Ajusta:** 0002 (escalabilidad)

## Contexto

La ADR 0004 exige CSP con nonce. La ADR 0002 proponía servir el catálogo como páginas estáticas desde la CDN. Las dos cosas no conviven: el nonce cambia en cada solicitud y una página estática se genera una sola vez, sin solicitud (documentación de Next 16, guía «Content Security Policy»). Next ofrece como alternativa SRI (hashes), marcada como experimental.

Experimento del 2026-11-28 (Next 16.4.6, build de producción, copia aparte del repo):

| Variante                                                   | Resultado                                                                                                                        | Tiempo de respuesta local (50 solicitudes) |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Estática + `experimental.sri` + `script-src 'self'`        | **No funciona**: 7 scripts en línea del App Router (`self.__next_f.push`) bloqueados, React no hidrata, los botones no responden | mediana 4.9 ms                             |
| Dinámica + nonce (`script-src 'nonce-…' 'strict-dynamic'`) | Funciona, 0 violaciones                                                                                                          | mediana 12.0 ms, p95 30.6 ms               |

SRI solo cubre los archivos `.js` externos, no los scripts en línea con los datos de cada página.

## Decisión

- **Nonce por solicitud en todas las páginas HTML** (`src/proxy.ts`), sin `'unsafe-inline'` en `script-src`.
- **Todo el HTML se renderiza por solicitud.** El layout raíz llama a `connection()` para que ninguna página quede estática por accidente.
- **Rendimiento por caché de datos, no de HTML:** el catálogo se lee de la base propia con caché en el servidor y se invalida con _cache tags_ cuando llega un evento del ERP. Con el ERP caído, la tienda sigue mostrando su copia.
- **La CDN sirve lo pesado:** `_next/static` (JS y CSS con hash), fuentes, imágenes optimizadas y `public/`. El HTML no se cachea en la CDN.
- **Una prueba e2e falla** si alguna página HTML sale sin nonce o con un nonce distinto al de la cabecera.

## Alternativas descartadas

- **Catálogo estático con `'unsafe-inline'` y nonce solo en carrito, cuenta y checkout.** Un XSS en el catálogo comparte origen con la cuenta y el carrito: puede actuar como el cliente. Debilitar la CSP en una página la debilita en todas.
- **Estática + SRI.** Rompe la hidratación (experimento arriba). Además es experimental.
- **Hashes de los scripts en línea por página.** Next no lo soporta; cada regeneración cambia los hashes.
- **Cachear en la CDN el HTML con nonce.** El nonce se repite entre visitantes y pierde su valor.
- **Partial Prerendering (PPR).** Incompatible con nonce según la documentación de Next.

## Consecuencias

- Cada página cuesta unos milisegundos de servidor. Para el tráfico previsto es despreciable; se escala con más contenedores (ERP-0019) y se mide en la W10.
- El catálogo necesita su capa de caché de datos e invalidación por eventos desde la W2.
- Sin ISR ni PPR mientras se use nonce.
- **Revisar** si Next agrega soporte de hashes para los scripts en línea: entonces se evalúa volver a páginas estáticas con una ADR que reemplace esta.
