import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { pestana } from '@core/almacenamiento/almacenamiento.util';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { Cargando } from '@shared/ui/cargando/cargando';
import { Icono } from '@shared/ui/icono/icono';
import { esperar } from '@shared/utils/esperar.util';
import { OidcClienteService } from '../../services/oidc-cliente.service';

@Component({
  selector: 'app-aplicativo-callback',
  imports: [Cargando, RouterLink, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-dvh items-center justify-center bg-fondo p-4">
      <div class="tarjeta tarjeta-cuerpo w-full max-w-md text-center">
        @if (!error()) {
          <app-cargando [tam]="22" />
          <p class="mt-2 font-medium">{{ paso() }}</p>
          <p class="text-[12.5px] text-tenue">{{ nombre() }}</p>
        } @else {
          <span class="mx-auto inline-flex size-11 items-center justify-center rounded-2xl bg-red-50 text-red-700"
            ><app-icono n="alerta" [tam]="22"
          /></span>
          <p class="mt-2 font-medium">No se pudo completar el ingreso</p>
          <p class="text-[13px] text-tinta-2">{{ error() }}</p>
          <a [routerLink]="['/app', clientId()]" class="btn mt-4">Volver al aplicativo</a>
        }
      </div>
    </div>
  `,
})
export class AplicativoCallback implements OnInit {
  private readonly oidcClienteService = inject(OidcClienteService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly router = inject(Router);

  readonly clientId = input.required<string>();
  readonly code = input<string>();
  readonly state = input<string>();
  readonly error_ = input<string>(undefined, { alias: 'error' });
  readonly error_description = input<string>();

  protected readonly paso = signal('Recibiendo el código de autorización…');
  protected readonly error = signal('');
  protected readonly nombre = computed(() => this.consultaAplicativosService.cliente(this.clientId())?.nombre ?? '');

  async ngOnInit(): Promise<void> {
    const nota = this.state() ? pestana.leer<{ sesionPrevia: boolean } | null>(`nota:${this.state()}`, null) : null;
    if (this.state()) pestana.borrar(`nota:${this.state()}`);
    await esperar(300);
    this.paso.set('Canjeando el código con el code_verifier…');
    await esperar(350);
    const r = await this.oidcClienteService.callback(
      this.clientId(),
      { code: this.code(), state: this.state(), error: this.error_(), error_description: this.error_description() },
      nota,
    );
    if (!r.ok) {
      this.error.set(r.mensaje);
      return;
    }
    this.paso.set('Validando la firma y pidiendo tus permisos…');
    await esperar(300);
    await this.router.navigate(['/app', this.clientId()], { queryParams: { ok: 1 }, replaceUrl: true });
  }
}
