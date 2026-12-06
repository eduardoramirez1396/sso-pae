import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit } from '@angular/core';
import { RefsService } from '@core/navegacion/refs.service';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Icono } from '@shared/ui/icono/icono';
import { EdicionAplicativoService } from '../../services/edicion-aplicativo.service';
import { BarraGuardarPerfil } from './barra-guardar-perfil/barra-guardar-perfil';
import { CabeceraPerfil } from './cabecera-perfil/cabecera-perfil';
import { InicioPerfil } from './inicio-perfil/inicio-perfil';
import { ListaPerfiles } from './lista-perfiles/lista-perfiles';
import { MatrizPermisos } from './matriz-permisos/matriz-permisos';
import { PerfilEditorStore } from './perfil-editor.store';

@Component({
  selector: 'app-pestana-perfiles',
  imports: [BarraGuardarPerfil, CabeceraPerfil, Icono, InicioPerfil, ListaPerfiles, MatrizPermisos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .paso-n {
      display: inline-flex;
      width: 24px;
      height: 24px;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      border-radius: 9999px;
      background: #f1f5f9;
      color: var(--color-tinta-2);
      font-size: 12px;
      font-weight: 600;
      box-shadow: inset 0 0 0 1px var(--color-linea);
      transition:
        background-color 0.25s ease,
        color 0.25s ease,
        box-shadow 0.25s ease;
    }
    .paso-n.listo {
      background: var(--color-marca-600);
      color: #fff;
      box-shadow: inset 0 0 0 1px var(--color-marca-600);
    }
  `,
  templateUrl: './pestana-perfiles.html',
  providers: [PerfilEditorStore],
})
export class PestanaPerfiles implements OnInit {
  private readonly edicionAplicativoService = inject(EdicionAplicativoService);
  private readonly refsService = inject(RefsService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  protected readonly editor = inject(PerfilEditorStore);

  readonly app = input.required<string>();
  readonly perfilRef = input<string>();

  protected readonly tipos = computed(() =>
    this.tiposUsuarioService.tipos().filter((t) => !t.inactivo || this.editor.borrador()?.tipos.includes(t.id)),
  );
  protected readonly mostrarInicio = computed(() => {
    const b = this.editor.borrador();
    return !!b && !b.id && !this.editor.empezado() && !b.tipos.length && !b.permisos.length;
  });
  protected readonly errNombreVivo = computed(() => (this.editor.duplicado() ? 'Ya hay un perfil con ese nombre en este aplicativo.' : ''));

  constructor() {
    this.editor.conectar(this.app);
  }

  ngOnInit(): void {
    const d = this.edicionAplicativoService.perfil(this.app());
    const porRef = this.refsService.resolver('perfil', this.perfilRef());
    if (d) this.editor.seleccion.set(d.id ?? 'nuevo');
    else if (porRef && this.editor.perfiles().some((p) => p.id === porRef)) this.editor.seleccion.set(porRef);
    else this.editor.seleccion.set(this.editor.perfiles()[0]?.id ?? null);
  }

  protected tipo(t: TipoUsuarioId): void {
    const b = this.editor.borrador();
    if (b) this.editor.cambiar({ tipos: b.tipos.includes(t) ? b.tipos.filter((x) => x !== t) : [...b.tipos, t] });
  }

  protected fijarTodas(si: boolean): void {
    this.editor.cambiar({ permisos: si ? [...this.editor.todas()] : [] });
  }

  protected empezarDeNuevo(): void {
    this.editor.copiadoDe.set('');
    this.editor.empezado.set(false);
    this.editor.cambiar({ tipos: [], permisos: [] });
  }

  protected descartarYCambiar(): void {
    const p = this.editor.pendiente();
    if (p) this.editor.ir(p);
  }
}
