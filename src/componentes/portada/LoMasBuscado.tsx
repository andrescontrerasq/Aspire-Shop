import type { ProductoDestacado } from "@/catalogo/tarjeta";
import { Seccion } from "./Seccion";
import { TarjetaProducto } from "./TarjetaProducto";

export function LoMasBuscado({ productos }: { productos: readonly ProductoDestacado[] }) {
  return (
    <Seccion
      id="lo-mas-buscado"
      titulo="Lo más buscado"
      enlace={{ texto: "Ver todo", ruta: "/productos" }}
    >
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-6 lg:grid-cols-4">
        {productos.map((producto) => (
          <li key={producto.nombre}>
            <TarjetaProducto producto={producto} />
          </li>
        ))}
      </ul>
    </Seccion>
  );
}
