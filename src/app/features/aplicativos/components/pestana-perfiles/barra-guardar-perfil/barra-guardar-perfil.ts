import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Icono } from '@shared/ui/icono/icono';
import { FaltaPerfil } from '../../../models/falta-perfil.model';
import { EdicionAplicativoService } from '../../../services/edicion-aplicativo.service';
import { PerfilEditorStore } from '../perfil-editor.store';

@Component({
  selector: 'app-barra-guardar-perfil',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barra-guardar-perfil.html',
  host: { class: 'contents' },
})
export class BarraGuardarPerfil {
  private readonly edicionAplicativoService = inject(EdicionAplicativoService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly accionesService = inject(AccionesService);
  private readonly router = inject(Router);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  protected readonly editor = inject(PerfilEditorStore);

  protected readonly tocado = computed(() => {
    const b = this.editor.borrador();
    return !!b && (!!b.nombre.trim() || !!b.descripcion.trim() || b.tipos.length > 0 || b.permisos.length > 0);
  });
  protected readonly faltan = computed<FaltaPerfil[]>(() => {
    const b = this.editor.borrador();
    if (!b) return [];
    const n = b.nombre.trim();
    return [
      ...(this.editor.errNombre() ? [{ t: !n ? 'Nombre' : n.length < 3 ? 'Nombre más largo' : 'Otro nombre', id: 'p-nom' }] : []),
      ...(!b.tipos.length ? [{ t: 'Quién puede recibirlo', id: 'p-tipos' }] : []),
      ...(!b.permisos.length ? [{ t: 'Al menos un permiso', id: 'p-permisos' }] : []),
    ];
  });
  protected readonly resumen = computed(() => {
    const b = this.editor.borrador();
    if (!b) return '';
    const partes = this.editor
      .columnas()
      .map((c) => ({ c, n: b.permisos.filter((r) => r.endsWith('/' + c)).length }))
      .filter((x) => x.n > 0)
      .map((x, k) => `${this.editor.nombreAccion(x.c).toLowerCase()} en ${x.n}${k === 0 ? (x.n === 1 ? ' opción' : ' opciones') : ''}`);
    const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : (partes[0] ?? '');
    const tipos = this.tiposUsuarioService.nombres(b.tipos);
    return `Podrá ${lista}. Para: ${tipos}.`;
  });

  protected irA(id: string): void {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.focus({ preventScroll: true });
  }

  protected descartar(): void {
    this.edicionAplicativoService.fijarPerfil(this.editor.app(), null);
    this.editor.empezado.set(false);
    this.editor.copiadoDe.set('');
    if (this.editor.seleccion() === 'nuevo') this.editor.seleccion.set(this.editor.perfiles()[0]?.id ?? null);
  }

  protected revisar(): void {
    const b = this.editor.borrador();
    if (!b || this.faltan().length) return;
    const id = this.borradoresService.guardar('perfil', {
      ...b,
      nombre: b.nombre.trim(),
      descripcion: b.descripcion.trim() || `Perfil de ${b.nombre.trim().toLowerCase()}.`,
    });
    void this.router.navigateByUrl(this.accionesService.url('guardar-perfil', id));
  }
}
