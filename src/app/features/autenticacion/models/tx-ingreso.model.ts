import { MetodoFactor, MetodoIngreso } from '@features/politicas/models/politica.model';

export interface TxIngreso {
  id: string;
  sub: string;
  creado: number;
  vence: number;
  requiereFactor: boolean;
  metodos: MetodoFactor[];
  metodo: MetodoFactor | null;
  codigoHash?: string;
  codigoVence?: number;
  envios: number;
  ultimoEnvio?: number;
  totpUltimoPaso?: number;
  enrolar?: string;
  via: MetodoIngreso;
  cambiarClave?: boolean;
  amr?: string[];
  continuar?: string;
}
