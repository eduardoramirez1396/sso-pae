import { CuentaServicio } from './cuenta-servicio.model';

export interface DatosConexion {
  id?: string;
  nombre: string;
  aplicativo: string;
  destino: string;
  datos: string[];
  envia: boolean;
  uso: string;
  rotarDias: number;
  url: string;
  conClave?: boolean;
}

export interface EstadoConexion {
  id: 'ok' | 'falla' | 'por_vencer' | 'sin_probar' | 'desactivada';
  t: string;
  detalle: string;
  arreglo?: 'clave';
}

export interface ProblemaConexion {
  campo: 'nombre' | 'aplicativo' | 'destino' | 'datos' | 'uso' | 'rotarDias' | 'url';
  texto: string;
  otra?: CuentaServicio;
}

export interface ResultadoPrueba {
  ok: boolean;
  detalle: string;
}
