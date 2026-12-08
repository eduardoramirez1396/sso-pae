import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { PuenteSsoService } from '@features/ingreso/services/puente-sso.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { AMBITO_NACIONAL } from '../data/ambito.data';
import { UNIDADES_SEDE } from '../data/unidades-sede.data';
import { CatalogosSso, UnidadSso } from '../models/catalogos.model';

// Sistemas y unidades se registran en el ingreso único. Aquí solo se leen y se guarda la última copia.
@Injectable({ providedIn: 'root' })
export class CatalogosService {
  private readonly puenteSsoService = inject(PuenteSsoService);
  private readonly sesionService = inject(SesionService);
  private readonly copia = new Almacen<CatalogosSso>('catalogos', () => ({
    sistemas: [{ id: 'consola', nombre: 'Ingreso único (SSO)' }],
    unidades: [],
  }));

  readonly sistemas = computed<OpcionSelector[]>(() => this.copia.valor().sistemas.map((s) => ({ valor: s.id, etiqueta: s.nombre })));
  readonly unidades = computed<OpcionSelector[]>(() => {
    const l: UnidadSso[] = this.copia.valor().unidades;
    const sede = [...l, ...UNIDADES_SEDE.filter((x) => !l.some((u) => u.nombre === x.nombre))].sort(
      (a, b) => Number(a.territorial) - Number(b.territorial),
    );
    return sede.map((u) => ({ valor: u.nombre, etiqueta: u.nombre, grupo: u.grupo }));
  });
  readonly ambitos = computed<OpcionSelector[]>(() => [
    { valor: AMBITO_NACIONAL, etiqueta: AMBITO_NACIONAL },
    ...this.copia
      .valor()
      .unidades.filter((u) => u.territorial)
      .map((u) => ({ valor: u.nombre, etiqueta: u.nombre, grupo: u.grupo })),
  ]);

  readonly territorios = computed(() => this.copia.valor().unidades.flatMap((u) => (u.territorial ? [u.nombre] : [])));

  nombreSistema = (id: string): string => this.copia.valor().sistemas.find((s) => s.id === id)?.nombre ?? id;

  async cargar(): Promise<void> {
    const s = this.sesionService.actual();
    if (!s) return;
    const r = await this.puenteSsoService.pedir<CatalogosSso | null>('catalogos', { access_token: s.access_token });
    if (r) this.copia.fijar(r);
  }
}
