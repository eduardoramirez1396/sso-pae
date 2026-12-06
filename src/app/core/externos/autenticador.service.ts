import { Injectable } from '@angular/core';
import { Almacen } from '../almacenamiento/almacen';
import { CuentaAutenticador } from './cuenta-autenticador.model';

@Injectable({ providedIn: 'root' })
export class AutenticadorService {
  private readonly almacen = new Almacen<CuentaAutenticador[]>('autenticador', () => []);
  readonly cuentas = this.almacen.valor.asReadonly();

  agregar(c: CuentaAutenticador): void {
    this.almacen.mutar((l) => {
      const i = l.findIndex((x) => x.usuario === c.usuario);
      if (i >= 0) l[i] = c;
      else l.push(c);
    });
  }

  de(usuario: string): CuentaAutenticador | undefined {
    return this.almacen.valor().find((c) => c.usuario === usuario);
  }

  fijar(l: CuentaAutenticador[]): void {
    this.almacen.fijar(l);
  }
}
