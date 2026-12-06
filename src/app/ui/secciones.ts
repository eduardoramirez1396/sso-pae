import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from './icono';
import { Idp } from '../nucleo/idp';
import { Permiso, SegApi } from '../nucleo/seg-api';
import { Vigilante } from '../nucleo/vigilante';

export type Seccion = 'accesos' | 'aprobar';

interface Tarjeta {
  id: string;
  t: string;
  d: string;
  url: string;
  icono: string;
  permiso: Permiso;
  n: number;
  /** El número son pendientes por hacer (se resalta) o solo una cuenta. */
  pendiente?: boolean;
}

/** Pendientes que esta persona puede decidir: accesos pedidos y altas por aprobar. */
export function porDecidir(seg: SegApi, yo: string, permisos: Set<Permiso>): number {
  if (!permisos.has('solicitudes')) return 0;
  const accesos = seg.solicitudesVisibles(yo).filter((s) => s.estado === 'pendiente' && seg.puedeDecidir(yo, s)).length;
  const altas = permisos.has('identidades.aprobar') ? seg.visiblesPara(yo).filter((i) => i.estado === 'pendiente').length : 0;
  return accesos + altas;
}
/** Accesos que esta persona tiene por revisar en revisiones abiertas. */
export function porRevisar(seg: SegApi, yo: string): number {
  return seg.porRevisarDe(yo).reduce((n, x) => n + x.items.length, 0);
}

/**
 * Las partes de una sección del menú, lado a lado, con una línea que dice qué es cada una.
 * Así una sola entrada del menú reúne lo que es parecido y nadie tiene que adivinar la diferencia.
 */
@Component({
  selector: 'app-secciones',
  imports: [RouterLink, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="mt-5 grid gap-2.5" [class]="tarjetas().length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'" [attr.aria-label]="seccion() === 'accesos' ? 'Partes de Accesos' : 'Partes de Por aprobar'">
      @for (c of tarjetas(); track c.id) {
        <a [routerLink]="c.url" class="tarjeta-seccion" [class.activa]="c.id === activa()" [attr.aria-current]="c.id === activa() ? 'page' : null">
          <span class="icono-seccion"><app-icono [n]="c.icono" [tam]="18" /></span>
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-2">
              <b class="text-[14px]">{{ c.t }}</b>
              @if (c.n) {
                <span [class]="c.pendiente ? 'cuenta-seccion pendiente' : 'cuenta-seccion'" [attr.aria-label]="c.n + (c.pendiente ? ' pendientes' : '')">{{ c.n }}</span>
              }
            </span>
            <span class="mt-0.5 block text-[12.5px] leading-snug text-tenue">{{ c.d }}</span>
          </span>
        </a>
      }
    </nav>
  `,
  styles: `
    .tarjeta-seccion { display: flex; align-items: flex-start; gap: 0.75rem; border: 1px solid var(--color-linea); border-radius: 0.875rem; background: #fff; padding: 0.75rem 0.875rem; transition: border-color 0.2s, background-color 0.2s, box-shadow 0.2s; }
    .tarjeta-seccion:hover { border-color: var(--color-marca-300); }
    .tarjeta-seccion.activa { border-color: var(--color-marca-400); background: var(--color-marca-50); box-shadow: 0 0 0 1px var(--color-marca-400); }
    .icono-seccion { display: inline-flex; width: 2.25rem; height: 2.25rem; flex-shrink: 0; align-items: center; justify-content: center; border-radius: 0.625rem; background: #f1f5f9; color: var(--color-tinta-2); }
    .activa .icono-seccion { background: #fff; color: var(--color-marca-700); }
    .cuenta-seccion { display: inline-flex; min-width: 1.375rem; height: 1.25rem; align-items: center; justify-content: center; border-radius: 999px; background: #f1f5f9; padding: 0 0.4rem; font-size: 11.5px; font-weight: 600; color: var(--color-tinta-2); }
    .cuenta-seccion.pendiente { background: var(--color-marca-600); color: #fff; }
  `,
})
export class Secciones {
  private readonly seg = inject(SegApi);
  private readonly idp = inject(Idp);
  private readonly vig = inject(Vigilante);
  readonly seccion = input.required<Seccion>();
  readonly activa = input.required<string>();

  protected readonly tarjetas = computed<Tarjeta[]>(() => {
    const yo = this.idp.personaActual()?.sub ?? '';
    const c = this.vig.contexto();
    const l: Tarjeta[] =
      this.seccion() === 'accesos'
        ? [
            { id: 'persona', t: 'Por persona', d: 'Quién tiene qué, dónde y hasta cuándo. Aquí renuevas o quitas.', url: '/admin/accesos', icono: 'llave', permiso: 'accesos.asignar', n: this.vigentes(yo, c.rol === 'organizador') },
            { id: 'automaticos', t: 'Automáticos', d: 'Llegan solos a todo un grupo o a quien ocupe un cargo, también a los que entren después.', url: '/admin/accesos/automaticos', icono: 'usuarios', permiso: 'accesos.asignar', n: this.reglas(c.rol === 'organizador' ? c.unidad : undefined) },
            { id: 'reemplazos', t: 'Reemplazos', d: 'Alguien sale de vacaciones o licencia y otra persona usa sus accesos hasta una fecha.', url: '/admin/accesos/reemplazos', icono: 'reloj', permiso: 'reemplazos', n: this.seg.reemplazos().filter((a) => a.vigencia !== 'vencido').length },
          ]
        : [
            { id: 'pedidos', t: 'Pedidos', d: 'Antes de dar: alguien pidió un acceso o una cuenta nueva. Lo apruebas o lo rechazas.', url: '/admin/solicitudes', icono: 'usuario-check', permiso: 'solicitudes', n: porDecidir(this.seg, yo, c.permisos), pendiente: true },
            { id: 'revision', t: 'Revisión periódica', d: 'Después de dar: cada 6 meses, cada jefe confirma si su gente aún necesita lo que tiene.', url: '/admin/revisiones', icono: 'escudo-check', permiso: 'revisiones.revisar', n: porRevisar(this.seg, yo), pendiente: true },
          ];
    return l.filter((x) => c.permisos.has(x.permiso));
  });

  private vigentes(yo: string, org: boolean): number {
    const l = this.seg.accesosConEstado().filter((a) => a.vigencia !== 'vencido');
    if (!org) return l.length;
    const visibles = new Set(this.seg.visiblesPara(yo).map((i) => i.sub));
    return l.filter((a) => visibles.has(a.sub)).length;
  }
  private reglas(unidad?: string): number {
    const l = this.seg.reglas().filter((r) => r.estado === 'vigente');
    return unidad ? l.filter((r) => r.unidades.length === 1 && r.unidades[0] === unidad).length : l.length;
  }
}
