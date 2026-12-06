import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { TiposUnidadService } from '@features/unidades/services/tipos-unidad.service';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { Identidad } from '@features/usuarios/models/identidad.model';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { Modo } from '../dar-acceso.model';
import { DarAccesoStore } from '../dar-acceso.store';

@Component({
  selector: 'app-elegir-personas',
  imports: [FormsModule, Icono, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './elegir-personas.html',
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
  host: { class: 'block' },
})
export class ElegirPersonas {
  private readonly tiposUnidadService = inject(TiposUnidadService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly router = inject(Router);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  protected readonly acceso = inject(DarAccesoStore);

  protected readonly MODOS: { id: Modo; t: string; d: string; icono: string }[] = [
    { id: 'grupo', t: 'Un grupo', d: 'Ej.: todo el personal de las UT', icono: 'usuarios' },
    { id: 'varias', t: 'Varias personas', d: 'Las eliges de una lista', icono: 'lista' },
    { id: 'una', t: 'Una persona', d: 'Un acceso puntual', icono: 'usuario' },
  ];
  protected readonly RAPIDOS = [
    { id: 'todas', t: 'Todas' },
    { id: 'ut', t: 'Todas las UT' },
    { id: 'sede', t: 'Toda la sede central' },
    { id: 'cgc', t: 'Todos los comités' },
  ];
  protected readonly opcionesPersonas = computed<OpcionSelector[]>(() =>
    this.acceso
      .visibles()
      .map((i) => ({ i, no: this.porQueNoRecibe(i) }))
      .sort((a, b) => Number(!!a.no) - Number(!!b.no) || a.i.nombre.localeCompare(b.i.nombre))
      .map(({ i, no }) => ({
        valor: i.sub,
        etiqueta: i.nombre,
        detalle: `${this.tiposUsuarioService.nombre(i.tipo)} · ${i.unidad}`,
        grupo: no ? 'No pueden recibirlo' : i.unidad,
        ...(no ? { bloqueo: no } : {}),
      })),
  );
  protected readonly candidatos = computed(() => this.opcionesPersonas().filter((o) => !o.bloqueo));
  protected readonly unidadesOpc = computed<OpcionSelector[]>(() =>
    this.unidadesService
      .unidadesActivas()
      .filter((u) => u.tipo !== 'oficina')
      .map((u) => ({
        valor: u.nombre,
        etiqueta: u.nombre,
        detalle: this.tiposUnidadService.nombreTipo(u.tipo),
        grupo: this.tiposUnidadService.nombreTipo(u.tipo),
      })),
  );
  protected readonly unidadesConGente = computed(() => {
    const c = new Map<string, number>();
    for (const o of this.candidatos()) c.set(o.grupo!, (c.get(o.grupo!) ?? 0) + 1);
    return [...c.entries()]
      .filter(([, n]) => n > 1)
      .map(([u]) => u)
      .slice(0, 6);
  });
  protected readonly puedeRegistrar = computed(() => this.vigilanteService.contexto().permisos.has('identidades.crear'));

  private porQueNoRecibe(i: Identidad): string | null {
    if (i.sub === this.acceso.yo()) return 'Eres tú: otro administrador debe darte accesos.';
    if (this.acceso.admite(i.tipo) || this.acceso.subs().includes(i.sub) || this.acceso.una() === i.sub) return null;
    const ps = this.acceso.perfilesSel();
    const tipo = this.tiposUsuarioService.nombre(i.tipo).toLowerCase();
    return ps.length === 1 ? `El perfil ${ps[0].nombre} no es para ${tipo}.` : `Ninguno de los perfiles elegidos es para ${tipo}.`;
  }

  protected registrar(nombre: string): void {
    const q = new URLSearchParams({ modo: 'una', ...(this.acceso.appsSel().length ? { app: this.acceso.appsSel().join(',') } : {}) });
    const id = this.borradoresService.guardar('identidad-previa', { nombre, volver: `/admin/accesos/dar?${q}` });
    void this.router.navigate(['/admin/identidades/nueva'], { queryParams: { desde: id } });
  }

  protected alternarTipo(t: TipoUsuarioId): void {
    this.acceso.tipos.update((l) => (l.includes(t) ? l.filter((x) => x !== t) : [...l, t]));
  }

  private conjunto(id: string): string[] {
    const act = this.unidadesService.unidadesActivas();
    if (id === 'ut') return act.filter((u) => u.tipo === 'ut').map((u) => u.nombre);
    if (id === 'cgc') return act.filter((u) => u.tipo === 'cgc').map((u) => u.nombre);
    if (id === 'sede') return ['Sede central'];
    return [];
  }

  protected rapidoActivo(id: string): boolean {
    const a = [...this.acceso.unidades()].sort().join('|');
    return a === [...this.conjunto(id)].sort().join('|');
  }

  protected aplicarRapido(id: string): void {
    this.acceso.unidades.set(this.conjunto(id));
  }

  protected agregarUnidad(u: string): void {
    const nuevos = this.candidatos()
      .filter((o) => o.grupo === u)
      .map((o) => o.valor);
    this.acceso.subs.update((l) => [...new Set([...l, ...nuevos])]);
  }
}
