export type ResIngreso =
  | { tipo: 'error'; mensaje: string }
  | { tipo: 'no_disponible'; mensaje: string }
  | { tipo: 'factor'; txId: string }
  | { tipo: 'listo'; destino: string };
