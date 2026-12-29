import { favoritosActuales } from "@/favoritos/servidor";
import { BotonFavorito } from "./BotonFavorito";

export async function Corazon({ codigo, nombre }: { codigo: string; nombre: string }) {
  const guardado = (await favoritosActuales()).includes(codigo);
  return <BotonFavorito codigo={codigo} nombre={nombre} guardado={guardado} />;
}
