import { ChangeDetectionStrategy, Component, computed, inject, input, model, signal } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { RelojService } from '@core/tiempo/reloj.service';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { CampoFecha } from '@shared/ui/campo-fecha/campo-fecha';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { SEXOS, TIPOS_DOCUMENTO } from '../../data/persona.data';
import { TipoDocumento } from '../../models/identidad.model';
import { CampoPersona, DatosPersona } from '../../models/persona.model';
import { ConsultaUsuariosService } from '../../services/consulta-usuarios.service';
import { tituloNombre } from '../../utils/nombre.util';
import { edad, errorDocumento, erroresPersona } from '../../utils/persona.util';

@Component({
  selector: 'app-datos-persona',
  imports: [Selector, CampoFecha],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './datos-persona.html',
})
export class DatosPersonaCampos {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly relojService = inject(RelojService);
  private readonly catalogosService = inject(CatalogosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly interfazService = inject(InterfazService);

  readonly datos = model.required<DatosPersona>();
  readonly excluir = input('');
  readonly parte = input<'todo' | 'documento' | 'datos'>('todo');

  protected readonly SEXOS = SEXOS;
  protected readonly nacMax = this.haceAnios(18);
  protected readonly nacMin = this.haceAnios(90);
  protected readonly opcionesDoc: OpcionSelector[] = TIPOS_DOCUMENTO.map((t) => ({ valor: t.id, etiqueta: t.nombre, detalle: t.ayuda }));
  protected readonly opcionesGrado = computed<OpcionSelector[]>(() => this.catalogosService.opciones('grado', this.datos().grado));
  protected readonly puedeCatalogo = computed(() => this.vigilanteService.contexto().permisos.has('catalogos'));
  private readonly vistos = signal<Set<CampoPersona>>(new Set());
  protected readonly tipoDoc = computed(() => TIPOS_DOCUMENTO.find((t) => t.id === this.datos().tipoDocumento));
  protected readonly anios = computed(() => edad(this.datos().nacimiento, this.relojService.ahora()));
  private readonly errores = computed(() =>
    erroresPersona(this.datos(), this.relojService.ahora(), (t, n) => {
      const x = this.consultaUsuariosService.porDocumento(t, n);
      return x && x.sub !== this.excluir() ? x : undefined;
    }),
  );

  protected error(c: CampoPersona): string {
    const e = this.errores()[c] ?? '';
    if (!e) return '';
    if (
      c === 'numeroDocumento' &&
      this.parte() === 'documento' &&
      !errorDocumento(this.datos().tipoDocumento, this.datos().numeroDocumento)
    )
      return '';
    if (c === 'numeroDocumento' && e.startsWith('Ese documento')) return e;
    if (c === 'numeroDocumento' && this.datos().numeroDocumento.length >= (this.tipoDoc()?.largo ?? 99)) return e;
    return this.vistos().has(c) ? e : '';
  }

  protected ver(c: CampoPersona): void {
    this.vistos.update((s) => new Set(s).add(c));
    if (c === 'nombres' || c === 'apellidoPaterno' || c === 'apellidoMaterno') {
      const v = tituloNombre(this.datos()[c]);
      if (v !== this.datos()[c]) this.fijar(c, v);
    }
  }

  protected agregarGrado(nombre: string): void {
    const a = this.vigilanteService.actor();
    if (!a) return;
    try {
      const it = this.catalogosService.agregar('grado', nombre, a);
      this.fijar('grado', it.id);
      this.interfazService.avisar(`Se agregó ${it.nombre} a los grados académicos.`, 'ok');
    } catch (e) {
      this.interfazService.avisar((e as Error).message, 'peligro');
    }
  }

  private haceAnios(n: number): string {
    const h = new Date();
    return `${h.getFullYear() - n}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
  }

  protected fijar<K extends CampoPersona>(c: K, v: DatosPersona[K]): void {
    this.datos.update((d) => ({ ...d, [c]: v }));
  }

  protected cambiarTipoDoc(v: string): void {
    const t = TIPOS_DOCUMENTO.find((x) => x.id === v);
    this.datos.update((d) => ({
      ...d,
      tipoDocumento: (v as TipoDocumento) || '',
      numeroDocumento: t?.soloNumeros ? d.numeroDocumento.replace(/\D/g, '').slice(0, t.largo) : d.numeroDocumento,
    }));
  }

  protected escribirDoc(e: Event): void {
    const t = this.tipoDoc();
    const v = filtrarCaja(
      e.target as HTMLInputElement,
      t?.soloNumeros
        ? (x) => x.replace(/\D/g, '').slice(0, t.largo)
        : (x) =>
            x
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, '')
              .slice(0, 12),
    );
    this.fijar('numeroDocumento', v);
  }

  protected escribirCelular(e: Event): void {
    const v = filtrarCaja(e.target as HTMLInputElement, (x) => {
      const d = x.replace(/\D/g, '');
      return (d.length > 9 && d.startsWith('51') ? d.slice(2) : d).slice(0, 9);
    });
    this.fijar('celular', v);
  }
}

function filtrarCaja(caja: HTMLInputElement, f: (t: string) => string): string {
  const v = f(caja.value);
  if (caja.value !== v) {
    const pos = f(caja.value.slice(0, caja.selectionStart ?? caja.value.length)).length;
    caja.value = v;
    caja.setSelectionRange(pos, pos);
  }
  return v;
}
