import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Icono } from '../../ui/icono';
import { OpcionSelector, Selector } from '../../ui/selector';
import { Idp } from '../../nucleo/idp';
import { SegApi } from '../../nucleo/seg-api';
import { Vigilante } from '../../nucleo/vigilante';
import { Interfaz } from '../../nucleo/ui-estado';
import { TipoUsuarioId } from '../../nucleo/modelo';

/** Catálogo de tipos de usuario: cada tipo lleva su política de ingreso. Se crea aquí mismo, con el nombre y el tipo al que se parece. */
@Component({
  selector: 'app-tipos-usuario',
  imports: [Icono, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `
    <section class="tarjeta tarjeta-cuerpo animar-aparecer">
      <div class="flex flex-wrap items-start gap-3">
        <div class="min-w-0 flex-1">
          <h2 class="seccion-titulo">Tipos de usuario</h2>
          <p class="text-[12.5px] text-tenue">{{ puede() ? 'Cada tipo tiene su política de ingreso.' : 'Cada tipo tiene su política de ingreso. Los cambia el Oficial de seguridad.' }}</p>
        </div>
        @if (puede() && !creando()) {
          <button type="button" class="btn-primario" (click)="abrir()"><app-icono n="mas" [tam]="16" /> Nuevo tipo</button>
        }
      </div>

      @if (creando()) {
        <form class="animar-aparecer mt-4 rounded-xl border border-marca-200 bg-marca-50/40 p-4" (submit)="$event.preventDefault(); crear()" novalidate>
          <div class="grid gap-4 md:grid-cols-2">
            <div>
              <label class="etiqueta requerido" for="tu-nombre">Nombre</label>
              <input id="tu-nombre" name="tu-nombre" class="campo" placeholder="Ej.: Practicante" maxlength="40" autocomplete="off" [value]="nombre()" (input)="nombre.set($any($event.target).value)" (blur)="visto.set(!!nombre().trim())" (keydown.escape)="creando.set(false)" [attr.aria-invalid]="!!error()" />
              @if (error()) {
                <p class="error-campo">{{ error() }}</p>
              }
            </div>
            <div>
              <label class="etiqueta requerido" for="tu-parecido">Se parece a</label>
              <app-selector idCampo="tu-parecido" [requerido]="true" placeholder="Elige un tipo" [opciones]="opciones()" [valor]="parecido()" (valorChange)="parecido.set($event)" />
              <p class="mt-1 text-[12px] text-tenue">Empieza con su misma política y sus mismos perfiles. Luego los cambias.</p>
            </div>
          </div>
          <div class="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" class="btn" (click)="creando.set(false)">Cancelar</button>
            <button type="submit" class="btn-primario" [disabled]="!!problema() || !parecido()">Crear tipo</button>
          </div>
        </form>
      }

      <div class="mt-4 grid gap-3 md:grid-cols-2">
        @for (f of filas(); track f.t.id) {
          <a [routerLink]="['/admin/catalogos/usuario', f.t.id]" class="group flex flex-col rounded-xl border border-linea p-4 transition-colors hover:border-marca-300" [class.bg-slate-50]="f.t.inactivo">
            <span class="flex items-center gap-2">
              <b class="min-w-0 flex-1 truncate text-[14.5px]" [class.text-tenue]="f.t.inactivo">{{ f.t.nombre }}</b>
              @if (f.t.inactivo) {
                <span class="i-neutra">Desactivado</span>
              }
              <span [class]="f.t.externo ? 'i-aviso' : 'i-marca'">{{ f.t.externo ? 'Externo' : 'Interno' }}</span>
            </span>
            <span class="mt-2 text-[13px] text-tinta-2">Doble factor {{ f.p.dobleFactor }} · sesión de {{ f.p.sesionMin / 60 }} h · {{ f.p.intentos }} intentos</span>
            <span class="mt-auto flex items-center gap-1 pt-3 text-[12.5px] text-tenue">{{ f.n }} {{ f.n === 1 ? 'persona' : 'personas' }}<span class="ml-auto font-medium text-marca-700">Ver política</span><app-icono n="chevron-der" [tam]="14" class="text-marca-700 transition-transform group-hover:translate-x-0.5" /></span>
          </a>
        }
      </div>
    </section>
  `,
})
export class TiposUsuario {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly vig = inject(Vigilante);
  private readonly ui = inject(Interfaz);
  private readonly router = inject(Router);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly puede = computed(() => this.vig.contexto().permisos.has('politicas.publicar'));
  protected readonly creando = signal(false);
  protected readonly nombre = signal('');
  protected readonly visto = signal(false);
  protected readonly parecido = signal('');
  protected readonly filas = computed(() => {
    const personas = this.idp.identidades().filter((i) => i.estado !== 'baja');
    return this.idp
      .tiposUsuario()
      .map((t) => ({ t, p: this.idp.politica(t.id), n: personas.filter((i) => i.tipo === t.id).length }))
      .sort((a, b) => Number(!!a.t.inactivo) - Number(!!b.t.inactivo));
  });
  protected readonly opciones = computed<OpcionSelector[]>(() => this.idp.tiposActivos().map((t) => ({ valor: t.id, etiqueta: t.nombre, grupo: t.externo ? 'Externos' : 'Internos' })));
  protected readonly problema = computed(() => this.idp.problemaTipoUsuario(this.nombre()));
  /** El repetido se avisa al escribir; lo demás, al salir del campo. */
  protected readonly error = computed(() => (this.nombre().trim() && (this.visto() || this.problema().startsWith('Ya existe')) ? this.problema() : ''));

  protected abrir(): void {
    this.nombre.set('');
    this.visto.set(false);
    this.parecido.set('');
    this.creando.set(true);
    setTimeout(() => this.el.nativeElement.querySelector<HTMLInputElement>('#tu-nombre')?.focus(), 60);
  }
  protected crear(): void {
    // Se revisa otra vez en los datos aunque el botón esté apagado.
    try {
      const { tipo } = this.seg.crearTipoUsuario(this.nombre(), this.parecido() as TipoUsuarioId, this.vig.actor()!);
      this.ui.avisar(`Se creó ${tipo.nombre}. Aquí ajustas su política.`, 'ok');
      void this.router.navigate(['/admin/catalogos/usuario', tipo.id]);
    } catch (e) {
      this.visto.set(true);
      this.ui.avisar((e as Error).message, 'peligro');
    }
  }
}
