import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { AccionEvento, Evento } from '@core/auditoria/evento.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { fechaHora } from '@core/tiempo/fechas.util';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Tono } from '@shared/models/tono.model';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';

const ACCIONES: Record<AccionEvento, { t: string; tono: Tono }> = {
  crear: { t: 'Creó', tono: 'marca' },
  cambiar: { t: 'Cambió', tono: 'neutra' },
  pedir: { t: 'Pidió aprobar', tono: 'aviso' },
  devolver: { t: 'Devolvió', tono: 'aviso' },
  aprobar: { t: 'Aprobó', tono: 'info' },
  publicar: { t: 'Publicó', tono: 'ok' },
  descartar: { t: 'Descartó', tono: 'neutra' },
  activar: { t: 'Activó', tono: 'ok' },
  desactivar: { t: 'Desactivó', tono: 'peligro' },
  exportar: { t: 'Exportó', tono: 'neutra' },
};

@Component({
  selector: 'app-bitacora',
  imports: [Encabezado, Selector, Tabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bitacora.html',
})
export class Bitacora {
  private readonly bitacoraService = inject(BitacoraService);
  private readonly sesionService = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly accion = signal('');
  protected readonly persona = signal('');
  protected readonly eventos = computed(() =>
    this.bitacoraService
      .eventos()
      .filter((e) => (!this.accion() || e.accion === this.accion()) && (!this.persona() || e.actor === this.persona())),
  );
  protected readonly acciones: OpcionSelector[] = Object.entries(ACCIONES).map(([valor, a]) => ({ valor, etiqueta: a.t }));
  protected readonly personas = computed<OpcionSelector[]>(() =>
    [...new Set(this.bitacoraService.eventos().map((e) => e.actor))].sort().map((a) => ({ valor: a, etiqueta: a })),
  );
  protected readonly exportable = computed(() => (this.sesionService.puede('AUD/BIT/EXP') ? 'Bitácora' : null));
  protected readonly idFila = (e: Evento) => e.id;
  protected readonly columnas: Columna<Evento>[] = [
    { id: 'objeto', titulo: 'Qué', valor: (e) => e.objeto },
    { id: 'accion', titulo: 'Acción', movil: true, valor: (e) => ACCIONES[e.accion].t, tono: (e) => ACCIONES[e.accion].tono },
    { id: 'detalle', titulo: 'Detalle', larga: true, valor: (e) => e.detalle },
    { id: 'actor', titulo: 'Quién', valor: (e) => e.actor },
    { id: 't', titulo: 'Cuándo', valor: (e) => fechaHora(e.t), orden: (e) => e.t },
  ];

  constructor() {
    inject(InterfazService).fijar('Bitácora', []);
  }

  protected abrir(e: Evento): void {
    if (e.url) void this.router.navigateByUrl(e.url);
  }
}
