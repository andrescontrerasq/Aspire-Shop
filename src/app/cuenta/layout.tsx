import type { Metadata } from "next";
import type { ReactNode } from "react";

// Las pantallas de cuenta no se indexan ni se guardan en caché compartida.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function LayoutCuenta({ children }: { children: ReactNode }) {
  return children;
}
