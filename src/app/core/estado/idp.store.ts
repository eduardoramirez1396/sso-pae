import { Injectable } from '@angular/core';
import { Almacen } from '../almacenamiento/almacen';
import { EstadoIdp } from './estado-idp.model';

const VACIO: EstadoIdp = {
  identidades: [],
  politicas: [],
  clientes: [],
  cuentas: [],
  claves: [],
  sesiones: [],
  txs: [],
  codigos: [],
  enlaces: [],
  directorioCaido: false,
};

@Injectable({ providedIn: 'root' })
export class IdpStore extends Almacen<EstadoIdp> {
  constructor() {
    super('idp', () => structuredClone(VACIO));
  }
}
