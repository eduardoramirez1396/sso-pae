import { ChangeDetectionStrategy, Component, inject, input, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { irA } from '@core/navegacion/ir-a.util';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { Cargando } from '@shared/ui/cargando/cargando';

@Component({
  selector: 'app-salir',
  imports: [Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="flex min-h-dvh items-center justify-center text-tenue"><app-cargando>Un momento…</app-cargando></div>`,
})
export class Salir implements OnInit {
  private readonly sesionesService = inject(SesionesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly router = inject(Router);

  readonly post_logout_redirect_uri = input<string>();
  readonly client_id = input<string>();

  ngOnInit(): void {
    const q = { client_id: this.client_id(), post_logout_redirect_uri: this.post_logout_redirect_uri() };
    if (this.sesionesService.sesionActual()) {
      void this.router.navigate(['/salir'], { queryParams: q, replaceUrl: true });
      return;
    }
    const c = q.client_id ? this.consultaAplicativosService.cliente(q.client_id) : undefined;
    const uri = q.post_logout_redirect_uri;
    void irA(this.router, c && uri && c.urisSalida.includes(uri) ? uri : '/sso/ingreso');
  }
}
