import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ModuloApp } from '../../../models/estructura.model';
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

  protected rutasModulo(m: ModuloApp): string[] {
    return m.opciones.flatMap((o) => this.rutasOpcion(m.codigo, o));
  }

  protected rutasOpcion(m: string, o: { codigo: string; acciones: { codigo: string }[] }): string[] {
    return o.acciones.map((a) => `${m}/${o.codigo}/${a.codigo}`);
  }

  protected rutasColumna(c: string): string[] {
    return this.editor.todas().filter((r) => r.endsWith('/' + c));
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
