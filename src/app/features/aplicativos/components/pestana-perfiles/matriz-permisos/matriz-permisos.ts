import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ModuloApp } from '../../../models/estructura.model';
import { FilaOpcion, filasDe, rutasDe, rutasOpcion, todasLasFilas } from '../../../utils/estructura.util';
import { PerfilEditorStore } from '../perfil-editor.store';

@Component({
  selector: 'app-matriz-permisos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .col-accion {
      border-radius: 6px;
      padding: 2px 6px;
      text-decoration: underline dotted #cbd5e1;
      text-underline-offset: 4px;
      transition:
        color 0.2s ease,
        background-color 0.2s ease;
    }
    .col-accion:hover {
      background: #fff;
      color: var(--color-marca-700);
      text-decoration-color: var(--color-marca-400);
    }
    .celda-marcada {
      background: color-mix(in srgb, var(--color-marca-50) 45%, white);
    }
  `,
  templateUrl: './matriz-permisos.html',
  host: { class: 'contents' },
})
export class MatrizPermisos {
  protected readonly editor = inject(PerfilEditorStore);

  protected tiene(acciones: { codigo: string }[], c: string): boolean {
    return acciones.some((a) => a.codigo === c);
  }

  protected filas(m: ModuloApp): FilaOpcion[] {
    return filasDe(m);
  }

  protected rutasModulo(m: ModuloApp): string[] {
    return rutasDe([m]);
  }

  /** Lo que se marca con Toda la fila: sus acciones, sus subopciones o, si no tiene nada, la opción misma. */
  protected rutasFila(f: FilaOpcion): string[] {
    return rutasOpcion(f.ruta.slice(0, f.ruta.lastIndexOf('/')), f.opcion);
  }

  protected rutasColumna(c: string): string[] {
    return todasLasFilas(this.editor.mods())
      .filter((f) => this.tiene(f.opcion.acciones, c))
      .map((f) => f.ruta + '/' + c);
  }

  protected cuenta(rs: string[]): number {
    const p = this.editor.borrador()?.permisos ?? [];
    return rs.filter((r) => p.includes(r)).length;
  }

  protected todasEn(rs: string[]): boolean {
    return rs.length > 0 && this.cuenta(rs) === rs.length;
  }

  protected algunasEn(rs: string[]): boolean {
    const n = this.cuenta(rs);
    return n > 0 && n < rs.length;
  }
}
