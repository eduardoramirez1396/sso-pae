import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Icono } from '../../ui/icono';
import { Encabezado } from '../../ui/comunes';
import { Idp } from '../../nucleo/idp';
import { Vigilante } from '../../nucleo/vigilante';
import { Interfaz } from '../../nucleo/ui-estado';
import { CATALOGOS, Catalogos, ItemCatalogo, TipoCatalogo, textoCatalogo } from '../../nucleo/catalogos';
import { TIPOS_DOCUMENTO } from '../../nucleo/persona';
import { fecha } from '../../nucleo/reloj';

type Pestana = TipoCatalogo | 'documento';

/** Catálogos generales: las listas de opciones de los formularios, que el administrador mantiene. */
@Component({
  selector: 'app-catalogos',
  imports: [Encabezado, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Catálogos generales" sub="Las listas de opciones de los formularios. Agrega, corrige o desactiva opciones sin tocar el sistema." />

    <div class="pestanas mt-4" role="tablist" aria-label="Catálogos">
      @for (p of pestanas(); track p.id) {
        <button type="button" role="tab" class="pestana" [class.activa]="actual() === p.id" [attr.aria-selected]="actual() === p.id" (click)="elegir(p.id)"><app-icono [n]="p.icono" [tam]="16" />{{ p.nombre }}<span class="contador">{{ p.n }}</span></button>
      }
    </div>

    @if (actual() === 'documento') {
      <section class="tarjeta tarjeta-cuerpo animar-aparecer mt-3">
        <div class="flex items-start gap-3">
          <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-marca-50 text-marca-700"><app-icono n="credencial" [tam]="18" /></span>
          <div><h2 class="seccion-titulo">Tipos de documento</h2><p class="text-[12.5px] text-tenue">Sus reglas (cuántos dígitos, si lleva letras) vienen del propio documento y se revisan mientras se escribe. Por eso no se editan aquí.</p></div>
        </div>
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
      <section class="tarjeta tarjeta-cuerpo animar-aparecer mt-3">
        <div class="flex flex-wrap items-start gap-3">
          <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-marca-50 text-marca-700"><app-icono [n]="def.icono" [tam]="18" /></span>
          <div class="min-w-0 flex-1"><h2 class="seccion-titulo">{{ def.nombre }}</h2><p class="text-[12.5px] text-tenue">{{ def.descripcion }} Se usa en: {{ def.donde }}.</p></div>
        </div>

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
                    <button type="button" class="btn-sm" [class]="it.activo ? 'btn-peligro-suave' : 'btn-suave'" (click)="alternar(it)">{{ it.activo ? 'Desactivar' : 'Activar' }}</button>
                  </div>
                }
              }
            </li>
          }
        </ul>
        <p class="mt-3 flex items-start gap-2 text-[12.5px] text-tenue"><app-icono n="info" [tam]="14" class="mt-0.5 shrink-0" />Una opción no se borra: se desactiva. Quien ya la tiene la conserva y ya no se ofrece a las personas nuevas. Todo cambio queda en la bitácora.</p>
      </section>
    }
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
  protected readonly actual = linkedSignal<Pestana>(() => (['modalidad', 'grado', 'documento'].includes(this.c() ?? '') ? (this.c() as Pestana) : 'modalidad'));
  protected readonly defActual = computed(() => CATALOGOS.find((d) => d.id === this.actual()));
  protected readonly pestanas = computed(() => [
    ...CATALOGOS.map((d) => ({ id: d.id as Pestana, nombre: d.nombre, icono: d.icono, n: this.cat.activos(d.id).length })),
    { id: 'documento' as Pestana, nombre: 'Tipos de documento', icono: 'credencial', n: TIPOS_DOCUMENTO.length },
  ]);
  protected readonly items = computed(() => (this.actual() === 'documento' ? [] : [...this.cat.items(this.actual() as TipoCatalogo)].sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre))));
  protected readonly puedeEditar = computed(() => this.vig.contexto().permisos.has('catalogos'));
  protected readonly nuevo = signal('');
  protected readonly nuevoVisto = signal(false);
  protected readonly problemaNuevo = computed(() => (this.actual() === 'documento' ? '' : this.cat.problemaNombre(this.actual() as TipoCatalogo, this.nuevo())));
  /** El repetido se avisa al escribir; lo demás, al salir del campo. */
  protected readonly errNuevo = computed(() => {
    const p = this.problemaNuevo();
    if (!this.nuevo().trim()) return '';
    return p.startsWith('Ya existe') || this.nuevoVisto() ? p : '';
  });
  protected readonly editando = signal<string | null>(null);
  protected readonly nombreEdit = signal('');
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
  protected elegir(p: Pestana): void {
    this.actual.set(p);
    this.nuevo.set('');
    this.nuevoVisto.set(false);
    this.editando.set(null);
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
  protected alternar(it: ItemCatalogo): void {
    try {
      const activo = this.cat.alternar(this.actual() as TipoCatalogo, it.id, this.vig.actor()!);
      const n = this.usos(it.id);
      this.ui.avisar(activo ? `${it.nombre} vuelve a ofrecerse.` : `${it.nombre} ya no se ofrece.${n ? ` Las ${n} personas que la tienen la conservan.` : ''}`, activo ? 'ok' : 'info');
    } catch (e) {
      this.ui.avisar((e as Error).message, 'peligro');
    }
  }
}
