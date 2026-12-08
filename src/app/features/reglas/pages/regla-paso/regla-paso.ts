import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { MINIMO_MOTIVO } from '@shared/utils/motivo.util';
import { Comparacion } from '../../components/comparacion/comparacion';
import { AccionesReglaService } from '../../services/acciones-regla.service';
import { ReglasService } from '../../services/reglas.service';
import { fechaCorta } from '../../utils/valor.util';
import { publicadaAntes, ultima, vigente } from '../../utils/version.util';

type Paso = 'publicar' | 'devolver' | 'descartar' | 'desactivar' | 'activar';

const PASOS: Record<Paso, { titulo: string; pregunta?: string; boton: string; listo: string; peligro?: boolean }> = {
  publicar: { titulo: 'Publicar', boton: 'Publicar ahora', listo: 'Se publicó la regla.' },
  devolver: {
    titulo: 'Devolver para corregir',
    pregunta: '¿Qué hay que corregir?',
    boton: 'Devolver',
    listo: 'Se devolvió para corregir.',
  },
  descartar: {
    titulo: 'Descartar la versión',
    pregunta: '¿Por qué la descartas?',
    boton: 'Descartar',
    listo: 'Se descartó la versión.',
    peligro: true,
  },
  desactivar: {
    titulo: 'Desactivar la regla',
    pregunta: '¿Por qué la desactivas?',
    boton: 'Desactivar',
    listo: 'Se desactivó la regla.',
    peligro: true,
  },
  activar: { titulo: 'Activar la regla', pregunta: '¿Por qué la activas?', boton: 'Activar', listo: 'Se activó la regla.' },
};

// Publicar, devolver, descartar o desactivar: cada decisión en su pantalla, con lo que cambia a la vista.
@Component({
  selector: 'app-regla-paso',
  imports: [Comparacion, Encabezado, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './regla-paso.html',
})
export class ReglaPaso {
  private readonly reglasService = inject(ReglasService);
  private readonly accionesService = inject(AccionesReglaService);
  private readonly sesionService = inject(SesionService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly codigo = input.required<string>();
  readonly paso = input.required<string>();

  protected readonly motivo = signal('');
  protected readonly def = computed(() => PASOS[this.paso() as Paso] ?? null);
  protected readonly regla = computed(() => this.reglasService.regla(this.codigo()));
  protected readonly version = computed(() => ultima(this.regla()!));
  // Por qué todavía no se puede, con las reglas que hay que ver antes.
  protected readonly bloqueo = computed(() => {
    const p = this.paso();
    const codigos =
      p === 'publicar'
        ? this.reglasService.usadasSinPublicar(this.version().contenido)
        : p === 'desactivar'
          ? this.reglasService.apoyadasEn(this.codigo()).map((r) => r.codigo)
          : [];
    if (!codigos.length) return null;
    return {
      t: p === 'publicar' ? 'Primero publica, porque esta regla las usa:' : 'No se puede desactivar mientras la usen:',
      reglas: codigos.map((c) => ({ codigo: c, nombre: this.reglasService.nombre(this.reglasService.regla(c)!) })),
    };
  });
  protected readonly listo = computed(() => !this.bloqueo() && (!this.def()?.pregunta || this.motivo().trim().length >= MINIMO_MOTIVO));
  private readonly anterior = computed(() => publicadaAntes(this.regla()!, this.version().n));
  protected readonly compara = computed(() => {
    const a = this.anterior();
    if (!a || !['publicar', 'devolver', 'descartar'].includes(this.paso())) return null;
    return {
      antes: `Versión ${a.n}`,
      ahora: `Versión ${this.version().n}`,
      cambios: this.reglasService.diferencias(a.contenido, this.version().contenido).filter((d) => d.campo !== 'Rige desde'),
    };
  });
  protected readonly efectos = computed(() => {
    const r = this.regla()!;
    const hoy = this.reglasService.hoy();
    // Las que la usan y las que usan a esas.
    const apoyadas = this.reglasService.arrastradas([r]).map((x) => ({ codigo: x.codigo, nombre: this.reglasService.nombre(x) }));
    if (this.paso() !== 'publicar') return { texto: '', apoyadas: [] };
    const { desde } = this.version().contenido;
    const actual = vigente(r, hoy);
    const cuando = desde > hoy ? `el ${fechaCorta(desde)}` : 'hoy';
    return { texto: `Rige desde ${cuando}${actual ? ` y reemplaza a la versión ${actual.n}, que queda guardada` : ''}.`, apoyadas };
  });

  constructor() {
    effect(() => {
      const r = this.regla();
      const d = this.def();
      if (!r || !d || !this.toca()) return void this.router.navigate(['/reglas', this.codigo()], { replaceUrl: true });
      const nombre = this.reglasService.nombre(r);
      this.interfazService.fijar(d.titulo, [
        { t: 'Procesos', url: '/procesos' },
        { t: nombre, url: `/reglas/${r.codigo}` },
        { t: d.titulo },
      ]);
    });
  }

  // Por si se llega por el enlace cuando ya no corresponde.
  private toca(): boolean {
    const r = this.regla()!;
    const v = ultima(r);
    const puede = (p: Parameters<SesionService['puede']>[0]) => this.sesionService.puede(p);
    const publicada = r.versiones.some((x) => x.estado === 'publicada');
    switch (this.paso() as Paso) {
      case 'publicar':
        return r.activa && v.estado === 'aprobada' && puede('REG/REG/PUB');
      case 'devolver':
        return this.accionesService.puedeDevolver(r);
      case 'descartar':
        return r.activa && v.estado === 'borrador' && v.n > 1 && puede('REG/REG/MOD');
      default:
        return r.activa === (this.paso() === 'desactivar') && puede(publicada ? 'REG/REG/PUB' : 'REG/REG/MOD');
    }
  }

  protected confirmar(): void {
    const c = this.codigo();
    const p = this.paso() as Paso;
    const { listo } = this.def()!;
    if (!this.listo()) return;
    try {
      if (p === 'publicar') this.reglasService.publicar(c);
      if (p === 'devolver') this.reglasService.devolver(c, this.motivo());
      if (p === 'descartar') this.reglasService.descartar(c, this.motivo());
      if (p === 'activar' || p === 'desactivar') this.reglasService.cambiarEstado(c, p === 'activar', this.motivo());
      this.interfazService.avisar(listo);
      void this.router.navigate(['/reglas', c], { replaceUrl: true });
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}
