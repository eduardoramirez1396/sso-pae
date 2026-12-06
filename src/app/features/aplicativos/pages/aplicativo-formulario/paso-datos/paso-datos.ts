import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { COLORES } from '../aplicativo-formulario.data';
import { AplicativoFormularioStore } from '../aplicativo-formulario.store';

@Component({
  selector: 'app-paso-datos',
  imports: [Icono, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './paso-datos.html',
  host: { class: 'block space-y-6' },
})
export class PasoDatos {
  private readonly unidadesService = inject(UnidadesService);
  protected readonly formulario = inject(AplicativoFormularioStore);

  protected readonly COLORES = COLORES;
  protected readonly TIPOS_APP = [
    { id: 'spa' as const, t: 'Web', icono: 'monitor' },
    { id: 'movil' as const, t: 'App móvil', icono: 'movil' },
  ];
  protected readonly unidades = computed<OpcionSelector[]>(() => {
    return this.unidadesService
      .unidadesActivas()
      .filter((u) => u.tipo === 'sede' || u.tipo === 'oficina' || u.tipo === 'ut')
      .map((u) => ({ valor: u.nombre, etiqueta: u.nombre, grupo: u.tipo === 'ut' ? 'Unidades territoriales' : 'Sede central' }));
  });

  protected alNombre(v: string): void {
    this.formulario.nombre.set(v);
    if (!this.formulario.idManual && !this.formulario.editando())
      this.fijarId(
        v
          .normalize('NFD')
          .replace(/[̀-ͯ]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 30),
      );
  }

  protected alId(v: string): void {
    this.formulario.idManual = true;
    this.fijarId(v.toLowerCase().replace(/[^a-z0-9-]/g, ''));
  }

  private fijarId(id: string): void {
    const anterior = this.formulario.clientId() || 'nuevo-aplicativo';
    this.formulario.clientId.set(id);
    const base = id || 'nuevo-aplicativo';
    if (this.formulario.inicio() === `/app/${anterior}`) this.formulario.inicio.set(`/app/${base}`);
    if (this.formulario.retorno() === `/app/${anterior}/callback`) this.formulario.retorno.set(`/app/${base}/callback`);
    if (this.formulario.salida() === `/app/${anterior}`) this.formulario.salida.set(`/app/${base}`);
  }
}
