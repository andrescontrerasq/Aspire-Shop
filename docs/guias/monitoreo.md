# Monitoreo

Cómo enterarse de que algo falla sin esperar a que lo diga una clienta (W10).

## `/api/salud`

Responde **200** si todo va bien y **503** si algo falla:

```json
{ "base": "ok", "reconciliacion": "ok" }
```

- `base`: la base contesta en menos de 3 segundos.
- `reconciliacion`: `atrasada` si no terminó ninguna en las últimas 26 horas (corre cada noche). En una instalación nueva sale así hasta la primera corrida.
- Es pública y no dice la causa. Consulta la base como mucho una vez cada 10 segundos.

Al publicar, un vigilante externo la revisa cada pocos minutos y avisa por correo si no da 200. **No sirve para que Docker reinicie el contenedor:** una reconciliación atrasada no se arregla reiniciando, y la tienda funciona sin base con su última copia.

## Avisos de errores (Sentry)

Apagados mientras `SENTRY_DSN` esté vacío. Para encenderlos: crear la cuenta y un proyecto de Node.js en Sentry, y poner su DSN en el `.env` del servidor. Con el primer error real, comprobar que llegó.

**Qué se envía:** el tipo y el código del error, el archivo y la línea, la ruta sin sus valores (`/checkout/pedido/[numero]`) y el código de referencia que vio la clienta.

**Qué nunca se envía:** el mensaje del error, la dirección visitada, cookies, cabeceras, IP ni datos de la persona, del pedido o del pago. No es un filtro: `src/monitoreo/aviso.ts` arma el aviso solo con lo de la primera lista.

- Máximo 20 avisos por minuto y 3 segundos por envío. Si Sentry falla, la tienda sigue igual.
- Solo errores del servidor. Los del navegador no se envían: el SDK pesaría más de lo que permite el [presupuesto](rendimiento.md).
- El archivo y la línea son los del código compilado.

## Registros del servidor

Next escribe los errores que nadie resolvió, y el de una consulta fallida trae sus valores (un correo, un documento). `src/monitoreo/registro.ts` los cambia por el código y el lugar del error antes de escribirlos. Para registrar un error propio se usa `reportarError("lugar", error)`, nunca `console.error(error)`.
