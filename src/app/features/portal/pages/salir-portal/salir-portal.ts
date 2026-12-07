import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { irA } from '@core/navegacion/ir-a.util';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { OidcClienteService } from '@features/app-cliente/services/oidc-cliente.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Cargando } from '@shared/ui/cargando/cargando';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { esperar } from '@shared/utils/esperar.util';

@Component({
  selector: 'app-salir-portal',
  imports: [Encabezado, Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './salir-portal.html',
})
export class SalirPortal implements OnInit {
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  protected readonly sesionesService = inject(SesionesService);
  private readonly oidcClienteService = inject(OidcClienteService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);

  readonly post_logout_redirect_uri = input<string>();
  readonly client_id = input<string>();

  protected readonly cerrando = signal(false);

  ngOnInit(): void {
    this.interfazService.fijar('Cerrar sesión', [{ t: 'Sistemas', url: '/sistemas' }, { t: 'Cerrar sesión' }]);
  }

  protected nombre(c: string): string {
    return this.consultaAplicativosService.cliente(c)?.nombre ?? c;
  }

  protected cancelar(): void {
    const c = this.client_id();
    void this.router.navigateByUrl(c && this.consultaAplicativosService.cliente(c)?.ejecutable ? `/app/${c}` : '/sistemas');
  }

  protected async salir(): Promise<void> {
    this.cerrando.set(true);
    await esperar(650);
    const r = this.sesionesService.cerrarSesionGlobal();
    for (const c of r.clientes) this.oidcClienteService.salirLocal(c);
    this.vigilanteService.tomar();
    const c = this.client_id() ? this.consultaAplicativosService.cliente(this.client_id()!) : undefined;
    const uri = this.post_logout_redirect_uri();
    if (c && uri && c.urisSalida.includes(uri)) {
      await irA(this.router, uri);
      return;
    }
    const apps = r.clientes.map((x) => this.nombre(x));
    await this.router.navigate(['/sso/ingreso'], { queryParams: { salida: apps.length ? apps.join(', ') : '-' }, replaceUrl: true });
  }
}
