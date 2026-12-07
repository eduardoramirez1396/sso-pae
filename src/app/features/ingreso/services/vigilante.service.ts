import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { SesionService } from './sesion.service';

const CADA = 20_000;

// Pregunta al ingreso único si la sesión sigue abierta y con qué permisos: un cierre o un cambio de perfil se nota aquí.
@Injectable({ providedIn: 'root' })
export class VigilanteService {
  private readonly sesionService = inject(SesionService);
  private readonly catalogosService = inject(CatalogosService);
  private readonly router = inject(Router);

  private activo = false;

  iniciar(): () => void {
    const marcar = () => (this.activo = true);
    const alVolver = () => {
      if (!document.hidden) void this.comprobar();
    };
    const reloj = setInterval(() => void this.comprobar(), CADA);
    document.addEventListener('pointerdown', marcar, true);
    document.addEventListener('keydown', marcar, true);
    document.addEventListener('visibilitychange', alVolver);
    void this.comprobar();
    void this.catalogosService.cargar().catch(() => undefined);
    return () => {
      clearInterval(reloj);
      document.removeEventListener('pointerdown', marcar, true);
      document.removeEventListener('keydown', marcar, true);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }

  private async comprobar(): Promise<void> {
    const s = this.sesionService.actual();
    if (!s) return;
    const activo = this.activo;
    this.activo = false;
    try {
      const c = await this.sesionService.contexto(s.access_token, activo);
      if (this.sesionService.actual()?.access_token !== s.access_token) return;
      if (c.tipo === 'ok') {
        if (JSON.stringify(c.perfil) !== JSON.stringify(s.perfil)) this.sesionService.fijar({ ...s, perfil: c.perfil });
        return;
      }
      this.sesionService.fijar(null);
      await this.router.navigate(['/ingreso'], {
        queryParams: { volver: this.router.url, motivo: c.tipo === 'sin-acceso' ? 'sin-acceso' : 'cerrada' },
      });
    } catch {
      // Si el ingreso único no responde, se vuelve a preguntar en la siguiente vuelta.
      this.activo ||= activo;
    }
  }
}
