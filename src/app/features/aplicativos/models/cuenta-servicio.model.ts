export interface CuentaServicio {
  id: string;
  nombre: string;
  aplicativo: string;
  uso: string;
  alcance: string[];
  rotarDias: number;
  ultimaRotacion: number;
  versionSecreto: number;
  huella: string;
  estado: 'activa' | 'suspendida';
  creado: number;
  destino?: string;
  datos?: string[];
  envia?: boolean;
  url?: string;
  claveDada?: boolean;
  consulta?: 'personas';
  prueba?: { t: number; ok: boolean; detalle: string };
}
