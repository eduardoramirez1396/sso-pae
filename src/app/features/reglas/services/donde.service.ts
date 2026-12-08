import { inject, Injectable } from '@angular/core';
import { LUGAR } from '@features/alcances/data/alcances.data';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { Situacion } from '@features/situaciones/models/situacion.model';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { Dato } from '../models/dato.model';
import { ContenidoRegla } from '../models/regla.model';
import { cuentaHabiles, idDonde, situacionesPrevistas } from '../utils/contexto.util';
import { ReglasService } from './reglas.service';

// De qué lugar, lote, proveedor o colegio es un caso: con eso se sabe qué situaciones y feriados le tocan.
@Injectable({ providedIn: 'root' })
export class DondeService {
  private readonly reglasService = inject(ReglasService);
  private readonly situacionesService = inject(SituacionesService);
  private readonly alcancesService = inject(AlcancesService);
  private readonly catalogosService = inject(CatalogosService);

  previstas(contenidos: ContenidoRegla[], vistas: string[]): Situacion[] {
    const l = new Set(contenidos.flatMap((c) => situacionesPrevistas(c, this.reglasService.fuente, vistas)));
    return this.situacionesService.lista().filter((s) => l.has(s.nombre));
  }

  habiles(contenidos: ContenidoRegla[], vistas: string[]): boolean {
    return contenidos.some((c) => cuentaHabiles(c, this.reglasService.fuente, vistas));
  }

  // Lo que hay que preguntar del caso para saberlo.
  campos(previstas: Situacion[], habiles: boolean): Dato[] {
    const l = new Set(previstas.map((s) => s.alcance));
    if (habiles) l.add(LUGAR);
    return this.alcancesService
      .lista()
      .filter((a) => l.has(a.id))
      .map((a): Dato =>
        a.id === LUGAR
          ? { id: idDonde(a.id), nombre: a.dato, tipo: 'lista', opciones: this.catalogosService.territorios() }
          : { id: idDonde(a.id), nombre: a.dato, tipo: 'texto' },
      );
  }

  // Las que hoy están activas para ese caso.
  activas(datos: Record<string, string>, previstas: Situacion[]): string[] {
    if (!previstas.length) return [];
    const l = this.situacionesService.deCaso(
      Object.fromEntries(this.alcancesService.lista().map((a) => [a.id, datos[idDonde(a.id)] ?? ''])),
    );
    return l.filter((s) => previstas.some((x) => x.nombre === s));
  }
}
