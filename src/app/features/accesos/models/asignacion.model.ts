export interface Asignacion {
  id: string;
  sub: string;
  perfil: string;
  ambito: string;
  desde: number;
  otorgadoPor: string;
  regla?: string;
  hasta?: number;
  origen?: OrigenAcceso;
  solicitud?: string;
  reemplazo?: { aid: string; titular: string; motivo: string };
}

export type OrigenAcceso = 'directo' | 'cargo' | 'grupo' | 'solicitud' | 'reemplazo';
