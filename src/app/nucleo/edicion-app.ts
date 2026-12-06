import { inject, Injectable, signal } from '@angular/core';
import { SegApi } from './seg-api';
import { ModuloApp, TipoUsuarioId } from './modelo';

export interface BorradorPerfil {
  id?: string;
  app: string;
  nombre: string;
  descripcion: string;
  tipos: TipoUsuarioId[];
  permisos: string[];
}

export interface BorradorEstructura {
  app: string;
  modulos: ModuloApp[];
  cambios: string[];
}

/**
 * Cambios sin guardar de un aplicativo (estructura y perfil en edición). Viven en memoria
 * mientras se va a la pantalla de confirmación y se vuelve, y se limpian al guardar.
 */
@Injectable({ providedIn: 'root' })
export class EdicionAplicativo {
  private readonly seg = inject(SegApi);
  private readonly est = signal<Record<string, { modulos: ModuloApp[]; cambios: string[] }>>({});
  private readonly perf = signal<Record<string, BorradorPerfil>>({});

  estructura(app: string): ModuloApp[] {
    return this.est()[app]?.modulos ?? this.seg.estructura(app);
  }

  cambios(app: string): string[] {
    return this.est()[app]?.cambios ?? [];
  }

  modificar(app: string, cambio: string, fn: (mods: ModuloApp[]) => void): void {
    const mods = structuredClone(this.estructura(app));
    fn(mods);
    this.est.update((e) => ({ ...e, [app]: { modulos: mods, cambios: [...(e[app]?.cambios ?? []), cambio] } }));
  }

  descartarEstructura(app: string): void {
    this.est.update((e) => {
      const { [app]: _, ...resto } = e;
      return resto;
    });
  }

  perfil(app: string): BorradorPerfil | null {
    return this.perf()[app] ?? null;
  }

  fijarPerfil(app: string, b: BorradorPerfil | null): void {
    this.perf.update((e) => {
      const { [app]: _, ...resto } = e;
      return b ? { ...resto, [app]: b } : resto;
    });
  }
}
