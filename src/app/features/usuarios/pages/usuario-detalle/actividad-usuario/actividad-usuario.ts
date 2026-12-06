import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DIA } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { Icono } from '@shared/ui/icono/icono';
import { UsuarioDetalleStore } from '../usuario-detalle.store';

@Component({
  selector: 'app-actividad-usuario',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './actividad-usuario.html',
  host: { class: 'columna' },
})
export class ActividadUsuario {
  private readonly relojService = inject(RelojService);
  protected readonly ficha = inject(UsuarioDetalleStore);

  protected readonly actividad = computed(() => {
    const desde = this.relojService.ahora() - 30 * DIA;
    const ev = this.ficha.eventos().filter((e) => e.t >= desde);
    const n = (...t: string[]) => ev.filter((e) => t.includes(e.tipo)).length;
    const fallidos = n('intento_fallido', 'bloqueo');
    return [
      { t: 'veces que entró', n: n('ingreso') },
      { t: 'aplicativos que abrió', n: n('acceso_aplicativo') },
      { t: fallidos === 1 ? 'contraseña mal escrita' : 'contraseñas mal escritas', n: fallidos, alerta: fallidos > 0 },
      { t: 'cambios en sus accesos', n: n('acceso_perfil', 'cambio_perfil', 'regla_acceso', 'revision_accesos') },
    ];
  });
}
