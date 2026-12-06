import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { DarAccesoStore } from '../dar-acceso.store';

@Component({
  selector: 'app-elegir-perfiles',
  imports: [Icono, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './elegir-perfiles.html',
  host: { class: 'block' },
})
export class ElegirPerfiles {
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  protected readonly acceso = inject(DarAccesoStore);

  protected readonly nombreTipo = this.tiposUsuarioService.nombre;
  protected readonly ultimaComa = /, (?=[^,]*$)/;
  protected readonly apps = computed<OpcionSelector[]>(() => {
    const ids = new Set(this.acceso.dables().map((p) => p.app));
    return this.consultaAplicativosService
      .clientes()
      .filter((c) => ids.has(c.clientId) && c.estado === 'activo')
      .map((c) => ({
        valor: c.clientId,
        etiqueta: c.nombre,
        detalle: `${this.acceso.dables().filter((p) => p.app === c.clientId).length} perfiles`,
      }));
  });
  protected readonly otrasApps = computed(() => {
    const salen = new Set(this.acceso.dables().map((p) => p.app));
    const conPerfiles = new Set(
      this.perfilesService
        .catalogo()
        .filter((p) => !p.privilegiado)
        .map((p) => p.app),
    );
    return this.consultaAplicativosService
      .clientes()
      .filter((c) => c.estado === 'activo' && !salen.has(c.clientId) && conPerfiles.has(c.clientId))
      .map((c) => c.nombre);
  });
  protected readonly hayPrivilegiados = computed(() =>
    this.perfilesService.catalogo().some((p) => this.acceso.appsSel().includes(p.app) && p.privilegiado),
  );

  protected alternarPerfil(id: string): void {
    this.acceso.sel.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
    this.acceso.ajustarTipos();
  }

  protected tienePerfil(id: string): boolean {
    return this.acceso.suyos().has(id);
  }

  protected tiposTexto(t: TipoUsuarioId[]): string {
    return this.tiposUsuarioService.nombres(t);
  }

  protected elegirApps(ids: string[]): void {
    const antes = this.acceso.appsSel();
    this.acceso.appsSel.set(ids);
    const nuevos = ids.filter((a) => !antes.includes(a));
    const solos = nuevos.flatMap((a) => {
      const l = this.acceso.dables().filter((p) => p.app === a);
      return l.length === 1 ? [l[0].id] : [];
    });
    this.acceso.sel.update((l) => [
      ...l.filter((id) => ids.includes(this.perfilesService.perfil(id)?.app ?? '')),
      ...solos.filter((id) => !l.includes(id)),
    ]);
    this.acceso.ajustarTipos();
  }
}
