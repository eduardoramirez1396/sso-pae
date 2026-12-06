export interface OpcionPerfil {
  clave: string;
  app: string;
  perfil: string;
  nombre: string;
  ambito: string;
  descripcion: string;
  privilegiado: boolean;
  permisos: number;
  delegacion?: boolean;
}
