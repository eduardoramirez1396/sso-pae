import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Campana } from '@features/avisos/components/campana/campana';
import { AvisosSesion } from '@features/sesiones/components/avisos-sesion/avisos-sesion';
import { MenuCuenta } from '@features/sesiones/components/menu-cuenta/menu-cuenta';
import { RelojSesion } from '@features/sesiones/components/reloj-sesion/reloj-sesion';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Cielo } from '@shared/escena/components/cielo/cielo';
import { Lluvia } from '@shared/escena/components/lluvia/lluvia';
import { esOscuro, momentoActual } from '@shared/escena/utils/momento.util';
import { Comedor } from '../comedor/comedor';
import { Profundidad } from './profundidad';

@Component({
  selector: 'app-marco-sistemas',
  imports: [AvisosSesion, Campana, Cielo, Comedor, Lluvia, MenuCuenta, Profundidad, RelojSesion, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './marco-sistemas.html',
})
export class MarcoSistemas {
  private readonly sesionesService = inject(SesionesService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly saluda = input(false);

  protected readonly momento = momentoActual();
  protected readonly oscuro = computed(() => esOscuro(this.momento()));
  protected readonly lluvia = signal(false);
  protected readonly tipo = computed(() => {
    const p = this.sesionesService.personaActual();
    return p ? this.tiposUsuarioService.nombre(p.tipo) : '';
  });
}
