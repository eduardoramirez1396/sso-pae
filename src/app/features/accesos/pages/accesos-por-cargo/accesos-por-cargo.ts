import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { AreaTexto } from '@shared/ui/area-texto/area-texto';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { AccesosCargoService } from '../../services/accesos-cargo.service';
import { AccesosService } from '../../services/accesos.service';
import { ConsultaAccesosService } from '../../services/consulta-accesos.service';
import { PaginaGobierno } from '../pagina-gobierno';

@Component({
  selector: 'app-perfiles-cargo',
  imports: [Encabezado, Icono, Selector, AreaTexto, Avatar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './accesos-por-cargo.html',
})
export class PerfilesCargoPagina extends PaginaGobierno implements OnInit {
  private readonly accesosCargoService = inject(AccesosCargoService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly accesosService = inject(AccesosService);
  protected readonly consultaAccesosService = inject(ConsultaAccesosService);

  readonly cargoQ = input<string>(undefined, { alias: 'cargo' });
  readonly perfilQ = input<string>(undefined, { alias: 'perfil' });

  protected readonly MODOS = [
    { id: 'propia' as const, t: 'La unidad de cada persona', d: 'Cada uno ve lo de su propia unidad. Es lo más común.' },
    { id: 'fijo' as const, t: 'Una unidad fija', d: 'Todos los de este cargo ven la misma unidad.' },
  ];
  protected readonly IDEAS = [
    'Funciones del cargo según el manual de perfiles de puesto.',
    'Acuerdo con la jefatura: todo el personal con este cargo usa este sistema a diario.',
    'Nuevo sistema: acceso inicial para quienes cumplen esta función.',
    'Estandarizar accesos: hoy se daban a mano, uno por uno.',
  ];
  protected readonly cargo = signal('');
  protected readonly perfil = signal('');
  protected readonly modo = signal<'propia' | 'fijo'>('propia');
  protected readonly ambitoFijo = signal('');
  protected readonly actuales = signal(true);
  protected readonly motivo = signal('');
  protected readonly puedeEditar = computed(() => this.permisos().has('cargos'));
  protected readonly cargos = computed(() => this.accesosCargoService.cargos());
  protected readonly opcionesCargo = computed<OpcionSelector[]>(() =>
    this.cargos().map((c) => ({
      valor: c.cargo,
      etiqueta: c.cargo,
      detalle: `${c.personas} ${c.personas === 1 ? 'persona' : 'personas'}`,
    })),
  );
  protected readonly opcionesAmbito = computed<OpcionSelector[]>(() =>
    this.unidadesService.ambitos().map((a) => ({ valor: a, etiqueta: a })),
  );
  protected readonly opcionesPerfilCargo = computed(() => this.opcionesPerfil((p) => !p.privilegiado));
  protected readonly personas = computed(() => this.accesosCargoService.personasConCargo(this.cargo()));
  protected readonly activos = computed(() => this.personas().filter((i) => i.estado === 'activa'));
  protected readonly reglas = computed(() =>
    this.accesosCargoService.reglasCargo().filter((r) => r.estado === 'vigente' && r.cargos!.includes(this.cargo())),
  );
  private readonly ambito = computed(() => (this.modo() === 'propia' ? 'propia' : this.ambitoFijo()));
  protected readonly problema = computed(() =>
    this.accesosCargoService.problemaPerfilCargo({ cargo: this.cargo(), perfil: this.perfil(), ambito: this.ambito() }),
  );
  protected readonly resumen = computed(() => {
    const d = this.accesosService.revisarDestinos(
      this.perfil(),
      this.activos().map((i) => i.sub),
      this.ambito(),
      this.yo(),
    );
    return {
      dar: d.filter((x) => x.estado === 'dar').length,
      ya: d.filter((x) => x.estado === 'ya').length,
      no: d.filter((x) => x.estado === 'no').map((x) => `${this.nombre(x.sub)}: ${x.motivo}`),
    };
  });
  protected readonly pendiente = computed(() => {
    if (!this.perfil()) return 'Para continuar, elige el perfil.';
    if (this.modo() === 'fijo' && !this.ambitoFijo()) return 'Para continuar, elige la unidad fija.';
    if (this.problema()) return 'Para continuar, corrige lo marcado en rojo.';
    if (this.motivo().trim().length < 10) return 'Para continuar, explica el motivo (al menos 10 caracteres).';
    return '';
  });

  ngOnInit(): void {
    this.interfazService.fijar('Accesos por cargo', [
      MIGA_ADMIN,
      { t: 'Accesos', url: '/admin/accesos' },
      { t: 'Automáticos', url: '/admin/accesos/automaticos' },
      { t: 'Por cargo' },
    ]);
    const inicial = this.cargoQ() ?? this.cargos().find((c) => c.perfiles)?.cargo ?? this.cargos()[0]?.cargo ?? '';
    this.cargo.set(inicial);
    if (this.perfilQ() && this.perfilesService.perfil(this.perfilQ()!)) this.perfil.set(this.perfilQ()!);
  }

  protected elegirCargo(c: string): void {
    this.cargo.set(c.trim().replace(/\s+/g, ' '));
  }

  protected guardar(): void {
    const actor = this.vigilanteService.actor();
    if (!actor || this.pendiente()) return;
    try {
      const r = this.accesosCargoService.darPerfilACargo(
        { cargo: this.cargo(), perfil: this.perfil(), ambito: this.ambito(), motivo: this.motivo(), actuales: this.actuales() },
        actor,
      );
      const dados = r.dados ? ` Se dio ya a ${r.dados} ${r.dados === 1 ? 'persona' : 'personas'}.` : '';
      this.interfazService.avisar(`Listo: quien sea ${this.cargo()} recibe ${this.perfilNombre(this.perfil())}.${dados}`, 'ok');
      this.perfil.set('');
      this.motivo.set('');
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}
