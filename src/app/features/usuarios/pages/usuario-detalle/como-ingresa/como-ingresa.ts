import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { fechaHora } from '@core/tiempo/fechas.util';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { Icono } from '@shared/ui/icono/icono';
import { Identidad } from '../../../models/identidad.model';
import { CredencialesService } from '../../../services/credenciales.service';
import { accionClave } from '../../../utils/acciones-usuario.util';
import { UsuarioDetalleStore } from '../usuario-detalle.store';

@Component({
  selector: 'app-como-ingresa',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './como-ingresa.html',
  host: { class: 'block' },
})
export class ComoIngresa {
  private readonly politicasService = inject(PoliticasService);
  private readonly permisosService = inject(PermisosService);
  private readonly credencialesService = inject(CredencialesService);
  protected readonly ficha = inject(UsuarioDetalleStore);

  protected readonly pol = computed(() => this.politicasService.politica(this.ficha.persona()!.tipo));
  protected readonly clave = computed(() => {
    const i = this.ficha.persona()!;
    const c = this.credencialesService.estadoClave(i);
    const fh = (t?: number) => (t ? fechaHora(t) : '');
    switch (c.tipo) {
      case 'red':
        return {
          t: 'Usa su contraseña de red',
          d: 'La gestiona la mesa de ayuda de la UTI. El SGI-PAE no la guarda ni la puede cambiar.',
          alerta: false,
        };
      case 'temporal':
        return {
          t: 'Tiene su contraseña temporal',
          d: `Es su número de documento y debe cambiarla al ingresar. Vence el ${fh(c.vence)}.`,
          alerta: false,
        };
      case 'temporal_vencida':
        return { t: 'Su contraseña temporal venció', d: 'No ingresó a tiempo. Renuévala para que pueda entrar.', alerta: true };
      case 'pendiente':
        return c.origen === 'activar'
          ? { t: 'Aún no activa su cuenta', d: `Le llegó un enlace para crear su contraseña. Vence el ${fh(c.vence)}.`, alerta: false }
          : { t: 'Falta que cree su contraseña nueva', d: `Se reinició. Su enlace vence el ${fh(c.vence)}.`, alerta: false };
      case 'vencida':
        return c.origen === 'activar'
          ? { t: 'No activó su cuenta a tiempo', d: 'El enlace venció. Reenvíalo para que pueda crear su contraseña.', alerta: true }
          : { t: 'Venció el enlace de su contraseña nueva', d: 'Reinicia la contraseña para enviarle otro.', alerta: true };
      default:
        return {
          t: `Creó su contraseña ${this.ficha.rel(c.cambiada)}`,
          d: 'Solo esa persona la sabe. Si la olvida, la recupera sola con ¿Olvidaste tu contraseña? en el ingreso.',
          alerta: false,
        };
    }
  });
  protected readonly botonesClave = computed<ItemMenu[]>(() => {
    const i = this.ficha.persona();
    if (!i || !this.permisosService.puede(this.ficha.actor(), 'identidades.clave', i)) return [];
    const l: ItemMenu[] = [];
    const a = accionClave(i, this.credencialesService.estadoClave(i));
    if (a) l.push(a);
    if (i.totp && i.estado === 'activa') l.push({ id: 'reiniciar-factor', etiqueta: 'Reiniciar doble factor', icono: 'movil' });
    return l;
  });

  protected comoEntra(i: Identidad): string {
    return i.factor === 'app'
      ? 'Con contraseña y el código de su app'
      : i.factor === 'correo'
        ? 'Con contraseña y un código por correo'
        : 'Solo con contraseña';
  }

  protected codigoTexto(i: Identidad): string {
    if (i.exigeAutenticador) return 'Debe usar la app del celular porque tiene permisos altos.';
    if (!i.factor && this.pol().dobleFactor === 'obligatorio') return 'Aún no configura su código: se lo pedirá al entrar.';
    return this.pol().dobleFactor === 'obligatorio'
      ? 'El código es obligatorio para su tipo de usuario.'
      : 'El código es opcional para su tipo de usuario.';
  }
}
