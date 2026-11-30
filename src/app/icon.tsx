import { ImageResponse } from "next/og";
import { AZUL_MARCA, pngComoDatos } from "./imagen-marca";

// Favicon: isotipo blanco sobre el azul de marca (proporción del PNG oficial, 512 × 448).

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default async function Icono() {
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
        borderRadius: 14,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse no usa next/image */}
      <img src={isotipo} width={42} height={37} alt="" />
    </div>,
    size,
  );
}
