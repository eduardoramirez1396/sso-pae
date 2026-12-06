export interface OpcionSelector {
  valor: string;
  etiqueta: string;
  detalle?: string;
  grupo?: string;
  bloqueo?: string;
  enlace?: { t: string; url: string };
}
