import type { Metadata } from "next";
import { PorConfirmar, SeccionLegal as Seccion } from "@/componentes/legal/PiezasLegales";
import { MarcoPagina } from "@/componentes/MarcoPagina";
import { tiendasDeRecojo } from "@/pedidos/servidor";
import { direccionDeTienda } from "@/pedidos/tiendas";

export const metadata: Metadata = {
  title: "Nuestras tiendas",
  description: "Dónde encontrar las tiendas de Aspire en Lima.",
  alternates: { canonical: "/tiendas" },
};

// Direcciones y horarios son los del ERP, los mismos que se ven al elegir recojo en el checkout.
export default async function PaginaTiendas() {
  const tiendas = await tiendasDeRecojo();
  return (
    <MarcoPagina>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 lg:py-12">
        <h1 className="mb-6 font-display text-3xl font-bold text-aspire-azul sm:text-4xl">
          Nuestras tiendas
        </h1>
        {tiendas?.length ? (
          tiendas.map((tienda) => (
            <Seccion key={tienda.id} titulo={tienda.nombre}>
              <p>{direccionDeTienda(tienda)}</p>
              <p>{tienda.horario ?? <PorConfirmar>horario de atención</PorConfirmar>}</p>
            </Seccion>
          ))
        ) : (
          <p className="text-base text-aspire-noche">
            Ahora no podemos mostrar las direcciones de nuestras tiendas. Vuelve a intentarlo en
            unos minutos.
          </p>
        )}
      </div>
    </MarcoPagina>
  );
}
