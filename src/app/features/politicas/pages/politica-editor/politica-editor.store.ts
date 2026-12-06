import { computed, inject, Injectable, signal, Signal } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { MIGA_CATALOGOS, MIGA_TIPOS_USUARIO } from '@features/catalogos/data/migas.data';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Politica } from '../../models/politica.model';
import { PoliticasService } from '../../services/politicas.service';
import { diferencias } from '../../utils/politica.util';

@Injectable()
export class PoliticaEditorStore {
  private readonly politicasService = inject(PoliticasService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly interfazService = inject(InterfazService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  private readonly fuente = signal<Signal<string> | null>(null);
  private readonly tipo = computed(() => this.fuente()?.() ?? '');
  readonly sustento = signal('');
  readonly error = signal('');
  readonly restaurando = signal<number | null>(null);
  readonly subioFactor = signal(false);
  readonly desde = signal(0);
  readonly hasta = signal(0);
  readonly tipoId = computed(() => this.tipo() as TipoUsuarioId);
  readonly def = computed(() => this.tiposUsuarioService.tipo(this.tipoId()));
  readonly actual = computed(() => (this.def() ? this.politicasService.politica(this.tipoId()) : undefined));
  readonly personas = computed(
    () => this.consultaUsuariosService.identidades().filter((i) => i.tipo === this.tipoId() && i.estado !== 'baja').length,
  );
  readonly b = signal<Politica>({} as Politica);
  readonly puedePublicar = computed(() => this.vigilanteService.contexto().permisos.has('politicas.publicar'));
  readonly cambios = computed(() => (this.actual() && this.b().tipo ? diferencias(this.actual()!, this.b()) : []));
  readonly versiones = computed(() => this.politicasService.versionesDe(this.tipoId()));

  conectar(tipo: Signal<string>): void {
    this.fuente.set(tipo);
  }

  fijarTitulo(): void {
    const nombre = this.tiposUsuarioService.nombre(this.tipoId());
    this.interfazService.fijar(nombre, [MIGA_ADMIN, MIGA_CATALOGOS, MIGA_TIPOS_USUARIO, { t: nombre }]);
  }
}
