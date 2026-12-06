import { CambioCuenta } from './cuenta-persona.model';

export interface EfectoCambioCuenta {
  problema: string | null;
  cambios: CambioCuenta[];
  quitar: { id: string; perfil: string; ambito: string; motivo: string }[];
  llegan: { perfil: string; ambito: string; motivo: string }[];
  sesiones: number;
  dejaDeSer: string | null;
  revisiones: number;
  pedidos: { id: string; perfil: string; ambito: string; motivo: string }[];
}

export interface EfectoBaja {
  accesos: number;
  prestados: number;
  dejaDeSer: string | null;
  revisiones: number;
  pedidos: number;
}
