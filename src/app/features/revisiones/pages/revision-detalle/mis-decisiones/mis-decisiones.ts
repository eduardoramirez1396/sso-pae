import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { DIA, hace } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Icono } from '@shared/ui/icono/icono';
import { BorradorDecisiones } from '../../../models/borradores-revision.model';
import { DecisionRevision, ItemRevision } from '../../../models/revision.model';
import { MarcasRevisionService } from '../../../services/marcas-revision.service';
import { RevisionDetalleStore } from '../revision-detalle.store';

@Component({
  selector: 'app-mis-decisiones',
  imports: [Avatar, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .dec {
      display: inline-flex;
      gap: 2px;
      padding: 2px;
      border: 1px solid var(--color-linea);
      border-radius: 0.5rem;
      background: #fff;
    }
    .dec-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      height: 1.75rem;
      padding: 0 0.625rem;
      border-radius: 0.375rem;
      font-size: 12.5px;
      font-weight: 500;
      color: var(--color-tinta-2);
      transition:
        background-color 160ms,
        color 160ms;
    }
    .dec-btn:hover:not(.on) {
      background: var(--color-slate-100);
      color: var(--color-tinta);
    }
    .dec-btn:focus-visible {
      outline: 2px solid var(--color-marca-600);
      outline-offset: 1px;
    }
    .dec-btn.on.mantener {
      background: var(--color-emerald-600);
      color: #fff;
    }
    .dec-btn.on.quitar {
      background: var(--color-red-600);
      color: #fff;
    }
  `,
  templateUrl: './mis-decisiones.html',
  host: { class: 'contents' },
})
export class MisDecisiones {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly accionesService = inject(AccionesService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly relojService = inject(RelojService);
  private readonly marcasRevisionService = inject(MarcasRevisionService);
  protected readonly revision = inject(RevisionDetalleStore);

  protected readonly visibles = computed(() => {
    const q = this.revision.texto().trim().toLowerCase();
    const l = this.revision.misPendientes();
    if (!q) return l;
    return l.filter((f) =>
      [
        this.revision.nombre(f.sub),
        this.revision.perfilNombre(f.perfil),
        this.revision.appDe(f.perfil),
        f.ambito,
        this.revision.cargo(f.sub),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  });
  protected readonly marcadas = computed(() => {
    const vals = Object.values(this.revision.marcas());
    const quitar = vals.filter((v) => v === 'quitar').length;
    return { total: vals.length, quitar, mantener: vals.length - quitar };
  });
  protected readonly sugeridos = computed(() => this.revision.misPendientes().filter((f) => this.sugerencia(f)?.quitar).length);

  protected ultimo(sub: string): string {
    const u = this.consultaUsuariosService.identidad(sub)?.ultimoIngreso;
    return u ? hace(u, this.relojService.ahora()) : 'Nunca';
  }

  protected sugerencia(f: ItemRevision): { t: string; quitar: boolean } | null {
    const i = this.consultaUsuariosService.identidad(f.sub);
    if (!i) return null;
    const ahora = this.relojService.ahora();
    const a = this.consultaAccesosService.asignacion(f.aid);
    if (i.estado === 'baja') return { t: 'Dada de baja', quitar: true };
    if (i.estado === 'suspendida') return { t: 'Cuenta suspendida', quitar: true };
    if (!i.ultimoIngreso && a && ahora - a.desde > 30 * DIA) return { t: 'Nunca ingresó', quitar: true };
    if (i.ultimoIngreso && ahora - i.ultimoIngreso > 90 * DIA)
      return { t: `No ingresa hace ${Math.floor((ahora - i.ultimoIngreso) / DIA)} días`, quitar: true };
    if (this.perfilesService.perfil(f.perfil)?.privilegiado) return { t: 'Privilegiado: revisa con cuidado', quitar: false };
    return null;
  }

  protected marca(aid: string): DecisionRevision | undefined {
    return this.revision.marcas()[aid];
  }

  private guardarMarcas(m: Record<string, DecisionRevision>): void {
    this.revision.marcas.set(m);
    if (this.revision.rev()) this.marcasRevisionService.guardar(this.revision.rev()!.id, m);
  }

  protected marcar(aid: string, d: DecisionRevision): void {
    const m = { ...this.revision.marcas() };
    if (m[aid] === d) delete m[aid];
    else m[aid] = d;
    this.guardarMarcas(m);
  }

  protected marcarTodos(d: DecisionRevision): void {
    const m = { ...this.revision.marcas() };
    for (const f of this.visibles()) m[f.aid] = d;
    this.guardarMarcas(m);
  }

  protected aplicarSugerencias(): void {
    const m = { ...this.revision.marcas() };
    for (const f of this.revision.misPendientes()) if (this.sugerencia(f)?.quitar) m[f.aid] = 'quitar';
    this.guardarMarcas(m);
    this.interfazService.avisar(
      `Marcaste para quitar ${this.sugeridos()} ${this.sugeridos() === 1 ? 'acceso sugerido' : 'accesos sugeridos'}. Revisa antes de enviar.`,
      'info',
    );
  }

  protected limpiar(): void {
    this.guardarMarcas({});
  }

  protected enviar(): void {
    const r = this.revision.rev();
    if (!r || !this.marcadas().total) return;
    const b: BorradorDecisiones = { rv: r.id, decisiones: this.revision.marcas() };
    this.marcasRevisionService.borrar(r.id);
    void this.router.navigateByUrl(this.accionesService.url('enviar-revision', this.borradoresService.guardar('decisiones', b)));
  }
}
