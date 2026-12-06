export type ResAutorizar =
  | { tipo: 'error'; titulo: string; mensaje: string; codigo: string }
  | { tipo: 'ingreso'; motivo?: string }
  | { tipo: 'redirigir'; url: string; code?: string; sid?: string };

export type ResToken =
  | { ok: true; id_token: string; access_token: string; token_type: 'Bearer'; expires_in: number; scope: string }
  | { ok: false; status: number; error: string; error_description: string };
