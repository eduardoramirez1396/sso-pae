import { Injectable } from '@angular/core';
import { Almacen } from '../almacenamiento/almacen';

@Injectable({ providedIn: 'root' })
export class BovedaStore extends Almacen<Record<string, string>> {
  constructor() {
    super('boveda', () => ({}));
  }
}
