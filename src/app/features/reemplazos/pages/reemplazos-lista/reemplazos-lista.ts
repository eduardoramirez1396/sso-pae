import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { DIA, fecha } from '@core/tiempo/fechas.util';
import { Secciones } from '@features/accesos/components/secciones/secciones';
import { FilaAcceso } from '@features/accesos/models/listado-accesos.model';
import { PaginaGobierno } from '@features/accesos/pages/pagina-gobierno';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { cuentaNoActiva } from '@features/usuarios/utils/estado-cuenta.util';
import { AreaTexto } from '@shared/ui/area-texto/area-texto';
import { CampoFecha } from '@shared/ui/campo-fecha/campo-fecha';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { ReemplazosService } from '../../services/reemplazos.service';

@Component({
  selector: 'app-reemplazos',
  imports: [Encabezado, Icono, Selector, AreaTexto, Tabla, RouterLink, CampoFecha, Secciones],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reemplazos-lista.html',
})
export class ReemplazosPagina extends PaginaGobierno implements OnInit {
  protected readonly reemplazosService = inject(ReemplazosService);
  private readonly permisosService = inject(PermisosService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);

  readonly titularQ = input<string | undefined>(undefined, { alias: 'titular' });
  readonly suplenteQ = input<string | undefined>(undefined, { alias: 'suplente' });

  protected readonly PLAZOS = [7, 15, 30];
  protected readonly IDEAS = [
    'Vacaciones del titular.',
    'Licencia por salud del titular.',
    'Comisión de servicio fuera de la unidad.',
    'Capacitación del titular durante la semana.',
    'Encargatura de funciones por memorando de la jefatura.',
  ];
  protected readonly vista = signal<'vigentes' | 'vencidas'>('vigentes');
  protected readonly abierto = signal(false);
  protected readonly titular = signal('');
  protected readonly suplente = signal('');
  protected readonly aids = signal<string[]>([]);
  protected readonly plazo = signal<number | null>(null);
  protected readonly hasta = signal<number | null>(null);
  protected readonly motivo = signal('');
  protected readonly puedeCrear = computed(() => this.permisos().has('reemplazos'));
  private readonly todas = computed(() => this.reemplazosService.reemplazos());
  protected readonly pestanas = computed(() => [
    { id: 'vigentes' as const, t: 'Vigentes', icono: 'reloj', n: this.todas().filter((a) => a.vigencia !== 'vencido').length },
    { id: 'vencidas' as const, t: 'Terminados', icono: 'historial', n: this.todas().filter((a) => a.vigencia === 'vencido').length },
  ]);
  protected readonly filas = computed(() =>
    this.todas().filter((a) => (this.vista() === 'vigentes' ? a.vigencia !== 'vencido' : a.vigencia === 'vencido')),
  );
  protected readonly idFila = (a: FilaAcceso) => a.id;
  protected readonly columnas: Columna<FilaAcceso>[] = [
    { id: 'persona', titulo: 'Quién reemplaza', valor: (a) => this.nombre(a.sub), sub: (a) => this.cargoUnidad(a.sub), movil: true },
    { id: 'titular', titulo: 'A quién', valor: (a) => this.nombre(a.reemplazo!.titular), sub: (a) => a.reemplazo!.motivo },
    {
      id: 'perfil',
      titulo: 'Perfil prestado',
      valor: (a) => this.perfilNombre(a.perfil),
      sub: (a) => this.sistemaDe(a.perfil),
      movil: true,
    },
    { id: 'ambito', titulo: 'Ámbito', valor: (a) => a.ambito },
    {
      id: 'vigencia',
      titulo: 'Hasta',
      valor: (a) => this.venceTexto(a),
      tono: (a) => (a.vigencia === 'vencido' ? 'neutra' : a.vigencia === 'por_vencer' ? 'aviso' : null),
      orden: (a) => a.hasta ?? 0,
      movil: true,
    },
  ];
  protected readonly acciones = (a: FilaAcceso): ItemMenu[] => {
    const i = this.consultaUsuariosService.identidad(a.sub);
    const puede = a.vigencia !== 'vencido' && !!i && this.permisosService.puede(this.yo(), 'accesos.asignar', i);
    return [
      {
        id: 'quitar-acceso',
        etiqueta: 'Terminar ya',
        icono: 'prohibido',
        tono: 'peligro',
        deshabilitado: !puede,
        ayuda: puede ? undefined : a.vigencia === 'vencido' ? 'Ya venció' : 'Fuera de tu alcance',
      },
      { id: 'persona', etiqueta: 'Ver a quien reemplaza', icono: 'usuario' },
      { id: 'titular', etiqueta: 'Ver al titular', icono: 'usuario' },
    ];
  };
  protected readonly prestables = computed(() => (this.titular() ? this.reemplazosService.prestables(this.titular()) : []));
  private readonly revision = computed(() =>
    this.titular() && this.suplente() ? this.reemplazosService.revisarPrestamo(this.titular(), this.suplente(), this.aids()) : [],
  );
  protected readonly opcionesTitular = computed<OpcionSelector[]>(() => {
    const l = this.permisosService
      .visiblesPara(this.yo())
      .filter((i) => i.estado !== 'baja')
      .map((i) => {
        let no = cuentaNoActiva(i);
        if (!no && !this.reemplazosService.prestables(i.sub).length)
          no = this.consultaAccesosService.asignacionesDe(i.sub).length
            ? 'Sus accesos no se prestan: son de seguridad o ya son prestados.'
            : 'No tiene accesos que prestar.';
        return { i, no };
      })
      .sort((a, b) => Number(!!a.no) - Number(!!b.no));
    const hay = l.some((x) => !x.no);
    return l.map(({ i, no }) => {
      const enlace = no
        ? this.origenesService.enlaceCuenta(i, `/admin/accesos/reemplazos?titular=${this.origenesService.ref(i.sub)}`)
        : undefined;
      return {
        valor: i.sub,
        etiqueta: i.nombre,
        detalle: [i.cargo, i.unidad].filter(Boolean).join(' · '),
        ...(no ? { bloqueo: no, grupo: hay ? 'No pueden prestar' : undefined, ...(enlace ? { enlace } : {}) } : {}),
      };
    });
  });
  protected readonly opcionesSuplente = computed<OpcionSelector[]>(() => {
    const t = this.consultaUsuariosService.identidad(this.titular());
    const orden = (g: string) => (g === 'No pueden reemplazarlo' ? 2 : g === 'Otras unidades' ? 1 : 0);
    return this.permisosService
      .visiblesPara(this.yo())
      .filter((i) => i.estado !== 'baja' && i.sub !== this.titular())
      .map((i) => {
        const no = i.sub === this.yo() ? 'Eres tú: no puedes prestarte accesos; lo hace otro administrador.' : cuentaNoActiva(i);
        const grupo = no ? 'No pueden reemplazarlo' : t && i.unidad === t.unidad ? `De ${t.unidad}` : 'Otras unidades';
        const enlace =
          no && i.sub !== this.yo()
            ? this.origenesService.enlaceCuenta(
                i,
                `/admin/accesos/reemplazos?titular=${this.origenesService.ref(this.titular())}&suplente=${this.origenesService.ref(i.sub)}`,
              )
            : undefined;
        return {
          valor: i.sub,
          etiqueta: i.nombre,
          detalle: [i.cargo, i.unidad].filter(Boolean).join(' · '),
          grupo,
          ...(no ? { bloqueo: no, ...(enlace ? { enlace } : {}) } : {}),
        };
      })
      .sort((x, y) => orden(x.grupo) - orden(y.grupo));
  });
  protected readonly minFecha = computed(() => this.iso(this.relojService.ahora() + DIA));
  protected readonly maxFecha = computed(() => this.iso(this.relojService.ahora() + this.reemplazosService.maxDiasReemplazo * DIA));
  protected readonly fechaTexto = computed(() => (this.hasta() ? this.iso(this.hasta()!) : ''));
  protected readonly pendiente = computed(
    () =>
      this.reemplazosService.problemaReemplazo({
        titular: this.titular(),
        suplente: this.suplente(),
        aids: this.aids(),
        hasta: this.hasta(),
        motivo: this.motivo(),
      }) ?? '',
  );

  ngOnInit(): void {
    this.interfazService.fijar('Accesos · Reemplazos', [MIGA_ADMIN, { t: 'Accesos', url: '/admin/accesos' }, { t: 'Reemplazos' }]);
    if (!this.puedeCrear() || (!this.titularQ() && !this.suplenteQ())) return;
    this.abierto.set(true);
    const elegible = (l: OpcionSelector[], ref?: string) => {
      const sub = this.refsService.resolver('identidad', ref);
      return sub && l.some((o) => o.valor === sub && !o.bloqueo) ? sub : '';
    };
    const t = elegible(this.opcionesTitular(), this.titularQ());
    if (t) this.elegirTitular(t);
    const s = t ? elegible(this.opcionesSuplente(), this.suplenteQ()) : '';
    if (s) this.suplente.set(s);
  }

  protected estadoDe(aid: string) {
    return this.revision().find((x) => x.aid === aid);
  }

  protected elegirTitular(sub: string): void {
    this.titular.set(sub);
    this.aids.set(sub ? this.reemplazosService.prestables(sub).map((a) => a.id) : []);
    if (this.suplente() === sub) this.suplente.set('');
  }

  protected alternar(aid: string): void {
    this.aids.update((l) => (l.includes(aid) ? l.filter((x) => x !== aid) : [...l, aid]));
  }

  protected elegirPlazo(dias: number): void {
    this.plazo.set(dias);
    this.hasta.set(this.finDelDia(this.relojService.ahora() + dias * DIA));
  }

  protected fijarFecha(v: string): void {
    this.plazo.set(null);
    const [y, m, d] = v.split('-').map(Number);
    this.hasta.set(y && m && d ? new Date(y, m - 1, d, 23, 59).getTime() : null);
  }

  private finDelDia(t: number): number {
    const d = new Date(t);
    d.setHours(23, 59, 0, 0);
    return d.getTime();
  }

  private iso(t: number): string {
    const d = new Date(t);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private venceTexto(a: FilaAcceso): string {
    if (!a.hasta) return '—';
    const dia = (t: number) => new Date(t).setHours(0, 0, 0, 0);
    const d = Math.round((dia(a.hasta) - dia(this.relojService.ahora())) / DIA);
    if (d < 0) return `Venció el ${fecha(a.hasta)}`;
    return `${fecha(a.hasta)} · ${d === 0 ? 'hoy' : d === 1 ? 'mañana' : `en ${d} días`}`;
  }

  protected cerrar(): void {
    this.abierto.set(false);
    this.titular.set('');
    this.suplente.set('');
    this.aids.set([]);
    this.plazo.set(null);
    this.hasta.set(null);
    this.motivo.set('');
  }

  protected crear(): void {
    const actor = this.vigilanteService.actor();
    if (!actor || this.pendiente()) return;
    try {
      const n = this.reemplazosService.crearReemplazo(
        { titular: this.titular(), suplente: this.suplente(), aids: this.aids(), hasta: this.hasta()!, motivo: this.motivo() },
        actor,
      );
      this.interfazService.avisar(
        `Listo: ${this.nombre(this.suplente())} reemplaza a ${this.nombre(this.titular())} hasta el ${fecha(this.hasta()!)} con ${n} ${n === 1 ? 'acceso' : 'accesos'}.`,
        'ok',
      );
      this.cerrar();
      this.vista.set('vigentes');
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }

  protected alAccion(e: { id: string; fila: FilaAcceso }): void {
    if (e.id === 'persona') return this.verPersona(e.fila.sub);
    if (e.id === 'titular') return this.verPersona(e.fila.reemplazo!.titular);
    this.ir(e.id, e.fila.id);
  }
}
