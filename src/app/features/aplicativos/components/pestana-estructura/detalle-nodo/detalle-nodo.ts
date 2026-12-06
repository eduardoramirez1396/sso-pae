import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { LineaTiempo } from '@features/bitacora/components/linea-tiempo/linea-tiempo';
import { Icono } from '@shared/ui/icono/icono';
import { EstadoRecurso } from '../../../models/estructura.model';
import { EdicionAplicativoService } from '../../../services/edicion-aplicativo.service';
import { EstructuraEditorStore } from '../estructura-editor.store';
import { HIJO_NIVEL, NOMBRE_NIVEL } from '../nivel.data';
import { Nivel } from '../nodo.model';

@Component({
  selector: 'app-detalle-nodo',
  imports: [Icono, LineaTiempo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detalle-nodo.html',
  host: { class: 'contents' },
})
export class DetalleNodo {
  private readonly edicionAplicativoService = inject(EdicionAplicativoService);
  private readonly bitacoraService = inject(BitacoraService);
  protected readonly editor = inject(EstructuraEditorStore);

  readonly elegido = output<string>();

  protected readonly NOMBRE_NIVEL = NOMBRE_NIVEL;
  protected readonly HIJO_NIVEL = HIJO_NIVEL;
  protected readonly posicion = computed(() => {
    const r = this.editor.sel();
    if (!r) return null;
    const l = this.editor.hermanosDe(this.editor.mods(), r);
    const i = l.findIndex((x) => x.codigo === r.split('/').pop());
    return i < 0 ? null : { i, total: l.length };
  });
  protected readonly historial = computed(() => {
    const i = this.editor.info();
    return this.bitacoraService
      .eventos()
      .filter((e) => e.aplicativo === this.editor.app() && e.tipo === 'estructura' && (i.nivel === 'app' || e.detalle.includes(i.nombre)));
  });

  protected hijosTitulo(n: Nivel): string {
    return n === 'app' ? 'Módulos' : n === 'modulo' ? 'Opciones' : 'Acciones';
  }

  protected moverUno(d: -1 | 1): void {
    const r = this.editor.sel();
    const l = this.editor.hermanosDe(this.editor.mods(), r);
    const i = l.findIndex((x) => x.codigo === r.split('/').pop());
    const j = i + d;
    if (i < 0 || j < 0 || j >= l.length) return;
    this.editor.moverA(r, [...r.split('/').slice(0, -1), l[j].codigo].join('/'), d < 0);
  }

  protected alternarEstado(): void {
    const i = this.editor.info();
    const [m, o, a] = this.editor.sel().split('/');
    const nuevo: EstadoRecurso = i.estado === 'activo' ? 'inactivo' : 'activo';
    this.edicionAplicativoService.modificar(
      this.editor.app(),
      `${nuevo === 'activo' ? 'activó' : 'desactivó'} ${NOMBRE_NIVEL[i.nivel].toLowerCase()} ${i.nombre}`,
      (mods) => {
        const x = this.editor.buscar(mods, m, o, a);
        if (x) x.estado = nuevo;
      },
    );
  }

  protected eliminar(): void {
    const i = this.editor.info();
    const partes = this.editor.sel().split('/');
    const [m, o, a] = partes;
    this.edicionAplicativoService.modificar(this.editor.app(), `eliminó ${NOMBRE_NIVEL[i.nivel].toLowerCase()} ${i.nombre}`, (mods) => {
      if (a) {
        const op = mods.find((x) => x.codigo === m)!.opciones.find((x) => x.codigo === o)!;
        op.acciones = op.acciones.filter((x) => x.codigo !== a);
      } else if (o) {
        const mod = mods.find((x) => x.codigo === m)!;
        mod.opciones = mod.opciones.filter((x) => x.codigo !== o);
      } else
        mods.splice(
          mods.findIndex((x) => x.codigo === m),
          1,
        );
    });
    this.editor.borrando.set(false);
    this.editor.sel.set(partes.slice(0, -1).join('/'));
  }
}
