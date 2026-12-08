import { inject, Injectable } from '@angular/core';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { cambiosDe } from '@core/auditoria/cambios.util';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Situacion } from '@features/situaciones/models/situacion.model';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { LUGAR } from '../data/alcances.data';
import { ICONOS_ALCANCE } from '../data/iconos-alcance.data';
import { AlcancesService, DatosAlcance } from './alcances.service';

// Lo que depende de las situaciones que ya lo usan.
@Injectable({ providedIn: 'root' })
export class UsoAlcancesService {
  private readonly alcancesService = inject(AlcancesService);
  private readonly situacionesService = inject(SituacionesService);
  private readonly sesionService = inject(SesionService);
  private readonly bitacoraService = inject(BitacoraService);

  situaciones(id: string): Situacion[] {
    return this.situacionesService.lista().filter((s) => s.alcance === id);
  }

  // Por qué ya no se le cambia el nombre.
  nombreFijo(id: string): string {
    if (id === LUGAR) return 'No cambia porque se elige de las unidades territoriales.';
    return this.situaciones(id).some((s) => s.activaciones.length) ? 'No cambia porque ya se activó una situación con él.' : '';
  }

  cambiar(id: string, d: DatosAlcance): void {
    this.sesionService.exigir('REG/REG/MOD');
    const antes = this.alcancesService.alcance(id);
    if (!antes) throw new Error('Ya no está en el catálogo.');
    const nuevo = this.alcancesService.revisado(d, id);
    if (nuevo.nombre !== antes.nombre && this.nombreFijo(id)) throw new Error(this.nombreFijo(id));
    const icono = (x: string) => ICONOS_ALCANCE.find((i) => i.id === x)?.t ?? x;
    const cambios = cambiosDe([
      ['Nombre', antes.nombre, nuevo.nombre],
      ['Qué le puede pasar', antes.ejemplo, nuevo.ejemplo],
      ['Ícono', icono(antes.icono), icono(nuevo.icono)],
    ]);
    if (!cambios.length) return;
    this.alcancesService.fijar((l) => l.map((a) => (a.id === id ? { id, ...nuevo } : a)));
    this.bitacoraService.registrar({ accion: 'cambiar', objeto: nuevo.nombre, url: `/alcances/${id}`, detalle: '', cambios });
  }

  quitar(id: string): void {
    this.sesionService.exigir('REG/REG/MOD');
    const a = this.alcancesService.alcance(id);
    if (!a) return;
    if (id === LUGAR || this.situaciones(id).length) throw new Error('Todavía se usa.');
    this.alcancesService.fijar((l) => l.filter((x) => x.id !== id));
    this.bitacoraService.registrar({ accion: 'descartar', objeto: a.nombre, detalle: 'Lo quitó de lo que una situación puede afectar.' });
  }
}
