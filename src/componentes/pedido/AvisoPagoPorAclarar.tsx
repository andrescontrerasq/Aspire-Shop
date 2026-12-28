import Link from "next/link";
import { ENLACE } from "@/componentes/cuenta/piezas";

/** Antes de pagar otro pedido: el anterior venció y quizá sí se cobró. */
export function AvisoPagoPorAclarar({ numero, enviado }: { numero: string; enviado: boolean }) {
  return (
    <div className="mb-6 flex flex-col gap-2 rounded-xl border-2 border-aspire-azul bg-white p-4 text-aspire-noche">
      <p>
        {enviado
          ? `Recibimos tu pago del pedido ${numero}, pero aún no está confirmado. No lo pagues otra vez.`
          : `Abriste el pago del pedido ${numero} y la reserva venció. Si ya pagaste, no pagues otra vez: revisa primero su estado.`}
      </p>
      <Link href={`/checkout/pedido/${numero}`} prefetch={false} className={ENLACE}>
        Ver el pedido {numero}
      </Link>
    </div>
  );
}
