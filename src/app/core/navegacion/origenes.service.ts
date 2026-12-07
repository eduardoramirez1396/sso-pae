import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { IdpStore } from '../estado/idp.store';
import { SeguridadStore } from '../estado/seguridad.store';
import { Miga } from './miga.model';
import { Origen } from './origen.model';
import { RefsService } from './refs.service';
import { volverSeguro } from './volver.util';

// El nombre de la pantalla sale de la ruta y de los datos, nunca de un texto que venga en la URL.
@Injectable({ providedIn: 'root' })
export class OrigenesService {
  private readonly router = inject(Router);
  private readonly refsService = inject(RefsService);
  private readonly idpStore = inject(IdpStore);
  private readonly seguridadStore = inject(SeguridadStore);

  de(url: string | null | undefined): Origen | null {
    const u = volverSeguro(url);
    if (!u) return null;
    const p = u.split('?')[0].split('/').filter(Boolean);
    const una = (t: string): Origen => ({ t, url: u, migas: [{ t, url: u }] });
    switch (p[1]) {
      case 'aplicativos': {
        const id = this.refsService.resolver('cliente', p[2]);
        const c = id ? this.idpStore.valor().clientes.find((x) => x.clientId === id) : undefined;
        return c
          ? {
              t: c.nombre,
              url: u,
              migas: [
                { t: 'Aplicativos', url: '/admin/aplicativos' },
                { t: c.nombre, url: u },
              ],
            }
          : una('Aplicativos');
      }
      case 'identidades': {
        const sub = this.refsService.resolver('identidad', p[2]);
        const i = sub ? this.idpStore.valor().identidades.find((x) => x.sub === sub) : undefined;
        return i
          ? {
              t: i.nombre,
              url: u,
              migas: [
                { t: 'Usuarios', url: '/admin/identidades' },
                { t: i.nombre, url: u },
              ],
            }
          : una('Usuarios');
      }
      case 'accesos': {
        const sub = { automaticos: 'Automáticos', reemplazos: 'Reemplazos', cargo: 'Accesos por cargo' }[p[2] ?? ''];
        return sub
          ? {
              t: sub,
              url: u,
              migas: [
                { t: 'Accesos', url: '/admin/accesos' },
                { t: sub, url: u },
              ],
            }
          : una('Accesos');
      }
      case 'revisiones': {
        const id = this.refsService.resolver('revision', p[2]);
        const r = id ? this.seguridadStore.valor().revisiones?.find((x) => x.id === id) : undefined;
        const base: Miga[] = [
          { t: 'Por aprobar', url: '/admin/solicitudes' },
          { t: 'Revisión periódica', url: '/admin/revisiones' },
        ];
        return r
          ? { t: `la revisión ${r.id}`, url: u, migas: [...base, { t: r.id, url: u }] }
          : { t: 'Revisión periódica', url: u, migas: base };
      }
      case 'unidades': {
        const id = this.refsService.resolver('unidad', p[2]);
        const n = id ? this.seguridadStore.valor().unidades?.find((x) => x.id === id)?.nombre : undefined;
        return n
          ? {
              t: n,
              url: u,
              migas: [
                { t: 'Unidades', url: '/admin/unidades' },
                { t: n, url: u },
              ],
            }
          : una('Unidades');
      }
      case 'sesiones':
        return una('Sesiones activas');
      case 'solicitudes':
        return una('Por aprobar');
      case 'organizadores':
        return una('Responsables de accesos');
      case 'bitacora':
        return una('Bitácora');
      case 'reportes':
        return una('Reportes de auditoría');
    }
    return null;
  }

  aqui(): string {
    return this.router.url;
  }

  lateral(): string {
    const [ruta, q] = this.router.url.split('?');
    const s = new URLSearchParams(q ?? '');
    s.delete('origen');
    const r = s.toString();
    return r ? `${ruta}?${r}` : ruta;
  }

  conVolver(url: string): string {
    return `${url}${url.includes('?') ? '&' : '?'}volver=${encodeURIComponent(this.aqui())}`;
  }

  ficha(sub: string): string {
    return `/admin/identidades/${this.refsService.de('identidad', sub)}`;
  }

  ref(sub: string): string {
    return this.refsService.de('identidad', sub);
  }

  resolverEnFicha(sub: string, t: string, vuelta: string): { t: string; url: string } {
    return { t, url: `${this.ficha(sub)}?origen=${encodeURIComponent(vuelta)}` };
  }

  enlaceCuenta(i: { sub: string; estado: string }, vuelta: string): { t: string; url: string } | undefined {
    if (i.estado === 'suspendida') return this.resolverEnFicha(i.sub, 'Ir a su ficha para reactivarla', vuelta);
    if (i.estado === 'pendiente') return this.resolverEnFicha(i.sub, 'Ir a su ficha para aprobar su alta', vuelta);
    return undefined;
  }

  verPersona(sub: string): void {
    void this.router.navigate(['/admin/identidades', this.refsService.de('identidad', sub)], { queryParams: { origen: this.lateral() } });
  }
}
