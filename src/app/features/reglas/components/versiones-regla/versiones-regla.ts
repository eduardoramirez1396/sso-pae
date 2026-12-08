import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { fechaHora, hora } from '@core/tiempo/fechas.util';
import { HistorialCambios } from '@features/bitacora/components/historial-cambios/historial-cambios';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { textoDonde, textoPeriodo } from '@features/situaciones/utils/situacion.util';
import { CampoFecha } from '@shared/ui/campo-fecha/campo-fecha';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { Marca, Regla, VersionRegla } from '../../models/regla.model';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { ReglasService } from '../../services/reglas.service';
import { SITUACION, usados } from '../../utils/contexto.util';
import { fechaCorta } from '../../utils/valor.util';
import { delDia, enUso, estadoVersion, publicadaAntes } from '../../utils/version.util';
import { Comparacion } from '../comparacion/comparacion';

@Component({
  selector: 'app-versiones-regla',
  imports: [CampoFecha, Comparacion, HistorialCambios, Icono, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'grid gap-3' },
  templateUrl: './versiones-regla.html',
})
export class VersionesRegla {
  protected readonly editor = inject(EditorReglaStore);
  private readonly reglasService = inject(ReglasService);
  private readonly situacionesService = inject(SituacionesService);
  private readonly alcancesService = inject(AlcancesService);

  private readonly regla = computed(() => this.editor.regla()!);
  protected readonly hoy = this.reglasService.hoy;
  protected readonly versiones = computed(() =>
    this.regla()
      .versiones.map((v) => ({
        n: v.n,
        estado: estadoVersion(this.regla(), v, this.hoy()),
        rige: v.estado === 'publicada' ? this.rige(this.regla(), v) : '',
        cambio: v.cambio,
        pasos: [
          this.paso('Creada', v.creada),
          this.paso('Aprobada', v.aprobada),
          this.paso('Publicada', v.publicada),
          this.paso('Descartada', v.descartada, v.descartada?.motivo),
        ].filter((x) => !!x),
      }))
      .reverse(),
  );

  // Se abre comparando la versión que se está viendo con la publicada anterior.
  protected readonly b = linkedSignal(() => String(this.editor.version()!.n));
  protected readonly a = linkedSignal(() => {
    const n = Number(this.b());
    return String(publicadaAntes(this.regla(), n)?.n ?? (n > 1 ? n - 1 : 1));
  });
  protected readonly opciones = computed<OpcionSelector[]>(() =>
    this.versiones().map((v) => ({ valor: String(v.n), etiqueta: `Versión ${v.n}`, detalle: v.estado.t })),
  );
  protected readonly cambios = computed(() => {
    const [a, b] = [this.a(), this.b()].map((n) => this.regla().versiones.find((v) => v.n === Number(n)));
    return a && b ? this.reglasService.diferencias(a.contenido, b.contenido) : [];
  });

  protected readonly dia = signal('');
  // Si se publicó más de una el mismo día, dice cuál rigió a cada hora.
  protected readonly regiaEse = computed(() => {
    const horas = this.dia() ? delDia(this.regla(), this.dia()) : [];
    return horas.map(({ v, desde, hasta }) => ({
      n: v.n,
      t: [`Versión ${v.n}`, desde && `desde las ${hora(desde)}`, hasta && `hasta las ${hora(hasta)}`].filter(Boolean).join(' '),
    }));
  });

  // Las veces que una situación especial cambió el resultado sin tocar la regla.
  protected readonly situaciones = computed(() => {
    const l = new Set(
      this.regla().versiones.flatMap((v) =>
        usados(v.contenido).includes(SITUACION)
          ? v.contenido.items.flatMap((i) => i.condiciones.filter((c) => c.dato === SITUACION).flatMap((c) => c.valores))
          : [],
      ),
    );
    return this.situacionesService
      .lista()
      .filter((s) => l.has(s.nombre))
      .flatMap((s) =>
        s.activaciones.map((a) => ({
          id: a.id,
          s,
          icono: this.alcancesService.de(s.alcance).icono,
          donde: textoDonde(this.alcancesService.de(s.alcance), a.ambitos),
          cuando: textoPeriodo(a),
        })),
      );
  });

  private readonly cuadro = viewChild<ElementRef<HTMLElement>>('cambio');

  protected comparar(n: number): void {
    this.b.set(String(n));
    this.cuadro()?.nativeElement.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  private rige(r: Regla, v: VersionRegla): string {
    const { desde, hasta } = v.contenido;
    // La reemplazó la siguiente publicada, aunque su fecha de fin fuera posterior.
    const otra = enUso(r).find((x) => x.n > v.n && x.estado === 'publicada');
    if (otra && (!hasta || otra.contenido.desde <= hasta)) return `Desde el ${fechaCorta(desde)} hasta la versión ${otra.n}`;
    return `Desde el ${fechaCorta(desde)}${hasta ? ` hasta el ${fechaCorta(hasta)}` : ''}`;
  }

  private paso(t: string, m?: Marca, motivo?: string): string {
    return m ? `${t} por ${m.por}, ${fechaHora(m.t)}${motivo ? `. ${motivo}.` : ''}` : '';
  }
}
