import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { HistorialCambios } from '@features/bitacora/components/historial-cambios/historial-cambios';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Selector } from '@shared/ui/selector/selector';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { ArchivosAnteriores } from '../../components/archivos-anteriores/archivos-anteriores';
import { CamposNorma } from '../../components/campos-norma/campos-norma';
import { DocumentoNorma } from '../../components/documento-norma/documento-norma';
import { ESTADOS_NORMA } from '../../data/estados-norma.data';
import { ArchivoNuevo, DatosNorma } from '../../models/norma.model';
import { NormasService } from '../../services/normas.service';
import { UsoNormasService } from '../../services/uso-normas.service';
import { cita, corta, ordenada, palabrasDe } from '../../utils/cita.util';

const VACIA: DatosNorma = { tipo: '', numero: '', nombre: '', enlace: '', palabras: [], estado: 'vigente', reemplazo: '' };
const VISIBLES = 4;

@Component({
  selector: 'app-norma-formulario',
  imports: [ArchivosAnteriores, CamposNorma, DocumentoNorma, Encabezado, HistorialCambios, Icono, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './norma-formulario.html',
})
export class NormaFormulario {
  private readonly normasService = inject(NormasService);
  private readonly usoNormasService = inject(UsoNormasService);
  private readonly reglasService = inject(ReglasService);
  private readonly sesionService = inject(SesionService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly id = input('');

  protected readonly ESTADOS = ESTADOS_NORMA;
  protected readonly actual = computed(() => this.normasService.norma(this.id()));
  protected readonly titulo = computed(() => (this.actual() ? corta(this.actual()!) : 'Nueva norma'));
  protected readonly edita = computed(() => this.sesionService.puede('REG/REG/MOD'));
  protected readonly d = linkedSignal<DatosNorma>(() => this.actual() ?? VACIA);
  protected readonly nuevo = signal<ArchivoNuevo | null>(null);
  protected readonly tocado = signal(false);
  protected readonly guardando = signal(false);
  // En una norma nueva las palabras salen de su nombre, hasta que alguien las cambia.
  protected readonly propias = signal(false);
  protected readonly palabras = computed(() => (this.actual() || this.propias() ? this.d().palabras : palabrasDe(this.d().nombre)));
  protected readonly saldria = computed(() => {
    const l = this.usoNormasService.saldria(this.palabras());
    if (!this.palabras().length) return 'Sin palabras no se sugiere, pero se puede buscar.';
    if (!l.length) return 'Hoy ninguna regla habla de eso.';
    return `Hoy saldría en ${l.slice(0, VISIBLES).join(', ')}${l.length > VISIBLES ? ` y ${l.length - VISIBLES} más` : ''}.`;
  });
  protected readonly cita = computed(() => cita(this.d()));
  protected readonly cambiaCita = computed(() => !!this.actual() && cita(ordenada(this.d())) !== cita(this.actual()!));
  protected readonly error = computed(() => {
    const nuevo = this.nuevo();
    return this.normasService.error(this.d(), this.id()) || (nuevo ? this.normasService.errorArchivo(nuevo, this.id()) : '');
  });
  protected readonly cambio = computed(() => !!this.nuevo() || JSON.stringify(this.d()) !== JSON.stringify(this.actual()));
  // Con uno nuevo elegido, el que estaba pasa a ser anterior.
  protected readonly anteriores = computed(() => (this.actual()?.archivos ?? []).slice(0, this.nuevo() ? undefined : -1));
  protected readonly conArchivos = computed(() => !!this.actual()?.archivos?.length);
  protected readonly otras = computed(() =>
    this.normasService
      .lista()
      .filter((n) => n.id !== this.id() && n.estado !== 'derogada')
      .map((n) => ({ valor: n.id, etiqueta: corta(n), ...(n.numero ? { detalle: n.nombre } : {}) })),
  );
  protected readonly reglas = computed(() =>
    this.usoNormasService.reglas(this.id() || ' ').map((r) => ({ codigo: r.codigo, nombre: this.reglasService.nombre(r) })),
  );
  protected readonly sinUso = computed(() => !!this.actual() && !this.reglas().length && !this.usoNormasService.procesos(this.id()).length);

  constructor() {
    effect(() => {
      if (this.id() && !this.actual()) return void this.router.navigate(['/normas'], { replaceUrl: true });
      this.interfazService.fijar(this.titulo(), [{ t: 'Catálogos' }, { t: 'Normas', url: '/normas' }, { t: this.titulo() }]);
    });
  }

  protected poner(c: Partial<DatosNorma>): void {
    this.d.update((d) => ({ ...d, ...c }));
    this.tocado.set(true);
  }

  protected guardar(): void {
    this.tocado.set(true);
    if (this.error() || !this.cambio() || this.guardando()) return;
    const d = { ...this.d(), palabras: this.palabras() };
    void this.hacer(this.actual() ? 'Se guardó la norma.' : 'Se creó la norma.', async () => {
      if (this.actual()) await this.usoNormasService.corregir(this.id(), d, this.nuevo());
      else await this.normasService.crear(d, this.nuevo());
    });
  }

  protected quitar(): void {
    void this.hacer('Se quitó la norma.', () => this.usoNormasService.quitar(this.id()));
  }

  private async hacer(listo: string, fn: () => void | Promise<void>): Promise<void> {
    this.guardando.set(true);
    try {
      await fn();
      this.interfazService.avisar(listo);
      void this.router.navigate(['/normas'], { replaceUrl: true });
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    } finally {
      this.guardando.set(false);
    }
  }
}
