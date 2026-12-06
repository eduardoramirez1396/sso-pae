import { computed, inject, Injectable, signal } from '@angular/core';
import { RefsService } from '@core/navegacion/refs.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { DatosPersona } from '../../models/persona.model';
import { MotivoSinDatos, RespuestaReniec } from '../../models/reniec.model';
import { CicloVidaService } from '../../services/ciclo-vida.service';
import { ConsultaUsuariosService } from '../../services/consulta-usuarios.service';
import { ReniecService } from '../../services/reniec.service';
import { errorDocumento, personaVacia } from '../../utils/persona.util';

const SIN_DATOS_RENIEC = { nombres: '', apellidoPaterno: '', apellidoMaterno: '', sexo: '', nacimiento: '' } as const;

@Injectable()
export class BusquedaDocumentoStore {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly permisosService = inject(PermisosService);
  private readonly cicloVidaService = inject(CicloVidaService);
  private readonly accionesService = inject(AccionesService);
  private readonly refsService = inject(RefsService);
  private readonly reniecService = inject(ReniecService);

  readonly persona = signal<DatosPersona>(personaVacia());
  readonly origen = signal<'reniec' | 'no_aplica' | MotivoSinDatos>('no_aplica');
  private readonly buscado = signal('');
  private readonly buscando = signal(false);
  readonly claveDoc = computed(() => {
    const d = this.persona();
    return d.tipoDocumento && d.numeroDocumento && !errorDocumento(d.tipoDocumento, d.numeroDocumento)
      ? `${d.tipoDocumento}|${d.numeroDocumento}`
      : '';
  });
  readonly existente = computed(() => {
    const d = this.persona();
    const x =
      this.claveDoc() && this.claveDoc() === this.buscado() && d.tipoDocumento
        ? this.consultaUsuariosService.porDocumento(d.tipoDocumento, d.numeroDocumento)
        : undefined;
    if (!x) return null;
    const yo = this.vigilanteService.actor()?.sub ?? '';
    const reactivable = this.cicloVidaService.sePuedeReactivar(x);
    const ver = this.permisosService.puede(yo, 'identidades.ver', x)
      ? `/admin/identidades/${this.refsService.de('identidad', x.sub)}`
      : null;
    const reactivar =
      reactivable && this.permisosService.puede(yo, 'identidades.reactivar', x) ? this.accionesService.url('reactivar', x.sub) : null;
    const dar =
      x.estado === 'activa' && this.permisosService.puede(yo, 'accesos.asignar', x) ? this.refsService.de('identidad', x.sub) : null;
    const nota = !ver
      ? 'Es de otra unidad. Un administrador de accesos puede pasarla a la tuya.'
      : reactivable && !reactivar
        ? 'Pide a un administrador de accesos que la reactive.'
        : '';
    return { i: x, ver, reactivar, dar, nota };
  });
  readonly paso = computed<'documento' | 'buscando' | 'existe' | 'nueva'>(() => {
    if (!this.claveDoc()) return 'documento';
    if (this.buscando()) return 'buscando';
    if (this.claveDoc() !== this.buscado()) return 'documento';
    return this.existente() ? 'existe' : 'nueva';
  });
  readonly enlaceConexion = computed(() => {
    const c = this.reniecService.conexion();
    if (!this.vigilanteService.contexto().permisos.has('cuentas')) return null;
    return c ? `/admin/aplicativos/conexiones/${this.refsService.de('cuenta', c.id)}` : '/admin/aplicativos/conexiones/nueva';
  });

  cambiarDocumento(d: DatosPersona): void {
    this.persona.set(d);
    this.buscando.set(false);
    if (d.tipoDocumento !== 'PAS') void this.buscar();
  }

  async buscar(): Promise<void> {
    const clave = this.claveDoc();
    if (!clave || clave === this.buscado()) return;
    const d = this.persona();
    if (this.origen() === 'reniec') this.persona.update((x) => ({ ...x, ...SIN_DATOS_RENIEC }));
    this.origen.set('no_aplica');
    if (d.tipoDocumento === 'DNI' && !this.consultaUsuariosService.porDocumento('DNI', d.numeroDocumento)) {
      this.buscando.set(true);
      const r = await this.reniecService
        .consultar(d.numeroDocumento, this.vigilanteService.actor()!)
        .catch((): RespuestaReniec => ({ ok: false, motivo: 'falla' }));
      if (this.claveDoc() !== clave) return;
      this.buscando.set(false);
      if (r.ok) this.persona.update((x) => ({ ...x, ...r.datos }));
      this.origen.set(r.ok ? 'reniec' : r.motivo);
    }
    this.buscando.set(false);
    this.buscado.set(clave);
  }

  retomar(d: DatosPersona): void {
    this.persona.set(d);
    this.buscado.set(this.claveDoc());
  }
}
