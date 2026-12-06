export interface Correo {
  id: string;
  para: string;
  asunto: string;
  cuerpo: string;
  t: number;
  codigo?: string;
  enlace?: string;
  leido: boolean;
}
