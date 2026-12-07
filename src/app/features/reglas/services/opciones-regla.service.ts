import { computed, inject, Injectable } from '@angular/core';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Dato } from '../models/dato.model';
import { idRegla } from '../utils/contexto.util';
import { opcionDato, opcionRegla, porNombre } from '../utils/opciones.util';
import { DatosService } from './datos.service';
import { EditorReglaStore } from './editor-regla.store';
import { ReglasService } from './reglas.service';

// Todo lo que se puede elegir al armar esta regla: datos, sus fórmulas y el resultado de otras reglas.
@Injectable()
export class OpcionesReglaService {
  private readonly editor = inject(EditorReglaStore);
  private readonly datosService = inject(DatosService);
  private readonly reglasService = inject(ReglasService);

  private readonly todas = computed(() => {
    const buscar = this.editor.buscar();
    const con = (d: Dato, op: OpcionSelector) => ({ d, op });
    return [
      ...this.editor.contenido().formulas.flatMap((f) => (f.nombre.trim() ? [con(buscar(f.id)!, opcionDato(buscar(f.id)!))] : [])),
      ...[...this.datosService.lista()].sort(porNombre).map((d) => con(d, opcionDato(d))),
      con(this.datosService.situacion(), opcionDato(this.datosService.situacion())),
      ...this.reglasService.elegibles(this.editor.codigo()).flatMap((r) => {
        const d = buscar(idRegla(r.codigo));
        return d ? [con(d, opcionRegla(r))] : [];
      }),
    ];
  });

  readonly datos = computed(() => this.todas().map((x) => x.op));

  para(acepta: (d: Dato) => boolean): OpcionSelector[] {
    return this.todas()
      .filter((x) => acepta(x.d))
      .map((x) => x.op);
  }
}
