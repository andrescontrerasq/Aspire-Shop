import { favoritosActuales } from "@/favoritos/servidor";
import { BotonFavorito } from "./BotonFavorito";

export async function Corazon({ codigo, nombre }: { codigo: string; nombre: string }) {
  // Si la base no responde, la página del producto se ve igual, con el corazón sin marcar.
  const guardado = (await favoritosActuales().catch((): string[] => [])).includes(codigo);
  return <BotonFavorito codigo={codigo} nombre={nombre} guardado={guardado} />;
}
