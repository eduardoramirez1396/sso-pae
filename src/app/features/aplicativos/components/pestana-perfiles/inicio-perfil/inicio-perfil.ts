import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { PerfilEditorStore } from '../perfil-editor.store';

@Component({
  selector: 'app-inicio-perfil',
  imports: [Icono, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .inicio-op {
      display: flex;
      height: 100%;
      width: 100%;
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
      border: 1px solid var(--color-linea);
      border-radius: 12px;
      background: #fff;
      padding: 12px;
      text-align: left;
      transition:
        border-color 0.2s ease,
        background-color 0.2s ease;
    }
    button.inicio-op:hover {
      border-color: var(--color-marca-300);
      background: color-mix(in srgb, var(--color-marca-50) 60%, white);
    }
  `,
  templateUrl: './inicio-perfil.html',
  host: { class: 'block' },
})
export class InicioPerfil {
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  protected readonly editor = inject(PerfilEditorStore);

  protected readonly opcionesCopiar = computed<OpcionSelector[]>(() =>
    this.editor.perfiles().map((p) => ({
      valor: p.id,
      etiqueta: p.nombre,
      detalle: `${(p.permisos ?? []).length} permisos · ${this.tiposUsuarioService.nombres(p.tipos)}`,
    })),
  );

  protected copiar(id: string): void {
    const p = this.editor.perfiles().find((x) => x.id === id);
    if (!p) return;
    const validas = new Set(this.editor.todas());
    this.editor.copiadoDe.set(p.nombre);
    this.editor.empezado.set(true);
    this.editor.cambiar({ tipos: [...p.tipos], permisos: (p.permisos ?? []).filter((r) => validas.has(r)) });
  }

  protected empezarConsulta(): void {
    this.editor.empezado.set(true);
    this.editor.soloConsulta();
  }
}
