import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, model, signal } from '@angular/core';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { Respaldo } from '../../models/norma.model';
import { NormasService } from '../../services/normas.service';
import { UsoNormasService } from '../../services/uso-normas.service';
import { cita, corta } from '../../utils/cita.util';
import { escribirSustento, MAXIMO_RESPALDOS } from '../../utils/sustento.util';
import { LeerNorma } from '../leer-norma/leer-norma';
import { NuevaNorma } from '../nueva-norma/nueva-norma';

// El sustento se arma eligiendo normas del catálogo. La que falte se crea aquí mismo.
@Component({
  selector: 'app-campo-sustento',
  imports: [Icono, LeerNorma, NuevaNorma, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container block' },
  templateUrl: './campo-sustento.html',
})
export class CampoSustento {
  private readonly normasService = inject(NormasService);
  private readonly usoNormasService = inject(UsoNormasService);
  private readonly sesionService = inject(SesionService);

  readonly idCampo = input.required<string>();
  readonly valor = model.required<string>();
  readonly pista = input('Busca por número o nombre');
  // De qué trata lo que se está respaldando.
  readonly tema = input('');
  readonly proceso = input('');
  readonly regla = input('');
  // También sirve un documento de una sola vez, como un acta: no va al catálogo.
  readonly suelto = input(false);

  protected readonly MAXIMO = MAXIMO_RESPALDOS;
  protected readonly TEXTO_CREAR = () => (this.suelto() ? 'Usar' : 'Crear la norma');
  protected readonly creando = signal<{ texto: string; k?: number } | null>(null);
  protected readonly puedeCrear = computed(() => this.sesionService.puede('REG/REG/MOD'));

  private escrito = '';
  // Mientras se escribe el artículo no se vuelve a leer el texto: una coma al final se perdería.
  private readonly respaldos = linkedSignal<string, Respaldo[]>({
    source: this.valor,
    computation: (v, previo) => (previo && v === this.escrito ? previo.value : this.usoNormasService.leer(v)),
  });
  protected readonly puestas = computed(() =>
    this.respaldos().map((r) => {
      const norma = this.normasService.norma(r.norma ?? '');
      const otra = this.normasService.norma(norma?.estado === 'derogada' ? norma.reemplazo : '');
      return { ...r, norma, titulo: norma ? cita(norma) : r.texto, cambio: otra && { id: otra.id, t: corta(otra) } };
    }),
  );
  protected readonly opciones = computed<OpcionSelector[]>(() => {
    const ya = new Set(this.respaldos().map((r) => r.norma));
    return this.normasService
      .lista()
      .filter((n) => n.estado !== 'derogada' && !ya.has(n.id))
      .map((n) => ({ valor: n.id, etiqueta: corta(n), ...(n.numero ? { detalle: n.nombre } : {}) }));
  });
  protected readonly recomendadas = computed(() =>
    this.creando() || this.respaldos().length >= MAXIMO_RESPALDOS
      ? []
      : this.usoNormasService.recomendar(this.tema(), this.proceso(), this.respaldos(), this.regla()),
  );

  protected agregar(r: Respaldo): void {
    this.poner([...this.respaldos(), { norma: r.norma, texto: r.texto, parte: r.parte }]);
  }

  protected elegir(id: string): void {
    const n = this.normasService.norma(id);
    if (n) this.agregar({ norma: id, texto: cita(n), parte: '' });
  }

  protected nueva(t: string): void {
    if (this.suelto()) this.agregar({ texto: t.replace(/;/g, ','), parte: '' });
    else this.creando.set({ texto: t });
  }

  // Si salió de un texto que ya estaba puesto, toma su lugar.
  protected creada(id: string, k?: number): void {
    this.creando.set(null);
    if (k === undefined) this.elegir(id);
    else this.cambiarPor(k, id);
  }

  protected quitar(k: number): void {
    this.poner(this.respaldos().filter((_, i) => i !== k));
  }

  protected cambiarPor(k: number, id: string): void {
    const l = this.respaldos();
    const ya = l.some((r) => r.norma === id);
    this.poner(l.flatMap((r, i) => (i !== k ? [r] : ya ? [] : [{ norma: id, texto: '', parte: '' }])));
  }

  protected ponerParte(k: number, parte: string): void {
    this.poner(this.respaldos().map((r, i) => (i === k ? { ...r, parte } : r)));
  }

  private poner(l: Respaldo[]): void {
    this.escrito = escribirSustento(l, this.normasService.lista());
    this.respaldos.set(l);
    this.valor.set(this.escrito);
  }
}
