import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Cargando } from '@shared/ui/cargando/cargando';
import { Icono } from '@shared/ui/icono/icono';
import { esperar } from '@shared/utils/esperar.util';
import { MarcoAuth } from '../../components/marco-auth/marco-auth';
import { ContrasenasService } from '../../services/contrasenas.service';

@Component({
  selector: 'app-recuperar',
  imports: [MarcoAuth, FormsModule, RouterLink, Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-marco-auth>
      <a routerLink="/sso/ingreso" class="enlace mb-3 inline-flex items-center gap-1 text-[13px]"
        ><app-icono n="flecha-izq" [tam]="15" /> Volver</a
      >
      <h1 class="text-[24px] font-semibold tracking-tight">Recupera tu acceso</h1>
      @if (!enviado()) {
        <p class="mt-1 text-tinta-2">Te enviaremos un enlace de un solo uso para crear una contraseña nueva.</p>
        <form class="tarjeta tarjeta-cuerpo mt-4 space-y-3" (ngSubmit)="enviar()">
          <div>
            <label class="etiqueta requerido" for="ident">Usuario o correo</label
            ><input id="ident" name="ident" class="campo" [(ngModel)]="ident" required autocomplete="username" />
          </div>
          <button class="btn-primario w-full" type="submit" [disabled]="cargando() || !ident().trim()">
            @if (cargando()) {
              <app-cargando>Enviando…</app-cargando>
            } @else {
              Enviar enlace
            }
          </button>
        </form>
      } @else {
        <div class="aviso-ok animar-aparecer mt-4">
          <app-icono n="check" /><span
            >Si los datos corresponden a una cuenta activa, te llegará un correo con las instrucciones. Por seguridad, el mensaje es el
            mismo exista o no la cuenta.</span
          >
        </div>
        <a routerLink="/demo" fragment="buzon" class="btn mt-3 w-full"><app-icono n="correo" [tam]="16" /> Abrir el buzón simulado</a>
      }
    </app-marco-auth>
  `,
})
export class Recuperar {
  private readonly contrasenasService = inject(ContrasenasService);

  protected readonly ident = signal('');
  protected readonly enviado = signal(false);
  protected readonly cargando = signal(false);

  protected async enviar(): Promise<void> {
    this.cargando.set(true);
    await esperar(600);
    await this.contrasenasService.solicitarRecuperacion(this.ident());
    this.cargando.set(false);
    this.enviado.set(true);
  }
}
