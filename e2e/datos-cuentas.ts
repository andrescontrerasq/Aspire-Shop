// Cliente de prueba para las e2e (valores de prueba, solo para la base local y la del CI). Se siembra
// ya verificado: el correo de verificación del simulador vive en la memoria del servidor y la e2e no
// puede leerlo; ese recorrido lo cubren las pruebas de integración.
export const CLIENTE_E2E = {
  id: "cliente-e2e-0001",
  nombre: "Ana Prueba",
  correo: "cliente.e2e@example.com",
  contrasena: "frase de prueba para e2e 2026",
} as const;
