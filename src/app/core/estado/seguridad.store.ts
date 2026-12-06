import { Injectable } from '@angular/core';
import { Almacen } from '../almacenamiento/almacen';
import { EstadoSeg } from './estado-seg.model';

@Injectable({ providedIn: 'root' })
export class SeguridadStore extends Almacen<EstadoSeg> {
  constructor() {
    super('seg', () => ({ asignaciones: [], delegaciones: [] }));
  }
}
