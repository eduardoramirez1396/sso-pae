export interface PerfilSso {
  asignacion: string;
  codigo: string;
  nombre: string;
  ambito: string;
  permisos: string[];
}

export interface ContextoSso {
  sub: string;
  aplicativos: { client_id: string; perfil_activo: string | null; perfiles: PerfilSso[] }[];
}

export interface SesionMotor {
  access_token: string;
  sid: string;
  sub: string;
  nombre: string;
  perfil: PerfilSso;
}

export interface IngresoPendiente {
  state: string;
  nonce: string;
  verifier: string;
  volver: string;
}

export type ResultadoIngreso =
  { tipo: 'ok'; volver: string } | { tipo: 'sin-acceso' } | { tipo: 'elegir-perfil' } | { tipo: 'error'; mensaje: string };
