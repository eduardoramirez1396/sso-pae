import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { pestana } from '@core/almacenamiento/almacenamiento.util';
import { irA } from '@core/navegacion/ir-a.util';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { Cargando } from '@shared/ui/cargando/cargando';
import { Icono } from '@shared/ui/icono/icono';
import { esperar } from '@shared/utils/esperar.util';
import { MarcoAuth } from '../../components/marco-auth/marco-auth';
import { ServidorOidcService } from '../../services/servidor-oidc.service';

@Component({
  selector: 'app-autorizar',
  imports: [MarcoAuth, RouterLink, Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './autorizar.html',
})
export class Autorizar implements OnInit {
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly servidorOidcService = inject(ServidorOidcService);
  private readonly router = inject(Router);

  protected readonly pasos = [
    'Verificando el aplicativo y su dirección de retorno',
    'Comprobando el desafío PKCE (S256)',
    'Buscando tu sesión abierta',
    'Emitiendo el código de autorización',
  ];
  protected readonly paso = signal(0);
  protected readonly error = signal<{ titulo: string; mensaje: string; codigo: string } | null>(null);
  protected readonly app = signal('el aplicativo');

  async ngOnInit(): Promise<void> {
    const q = Object.fromEntries(new URLSearchParams(location.search).entries());
    this.app.set(this.consultaAplicativosService.cliente(q['client_id'] ?? '')?.nombre ?? 'el aplicativo');
    for (let i = 0; i < 3; i++) {
      await esperar(280);
      this.paso.set(i + 1);
    }
    const r = await this.servidorOidcService.autorizar(q);
    if (r.tipo === 'error') {
      this.error.set(r);
      return;
    }
    if (r.tipo === 'ingreso') {
      await this.router.navigate(['/sso/ingreso'], {
        queryParams: { continuar: `/sso/authorize${location.search}`, motivo: r.motivo },
        replaceUrl: true,
      });
      return;
    }
    const recien = pestana.leer<boolean>('recien-ingreso', false);
    pestana.borrar('recien-ingreso');
    if (q['state']) pestana.guardar(`nota:${q['state']}`, { sesionPrevia: !recien });
    await esperar(250);
    this.paso.set(4);
    await irA(this.router, r.url);
  }
}
