import { ImageResponse } from "next/og";
import { AZUL_MARCA, pngComoDatos } from "./imagen-marca";

// Icono al guardar la tienda en la pantalla de inicio del iPhone. Sin esquinas: iOS las redondea.

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function IconoApple() {
  const isotipo = await pngComoDatos("isotipo-blanco.png");
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: AZUL_MARCA,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse no usa next/image */}
      <img src={isotipo} width={115} height={101} alt="" />
    </div>,
    size,
  );
}
