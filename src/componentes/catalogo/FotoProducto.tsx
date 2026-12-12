import Image from "next/image";
import type { Foto } from "@/catalogo/tipos";
import { MarcadorFoto } from "@/componentes/portada/MarcadorFoto";

// Foto principal de un producto o color. Sin foto (aún no descargada o sin subir) se muestra el
// marcador de siempre: nunca se improvisan imágenes. La foto se muestra entera, sin recortar
// (el ERP no recorta a cuadrado). Next la reduce al tamaño de cada pantalla y la guarda en caché.

export function FotoProducto({
  foto,
  alt,
  sizes,
  prioridad = false,
  className,
  marcador,
}: {
  foto: Foto | null | undefined;
  /** Vacío si el nombre ya está al lado (tarjetas y carrito): así no se lee dos veces. */
  alt: string;
  /** El atributo `sizes`: qué ancho ocupa en cada pantalla. */
  sizes: string;
  /** Solo para la imagen principal de la página (la más grande a la vista). */
  prioridad?: boolean;
  /** Forma y fondo del contenedor (por ejemplo, `aspect-square rounded-xl`). */
  className: string;
  marcador: { texto: string; detalle?: string };
}) {
  if (!foto) {
    return (
      <MarcadorFoto
        texto={marcador.texto}
        detalle={marcador.detalle}
        className={`${className} bg-aspire-lavanda text-noche-4`}
      />
    );
  }
  return (
    <div className={`relative overflow-hidden bg-white ${className}`}>
      <Image
        src={`/fotos/${foto.clave}`}
        alt={alt}
        fill
        sizes={sizes}
        priority={prioridad}
        className="object-contain"
      />
    </div>
  );
}
