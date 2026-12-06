import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Icono } from '../../ui/icono';
import { Encabezado } from '../../ui/comunes';
import { MotivoEstado } from '../../ui/motivo-estado';
import { OpcionSelector, Selector } from '../../ui/selector';
import { Idp } from '../../nucleo/idp';
import { Vigilante } from '../../nucleo/vigilante';
import { Interfaz } from '../../nucleo/ui-estado';
import { CATALOGOS, Catalogos, ItemCatalogo, sinTildes, TipoCatalogo, textoCatalogo } from '../../nucleo/catalogos';
import { ideasEstado } from '../../nucleo/motivos';
import { TIPOS_DOCUMENTO } from '../../nucleo/persona';
import { fecha } from '../../nucleo/reloj';
import { TiposUsuario } from './tipos-usuario';

type CatalogoId = TipoCatalogo | 'usuario' | 'documento';

/** Catálogos generales: las listas de opciones de los formularios, que el administrador mantiene. */
@Component({
  selector: 'app-catalogos',
  imports: [Encabezado, Icono, MotivoEstado, Selector, TiposUsuario],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Catálogos generales" />

    <div class="mt-4 grid items-start gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
    <!-- En el celular se elige en un buscador; en pantalla grande, en la lista de la izquierda -->
    <app-selector class="lg:hidden" idCampo="cat-movil" [requerido]="true" etiqueta="Catálogo" placeholder="Elige un catálogo" [opciones]="opciones()" [valor]="actual()" (valorChange)="$event && elegir($any($event))" />
    <nav class="tarjeta hidden p-2 lg:sticky lg:top-20 lg:block" aria-label="Catálogos">
      <label class="relative block">
        <span class="solo-lector">Buscar un catálogo</span>
        <app-icono n="buscar" [tam]="15" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tenue" />
        <input type="search" class="campo pl-9" placeholder="Buscar" autocomplete="off" [value]="busca()" (input)="busca.set($any($event.target).value)" />
      </label>
      <ul class="mt-2 max-h-[60vh] space-y-0.5 overflow-y-auto">
        @for (k of lista(); track k.id) {
          <li>
            <button type="button" class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors" [class]="actual() === k.id ? 'bg-marca-50 font-semibold text-marca-700' : 'text-tinta-2 hover:bg-slate-50'" [attr.aria-current]="actual() === k.id ? 'true' : null" (click)="elegir(k.id)">
              <app-icono [n]="k.icono" [tam]="16" class="shrink-0" />
              <span class="min-w-0 flex-1">{{ k.nombre }}@if (k.halla) {<small class="block text-[11.5px] font-normal text-tenue">{{ k.halla }}</small>}</span>
              <span class="num text-[12px] font-normal text-tenue">{{ k.n }}</span>
            </button>
          </li>
        } @empty {
          <li class="px-2.5 py-4 text-center text-[12.5px] text-tenue">Ningún catálogo con ese nombre.</li>
        }
      </ul>
    </nav>

    @if (actual() === 'usuario') {
      <app-tipos-usuario />
    } @else if (actual() === 'documento') {
      <section class="tarjeta tarjeta-cuerpo animar-aparecer">
        <div><h2 class="seccion-titulo">Tipos de documento</h2><p class="text-[12.5px] text-tenue">Vienen con el sistema: cada documento tiene sus propias reglas.</p></div>
        <ul class="mt-4 divide-y divide-linea rounded-xl border border-linea">
          @for (t of TIPOS_DOCUMENTO; track t.id) {
            <li class="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-[13.5px]">
              <b class="font-medium">{{ t.nombre }}</b><span class="i-neutra">{{ t.corto }}</span>
              <span class="ml-auto text-[12.5px] text-tenue">{{ t.ayuda }}</span>
              <span class="w-full text-[12px] text-tenue sm:w-auto">{{ usosDoc(t.id) }} {{ usosDoc(t.id) === 1 ? 'persona' : 'personas' }}</span>
            </li>
          }
        </ul>
      </section>
    } @else {
      @let def = defActual()!;
      <section class="tarjeta tarjeta-cuerpo animar-aparecer">
        <div><h2 class="seccion-titulo">{{ def.nombre }}</h2><p class="text-[12.5px] text-tenue">Se usa en {{ def.donde }}.</p></div>

        @if (puedeEditar()) {
          <form class="mt-4 flex flex-col gap-2 sm:flex-row sm:items-start" (submit)="$event.preventDefault(); agregar()" novalidate>
            <div class="min-w-0 flex-1">
              <label class="sr-only" for="cat-nuevo">Nombre de {{ def.articulo }} {{ def.singular }} nueva</label>
              <input id="cat-nuevo" name="cat-nuevo" class="campo" [placeholder]="'Escribe ' + def.articulo + ' ' + def.singular + ' que falta'" [value]="nuevo()" (input)="nuevo.set($any($event.target).value)" (blur)="nuevoVisto.set(!!nuevo().trim())" maxlength="50" autocomplete="off" [attr.aria-invalid]="!!errNuevo()" />
              @if (errNuevo(); as e) {
                <p class="error-campo">{{ e }}</p>
              } @else if (nuevo().trim()) {
                <p class="mt-1 text-[12px] text-tenue">Se guardará como: <b class="font-medium text-tinta">{{ vista(nuevo()) }}</b></p>
              }
            </div>
            <button type="submit" class="btn-primario shrink-0" [disabled]="!nuevo().trim() || !!problemaNuevo()"><app-icono n="mas" [tam]="16" /> Agregar</button>
          </form>
        }

        <ul class="mt-4 divide-y divide-linea rounded-xl border border-linea">
          @for (it of items(); track it.id) {
            <li class="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 transition-colors duration-300" [class.bg-slate-50]="!it.activo">
              @if (editando() === it.id) {
                <div class="min-w-0 flex-1 basis-60">
                  <input class="campo" [attr.aria-label]="'Nuevo nombre de ' + it.nombre" [value]="nombreEdit()" (input)="nombreEdit.set($any($event.target).value)" (keydown.enter)="$event.preventDefault(); guardarNombre(it)" (keydown.escape)="editando.set(null)" maxlength="50" />
                  @if (errEdit(it); as e) {
                    <p class="error-campo">{{ e }}</p>
                  }
                </div>
                <div class="flex gap-2">
                  <button type="button" class="btn btn-sm" (click)="editando.set(null)">Cancelar</button>
                  <button type="button" class="btn-primario btn-sm" [disabled]="!!errEdit(it) || vista(nombreEdit()) === it.nombre" (click)="guardarNombre(it)">Guardar</button>
                </div>
              } @else {
                <div class="min-w-0 flex-1 basis-48">
                  <b class="block font-medium" [class.text-tenue]="!it.activo">{{ it.nombre }}</b>
                  <span class="text-[12px] text-tenue">{{ usos(it.id) }} {{ usos(it.id) === 1 ? 'persona' : 'personas' }} · desde el {{ f(it.creado) }} · {{ it.creadoPor }}</span>
                </div>
                <span [class]="it.activo ? 'i-ok' : 'i-neutra'">{{ it.activo ? 'Activa' : 'Desactivada' }}</span>
                @if (puedeEditar()) {
                  <div class="flex gap-1.5">
                    <button type="button" class="btn-fantasma btn-sm" (click)="editar(it)">Renombrar</button>
                    <button type="button" class="btn-sm" [class]="it.activo ? 'btn-peligro-suave' : 'btn-suave'" [disabled]="cambiando() === it.id" (click)="editando.set(null); cambiando.set(it.id)">{{ it.activo ? 'Desactivar' : 'Activar' }}</button>
                  </div>
                  @if (cambiando() === it.id) {
                    <app-motivo-estado class="border-t border-linea pt-3" [activar]="!it.activo" [nombre]="it.nombre" [ideas]="ideas(it)" (confirmado)="alternar(it, $event)" (cancelar)="cambiando.set(null)" />
                  }
                }
              }
            </li>
          }
        </ul>
        <p class="mt-3 text-[12.5px] text-tenue">Si desactivas una opción, quien ya la tiene la conserva.</p>
      </section>
    }
    </div>
  `,
})
export class CatalogosPagina implements OnInit {
  private readonly cat = inject(Catalogos);
  private readonly idp = inject(Idp);
  private readonly vig = inject(Vigilante);
  private readonly ui = inject(Interfaz);
  private readonly router = inject(Router);
  readonly c = input<string>();
  protected readonly TIPOS_DOCUMENTO = TIPOS_DOCUMENTO;
  protected readonly actual = linkedSignal<CatalogoId>(() => this.todos().find((k) => k.id === this.c())?.id ?? 'usuario');
  protected readonly defActual = computed(() => CATALOGOS.find((d) => d.id === this.actual()));
  private readonly todos = computed(() => [
    { id: 'usuario' as CatalogoId, nombre: 'Tipos de usuario', icono: 'usuarios', valores: this.idp.tiposActivos().map((t) => t.nombre) },
    { id: 'documento' as CatalogoId, nombre: 'Tipos de documento', icono: 'credencial', valores: TIPOS_DOCUMENTO.map((t) => t.nombre) },
    ...CATALOGOS.map((d) => ({ id: d.id as CatalogoId, nombre: d.nombre, icono: d.icono, valores: this.cat.activos(d.id).map((i) => i.nombre) })),
  ]);
  protected readonly busca = signal('');
  /** Se encuentra por el nombre del catálogo o por una de sus opciones (teletrabajo lleva a Modalidades). */
  protected readonly lista = computed(() => {
    const q = sinTildes(this.busca().trim());
    return this.todos()
      .map((k) => ({ ...k, n: k.valores.length, halla: q && !sinTildes(k.nombre).includes(q) ? (k.valores.find((v) => sinTildes(v).includes(q)) ?? '') : '' }))
      .filter((k) => !q || k.halla || sinTildes(k.nombre).includes(q));
  });
  protected readonly opciones = computed<OpcionSelector[]>(() => this.todos().map((k) => ({ valor: k.id, etiqueta: k.nombre, detalle: `${k.valores.length} opciones` })));
  protected readonly items = computed(() => (!this.defActual() ? [] : [...this.cat.items(this.actual() as TipoCatalogo)].sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre))));
  protected readonly puedeEditar = computed(() => this.vig.contexto().permisos.has('catalogos'));
  protected readonly nuevo = signal('');
  protected readonly nuevoVisto = signal(false);
  protected readonly problemaNuevo = computed(() => (!this.defActual() ? '' : this.cat.problemaNombre(this.actual() as TipoCatalogo, this.nuevo())));
  /** El repetido se avisa al escribir; lo demás, al salir del campo. */
  protected readonly errNuevo = computed(() => {
    const p = this.problemaNuevo();
    if (!this.nuevo().trim()) return '';
    return p.startsWith('Ya existe') || this.nuevoVisto() ? p : '';
  });
  protected readonly editando = signal<string | null>(null);
  protected readonly nombreEdit = signal('');
  /** La opción que se está por activar o desactivar: falta su motivo. */
  protected readonly cambiando = signal<string | null>(null);
  private readonly cuenta = computed(() => {
    const m = new Map<string, number>();
    for (const i of this.idp.identidades()) {
      if (i.estado === 'baja') continue;
      if (i.modalidad) m.set(`modalidad:${i.modalidad}`, (m.get(`modalidad:${i.modalidad}`) ?? 0) + 1);
      if (i.grado) m.set(`grado:${i.grado}`, (m.get(`grado:${i.grado}`) ?? 0) + 1);
      if (i.tipoDocumento) m.set(`documento:${i.tipoDocumento}`, (m.get(`documento:${i.tipoDocumento}`) ?? 0) + 1);
    }
    return m;
  });

  ngOnInit(): void {
    this.ui.fijar('Catálogos generales', [{ t: 'Administración', url: '/admin' }, { t: 'Catálogos generales' }]);
  }
  protected elegir(p: CatalogoId): void {
    this.actual.set(p);
    this.nuevo.set('');
    this.nuevoVisto.set(false);
    this.editando.set(null);
    this.cambiando.set(null);
    void this.router.navigate([], { queryParams: { c: p }, replaceUrl: true });
  }
  protected usos(id: string): number {
    return this.cuenta().get(`${this.actual()}:${id}`) ?? 0;
  }
  protected usosDoc(id: string): number {
    return this.cuenta().get(`documento:${id}`) ?? 0;
  }
  protected vista(t: string): string {
    return textoCatalogo(t);
  }
  protected f(t: number): string {
    return fecha(t);
  }
  protected errEdit(it: ItemCatalogo): string {
    return this.cat.problemaNombre(this.actual() as TipoCatalogo, this.nombreEdit(), it.id);
  }
  protected agregar(): void {
    this.nuevoVisto.set(true);
    // Se revisa otra vez en el catálogo aunque el botón esté apagado.
    try {
      const it = this.cat.agregar(this.actual() as TipoCatalogo, this.nuevo(), this.vig.actor()!);
      this.nuevo.set('');
      this.nuevoVisto.set(false);
      this.ui.avisar(`Se agregó ${it.nombre}.`, 'ok');
    } catch (e) {
      this.ui.avisar((e as Error).message, 'peligro');
    }
  }
  protected editar(it: ItemCatalogo): void {
    this.cambiando.set(null);
    this.editando.set(it.id);
    this.nombreEdit.set(it.nombre);
  }
  protected guardarNombre(it: ItemCatalogo): void {
    try {
      this.cat.renombrar(this.actual() as TipoCatalogo, it.id, this.nombreEdit(), this.vig.actor()!);
      this.editando.set(null);
      this.ui.avisar('Nombre actualizado.', 'ok');
    } catch (e) {
      this.ui.avisar((e as Error).message, 'peligro');
    }
  }
  protected ideas(it: ItemCatalogo): string[] {
    return ideasEstado('opcion', !it.activo, { nombre: it.nombre });
  }
  protected alternar(it: ItemCatalogo, motivo: string): void {
    try {
      const activo = this.cat.alternar(this.actual() as TipoCatalogo, it.id, motivo, this.vig.actor()!);
      this.cambiando.set(null);
      const n = this.usos(it.id);
      this.ui.avisar(activo ? `${it.nombre} vuelve a ofrecerse.` : `${it.nombre} ya no se ofrece.${n ? ` Las ${n} personas que la tienen la conservan.` : ''}`, activo ? 'ok' : 'info');
    } catch (e) {
      this.ui.avisar((e as Error).message, 'peligro');
    }
  }
}
