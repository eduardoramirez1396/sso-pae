import { Injectable } from '@angular/core';
import { Almacen } from '../almacenamiento/almacen';

@Injectable({ providedIn: 'root' })
export class CookieSsoStore extends Almacen<string | null> {
  constructor() {
    super('cookie-sso', () => null);
  }
}
