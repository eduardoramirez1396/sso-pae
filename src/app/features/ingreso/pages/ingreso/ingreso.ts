import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { GiroPae } from '@shared/ui/giro-pae/giro-pae';
import { Icono } from '@shared/ui/icono/icono';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { IngresoService } from '../../services/ingreso.service';

type Estado = 'conectando' | 'cerrada' | 'salio' | 'sin-acceso' | 'error';

const TITULOS: Record<Estado, string> = {
  conectando: '',
  cerrada: 'Tu sesión se cerró',
  salio: 'Cerraste sesión',
  'sin-acceso': 'No tienes acceso al motor de reglas',
  error: 'No se pudo entrar',
};

@Component({
  selector: 'app-ingreso',
  imports: [GiroPae, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ingreso.html',
})
export class Ingreso implements OnInit {
  private readonly ingresoService = inject(IngresoService);
  private readonly router = inject(Router);

  readonly code = input<string>();
  readonly state = input<string>();
  readonly error = input<string>();
  readonly error_description = input<string>();
  readonly volver = input<string>();
  readonly motivo = input<string>();
  readonly salio = input<boolean>();

  protected readonly estado = signal<Estado>('conectando');
  protected readonly mensaje = signal('');
  protected readonly titulo = computed(() => TITULOS[this.estado()]);

  ngOnInit(): void {
    if (this.salio()) this.estado.set('salio');
    else if (this.motivo() === 'cerrada') this.estado.set('cerrada');
    else if (this.motivo() === 'sin-acceso') this.estado.set('sin-acceso');
    else if (this.code() || this.error()) void this.recibir();
    else void this.entrar();
  }

  protected async entrar(): Promise<void> {
    this.estado.set('conectando');
    const v = this.volver() ?? '';
    try {
      await this.ingresoService.iniciar(v.startsWith('/') && !v.startsWith('//') ? v : '/procesos');
    } catch (e) {
      this.fallar(mensajeError(e));
    }
  }

  protected irASistemas(): void {
    this.ingresoService.irASistemas();
  }

  private async recibir(): Promise<void> {
    try {
      const r = await this.ingresoService.recibir({
        code: this.code(),
        state: this.state(),
        error: this.error(),
        error_description: this.error_description(),
      });
      if (r.tipo === 'ok') await this.router.navigateByUrl(r.volver, { replaceUrl: true });
      else if (r.tipo === 'elegir-perfil') this.ingresoService.elegirPerfil();
      else if (r.tipo === 'sin-acceso') this.estado.set('sin-acceso');
      else this.fallar(r.mensaje);
    } catch (e) {
      this.fallar(mensajeError(e));
    }
  }

  private fallar(mensaje: string): void {
    this.mensaje.set(mensaje);
    this.estado.set('error');
  }
}
