import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { RUTA_SISTEMAS } from '@core/config/sistema.config';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { destinoSeguro } from '@features/autenticacion/utils/destino-seguro.util';
import { SelectorPerfil } from '@features/permisos/components/selector-perfil/selector-perfil';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Icono } from '@shared/ui/icono/icono';
import { esperar } from '@shared/utils/esperar.util';
import { MarcoSistemas } from '../../components/marco-sistemas/marco-sistemas';
import { MisSistemasService } from '../../services/mis-sistemas.service';

@Component({
  selector: 'app-elegir-perfil',
  imports: [Icono, MarcoSistemas, RouterLink, SelectorPerfil],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './elegir-perfil.html',
})
export class ElegirPerfil implements OnInit {
  private readonly sesionesService = inject(SesionesService);
  private readonly permisosService = inject(PermisosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly misSistemasService = inject(MisSistemasService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly sistema = input<string>();
  readonly continuar = input<string>();

  protected readonly ocupado = signal<string | null>(null);
  protected readonly sistemaElegido = computed(() => this.misSistemasService.lista().find((s) => s.id === this.sistema() && !s.cerrado));
  protected readonly actual = computed(() =>
    this.permisosService.eleccion(this.sesionesService.personaActual()?.sub ?? '', this.sistema() ?? ''),
  );

  ngOnInit(): void {
    if ((this.sistemaElegido()?.opciones.length ?? 0) < 2) void this.router.navigateByUrl(this.destino(), { replaceUrl: true });
  }

  private destino(): string {
    const s = this.sistemaElegido();
    if (!s) return RUTA_SISTEMAS;
    const c = destinoSeguro(this.continuar());
    return c && !c.startsWith('/perfil') ? c : s.entrada;
  }

  protected async elegir(clave: string): Promise<void> {
    const s = this.sistemaElegido();
    if (!s) return;
    this.ocupado.set(clave);
    await esperar(450);
    const op = this.vigilanteService.elegirPerfil(s.id, clave);
    if (op) await this.router.navigateByUrl(this.destino(), { replaceUrl: true });
    this.ocupado.set(null);
    if (!op) this.interfazService.avisar('Ya no tienes ese perfil. Elige otro.', 'peligro');
  }
}
