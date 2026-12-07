import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { LineaTiempo } from '@features/bitacora/components/linea-tiempo/linea-tiempo';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { APP_CONSOLA, DATOS_CONEXION, DESTINOS_CONEXION, PLAZOS_CLAVE } from '../../data/conexion.data';
import { DatosConexion, ProblemaConexion } from '../../models/conexion.model';
import { ConexionesService } from '../../services/conexiones.service';
import { ConsultaAplicativosService } from '../../services/consulta-aplicativos.service';
import { ConsultaConexionesService } from '../../services/consulta-conexiones.service';
import { cambiaPermiso } from '../../utils/conexion.util';

const PERMISOS = [
  { v: false, t: 'Solo leer' },
  { v: true, t: 'Leer y enviar' },
];

function opcionesUnicas(base: string[], usados: string[]): OpcionSelector[] {
  const vistos = new Set<string>();
  return [...usados, ...base]
    .filter((x) => x && !vistos.has(x.toLowerCase()) && vistos.add(x.toLowerCase()))
    .sort((a, b) => a.localeCompare(b, 'es'))
    .map((x) => ({ valor: x, etiqueta: x }));
}

@Component({
  selector: 'app-conexion-formulario',
  imports: [Encabezado, Icono, LineaTiempo, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './conexion-formulario.html',
})
export class ConexionFormulario implements OnInit {
  private readonly consultaConexionesService = inject(ConsultaConexionesService);
  private readonly conexionesService = inject(ConexionesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly accionesService = inject(AccionesService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly refsService = inject(RefsService);

  readonly ref = input<string>();
  readonly b = input<string>();
  readonly campo = input<string>();
  /** Aplicativo desde cuya pestaña Conexiones se pidió crearla. */
  readonly appQ = input<string>(undefined, { alias: 'app' });
  private readonly cajaClave = viewChild.required<ElementRef<HTMLInputElement>>('cajaClave');

  protected readonly PERMISOS = PERMISOS;
  protected readonly plazos: OpcionSelector[] = PLAZOS_CLAVE.map((d) => ({ valor: String(d), etiqueta: `${d} días` }));
  protected readonly previa = computed(() =>
    this.consultaConexionesService.conexion(this.refsService.resolver('cuenta', this.ref()) ?? ''),
  );
  protected readonly nombre = signal('');
  protected readonly app = signal('');
  protected readonly destino = signal('');
  protected readonly datos = signal<string[]>([]);
  protected readonly envia = signal(false);
  protected readonly plazo = signal('90');
  protected readonly uso = signal('');
  protected readonly url = signal('');
  protected readonly clave = signal('');
  protected readonly apps = computed<OpcionSelector[]>(() => [
    ...this.consultaAplicativosService
      .clientes()
      .filter((c) => c.estado === 'activo' || c.clientId === this.previa()?.aplicativo)
      .map((c) => ({ valor: c.clientId, etiqueta: c.nombre, detalle: c.estado === 'activo' ? undefined : 'De baja' })),
    { valor: APP_CONSOLA.clientId, etiqueta: APP_CONSOLA.nombre },
  ]);
  protected readonly destinos = computed(() =>
    opcionesUnicas(
      DESTINOS_CONEXION,
      this.consultaConexionesService.conexiones().map((c) => c.destino ?? ''),
    ),
  );
  protected readonly opcionesDatos = computed(() =>
    opcionesUnicas(
      DATOS_CONEXION,
      this.consultaConexionesService.conexiones().flatMap((c) => c.datos ?? []),
    ),
  );
  private readonly borrador = computed<DatosConexion>(() => ({
    id: this.previa()?.id,
    nombre: this.nombre(),
    aplicativo: this.app(),
    destino: this.destino(),
    datos: this.datos(),
    envia: this.envia(),
    uso: this.uso(),
    rotarDias: Number(this.plazo()),
    url: this.url(),
    conClave: !!this.clave().trim(),
  }));
  /** Pestaña Conexiones del aplicativo, a donde vuelve al cancelar. */
  protected readonly volver = computed(() => this.consultaConexionesService.ruta(this.app() || this.appQ()));
  protected readonly problema = computed(() => this.consultaConexionesService.problema(this.borrador()));
  protected readonly enlaceOtra = computed(() => {
    const otra = this.problema()?.otra;
    return otra ? `/admin/aplicativos/conexiones/${this.refsService.de('cuenta', otra.id)}` : null;
  });
  protected readonly cambio = computed(() => {
    const p = this.previa();
    const b = this.borrador();
    return (
      !p ||
      !!b.conClave ||
      (p.url ?? '') !== b.url.trim() ||
      p.nombre !== b.nombre.trim() ||
      p.aplicativo !== b.aplicativo ||
      cambiaPermiso(p, b) ||
      p.uso !== b.uso.trim() ||
      p.rotarDias !== b.rotarDias
    );
  });
  protected readonly historial = computed(() =>
    this.bitacoraService.eventos().filter((e) => e.tipo === 'cuenta_servicio' && e.sujeto?.startsWith(`${this.previa()?.id} ·`)),
  );
  protected readonly falta = computed(() => {
    const l = [
      this.nombre().trim().length < 3 && 'el nombre',
      !this.app() && 'el aplicativo',
      !this.destino() && 'a qué se conecta',
      !this.datos().length && 'los datos',
      this.uso().trim().length < 10 && 'para qué sirve',
    ].filter((x): x is string => !!x);
    if (l.length) return `Falta ${l.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`;
    if (this.problema()) return 'Corrige lo marcado en rojo.';
    return this.cambio() ? '' : 'Aún no cambias nada.';
  });

  constructor() {
    afterNextRender(() => {
      if (this.campo() === 'clave') this.cajaClave().nativeElement.focus();
    });
  }

  ngOnInit(): void {
    const p = this.previa();
    if (this.ref() && !p) {
      this.refsService.rechazar(this.ref(), this.vigilanteService.actor());
      return;
    }
    const escrito = this.b() ? this.borradoresService.leer<DatosConexion>(this.b()!, 'conexion') : null;
    const d = escrito ?? (p && { ...p, destino: p.destino ?? '', datos: p.datos ?? [], envia: !!p.envia, url: p.url ?? '' });
    if (d) {
      this.nombre.set(d.nombre);
      this.app.set(d.aplicativo);
      this.destino.set(d.destino);
      this.datos.set([...d.datos]);
      this.envia.set(d.envia);
      this.uso.set(d.uso);
      this.url.set(d.url);
      this.clave.set(this.conexionesService.clavesPorGuardar.get(this.b() ?? '') ?? '');
      this.plazo.set(String(d.rotarDias));
    } else if (this.appQ()) this.app.set(this.appQ()!);
    this.interfazService.fijar(p ? p.nombre : 'Nueva conexión', [
      MIGA_ADMIN,
      { t: 'Aplicativos', url: '/admin/aplicativos' },
      { t: `Conexiones de ${this.consultaAplicativosService.nombreApp(this.app())}`, url: this.volver() },
      { t: p ? p.nombre : 'Nueva' },
    ]);
  }

  protected error(campo: ProblemaConexion['campo']): string {
    const p = this.problema();
    if (!p || p.campo !== campo) return '';
    if (campo === 'aplicativo') return this.app() ? p.texto : '';
    return p.otra || campo === 'url' ? p.texto : '';
  }

  protected continuar(): void {
    if (this.problema() || !this.cambio()) return;
    const id = this.borradoresService.guardar('conexion', this.borrador());
    if (this.clave().trim()) this.conexionesService.clavesPorGuardar.set(id, this.clave().trim());
    void this.router.navigateByUrl(this.accionesService.url('guardar-conexion', id));
  }
}
