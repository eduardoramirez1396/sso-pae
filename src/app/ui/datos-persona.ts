import { ChangeDetectionStrategy, Component, computed, inject, input, model, signal } from '@angular/core';
import { Idp } from '../nucleo/idp';
import { Reloj } from '../nucleo/reloj';
import { CampoPersona, DatosPersona, edad, errorDocumento, erroresPersona, SEXOS, TIPOS_DOCUMENTO, tituloNombre } from '../nucleo/persona';
import { OpcionSelector, Selector } from './selector';
import { TipoDocumento } from '../nucleo/modelo';
import { CampoFecha } from './fecha';
import { Catalogos } from '../nucleo/catalogos';
import { Vigilante } from '../nucleo/vigilante';
import { Interfaz } from '../nucleo/ui-estado';

/**
 * Campos de la persona: documento, nombres, apellidos, sexo y datos de contacto.
 * El documento repetido se avisa al momento; el formato, al salir del campo.
 */
@Component({
  selector: 'app-datos-persona',
  imports: [Selector, CampoFecha],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let d = datos();
    <div class="grid gap-x-4 gap-y-4 sm:grid-cols-6">
      @if (parte() !== 'datos') {
      <div class="sm:col-span-3 lg:col-span-2">
        <label class="etiqueta requerido" for="dp-tdoc">Tipo de documento</label>
        <app-selector idCampo="dp-tdoc" [requerido]="true" placeholder="Elige el tipo" [opciones]="opcionesDoc" [valor]="d.tipoDocumento" (valorChange)="cambiarTipoDoc($event)" />
      </div>
      <div class="sm:col-span-3 lg:col-span-2">
        <label class="etiqueta requerido" for="dp-ndoc">Número de documento</label>
        <input id="dp-ndoc" name="dp-ndoc" class="campo mono" [value]="d.numeroDocumento" (input)="escribirDoc($event)" (blur)="ver('numeroDocumento')" [attr.inputmode]="tipoDoc()?.soloNumeros ? 'numeric' : 'text'" autocomplete="off" [attr.aria-invalid]="!!error('numeroDocumento')" />
        @if (error('numeroDocumento'); as e) {
          <p class="error-campo">{{ e }}</p>
        } @else if (tipoDoc(); as t) {
          <p class="mt-1 text-[12px] text-tenue">{{ t.ayuda }}{{ d.numeroDocumento ? ' · ' + d.numeroDocumento.length + ' de ' + (t.soloNumeros ? t.largo : '6 a 12') : '' }}</p>
        }
      </div>
      <ng-content />
      }
      @if (parte() !== 'documento') {
      <div class="sm:col-span-6 lg:col-span-2">
        <label class="etiqueta requerido" for="dp-nombres">Nombres</label>
        <input id="dp-nombres" name="dp-nombres" class="campo" [value]="d.nombres" (input)="fijar('nombres', $any($event.target).value)" (blur)="ver('nombres')" maxlength="60" autocomplete="off" [attr.aria-invalid]="!!error('nombres')" />
        @if (error('nombres'); as e) {
          <p class="error-campo">{{ e }}</p>
        }
      </div>
      <div class="sm:col-span-3 lg:col-span-2">
        <label class="etiqueta requerido" for="dp-paterno">Apellido paterno</label>
        <input id="dp-paterno" name="dp-paterno" class="campo" [value]="d.apellidoPaterno" (input)="fijar('apellidoPaterno', $any($event.target).value)" (blur)="ver('apellidoPaterno')" maxlength="40" autocomplete="off" [attr.aria-invalid]="!!error('apellidoPaterno')" />
        @if (error('apellidoPaterno'); as e) {
          <p class="error-campo">{{ e }}</p>
        }
      </div>
      <div class="sm:col-span-3 lg:col-span-2">
        <label class="etiqueta" for="dp-materno">Apellido materno</label>
        <input id="dp-materno" name="dp-materno" class="campo" [value]="d.apellidoMaterno" (input)="fijar('apellidoMaterno', $any($event.target).value)" (blur)="ver('apellidoMaterno')" maxlength="40" autocomplete="off" [attr.aria-invalid]="!!error('apellidoMaterno')" />
        @if (error('apellidoMaterno'); as e) {
          <p class="error-campo">{{ e }}</p>
        } @else {
          <p class="mt-1 text-[12px] text-tenue">Déjalo vacío si no tiene.</p>
        }
      </div>
      <fieldset class="sm:col-span-6 lg:col-span-2">
        <legend class="etiqueta requerido">Sexo</legend>
        <div class="grid grid-cols-2 gap-2">
          @for (s of SEXOS; track s.id) {
            <label class="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border text-[13.5px] transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-marca-500/50" [class]="d.sexo === s.id ? 'border-marca-400 bg-marca-50 font-medium text-marca-800' : 'border-linea bg-white text-tinta-2 hover:bg-slate-50'">
              <input type="radio" name="dp-sexo" class="sr-only" [value]="s.id" [checked]="d.sexo === s.id" (change)="fijar('sexo', s.id)" />
              {{ s.nombre }}
            </label>
          }
        </div>
      </fieldset>

      <div class="sm:col-span-3 lg:col-span-2">
        <label class="etiqueta" for="dp-nac">Fecha de nacimiento</label>
        <app-fecha idCampo="dp-nac" [valor]="d.nacimiento" (valorChange)="fijar('nacimiento', $event)" (salio)="ver('nacimiento')" [min]="nacMin" [max]="nacMax" [anioInicial]="1988" [invalido]="!!error('nacimiento')" />
        @if (error('nacimiento'); as e) {
          <p class="error-campo">{{ e }}</p>
        } @else if (anios() !== null) {
          <p class="mt-1 text-[12px] text-tenue">{{ anios() }} años</p>
        }
      </div>
      <div class="sm:col-span-3 lg:col-span-2">
        <label class="etiqueta" for="dp-cel">Celular</label>
        <input id="dp-cel" name="dp-cel" class="campo mono" [value]="d.celular" (input)="escribirCelular($event)" (blur)="ver('celular')" inputmode="tel" autocomplete="off" placeholder="9•• ••• •••" [attr.aria-invalid]="!!error('celular')" />
        @if (error('celular'); as e) {
          <p class="error-campo">{{ e }}</p>
        }
      </div>
      <div class="sm:col-span-6 lg:col-span-2">
        <label class="etiqueta" for="dp-grado">Grado académico</label>
        <app-selector idCampo="dp-grado" placeholder="Busca o elige el grado" [opciones]="opcionesGrado()" [valor]="d.grado" (valorChange)="fijar('grado', $event)" [crear]="puedeCatalogo() ? 'el grado' : null" verboCrear="Agregar" [creaFuera]="true" (creado)="agregarGrado($event)" />
        @if (puedeCatalogo()) {
          <p class="mt-1 text-[12px] text-tenue">¿No está? Escríbelo y elige Agregar.</p>
        }
      </div>
      }
    </div>
  `,
})
export class DatosPersonaCampos {
  private readonly idp = inject(Idp);
  private readonly reloj = inject(Reloj);
  readonly datos = model.required<DatosPersona>();
  /** La cuenta que se está editando: su propio documento no cuenta como repetido. */
  readonly excluir = input('');
  /** Al registrar, primero se pide el documento y después el resto. */
  readonly parte = input<'todo' | 'documento' | 'datos'>('todo');
  protected readonly SEXOS = SEXOS;
  private readonly catalogos = inject(Catalogos);
  private readonly vig = inject(Vigilante);
  private readonly ui = inject(Interfaz);
  /** Entre 18 y 90 años: el calendario no deja elegir fuera de ese rango. */
  protected readonly nacMax = this.haceAnios(18);
  protected readonly nacMin = this.haceAnios(90);
  protected readonly opcionesDoc: OpcionSelector[] = TIPOS_DOCUMENTO.map((t) => ({ valor: t.id, etiqueta: t.nombre, detalle: t.ayuda }));
  protected readonly opcionesGrado = computed<OpcionSelector[]>(() => this.catalogos.opciones('grado', this.datos().grado));
  protected readonly puedeCatalogo = computed(() => this.vig.contexto().permisos.has('catalogos'));
  private readonly vistos = signal<Set<CampoPersona>>(new Set());
  protected readonly tipoDoc = computed(() => TIPOS_DOCUMENTO.find((t) => t.id === this.datos().tipoDocumento));
  protected readonly anios = computed(() => edad(this.datos().nacimiento, this.reloj.ahora()));
  private readonly errores = computed(() =>
    erroresPersona(this.datos(), this.reloj.ahora(), (t, n) => {
      const x = this.idp.porDocumento(t, n);
      return x && x.sub !== this.excluir() ? x : undefined;
    }),
  );

  /** El documento repetido se avisa al momento; el resto, cuando sale del campo. */
  protected error(c: CampoPersona): string {
    const e = this.errores()[c] ?? '';
    if (!e) return '';
    // Al registrar, quien ya tiene ese documento se muestra en su propia tarjeta.
    if (c === 'numeroDocumento' && this.parte() === 'documento' && !errorDocumento(this.datos().tipoDocumento, this.datos().numeroDocumento)) return '';
    if (c === 'numeroDocumento' && e.startsWith('Ese documento')) return e;
    if (c === 'numeroDocumento' && this.datos().numeroDocumento.length >= (this.tipoDoc()?.largo ?? 99)) return e;
    return this.vistos().has(c) ? e : '';
  }
  protected ver(c: CampoPersona): void {
    this.vistos.update((s) => new Set(s).add(c));
    // Al salir del campo, los nombres quedan con la primera letra en mayúscula.
    if (c === 'nombres' || c === 'apellidoPaterno' || c === 'apellidoMaterno') {
      const v = tituloNombre(this.datos()[c]);
      if (v !== this.datos()[c]) this.fijar(c, v);
    }
  }
  /** Agrega el grado al catálogo general sin salir del formulario. */
  protected agregarGrado(nombre: string): void {
    const a = this.vig.actor();
    if (!a) return;
    try {
      const it = this.catalogos.agregar('grado', nombre, a);
      this.fijar('grado', it.id);
      this.ui.avisar(`Se agregó ${it.nombre} a los grados académicos.`, 'ok');
    } catch (e) {
      this.ui.avisar((e as Error).message, 'peligro');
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
    // Al cambiar el tipo, lo escrito puede dejar de calzar: se recorta a lo que admite el nuevo tipo.
    const t = TIPOS_DOCUMENTO.find((x) => x.id === v);
    this.datos.update((d) => ({ ...d, tipoDocumento: (v as TipoDocumento) || '', numeroDocumento: t?.soloNumeros ? d.numeroDocumento.replace(/\D/g, '').slice(0, t.largo) : d.numeroDocumento }));
  }
  protected escribirDoc(e: Event): void {
    const t = this.tipoDoc();
    // Sin maxlength: al pegar 41.007.919 primero se limpia y después se recorta.
    const v = filtrarCaja(e.target as HTMLInputElement, t?.soloNumeros ? (x) => x.replace(/\D/g, '').slice(0, t.largo) : (x) => x.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12));
    this.fijar('numeroDocumento', v);
  }
  protected escribirCelular(e: Event): void {
    // Acepta 987 654 321 o +51 987654321: se guarda solo el número de 9 dígitos.
    const v = filtrarCaja(e.target as HTMLInputElement, (x) => {
      const d = x.replace(/\D/g, '');
      return (d.length > 9 && d.startsWith('51') ? d.slice(2) : d).slice(0, 9);
    });
    this.fijar('celular', v);
  }
}

/** Quita lo que no va en el campo sin mover el cursor de donde la persona escribe. */
function filtrarCaja(caja: HTMLInputElement, f: (t: string) => string): string {
  const v = f(caja.value);
  if (caja.value !== v) {
    const pos = f(caja.value.slice(0, caja.selectionStart ?? caja.value.length)).length;
    caja.value = v;
    caja.setSelectionRange(pos, pos);
  }
  return v;
}
