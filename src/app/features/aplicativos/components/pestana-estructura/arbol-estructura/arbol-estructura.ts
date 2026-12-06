import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { Arrastre } from '@shared/ui/arrastre/arrastre';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionApp } from '../../../models/estructura.model';
import { cifras } from '../../../utils/cifras.util';
import { subopciones, todasLasFilas } from '../../../utils/estructura.util';
import { EstructuraEditorStore } from '../estructura-editor.store';
import { CORTO_NIVEL, TONO_NIVEL } from '../nivel.data';
import { Nodo } from '../nodo.model';

@Component({
  selector: 'app-arbol-estructura',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './arbol-estructura.html',
  host: { class: 'contents' },
})
export class ArbolEstructura {
  protected readonly editor = inject(EstructuraEditorStore);

  readonly elegido = output<string>();

  protected readonly TONO_NIVEL = TONO_NIVEL;
  protected readonly CORTO_NIVEL = CORTO_NIVEL;
  protected readonly filtro = signal('');
  protected readonly arr = new Arrastre();
  protected readonly totales = computed(() => cifras(this.editor.mods()));
  protected readonly nodos = computed<Nodo[]>(() => {
    const f = this.filtro().trim().toLowerCase();
    const ok = (x: { codigo: string; nombre: string }) => !f || x.codigo.toLowerCase().includes(f) || x.nombre.toLowerCase().includes(f);
    const col = this.editor.colapsados();
    // Una opción se muestra si coincide ella, un ancestro o algo que cuelga de ella.
    const coincide = (o: OpcionApp, padreOk: boolean): boolean =>
      padreOk || ok(o) || o.acciones.some((a) => ok(a)) || subopciones(o).some((s) => coincide(s, false));
    const out: Nodo[] = [];
    const opciones = (lista: OpcionApp[], base: string, prof: number, padreOk: boolean, apagado: boolean) => {
      for (const o of lista) {
        if (!coincide(o, padreOk)) continue;
        const oOk = padreOk || ok(o);
        const ro = base + '/' + o.codigo;
        const oApagado = apagado || o.estado === 'inactivo';
        const subs = subopciones(o);
        out.push({
          nivel: 'opcion',
          ruta: ro,
          codigo: o.codigo,
          nombre: o.nombre,
          estado: o.estado,
          hijos: subs.length + o.acciones.length,
          profundidad: prof,
          apagado: oApagado,
        });
        if (col.has(ro) && !f) continue;
        opciones(subs, ro, prof + 1, oOk, oApagado);
        for (const a of o.acciones.filter((a) => oOk || ok(a)))
          out.push({
            nivel: 'accion',
            ruta: ro + '/' + a.codigo,
            codigo: a.codigo,
            nombre: a.nombre,
            estado: a.estado,
            hijos: 0,
            profundidad: prof + 1,
            apagado: oApagado || a.estado === 'inactivo',
          });
      }
    };
    for (const m of this.editor.mods()) {
      const mOk = ok(m);
      if (!mOk && !m.opciones.some((o) => coincide(o, false))) continue;
      const mApagado = m.estado === 'inactivo';
      out.push({
        nivel: 'modulo',
        ruta: m.codigo,
        codigo: m.codigo,
        nombre: m.nombre,
        estado: m.estado,
        hijos: m.opciones.length,
        profundidad: 0,
        apagado: mApagado,
      });
      if (col.has(m.codigo) && !f) continue;
      opciones(m.opciones, m.codigo, 1, mOk, mApagado);
    }
    return out;
  });

  protected hermanos(ruta: string): boolean {
    const o = this.arr.origen();
    if (!o) return false;
    const padre = (r: string) => r.split('/').slice(0, -1).join('/');
    return o.split('/').length === ruta.split('/').length && padre(o) === padre(ruta);
  }

  protected soltar(e: DragEvent): void {
    const r = this.arr.soltar(e);
    if (r) this.editor.moverA(r.origen, r.destino, r.antes);
  }

  protected alternar(ruta: string): void {
    this.editor.colapsados.update((s) => {
      const n = new Set(s);
      if (n.has(ruta)) n.delete(ruta);
      else n.add(ruta);
      return n;
    });
  }

  protected todo(expandir: boolean): void {
    this.editor.colapsados.set(
      expandir ? new Set() : new Set([...this.editor.mods().map((m) => m.codigo), ...todasLasFilas(this.editor.mods()).map((x) => x.ruta)]),
    );
  }
}
