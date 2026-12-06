import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { volverSeguro } from './acciones';
import { Idp } from './idp';
import { SegApi } from './seg-api';
import { Miga, Refs } from './ui-estado';

/** La pantalla de la que se vino: su nombre para el botón Volver y el camino para las migas. */
export interface Origen {
  t: string;
  url: string;
  migas: Miga[];
}

/**
 * Volver al módulo de origen. Cuando se salta de un módulo a otro (por ejemplo, de Sesiones activas a la ficha de una
 * persona), la URL lleva ?origen=<pantalla de antes>. La pantalla de destino muestra Volver a … y el camino real.
 * El nombre sale de la ruta y de los datos, nunca de un texto que venga en la URL.
 */
@Injectable({ providedIn: 'root' })
export class Origenes {
  private readonly router = inject(Router);
  private readonly refs = inject(Refs);
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);

  de(url: string | null | undefined): Origen | null {
    const u = volverSeguro(url);
    if (!u) return null;
    const p = u.split('?')[0].split('/').filter(Boolean);
    const una = (t: string): Origen => ({ t, url: u, migas: [{ t, url: u }] });
    switch (p[1]) {
      case 'aplicativos': {
        const id = this.refs.resolver('cliente', p[2]);
        const c = id ? this.idp.cliente(id) : undefined;
        return c ? { t: c.nombre, url: u, migas: [{ t: 'Aplicativos', url: '/admin/aplicativos' }, { t: c.nombre, url: u }] } : una('Aplicativos');
      }
      case 'identidades': {
        const sub = this.refs.resolver('identidad', p[2]);
        const i = sub ? this.idp.identidad(sub) : undefined;
        return i ? { t: i.nombre, url: u, migas: [{ t: 'Usuarios', url: '/admin/identidades' }, { t: i.nombre, url: u }] } : una('Usuarios');
      }
      case 'accesos': {
        const sub = { automaticos: 'Automáticos', reemplazos: 'Reemplazos', cargo: 'Accesos por cargo' }[p[2] ?? ''];
        return sub ? { t: sub, url: u, migas: [{ t: 'Accesos', url: '/admin/accesos' }, { t: sub, url: u }] } : una('Accesos');
      }
      case 'revisiones': {
        const id = this.refs.resolver('revision', p[2]);
        const r = id ? this.seg.revision(id) : undefined;
        const base: Miga[] = [{ t: 'Por aprobar', url: '/admin/solicitudes' }, { t: 'Revisión periódica', url: '/admin/revisiones' }];
        return r ? { t: `la revisión ${r.id}`, url: u, migas: [...base, { t: r.id, url: u }] } : { t: 'Revisión periódica', url: u, migas: base };
      }
      case 'unidades': {
        const id = this.refs.resolver('unidad', p[2]);
        const n = id ? this.seg.unidadPorId(id)?.nombre : undefined;
        return n ? { t: n, url: u, migas: [{ t: 'Unidades', url: '/admin/unidades' }, { t: n, url: u }] } : una('Unidades');
      }
      case 'sesiones':
        return una('Sesiones activas');
      case 'solicitudes':
        return una('Por aprobar');
      case 'restricciones':
        return una('Combinaciones prohibidas');
      case 'organizadores':
        return una('Responsables de accesos');
      case 'bitacora':
        return una('Bitácora');
      case 'reportes':
        return una('Reportes de auditoría');
    }
    return null;
  }

  /** Esta pantalla tal como está (con filtros y su propio origen): para volver aquí después de una acción. */
  aqui(): string {
    return this.router.url;
  }

  /** Esta pantalla sin su propio origen: para un salto lateral, así el camino guarda solo un paso y no crece sin fin. */
  lateral(): string {
    const [ruta, q] = this.router.url.split('?');
    const s = new URLSearchParams(q ?? '');
    s.delete('origen');
    const r = s.toString();
    return r ? `${ruta}?${r}` : ruta;
  }

  /** Una pantalla de confirmación que, al terminar o cancelar, vuelve aquí. */
  conVolver(url: string): string {
    return `${url}${url.includes('?') ? '&' : '?'}volver=${encodeURIComponent(this.aqui())}`;
  }

  /** Ruta de la ficha de una persona. */
  ficha(sub: string): string {
    return `/admin/identidades/${this.refs.de('identidad', sub)}`;
  }
  /** Su referencia corta, para dejarla elegida al volver. */
  ref(sub: string): string {
    return this.refs.de('identidad', sub);
  }
  /**
   * Enlace a la ficha para resolver lo que bloquea a una persona en un selector. `vuelta` es la pantalla de
   * origen con la persona ya elegida: la ficha la usa para su botón Volver y, cuando ya no hay bloqueo, para su guía.
   */
  resolverEnFicha(sub: string, t: string, vuelta: string): { t: string; url: string } {
    return { t, url: `${this.ficha(sub)}?origen=${encodeURIComponent(vuelta)}` };
  }
  /** Si la cuenta no está activa, el enlace para reactivarla o aprobar su alta. */
  enlaceCuenta(i: { sub: string; estado: string }, vuelta: string): { t: string; url: string } | undefined {
    if (i.estado === 'suspendida') return this.resolverEnFicha(i.sub, 'Ir a su ficha para reactivarla', vuelta);
    if (i.estado === 'pendiente') return this.resolverEnFicha(i.sub, 'Ir a su ficha para aprobar su alta', vuelta);
    return undefined;
  }

  /** Abre la ficha de una persona recordando de dónde se vino. */
  verPersona(sub: string): void {
    void this.router.navigate(['/admin/identidades', this.refs.de('identidad', sub)], { queryParams: { origen: this.lateral() } });
  }
}
