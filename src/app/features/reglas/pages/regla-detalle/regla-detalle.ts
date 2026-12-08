import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { AccionesRegla } from '../../components/acciones-regla/acciones-regla';
import { Comparacion } from '../../components/comparacion/comparacion';
import { ConsejosRegla } from '../../components/consejos-regla/consejos-regla';
import { EditorRegla } from '../../components/editor-regla/editor-regla';
import { FichaRegla } from '../../components/ficha-regla/ficha-regla';
import { ProbarRegla } from '../../components/probar-regla/probar-regla';
import { VersionesRegla } from '../../components/versiones-regla/versiones-regla';
import { AccionesReglaService } from '../../services/acciones-regla.service';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { PruebaReglaStore } from '../../services/prueba-regla.store';
import { ReglasService } from '../../services/reglas.service';
import { reglasUsadas } from '../../utils/contexto.util';
import { textoFaltan } from '../../utils/revisar.util';
import { estadoVersion } from '../../utils/version.util';

const PESTANAS = [
  { id: 'regla', t: 'Regla' },
  { id: 'ficha', t: 'Ficha' },
  { id: 'versiones', t: 'Historial' },
] as const;

@Component({
  selector: 'app-regla-detalle',
  imports: [AccionesRegla, Comparacion, ConsejosRegla, EditorRegla, Encabezado, FichaRegla, Icono, ProbarRegla, RouterLink, VersionesRegla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './regla-detalle.html',
  providers: [EditorReglaStore, PruebaReglaStore],
})
export class ReglaDetalle {
  protected readonly editor = inject(EditorReglaStore);
  private readonly reglasService = inject(ReglasService);
  private readonly accionesService = inject(AccionesReglaService);
  private readonly procesosService = inject(ProcesosService);
  private readonly catalogosService = inject(CatalogosService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly codigo = input.required<string>();
  readonly ver = input<string>();
  readonly v = input<string>();
  readonly caso = input<string>();

  protected readonly PESTANAS = PESTANAS;
  protected readonly pestana = computed(() => PESTANAS.find((p) => p.id === this.ver())?.id ?? 'regla');
  protected readonly estado = computed(() => estadoVersion(this.editor.regla()!, this.editor.version()!, this.reglasService.hoy()));
  protected readonly sistemas = computed(() => this.editor.contenido().sistemas.map(this.catalogosService.nombreSistema).join(', '));
  protected readonly faltan = computed(() =>
    this.editor.editable() && !this.editor.sucia() ? textoFaltan(this.editor.revision().faltan) : '',
  );
  protected readonly devuelta = computed(() => {
    const d = this.editor.version()?.devuelta;
    return d && this.editor.version()?.estado === 'borrador' ? `${d.por} la devolvió: ${d.motivo}.` : '';
  });
  protected readonly esperaOtra = computed(() => this.editor.esUltima() && this.accionesService.esperaOtra(this.editor.regla()!));
  // Una tabla necesita todo el ancho: la prueba va debajo.
  protected readonly ancha = computed(() => this.editor.contenido().tipo === 'tabla' && this.editor.enTabla());
  protected readonly cambios = computed(() => {
    const a = this.editor.anterior();
    if (!a || this.editor.version()!.estado === 'publicada') return [];
    return this.reglasService.diferencias(a.contenido, this.editor.contenido()).filter((d) => d.campo !== 'Rige desde');
  });
  // Con qué otras reglas se conecta, en los dos sentidos.
  protected readonly conexiones = computed(() => {
    const nombrar = (codigo: string) => {
      const r = this.reglasService.regla(codigo);
      return { codigo, nombre: r ? this.reglasService.nombre(r) : codigo };
    };
    return [
      { t: 'Usa', l: reglasUsadas(this.editor.contenido()).map(nombrar) },
      { t: 'La usan', l: this.reglasService.apoyadasEn(this.codigo()).map((r) => nombrar(r.codigo)) },
    ].filter((x) => x.l.length);
  });

  constructor() {
    effect(() => {
      this.editor.codigo.set(this.codigo());
      this.editor.numero.set(Number(this.v()) || null);
    });
    effect(() => {
      const r = this.reglasService.regla(this.codigo());
      if (!r) return void this.router.navigate(['/procesos'], { replaceUrl: true });
      const p = this.procesosService.proceso(r.proceso);
      const nombre = this.reglasService.nombre(r);
      this.interfazService.fijar(nombre, [
        { t: 'Procesos', url: '/procesos' },
        { t: p?.nombre ?? '', url: `/procesos/${r.proceso}` },
        { t: nombre },
      ]);
    });
  }

  protected guardar(): void {
    try {
      this.editor.guardar();
      this.interfazService.avisar('Se guardaron los cambios.');
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}
