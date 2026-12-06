import { inject, Injectable, signal } from '@angular/core';
import { BorradorPerfil } from '../models/borradores-aplicativo.model';
import { ModuloApp } from '../models/estructura.model';
import { EstructurasService } from './estructuras.service';

@Injectable({ providedIn: 'root' })
export class EdicionAplicativoService {
  private readonly estructurasService = inject(EstructurasService);

  private readonly est = signal<Record<string, { modulos: ModuloApp[]; cambios: string[] }>>({});
  private readonly perf = signal<Record<string, BorradorPerfil>>({});

  estructura(app: string): ModuloApp[] {
    return this.est()[app]?.modulos ?? this.estructurasService.estructura(app);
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
