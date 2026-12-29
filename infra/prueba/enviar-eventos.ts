// Solo para infra/probar-despliegue.sh: hace de ERP y manda el catálogo de ejemplo firmado, por HTTP,
// a la tienda ya instalada. Así se comprueba que su usuario de base alcanza para guardarlo.
import { eventosDeEjemplo } from "@/catalogo/sembrar";
import { firmar } from "@/eventos/firma";

const secreto = process.env.EVENTOS_SECRETO_ACTUAL ?? "";
const eventos = eventosDeEjemplo();
let aceptados = 0;
for (let i = 0; i < eventos.length; i += 100) {
  const lote = eventos.slice(i, i + 100);
  const cuerpo = JSON.stringify({ eventos: lote });
  const t = Math.floor(Date.now() / 1000);
  const respuesta = await fetch("http://tienda:3010/api/eventos", {
    method: "POST",
    headers: { "content-type": "application/json", "aspire-firma": firmar({ secreto, cuerpo, t }) },
    body: cuerpo,
  });
  if (!respuesta.ok) throw new Error(`La tienda respondió ${String(respuesta.status)}`);
  aceptados += lote.length;
}
console.log(`${String(aceptados)} eventos aceptados`);
