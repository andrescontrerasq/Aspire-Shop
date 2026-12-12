// Formas válidas del id de cuenta y del nombre del bucket de R2: entran en la URL, así que no pueden
// traer nada que la altere. Archivo aparte para que la configuración no importe el cliente.
export const PATRON_CUENTA_R2 = /^[0-9a-zA-Z]{8,64}$/;
export const PATRON_BUCKET_R2 = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;
