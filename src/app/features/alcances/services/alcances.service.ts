import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { uuid } from '@core/cripto/aleatorio.util';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { textoCatalogo } from '@shared/utils/texto.util';
import { ALCANCES } from '../data/alcances.data';
import { Alcance, AlcanceEnTexto } from '../models/alcance.model';
import { enTexto, iconoPara, mismoAlcance, nombreAlcance } from '../utils/alcance.util';

export type DatosAlcance = Omit<Alcance, 'id'>;

// A qué le puede pasar una situación. El catálogo empieza con cuatro y se le suman los que hagan falta.
@Injectable({ providedIn: 'root' })
export class AlcancesService {
  private readonly sesionService = inject(SesionService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly almacen = new Almacen<Alcance[]>('alcances', () => ALCANCES);

  readonly lista = computed<AlcanceEnTexto[]>(() => this.almacen.valor().map(enTexto));

  alcance = (id: string): AlcanceEnTexto | undefined => this.lista().find((a) => a.id === id);

  de = (id: string): AlcanceEnTexto => this.alcance(id) ?? this.lista()[0];

  error(nombre: string, propio = ''): string {
    if (nombreAlcance(nombre).length < 3) return 'Escribe al menos 3 letras.';
    const otro = this.lista().find((a) => a.id !== propio && mismoAlcance(a.nombre, nombre));
    return otro ? `${otro.nombre} ya está.` : '';
  }

  crear(d: Partial<DatosAlcance> & { nombre: string }): Alcance {
    this.sesionService.exigir('REG/REG/MOD');
    const a: Alcance = { id: uuid(), ...this.revisado(d) };
    this.almacen.fijar([...this.almacen.valor(), a]);
    this.bitacoraService.registrar({
      accion: 'crear',
      objeto: a.nombre,
      url: `/alcances/${a.id}`,
      detalle: 'Lo agregó a lo que una situación puede afectar.',
    });
    return a;
  }

  revisado(d: Partial<DatosAlcance> & { nombre: string }, propio = ''): DatosAlcance {
    const error = this.error(d.nombre, propio);
    if (error) throw new Error(error);
    return { nombre: nombreAlcance(d.nombre), ejemplo: textoCatalogo(d.ejemplo ?? ''), icono: d.icono || iconoPara(d.nombre) };
  }

  fijar(fn: (l: Alcance[]) => Alcance[]): void {
    this.almacen.fijar(fn(this.almacen.valor()));
  }
}
