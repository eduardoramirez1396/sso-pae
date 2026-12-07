import { computed, inject, Injectable, signal } from '@angular/core';
import { pestana } from '@core/almacenamiento/almacenamiento.util';
import { CLIENTE } from '@core/config/sistema.config';
import { ContextoSso, PerfilSso, SesionMotor } from '../models/sesion-motor.model';
import { PuenteSsoService } from './puente-sso.service';

export type Permiso =
  | 'REG/PRO/CON'
  | 'REG/PRO/REG'
  | 'REG/PRO/MOD'
  | 'REG/REG/CON'
  | 'REG/REG/REG'
  | 'REG/REG/MOD'
  | 'REG/REG/APR'
  | 'REG/REG/PUB'
  | 'AUD/BIT/CON'
  | 'AUD/BIT/EXP';

export type EstadoContexto = { tipo: 'ok'; perfil: PerfilSso } | { tipo: 'cerrada' } | { tipo: 'sin-acceso' } | { tipo: 'elegir-perfil' };

@Injectable({ providedIn: 'root' })
export class SesionService {
  private readonly puenteSsoService = inject(PuenteSsoService);

  private readonly guardada = signal<SesionMotor | null>(pestana.leer<SesionMotor | null>('sesion', null));
  readonly actual = this.guardada.asReadonly();
  private readonly permisos = computed(() => new Set(this.actual()?.perfil.permisos ?? []));

  fijar(s: SesionMotor | null): void {
    this.guardada.set(s);
    if (s) pestana.guardar('sesion', s);
    else pestana.borrar('sesion');
  }

  puede(p: Permiso): boolean {
    return this.permisos().has(p);
  }

  exigir(p: Permiso): SesionMotor {
    const s = this.actual();
    if (!s) throw new Error('Tu sesión se cerró.');
    if (!this.puede(p)) throw new Error('Tu perfil no permite hacer esto.');
    return s;
  }

  async contexto(access_token: string, activo: boolean): Promise<EstadoContexto> {
    const r = await this.puenteSsoService.pedir<{ status: number; cuerpo: ContextoSso }>('contexto', { access_token, activo });
    if (r.status !== 200) return { tipo: 'cerrada' };
    const app = r.cuerpo.aplicativos.find((a) => a.client_id === CLIENTE);
    if (!app?.perfiles.length) return { tipo: 'sin-acceso' };
    const perfil = app.perfiles.find((p) => p.asignacion === app.perfil_activo) ?? (app.perfiles.length === 1 ? app.perfiles[0] : null);
    return perfil ? { tipo: 'ok', perfil } : { tipo: 'elegir-perfil' };
  }
}
