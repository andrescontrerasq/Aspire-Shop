import { ImageResponse } from "next/og";
import { AZUL_MARCA, pngComoDatos } from "./imagen-marca";

// Imagen que se ve al compartir un enlace (WhatsApp, redes): logo blanco sobre el azul de marca.
// Sin texto añadido: la marca no se rehace ni se inventan eslóganes.

export const alt = "Aspire";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ImagenParaCompartir() {
  const logo = await pngComoDatos("logo-blanco.png");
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
      <img src={logo} width={720} height={194} alt="" />
    </div>,
    size,
  );
}
