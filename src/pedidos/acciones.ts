"use server";

import { revalidatePath } from "next/cache";
import { requerirSesion } from "@/cuentas/sesion";
import { obtenerDireccion } from "@/cuentas/direcciones";
import { textoDe } from "@/cuentas/solicitud";
import { baseDeDatos } from "@/db/servidor";
import { NumeroPedidoWeb } from "../../contratos/esquemas";
import { cancelarPedidoWeb, enviarPedido, type DatosPedido } from "./enviar";
import { ESTADO_PEDIDO_INICIAL, type EstadoPedido } from "./estado";
import { erroresDePedido, esquemaPedido, type FormularioValido } from "./formulario";
import { mensajeDeRechazo } from "./mensajes";
import { clienteErpDePedidos, exigirPedidosActivos, puedeEnviar } from "./servidor";

// Acciones del pedido. La cuenta sale de la sesión. Nada de lo que escribe la persona se registra en
// logs (documento, nombre, dirección: Ley 29733).

const DEMASIADOS = "Demasiados intentos. Espera un minuto y vuelve a probar.";
const NO_DISPONIBLE = "No podemos tomar pedidos ahora. Inténtalo más tarde.";
const SIN_RESPUESTA = "No sabemos si llegó tu pedido. Vuelve a intentarlo: no se creará dos veces.";

/** A dónde va y a qué celular se llama. Nulo si la dirección no es de esa cuenta o no tiene distrito. */
async function destinoDe(
  entrega: FormularioValido["entrega"],
  clienteId: string,
): Promise<{ entrega: DatosPedido["entrega"]; telefono: string } | null> {
  if (entrega.tipo === "recojo") {
    // La tienda la valida el ERP: solo acepta una física y activa.
    return { entrega: { tipo: "recojo", local_id: entrega.local }, telefono: entrega.telefono };
  }
  const direccion = await obtenerDireccion(baseDeDatos(), clienteId, entrega.direccion);
  if (!direccion?.ubigeo) return null;
  return {
    entrega: {
      tipo: "despacho",
      direccion: direccion.linea,
      ...(direccion.referencia ? { referencia: direccion.referencia } : {}),
      ubigeo: direccion.ubigeo,
    },
    telefono: direccion.telefono,
  };
}

export async function hacerPedido(
  _anterior: EstadoPedido,
  formData: FormData,
): Promise<EstadoPedido> {
  exigirPedidosActivos();
  const cliente = await requerirSesion();
  const valores: Record<string, string> = {};
  for (const campo of [
    "entrega",
    "direccion",
    "tienda",
    "telefono",
    "nombre",
    "tipoDocumento",
    "numeroDocumento",
    "comprobante",
    "razonSocial",
    "consentimiento",
  ]) {
    valores[campo] = textoDe(formData, campo);
  }
  const falla = (general: string | null, errores: Record<string, string> = {}): EstadoPedido => ({
    errores,
    general,
    valores,
  });

  const entrada = esquemaPedido.safeParse(Object.fromEntries(formData));
  if (!entrada.success) return falla(null, erroresDePedido(entrada.error));
  if (!puedeEnviar(cliente.id)) return falla(DEMASIADOS);
  const erp = clienteErpDePedidos();
  if (!erp) return falla(NO_DISPONIBLE);

  const d = entrada.data;
  const db = baseDeDatos();
  const destino = await destinoDe(d.entrega, cliente.id);
  if (!destino) return falla("Elige una dirección con distrito.");

  const resultado = await enviarPedido({
    db,
    erp,
    clienteId: cliente.id,
    ahora: new Date(),
    datos: {
      lineas: d.lineas,
      cliente: {
        tipo_documento: d.tipoDocumento,
        numero_documento: d.numeroDocumento,
        nombre: d.nombre,
        correo: cliente.correo,
        telefono: destino.telefono,
      },
      comprobante:
        d.comprobante === "factura"
          ? { tipo: "factura", razon_social: d.razonSocial }
          : { tipo: "boleta" },
      entrega: destino.entrega,
      ...(d.cupon ? { cupon: d.cupon } : {}),
      costo_envio_esperado: d.envio,
      total_esperado: d.total,
    },
  });

  // La página vuelve a cotizar (o muestra el pedido reservado) en la misma respuesta.
  revalidatePath("/checkout");
  if (resultado.estado === "sin_respuesta") return falla(SIN_RESPUESTA);
  if (resultado.estado === "rechazado")
    return falla(mensajeDeRechazo(resultado.error, d.entrega.tipo));
  return ESTADO_PEDIDO_INICIAL;
}

export async function cancelarPedido(
  _anterior: EstadoPedido,
  formData: FormData,
): Promise<EstadoPedido> {
  exigirPedidosActivos();
  const cliente = await requerirSesion();
  const numero = NumeroPedidoWeb.safeParse(formData.get("numero"));
  const falla = (general: string): EstadoPedido => ({ ...ESTADO_PEDIDO_INICIAL, general });
  if (!numero.success) return falla("No encontramos ese pedido.");
  if (!puedeEnviar(cliente.id)) return falla(DEMASIADOS);
  const erp = clienteErpDePedidos();
  if (!erp) return falla(NO_DISPONIBLE);

  const resultado = await cancelarPedidoWeb({
    db: baseDeDatos(),
    erp,
    clienteId: cliente.id,
    numero: numero.data,
    motivo: "abandono",
  });
  revalidatePath("/checkout");
  if (resultado.estado === "no_encontrado") return falla("No encontramos ese pedido.");
  if (resultado.estado === "pago_en_proceso") {
    return falla("Tu pago se está procesando: ya no se puede cancelar desde aquí.");
  }
  if (resultado.estado === "rechazado") return falla(resultado.error.mensaje);
  if (resultado.estado === "sin_respuesta") {
    return falla("No pudimos cancelar ahora. Inténtalo de nuevo.");
  }
  return ESTADO_PEDIDO_INICIAL;
}
