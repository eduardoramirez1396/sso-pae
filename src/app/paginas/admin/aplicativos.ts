import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { JsonPipe } from '@angular/common';
import { Icono } from '../../ui/icono';
import { Encabezado, LineaTiempo, esperar } from '../../ui/comunes';
import { Columna, Tabla } from '../../ui/tabla';
import { cargaInicial, Esqueleto } from '../../ui/carga';
import { OpcionSelector, Selector } from '../../ui/selector';
import { Idp } from '../../nucleo/idp';
import { Evaluacion, SegApi } from '../../nucleo/seg-api';
import { Vigilante } from '../../nucleo/vigilante';
import { Bitacora } from '../../nucleo/externos';
import { Acciones, BorradorAplicativo } from '../../nucleo/acciones';
import { Borradores, Interfaz, Refs } from '../../nucleo/ui-estado';
import { BorradorPerfil, EdicionAplicativo } from '../../nucleo/edicion-app';
import { DIA, fecha, fechaHora, hace, Reloj } from '../../nucleo/reloj';
import { ACCIONES_BASE, rutasDe, TIPOS_USUARIO } from '../../nucleo/semilla';
import { ClienteOidc, CuentaServicio, EstadoRecurso, ModuloApp, TipoUsuarioId } from '../../nucleo/modelo';
import { Arrastre, reordenar } from '../../ui/ordenar';
import { Origenes } from '../../nucleo/origen';

const MIGA_ADMIN = { t: 'Administración', url: '/admin' };
const TONO_APP: Record<ClienteOidc['color'], string> = {
  violeta: 'bg-marca-50 text-marca-700',
  turquesa: 'bg-teal-50 text-teal-700',
  ambar: 'bg-amber-50 text-amber-700',
  cielo: 'bg-sky-50 text-sky-700',
  rosa: 'bg-rose-50 text-rose-700',
};

/** Plazo recomendado para cambiar la llave de firma. */
const ROTAR_LLAVE_DIAS = 90;
const PASOS_FIRMA = [
  { n: 1, icono: 'usuario', t: 'La persona ingresa', d: 'Escribe su usuario y contraseña, y confirma su doble factor.' },
  { n: 2, icono: 'llave', t: 'El SSO sella la credencial', d: 'Entrega al aplicativo un pase con quién es y qué perfiles tiene, sellado con la llave privada. Solo el SSO la tiene.' },
  { n: 3, icono: 'escudo-check', t: 'El aplicativo comprueba el sello', d: 'Usa la llave pública: cualquiera puede leerla, pero no sirve para sellar. Si el sello coincide, deja entrar.' },
];
const ESTADO_LLAVE: Record<'activa' | 'publicada' | 'retirada', { t: string; d: string; clase: string }> = {
  activa: { t: 'Sella ahora', d: 'Firma todas las credenciales nuevas', clase: 'i-ok' },
  publicada: { t: 'Solo comprueba credenciales anteriores', d: 'Se deja para que las credenciales ya entregadas sigan valiendo', clase: 'i-info' },
  retirada: { t: 'Retirada', d: 'Ya no sella ni comprueba', clase: 'i-neutra' },
};
const HECHOS_CONEXION = [
  { icono: 'reloj', t: 'Ejemplo', d: 'Cada noche el SGI-PAE consulta al SIAF el estado de los pagos a proveedores, sin que nadie ingrese.' },
  { icono: 'llave', t: 'Tiene un secreto', d: 'Es como la contraseña del sistema. Se cambia cada cierto tiempo y nunca se muestra completo.' },
  { icono: 'escudo-check', t: 'Solo lo permitido', d: 'Cada conexión solo puede hacer lo que se le autorizó. Cada uso queda en la bitácora.' },
];
/** Sistema al que se conecta cada cuenta de la demo. */
const DESTINO_CONEXION: Record<string, string> = {
  'CS-01': 'SEACE · contrataciones del Estado',
  'CS-02': 'SIAF · pagos del Estado',
  'CS-03': 'Plataforma de firma digital',
  'CS-04': 'Padrón de matrícula escolar',
};
/** Lo que permite cada alcance, en palabras sencillas. */
const TEXTO_ALCANCE: Record<string, string> = {
  'seace.convocatorias:leer': 'Leer convocatorias publicadas',
  'seace.contratos:leer': 'Leer contratos publicados',
  'siaf.pagos:leer': 'Leer el estado de los pagos',
  'firma:solicitar': 'Pedir la firma digital de documentos',
  'matricula:leer': 'Leer la matrícula escolar',
};

function cifras(mods: ModuloApp[]): { modulos: number; opciones: number; acciones: number } {
  return { modulos: mods.length, opciones: mods.reduce((n, m) => n + m.opciones.length, 0), acciones: rutasDe(mods).length };
}

// =====================================================================
// Lista de aplicativos, llave de firma y conexiones entre sistemas
// =====================================================================
@Component({
  selector: 'app-aplicativos',
  imports: [Encabezado, Icono, JsonPipe, RouterLink, Esqueleto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Aplicativos">
      <a routerLink="/admin/aplicativos/nuevo" class="btn-primario"><app-icono n="mas" [tam]="16" /> Nuevo aplicativo</a>
    </app-encabezado>

    <nav class="pestanas mt-3" aria-label="Secciones de aplicativos">
      <a routerLink="." [queryParams]="{ ver: null }" class="pestana" [class.activa]="vista() === 'apps'"><app-icono n="capas" [tam]="16" /> Aplicativos <span class="contador">{{ idp.clientes().length }}</span></a>
      <a routerLink="." [queryParams]="{ ver: 'claves' }" class="pestana" [class.activa]="vista() === 'claves'"><app-icono n="llave" [tam]="16" /> Llave de firma</a>
      @if (puede('cuentas')) {
        <a routerLink="." [queryParams]="{ ver: 'cuentas' }" class="pestana" [class.activa]="vista() === 'cuentas'"><app-icono n="servidor" [tam]="16" /> Conexiones entre sistemas <span class="contador">{{ idp.cuentas().length }}</span></a>
      }
    </nav>

    @if (!listo()) {
      <app-esqueleto class="mt-4" tipo="tarjetas" [cantidad]="4" columnas="md:grid-cols-2 2xl:grid-cols-3" />
    } @else {
      @switch (vista()) {
        @case ('apps') {
          <div class="animar-aparecer mt-4">
            <div class="mb-3 flex flex-wrap items-center gap-2">
              <label class="relative min-w-0 flex-1 sm:max-w-sm">
                <span class="solo-lector">Buscar aplicativo</span>
                <app-icono n="buscar" [tam]="16" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tenue" />
                <input class="campo pl-9" type="search" placeholder="Buscar aplicativo" [value]="texto()" (input)="texto.set($any($event.target).value)" />
              </label>
              @if (!ordenando()) {
                @for (f of FILTROS; track f.id) {
                  <button type="button" class="chip-filtro" [class.activo]="filtro() === f.id" (click)="filtro.set(f.id)">{{ f.t }}</button>
                }
                @if (puedeOrdenar() && idp.clientes().length > 1) {
                  <button type="button" class="btn btn-sm ml-auto" (click)="empezarOrden()"><app-icono n="agarre" [tam]="15" /> Ordenar</button>
                }
              }
            </div>
            @if (ordenando()) {
              <section class="tarjeta animar-aparecer overflow-hidden" aria-labelledby="orden-t">
                <div class="flex flex-wrap items-center gap-3 border-b border-linea px-4 py-3">
                  <div class="min-w-0 flex-1">
                    <h2 id="orden-t" class="seccion-titulo">Orden de los aplicativos</h2>
                    <p class="text-[12.5px] text-tenue">Arrástralos o usa las flechas. En este orden los ve cada persona en Tus aplicativos y salen en los selectores.</p>
                  </div>
                  <button type="button" class="btn btn-sm" (click)="ordenando.set(false)">Cancelar</button>
                  <button type="button" class="btn-primario btn-sm" [disabled]="!cambioOrden()" (click)="guardarOrden()"><app-icono n="check" [tam]="15" /> Guardar orden</button>
                </div>
                <ol class="divide-y divide-linea">
                  @for (c of listaOrden(); track c.clientId; let i = $index, ultimo = $last) {
                    <li class="flex items-center gap-3 bg-white px-4 py-2.5 transition-colors" [class]="arr.marca(c.clientId)" draggable="true" (dragstart)="arr.inicio($event, c.clientId)" (dragover)="arr.sobre($event, c.clientId)" (drop)="soltarApp($event)" (dragend)="arr.fin()">
                      <app-icono n="agarre" [tam]="18" class="agarre shrink-0 text-tenue" />
                      <span class="num w-5 shrink-0 text-center text-[13px] font-semibold text-tenue">{{ i + 1 }}</span>
                      <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg" [class]="tono(c)"><app-icono [n]="c.tipo === 'movil' ? 'movil' : 'capas'" [tam]="18" /></span>
                      <span class="min-w-0 flex-1"><b class="block truncate text-[14px]">{{ c.nombre }}</b><span class="mono block truncate text-[12px] text-tenue">{{ c.clientId }}</span></span>
                      <span [class]="c.estado === 'activo' ? 'i-ok' : 'i-neutra'">{{ c.estado === 'activo' ? 'Activo' : 'Inactivo' }}</span>
                      <span class="inline-flex overflow-hidden rounded-lg border border-linea">
                        <button type="button" class="inline-flex size-8 items-center justify-center hover:bg-slate-50 disabled:opacity-30" [disabled]="i === 0" (click)="moverApp(i, -1)" [attr.aria-label]="'Subir ' + c.nombre"><app-icono n="flecha-arriba" [tam]="15" /></button>
                        <button type="button" class="inline-flex size-8 items-center justify-center border-l border-linea hover:bg-slate-50 disabled:opacity-30" [disabled]="ultimo" (click)="moverApp(i, 1)" [attr.aria-label]="'Bajar ' + c.nombre"><app-icono n="flecha-abajo" [tam]="15" /></button>
                      </span>
                    </li>
                  }
                </ol>
              </section>
            } @else {
            <div class="escalonar grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
              @for (c of lista(); track c.clientId) {
                <article class="tarjeta flex flex-col p-4 hover:border-marca-200">
                  <div class="flex items-start gap-3">
                    <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-xl" [class]="tono(c)"><app-icono [n]="c.tipo === 'movil' ? 'movil' : 'capas'" [tam]="22" /></span>
                    <div class="min-w-0 flex-1"><b class="block truncate text-[15px]">{{ c.nombre }}</b><p class="mono truncate text-tenue">{{ c.clientId }}</p></div>
                    <span [class]="c.estado === 'activo' ? 'i-ok' : 'i-neutra'">{{ c.estado === 'activo' ? 'Activo' : 'Inactivo' }}</span>
                  </div>
                  <dl class="mt-4 grid grid-cols-5 gap-1 rounded-xl bg-slate-50 px-1 py-2 text-center">
                    @for (d of datos(c.clientId); track d[0]) {
                      <div><dd class="text-[16px] leading-tight font-semibold num">{{ d[1] }}</dd><dt class="text-[11px] text-tenue">{{ d[0] }}</dt></div>
                    }
                  </dl>
                  <div class="mt-4 flex gap-2">
                    <a [routerLink]="['/admin/aplicativos', ref(c.clientId)]" class="btn-primario btn-sm flex-1"><app-icono n="ajustes" [tam]="15" /> Administrar</a>
                    @if (c.ejecutable) {
                      <a [routerLink]="['/app', c.clientId]" class="btn btn-sm"><app-icono n="externo" [tam]="15" /> Abrir</a>
                    }
                  </div>
                </article>
              } @empty {
                <p class="tarjeta tarjeta-cuerpo text-tenue md:col-span-2">No hay aplicativos con ese filtro.</p>
              }
            </div>
            }
          </div>
        }
        @case ('claves') {
          @let k = idp.claveActiva();
          <section class="animar-aparecer mt-4 space-y-4" aria-label="Llave de firma">
            <div class="tarjeta tarjeta-cuerpo">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="max-w-2xl">
                  <h2 class="seccion-titulo flex items-center gap-2"><app-icono n="llave" [tam]="18" class="text-marca-600" /> ¿Qué es la llave de firma?</h2>
                  <p class="mt-1 text-[13.5px] text-tinta-2">Es el sello con el que el SSO garantiza que una credencial es auténtica. Sin ese sello, cualquiera podría fabricar un pase falso para entrar a un aplicativo.</p>
                </div>
                @if (puede('claves.rotar')) {
                  <button type="button" class="btn-primario btn-sm" (click)="ir('rotar-clave', k.kid)"><app-icono n="refrescar" [tam]="15" /> Cambiar llave (rotar)</button>
                }
              </div>
              <ol class="mt-4 grid gap-3 md:grid-cols-3">
                @for (p of PASOS_FIRMA; track p.n) {
                  <li class="flex gap-3 rounded-xl border border-linea bg-slate-50/60 p-3">
                    <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-marca-700 shadow-sm"><app-icono [n]="p.icono" [tam]="18" /></span>
                    <span class="min-w-0"><b class="block text-[13.5px]">{{ p.n }}. {{ p.t }}</b><span class="block text-[12.5px] leading-snug text-tenue">{{ p.d }}</span></span>
                  </li>
                }
              </ol>
              <p class="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[12.5px] text-amber-900"><app-icono n="escudo" [tam]="15" class="mt-0.5 shrink-0" /> Si alguien altera o falsifica la credencial, el sello no coincide y el aplicativo la rechaza.</p>
            </div>

            <div class="tarjeta tarjeta-cuerpo">
              <div class="flex flex-wrap items-end justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-[12.5px] text-tenue">Llave que sella ahora</p>
                  <b class="mono block truncate text-[14px]">{{ k.kid }}</b>
                  <span class="text-[12px] text-tenue">Creada {{ fh(k.creada) }}</span>
                </div>
                <p class="text-right"><b class="text-[24px] leading-none num">{{ edadLlave() }}</b> <span class="text-[13px] text-tenue">{{ edadLlave() === 1 ? 'día de uso' : 'días de uso' }}</span></p>
              </div>
              <div class="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Tiempo de uso de la llave" [attr.aria-valuenow]="edadLlave()" aria-valuemin="0" [attr.aria-valuemax]="ROTAR_LLAVE_DIAS">
                <div class="h-full rounded-full transition-all" [class]="colorBarra(edadLlave(), ROTAR_LLAVE_DIAS)" [style.width.%]="pct(edadLlave(), ROTAR_LLAVE_DIAS)"></div>
              </div>
              <p class="mt-1.5 text-[12.5px]" [class]="edadLlave() >= ROTAR_LLAVE_DIAS ? 'text-amber-800' : 'text-tinta-2'">
                Se recomienda cambiarla cada {{ ROTAR_LLAVE_DIAS }} días.
                @if (edadLlave() < ROTAR_LLAVE_DIAS) {
                  Faltan <b class="num">{{ ROTAR_LLAVE_DIAS - edadLlave() }}</b> días.
                } @else {
                  <b>Ya pasó el plazo: conviene cambiarla.</b>
                }
              </p>
              <p class="mt-2 text-[12.5px] text-tenue">Al cambiarla, la llave nueva empieza a sellar y la anterior queda solo para comprobar las credenciales ya entregadas, hasta que se retire. Nadie tiene que volver a ingresar.</p>
            </div>

            <div>
              <h3 class="seccion-titulo mb-2">Historial de llaves</h3>
              <div class="tarjeta divide-y divide-linea">
                @for (x of idp.claves(); track x.kid) {
                  <div class="flex flex-wrap items-center gap-3 px-4 py-3">
                    <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-xl" [class]="x.estado === 'activa' ? 'bg-marca-50 text-marca-700' : x.estado === 'publicada' ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-500'"><app-icono n="llave" [tam]="17" /></span>
                    <span class="min-w-0 flex-1">
                      <b class="mono block truncate text-[13px]">{{ x.kid }}</b>
                      <span class="block text-[12px] text-tenue">{{ ESTADO_LLAVE[x.estado].d }} · creada {{ fh(x.creada) }}{{ x.retirada ? ' · retirada ' + fh(x.retirada) : '' }}</span>
                    </span>
                    <span [class]="ESTADO_LLAVE[x.estado].clase">{{ ESTADO_LLAVE[x.estado].t }}</span>
                    @if (x.estado === 'publicada' && puede('claves.rotar')) {
                      <button type="button" class="btn-fantasma btn-sm text-red-700" (click)="ir('retirar-clave', x.kid)">Retirar</button>
                    }
                  </div>
                }
              </div>
            </div>
            <details class="tarjeta">
              <summary class="cursor-pointer px-4 py-3 text-[13px] font-medium">Parte pública de la llave (la leen los aplicativos) · <span class="mono text-tenue">/.well-known/jwks.json</span></summary>
              <pre class="mono max-h-60 overflow-auto border-t border-linea p-4 text-[11.5px]">{{ idp.jwks() | json }}</pre>
            </details>
          </section>
        }
        @case ('cuentas') {
          <section class="animar-aparecer mt-4 space-y-4" aria-label="Conexiones entre sistemas">
            <div class="tarjeta tarjeta-cuerpo">
              <h2 class="seccion-titulo flex items-center gap-2"><app-icono n="servidor" [tam]="18" class="text-marca-600" /> ¿Qué es una conexión entre sistemas?</h2>
              <p class="mt-1 max-w-3xl text-[13.5px] text-tinta-2">Son cuentas para sistemas, no para personas. Sirven cuando un sistema consulta a otro de forma automática, sin que nadie ingrese.</p>
              <ul class="mt-4 grid gap-3 md:grid-cols-3">
                @for (h of HECHOS_CONEXION; track h.t) {
                  <li class="flex gap-3 rounded-xl border border-linea bg-slate-50/60 p-3">
                    <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-marca-700 shadow-sm"><app-icono [n]="h.icono" [tam]="18" /></span>
                    <span class="min-w-0"><b class="block text-[13.5px]">{{ h.t }}</b><span class="block text-[12.5px] leading-snug text-tenue">{{ h.d }}</span></span>
                  </li>
                }
              </ul>
            </div>
            <div class="escalonar grid gap-3 lg:grid-cols-2">
              @for (c of idp.cuentas(); track c.id) {
                @let dias = diasDesde(c.ultimaRotacion);
                <article class="tarjeta tarjeta-cuerpo flex flex-col">
                  <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0"><b class="block truncate text-[15px]">{{ c.nombre }}</b><p class="mono text-[12px] text-tenue">{{ c.id }}</p></div>
                    <span [class]="c.estado === 'activa' ? (vencida(c) ? 'i-aviso' : 'i-ok') : 'i-neutra'">{{ c.estado === 'suspendida' ? 'Suspendida' : vencida(c) ? 'Debe cambiarse' : 'Activa' }}</span>
                  </div>
                  <div class="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 p-2.5" [attr.aria-label]="'SGI-PAE consulta a ' + destino(c)">
                    <span class="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[12.5px] font-semibold shadow-sm"><app-icono n="capas" [tam]="14" class="text-marca-600" /> SGI-PAE</span>
                    <span class="flex min-w-6 flex-1 items-center text-slate-400" aria-hidden="true"><span class="flex-1 border-t border-dashed border-slate-300"></span><app-icono n="flecha-der" [tam]="14" /></span>
                    <span class="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[12.5px] font-semibold shadow-sm"><app-icono n="servidor" [tam]="14" class="shrink-0 text-sky-600" /><span class="truncate">{{ destino(c) }}</span></span>
                  </div>
                  <dl class="mt-3 space-y-2 text-[13px]">
                    <div><dt class="text-[12px] text-tenue">Qué hace</dt><dd class="text-tinta-2">{{ c.uso }}</dd></div>
                    <div>
                      <dt class="text-[12px] text-tenue">Puede</dt>
                      <dd>
                        <ul class="mt-0.5 space-y-0.5">
                          @for (a of c.alcance; track a) {
                            <li class="flex items-center gap-1.5"><app-icono n="check" [tam]="14" class="shrink-0 text-emerald-600" />{{ textoAlcance(a) }}</li>
                          }
                          @if (soloLectura(c)) {
                            <li class="flex items-center gap-1.5 text-tenue"><app-icono n="prohibido" [tam]="14" class="shrink-0 text-slate-400" />No puede crear, cambiar ni borrar datos</li>
                          }
                        </ul>
                      </dd>
                    </div>
                  </dl>
                  <div class="mt-3">
                    <p class="text-[12.5px] text-tinta-2">Secreto versión <b class="num">{{ c.versionSecreto }}</b> · cambiado {{ rel(c.ultimaRotacion) }} · se cambia cada <span class="num">{{ c.rotarDias }}</span> días</p>
                    <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Tiempo desde el último cambio del secreto" [attr.aria-valuenow]="dias" aria-valuemin="0" [attr.aria-valuemax]="c.rotarDias">
                      <div class="h-full rounded-full" [class]="colorBarra(dias, c.rotarDias)" [style.width.%]="pct(dias, c.rotarDias)"></div>
                    </div>
                    <p class="mt-1 text-[12px]" [class]="vencida(c) ? 'font-medium text-amber-800' : 'text-tenue'">
                      {{ vencida(c) ? 'Debe cambiarse: pasó el plazo hace ' + (dias - c.rotarDias) + ' días.' : 'Faltan ' + (c.rotarDias - dias) + ' días para cambiarlo.' }}
                    </p>
                  </div>
                  <div class="mt-auto flex flex-wrap gap-2 pt-4">
                    <button type="button" class="btn btn-sm" (click)="ir('rotar-secreto', c.id)"><app-icono n="refrescar" [tam]="15" /> Rotar secreto</button>
                    <button type="button" class="btn btn-sm" (click)="probar(c.id)" [class.btn-cargando]="probando() === c.id" [disabled]="c.estado !== 'activa'"><app-icono n="play" [tam]="15" /> Probar conexión</button>
                    <button type="button" class="btn-fantasma btn-sm" (click)="ir('alternar-cuenta', c.id)">{{ c.estado === 'activa' ? 'Suspender' : 'Reactivar' }}</button>
                  </div>
                  @if (prueba()?.id === c.id) {
                    <p class="animar-aparecer mt-2 text-[12.5px]" [class]="prueba()!.ok ? 'text-emerald-700' : 'text-red-700'">{{ prueba()!.texto }}</p>
                  }
                </article>
              }
            </div>
          </section>
        }
      }
    }
  `,
})
export class AplicativosPagina implements OnInit {
  protected readonly idp = inject(Idp);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  private readonly seg = inject(SegApi);
  private readonly refs = inject(Refs);
  readonly ver = input<string>();
  protected readonly listo = cargaInicial();
  protected readonly texto = signal('');
  protected readonly filtro = signal<'todos' | 'activo' | 'inactivo'>('todos');
  protected readonly FILTROS = [
    { id: 'todos' as const, t: 'Todos' },
    { id: 'activo' as const, t: 'Activos' },
    { id: 'inactivo' as const, t: 'Inactivos' },
  ];
  protected readonly probando = signal<string | null>(null);
  protected readonly prueba = signal<{ id: string; ok: boolean; texto: string } | null>(null);
  protected readonly ROTAR_LLAVE_DIAS = ROTAR_LLAVE_DIAS;
  protected readonly PASOS_FIRMA = PASOS_FIRMA;
  protected readonly HECHOS_CONEXION = HECHOS_CONEXION;
  protected readonly ESTADO_LLAVE = ESTADO_LLAVE;
  /** Días que lleva sellando la llave activa. */
  protected readonly edadLlave = computed(() => Math.floor((this.reloj.ahoraSig() - this.idp.claveActiva().creada) / DIA));
  protected readonly vista = computed(() => (this.ver() === 'claves' ? 'claves' : this.ver() === 'cuentas' && this.puede('cuentas') ? 'cuentas' : 'apps'));
  // Ordenar los aplicativos arrastrando: el orden se usa en Tus aplicativos y en los selectores.
  protected readonly arr = new Arrastre();
  protected readonly ordenando = signal(false);
  private readonly orden = signal<string[]>([]);
  protected readonly puedeOrdenar = computed(() => this.vig.contexto().permisos.has('aplicativos'));
  protected readonly listaOrden = computed(() => this.orden().map((id) => this.idp.cliente(id)).filter((c): c is ClienteOidc => !!c));
  protected readonly cambioOrden = computed(() => this.orden().join('|') !== this.idp.clientes().map((c) => c.clientId).join('|'));
  protected empezarOrden(): void {
    this.orden.set(this.idp.clientes().map((c) => c.clientId));
    this.ordenando.set(true);
  }
  protected soltarApp(e: DragEvent): void {
    const r = this.arr.soltar(e);
    if (!r) return;
    const l = this.orden();
    this.orden.set(reordenar(l, l.indexOf(r.origen), l.indexOf(r.destino), r.antes));
  }
  protected moverApp(i: number, d: -1 | 1): void {
    this.orden.set(reordenar(this.orden(), i, i + d, d < 0));
  }
  protected guardarOrden(): void {
    try {
      this.seg.ordenarAplicativos(this.orden(), this.vig.actor()!);
      this.ordenando.set(false);
      this.ui.avisar('Se guardó el orden. Así los verá cada persona en Tus aplicativos.', 'ok');
    } catch (e) {
      this.ui.avisar((e as Error).message, 'peligro');
    }
  }
  protected readonly lista = computed(() => {
    const t = this.texto().trim().toLowerCase();
    return this.idp.clientes().filter((c) => (this.filtro() === 'todos' || c.estado === this.filtro()) && (!t || c.nombre.toLowerCase().includes(t) || c.clientId.includes(t)));
  });

  ngOnInit(): void {
    this.ui.fijar('Aplicativos', [MIGA_ADMIN, { t: 'Aplicativos' }]);
  }
  protected datos(app: string): [string, number][] {
    const c = cifras(this.seg.estructura(app));
    return [
      ['Módulos', c.modulos],
      ['Opciones', c.opciones],
      ['Acciones', c.acciones],
      ['Perfiles', this.seg.catalogo().filter((p) => p.app === app).length],
      ['Personas', new Set(this.seg.personasCon(app).map((a) => a.sub)).size],
    ];
  }
  protected tono(c: ClienteOidc): string {
    return TONO_APP[c.color];
  }
  protected ref(id: string): string {
    return this.refs.de('cliente', id);
  }
  protected puede(p: 'claves.rotar' | 'cuentas'): boolean {
    return this.vig.contexto().permisos.has(p);
  }
  protected fh(t: number): string {
    return fechaHora(t);
  }
  protected rel(t: number): string {
    return hace(t, this.reloj.ahoraSig());
  }
  protected vencida(c: CuentaServicio): boolean {
    return this.reloj.ahora() - c.ultimaRotacion > c.rotarDias * DIA;
  }
  protected diasDesde(t: number): number {
    return Math.max(0, Math.floor((this.reloj.ahora() - t) / DIA));
  }
  protected pct(dias: number, plazo: number): number {
    return Math.min(100, Math.max(3, (dias / plazo) * 100));
  }
  protected colorBarra(dias: number, plazo: number): string {
    return dias >= plazo ? 'bg-amber-500' : dias >= plazo * 0.8 ? 'bg-amber-400' : 'bg-marca-600';
  }
  protected destino(c: CuentaServicio): string {
    return DESTINO_CONEXION[c.id] ?? c.nombre;
  }
  protected textoAlcance(a: string): string {
    return TEXTO_ALCANCE[a] ?? a;
  }
  protected soloLectura(c: CuentaServicio): boolean {
    return c.alcance.length > 0 && c.alcance.every((a) => a.endsWith(':leer'));
  }
  protected ir(accion: string, id: string): void {
    void this.router.navigateByUrl(this.acc.url(accion, id));
  }
  protected async probar(id: string): Promise<void> {
    this.probando.set(id);
    await esperar(550);
    const r = await this.idp.credencialServicio(id, this.vig.actor()!);
    this.prueba.set({ id, ok: r.ok, texto: r.ok ? `Conexión correcta: el SSO le entregó un pase de 15 min (client_credentials → 200 · sub = ${id}).` : r.mensaje });
    this.probando.set(null);
  }
}

// =====================================================================
// Pestaña: resumen del aplicativo
// =====================================================================
@Component({
  selector: 'app-pestana-resumen',
  imports: [Icono, LineaTiempo, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (cliente(); as c) {
      <div class="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <section class="tarjeta tarjeta-cuerpo" aria-labelledby="int-t">
          <h2 id="int-t" class="seccion-titulo">Integración OIDC</h2>
          <div class="mt-2 flex flex-wrap gap-1"><span class="i-marca">PKCE S256</span><span class="i-neutra">Cliente público</span><span class="i-neutra">{{ c.tipo === 'spa' ? 'Web (SPA)' : 'Móvil' }}</span></div>
          <dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
            <dt class="text-tenue">client_id</dt><dd class="mono break-all">{{ c.clientId }}</dd>
            <dt class="text-tenue">Inicio</dt><dd class="mono break-all">{{ c.inicio || '—' }}</dd>
            <dt class="text-tenue">Retorno</dt><dd class="mono break-all">{{ c.uris.join(', ') }}</dd>
            <dt class="text-tenue">Al salir</dt><dd class="mono break-all">{{ c.urisSalida.join(', ') || '—' }}</dd>
            <dt class="text-tenue">Responsable</dt><dd>{{ c.responsable || '—' }}</dd>
            <dt class="text-tenue">Registrado</dt><dd>{{ fh(c.creado) }}</dd>
          </dl>
        </section>
        <section class="tarjeta tarjeta-cuerpo" aria-labelledby="num-t">
          <h2 id="num-t" class="seccion-titulo">En números</h2>
          <div class="escalonar mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            @for (d of numeros(); track d.t) {
              <a routerLink="." [queryParams]="{ pestana: d.pestana }" class="rounded-xl border border-linea p-3 hover:border-marca-200 hover:bg-marca-50/40">
                <span class="flex items-center gap-1.5 text-[12px] text-tenue"><app-icono [n]="d.icono" [tam]="14" />{{ d.t }}</span>
                <b class="mt-1 block text-[22px] leading-none num">{{ d.n }}</b>
              </a>
            }
          </div>
        </section>
        <section class="tarjeta tarjeta-cuerpo xl:col-span-2" aria-labelledby="act-t">
          <h2 id="act-t" class="seccion-titulo mb-3">Actividad</h2>
          <app-linea-tiempo [eventos]="eventos()" [max]="6" />
        </section>
      </div>
    }
  `,
})
export class PestanaResumen {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly bitacora = inject(Bitacora);
  readonly app = input.required<string>();
  protected readonly cliente = computed(() => this.idp.cliente(this.app()));
  protected readonly eventos = computed(() => this.bitacora.eventos().filter((e) => e.aplicativo === this.app()));
  protected readonly numeros = computed(() => {
    const c = cifras(this.seg.estructura(this.app()));
    return [
      { t: 'Módulos', n: c.modulos, icono: 'arbol', pestana: 'estructura' },
      { t: 'Opciones', n: c.opciones, icono: 'lista', pestana: 'estructura' },
      { t: 'Acciones', n: c.acciones, icono: 'rayo', pestana: 'estructura' },
      { t: 'Perfiles', n: this.seg.catalogo().filter((p) => p.app === this.app()).length, icono: 'credencial', pestana: 'perfiles' },
      { t: 'Personas', n: new Set(this.seg.personasCon(this.app()).map((a) => a.sub)).size, icono: 'usuarios', pestana: 'personas' },
      { t: 'Asignaciones', n: this.seg.personasCon(this.app()).length, icono: 'escudo-check', pestana: 'personas' },
    ];
  });
  protected fh(t: number): string {
    return fechaHora(t);
  }
}

// =====================================================================
// Pestaña: estructura (árbol + detalle del elemento elegido)
// =====================================================================
type Nivel = 'app' | 'modulo' | 'opcion' | 'accion';
interface Nodo {
  nivel: Nivel;
  ruta: string;
  codigo: string;
  nombre: string;
  estado: EstadoRecurso;
  hijos: number;
  profundidad: number;
  apagado: boolean;
}
const NOMBRE_NIVEL: Record<Nivel, string> = { app: 'Aplicativo', modulo: 'Módulo', opcion: 'Opción', accion: 'Acción' };
const CORTO_NIVEL: Record<Nivel, string> = { app: 'APP', modulo: 'MÓD', opcion: 'OPC', accion: 'ACC' };
const HIJO_NIVEL: Record<Nivel, string> = { app: 'módulo', modulo: 'opción', opcion: 'acción', accion: '' };
const TONO_NIVEL: Record<Nivel, string> = {
  app: 'bg-slate-100 text-slate-700',
  modulo: 'bg-marca-50 text-marca-700',
  opcion: 'bg-acento-50 text-acento-700',
  accion: 'bg-amber-50 text-amber-800',
};

@Component({
  selector: 'app-pestana-estructura',
  imports: [Icono, LineaTiempo, Selector, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <!-- Árbol -->
      <section class="tarjeta overflow-hidden" aria-labelledby="arbol-t">
        <div class="flex flex-wrap items-center gap-2 border-b border-linea px-3 py-2.5">
          <h2 id="arbol-t" class="seccion-titulo mr-auto flex items-center gap-2"><app-icono n="arbol" [tam]="17" class="text-marca-600" /> Estructura</h2>
          <span class="text-[12px] text-tenue num">{{ totales().modulos }} mód · {{ totales().opciones }} opc · {{ totales().acciones }} acc</span>
        </div>
        <div class="flex items-center gap-2 border-b border-linea px-3 py-2">
          <label class="relative min-w-0 flex-1">
            <span class="solo-lector">Buscar en la estructura</span>
            <app-icono n="buscar" [tam]="15" class="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-tenue" />
            <input class="campo min-h-9 py-1 pl-8 text-[13px]" type="search" placeholder="Buscar" [value]="filtro()" (input)="filtro.set($any($event.target).value)" />
          </label>
          <button type="button" class="btn btn-sm min-h-9" (click)="todo(colapsados().size > 0)">{{ colapsados().size ? 'Expandir' : 'Contraer' }}</button>
        </div>
        <p class="border-b border-linea px-3 py-1.5 text-[11.5px] text-tenue">{{ filtro() ? 'Borra la búsqueda para ordenar arrastrando.' : 'Arrastra para cambiar el orden dentro del mismo nivel.' }}</p>
        <ul class="max-h-[62vh] overflow-y-auto p-1.5" role="tree" aria-label="Módulos, opciones y acciones">
          <li role="treeitem" [attr.aria-selected]="sel() === ''">
            <button type="button" class="nodo" [class.sel]="sel() === ''" (click)="elegir('')">
              <span class="chip-nivel" [class]="tono('app')">APP</span>
              <b class="truncate">{{ nombreApp() }}</b>
            </button>
          </li>
          @for (n of nodos(); track n.ruta) {
            <li role="treeitem" [attr.aria-selected]="sel() === n.ruta" [attr.aria-expanded]="n.hijos ? !colapsados().has(n.ruta) : null" class="animar-aparecer">
              <div class="nodo group" [class]="arr.marca(n.ruta)" [class.sel]="sel() === n.ruta" [style.padding-left.px]="6 + n.profundidad * 18" [attr.draggable]="!filtro()" (dragstart)="arr.inicio($event, n.ruta)" (dragover)="arr.sobre($event, n.ruta, hermanos(n.ruta))" (drop)="soltar($event)" (dragend)="arr.fin()">
                @if (n.hijos) {
                  <button type="button" class="flecha" (click)="alternar(n.ruta)" [attr.aria-label]="(colapsados().has(n.ruta) ? 'Expandir ' : 'Contraer ') + n.nombre"><app-icono n="chevron-der" [tam]="14" class="transition-transform duration-300" [class.rotate-90]="!colapsados().has(n.ruta) || !!filtro()" /></button>
                } @else {
                  <span class="w-6 shrink-0"></span>
                }
                <button type="button" class="flex min-w-0 flex-1 items-center gap-2 py-0.5 text-left" (click)="elegir(n.ruta)">
                  <span class="chip-nivel" [class]="tono(n.nivel)">{{ corto(n.nivel) }}</span>
                  <span class="mono shrink-0 text-tenue">{{ n.codigo }}</span>
                  <span class="truncate" [class.text-tenue]="n.apagado" [class.line-through]="n.estado === 'inactivo'">{{ n.nombre }}</span>
                </button>
                @if (n.hijos) {
                  <span class="text-[11.5px] text-tenue num">{{ n.hijos }}</span>
                }
                @if (!filtro()) {
                  <app-icono n="agarre" [tam]="15" class="agarre shrink-0 text-tenue opacity-0 transition-opacity group-hover:opacity-100" title="Arrastra para cambiar el orden" />
                }
              </div>
            </li>
          } @empty {
            <li class="px-3 py-6 text-center text-tenue">{{ filtro() ? 'Sin coincidencias.' : 'Aún no hay módulos.' }}</li>
          }
        </ul>
      </section>

      <!-- Detalle del elemento elegido -->
      <section #detalle class="tarjeta" aria-labelledby="det-t">
<div class="lg:sticky lg:top-20">
        @if (info(); as i) {
          <div class="flex items-center gap-2 border-b border-linea px-4 py-3">
            <span class="chip-nivel" [class]="tono(i.nivel)">{{ corto(i.nivel) }}</span>
            <h2 id="det-t" class="seccion-titulo min-w-0 flex-1 truncate">{{ nombreNivel(i.nivel) }}: {{ i.nombre }}</h2>
            @if (i.nivel !== 'app') {
              <span [class]="i.estado === 'activo' && !i.apagado ? 'i-ok' : 'i-neutra'">{{ i.estado === 'inactivo' ? 'Inactivo' : i.apagado ? 'Inactivo por su nivel superior' : 'Activo' }}</span>
            }
          </div>
          @switch (modo()) {
            @case ('ver') {
              <div class="animar-aparecer p-4">
                <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[13.5px]">
                  @if (i.nivel !== 'app') {
                    <dt class="text-tenue">Código</dt><dd class="mono">{{ i.codigo }}</dd>
                    <dt class="text-tenue">Ruta</dt><dd class="mono">{{ sel() }}</dd>
                  }
                  <dt class="text-tenue">Ruta jerárquica</dt><dd>{{ i.camino }}</dd>
                  @if (i.resumen) {
                    <dt class="text-tenue">Contiene</dt><dd>{{ i.resumen }}</dd>
                  }
                  <dt class="text-tenue">Perfiles</dt>
                  <dd class="flex flex-wrap gap-1">
                    @for (p of i.perfiles; track p) {
                      <span class="i-marca">{{ p }}</span>
                    } @empty {
                      <span class="text-tenue">Ninguno</span>
                    }
                  </dd>
                </dl>

                @if (borrando()) {
                  <div class="animar-aparecer mt-4 rounded-xl border border-red-200 bg-red-50 p-3" role="group" aria-labelledby="borrar-t">
                    <p id="borrar-t" class="font-semibold text-red-800">¿Eliminar {{ nombreNivel(i.nivel).toLowerCase() }} {{ i.nombre }}?</p>
                    <p class="mt-0.5 text-[13px] text-red-800">{{ i.resumen ? 'Se elimina con todo lo que contiene. ' : '' }}{{ i.perfiles.length ? 'Lo usan ' + i.perfiles.length + (i.perfiles.length === 1 ? ' perfil.' : ' perfiles.') : '' }}</p>
                    <div class="mt-3 flex gap-2">
                      <button type="button" class="btn btn-sm" (click)="borrando.set(false)">Cancelar</button>
                      <button type="button" class="btn-peligro btn-sm" (click)="eliminar()"><app-icono n="papelera" [tam]="15" /> Sí, eliminar</button>
                    </div>
                  </div>
                } @else {
                  <div class="mt-4 flex flex-wrap gap-2">
                    @if (i.nivel !== 'app') {
                      <button type="button" class="btn btn-sm" (click)="editar()"><app-icono n="ajustes" [tam]="15" /> Editar</button>
                      @if (posicion(); as p) {
                        @if (p.total > 1) {
                          <span class="inline-flex overflow-hidden rounded-lg border border-linea" role="group" aria-label="Cambiar el orden">
                            <button type="button" class="inline-flex items-center gap-1 px-2.5 text-[13px] hover:bg-slate-50 disabled:opacity-40" [disabled]="p.i === 0" (click)="moverUno(-1)" aria-label="Subir"><app-icono n="flecha-arriba" [tam]="14" /> Subir</button>
                            <button type="button" class="inline-flex items-center gap-1 border-l border-linea px-2.5 text-[13px] hover:bg-slate-50 disabled:opacity-40" [disabled]="p.i === p.total - 1" (click)="moverUno(1)" aria-label="Bajar"><app-icono n="flecha-abajo" [tam]="14" /> Bajar</button>
                          </span>
                        }
                      }
                      <button type="button" class="btn btn-sm" (click)="alternarEstado()"><app-icono [n]="i.estado === 'activo' ? 'pausa' : 'play'" [tam]="15" /> {{ i.estado === 'activo' ? 'Desactivar' : 'Activar' }}</button>
                      <button type="button" class="btn-peligro-suave btn-sm" (click)="borrando.set(true)"><app-icono n="papelera" [tam]="15" /> Eliminar</button>
                    }
                    @if (i.nivel !== 'accion') {
                      <button type="button" class="btn-primario btn-sm" (click)="agregar()"><app-icono n="mas" [tam]="15" /> Agregar {{ hijo(i.nivel) }}</button>
                    }
                  </div>
                }

                @if (i.nivel !== 'accion') {
                  <h3 class="mt-5 mb-2 text-[13.5px] font-semibold">{{ hijosTitulo(i.nivel) }} ({{ i.hijos.length }})</h3>
                  @if (i.hijos.length) {
                    <div class="overflow-hidden rounded-xl border border-linea">
                      <table class="w-full text-left text-[13px]">
                        <thead class="bg-slate-50 text-[12px] text-tenue"><tr><th class="px-3 py-2 font-semibold">Código</th><th class="px-3 py-2 font-semibold">Denominación</th><th class="px-3 py-2 font-semibold">Estado</th></tr></thead>
                        <tbody>
                          @for (h of i.hijos; track h.ruta) {
                            <tr class="border-t border-linea">
                              <td class="mono px-3 py-2">{{ h.codigo }}</td>
                              <td class="px-3 py-2"><button type="button" class="enlace text-left" (click)="elegir(h.ruta)">{{ h.nombre }}</button></td>
                              <td class="px-3 py-2"><span [class]="h.estado === 'activo' ? 'i-ok' : 'i-neutra'">{{ h.estado === 'activo' ? 'Activo' : 'Inactivo' }}</span></td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  } @else {
                    <button type="button" class="flex w-full flex-col items-center gap-1 rounded-xl border border-dashed border-linea py-5 text-tenue hover:border-marca-300 hover:text-marca-700" (click)="agregar()"><app-icono n="mas" [tam]="20" /> Agregar {{ hijo(i.nivel) }}</button>
                  }
                }

                <h3 class="mt-5 mb-2 text-[13.5px] font-semibold">Historial</h3>
                <app-linea-tiempo [eventos]="historial()" [max]="4" />
              </div>
            }
            @default {
              <form class="animar-aparecer space-y-4 p-4" (ngSubmit)="aplicar()" novalidate>
                <p class="text-[13px] text-tinta-2">{{ modo() === 'editar' ? 'Editar' : 'Agregar ' + hijo(i.nivel) + ' en' }} <b>{{ i.nombre }}</b></p>
                @if (modo() === 'agregar' && i.nivel === 'opcion') {
                  <div>
                    <label class="etiqueta requerido" for="f-acc">Acciones</label>
                    <app-selector idCampo="f-acc" [multiple]="true" crear="acción" placeholder="Busca o escribe una acción" [opciones]="opcionesAccion()" [(valores)]="fAcciones" [invalido]="intento() && !!errAcciones()" descrito="f-acc-e" />
                    @if (intento() && errAcciones()) {
                      <p id="f-acc-e" class="error-campo">{{ errAcciones() }}</p>
                    }
                  </div>
                } @else {
                  <div class="grid gap-4 sm:grid-cols-[minmax(0,1fr)_150px]">
                    <div>
                      <label class="etiqueta requerido" for="f-nom">Nombre</label>
                      @if (modo() === 'agregar') {
                        <app-selector idCampo="f-nom" [opciones]="sugerencias()" [crear]="hijo(i.nivel)" placeholder="Busca o escribe un nombre" [valor]="fSugerida()" (valorChange)="elegirSugerencia($event)" [invalido]="intento() && !!errNombre()" descrito="f-nom-e" />
                      } @else {
                        <input #nombre id="f-nom" class="campo" maxlength="60" autocomplete="off" [value]="fNombre()" (input)="fNombre.set($any($event.target).value)" [attr.aria-invalid]="intento() && !!errNombre()" aria-describedby="f-nom-e" />
                      }
                      @if (intento() && errNombre()) {
                        <p id="f-nom-e" class="error-campo">{{ errNombre() }}</p>
                      }
                    </div>
                    <div>
                      <label class="etiqueta requerido" for="f-cod">Código</label>
                      <input id="f-cod" class="campo mono uppercase" maxlength="8" autocomplete="off" [value]="fCodigo()" (input)="codigo($event)" [disabled]="modo() === 'editar'" [attr.aria-invalid]="intento() && !!errCodigo()" aria-describedby="f-cod-e" />
                      @if (intento() && errCodigo()) {
                        <p id="f-cod-e" class="error-campo">{{ errCodigo() }}</p>
                      }
                    </div>
                  </div>
                }
                <div class="flex justify-end gap-2 border-t border-linea pt-4">
                  <button type="button" class="btn" (click)="cancelar()">Cancelar</button>
                  <button type="submit" class="btn-primario"><app-icono n="check" [tam]="16" /> {{ modo() === 'editar' ? 'Aplicar' : 'Agregar' }}</button>
                </div>
              </form>
            }
          }
        }
      </div>
</section>
    </div>

    @if (cambios().length) {
      <div class="barra-guardar animar-aparecer" role="region" aria-label="Cambios sin guardar">
        <span class="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800 num text-[13px] font-semibold">{{ cambios().length }}</span>
        <span class="min-w-0 flex-1 truncate text-[13.5px]"><b>{{ cambios().length === 1 ? 'Cambio sin guardar' : 'Cambios sin guardar' }}</b><span class="hidden text-tenue sm:inline"> · {{ cambios()[cambios().length - 1] }}</span></span>
        @if (descartando()) {
          <button type="button" class="btn btn-sm" (click)="descartando.set(false)">No</button>
          <button type="button" class="btn-peligro btn-sm" (click)="descartar()">Sí, descartar</button>
        } @else {
          <button type="button" class="btn-fantasma btn-sm" (click)="descartando.set(true)">Descartar</button>
          <button type="button" class="btn-primario btn-sm" (click)="revisar()">Revisar y guardar</button>
        }
      </div>
    }
  `,
})
export class PestanaEstructura {
  private readonly ed = inject(EdicionAplicativo);
  private readonly seg = inject(SegApi);
  private readonly idp = inject(Idp);
  private readonly bitacora = inject(Bitacora);
  private readonly borradores = inject(Borradores);
  private readonly acc = inject(Acciones);
  private readonly router = inject(Router);
  readonly app = input.required<string>();
  private readonly detalle = viewChild<ElementRef<HTMLElement>>('detalle');
  private readonly host = inject(ElementRef<HTMLElement>);

  protected readonly filtro = signal('');
  protected readonly colapsados = signal<Set<string>>(new Set());
  protected readonly sel = signal('');
  protected readonly modo = signal<'ver' | 'editar' | 'agregar'>('ver');
  protected readonly borrando = signal(false);
  protected readonly descartando = signal(false);
  protected readonly fCodigo = signal('');
  protected readonly fNombre = signal('');
  protected readonly fAcciones = signal<string[]>([]);
  protected readonly fSugerida = signal('');
  protected readonly intento = signal(false);

  protected readonly mods = computed(() => this.ed.estructura(this.app()));
  protected readonly cambios = computed(() => this.ed.cambios(this.app()));
  protected readonly arr = new Arrastre();
  /** Lugar del elemento elegido entre sus hermanos (para subir y bajar). */
  protected readonly posicion = computed(() => {
    const r = this.sel();
    if (!r) return null;
    const l = this.hermanosDe(this.mods(), r);
    const i = l.findIndex((x) => x.codigo === r.split('/').pop());
    return i < 0 ? null : { i, total: l.length };
  });
  protected readonly totales = computed(() => cifras(this.mods()));
  protected readonly nombreApp = computed(() => this.idp.cliente(this.app())?.nombre ?? this.app());

  protected readonly nodos = computed<Nodo[]>(() => {
    const f = this.filtro().trim().toLowerCase();
    const ok = (x: { codigo: string; nombre: string }) => !f || x.codigo.toLowerCase().includes(f) || x.nombre.toLowerCase().includes(f);
    const col = this.colapsados();
    const out: Nodo[] = [];
    for (const m of this.mods()) {
      const mOk = ok(m);
      const ops = m.opciones
        .map((o) => {
          const oOk = mOk || ok(o);
          return { o, oOk, acs: o.acciones.filter((a) => oOk || ok(a)) };
        })
        .filter((x) => x.oOk || x.acs.length);
      if (!mOk && !ops.length) continue;
      const mApagado = m.estado === 'inactivo';
      out.push({ nivel: 'modulo', ruta: m.codigo, codigo: m.codigo, nombre: m.nombre, estado: m.estado, hijos: m.opciones.length, profundidad: 0, apagado: mApagado });
      if (col.has(m.codigo) && !f) continue;
      for (const { o, acs } of ops) {
        const ro = `${m.codigo}/${o.codigo}`;
        const oApagado = mApagado || o.estado === 'inactivo';
        out.push({ nivel: 'opcion', ruta: ro, codigo: o.codigo, nombre: o.nombre, estado: o.estado, hijos: o.acciones.length, profundidad: 1, apagado: oApagado });
        if (col.has(ro) && !f) continue;
        for (const a of acs) out.push({ nivel: 'accion', ruta: `${ro}/${a.codigo}`, codigo: a.codigo, nombre: a.nombre, estado: a.estado, hijos: 0, profundidad: 2, apagado: oApagado || a.estado === 'inactivo' });
      }
    }
    return out;
  });

  protected readonly info = computed(() => {
    const r = this.sel();
    const mods = this.mods();
    const [m, o, a] = r ? r.split('/') : [];
    const mod = m ? mods.find((x) => x.codigo === m) : undefined;
    const op = o ? mod?.opciones.find((x) => x.codigo === o) : undefined;
    const ac = a ? op?.acciones.find((x) => x.codigo === a) : undefined;
    const nivel: Nivel = ac ? 'accion' : op ? 'opcion' : mod ? 'modulo' : 'app';
    const item = ac ?? op ?? mod;
    const base = nivel === 'app' ? '' : r;
    const hijos =
      nivel === 'app'
        ? mods.map((x) => ({ ruta: x.codigo, codigo: x.codigo, nombre: x.nombre, estado: x.estado }))
        : nivel === 'modulo'
          ? mod!.opciones.map((x) => ({ ruta: `${m}/${x.codigo}`, codigo: x.codigo, nombre: x.nombre, estado: x.estado }))
          : nivel === 'opcion'
            ? op!.acciones.map((x) => ({ ruta: `${m}/${o}/${x.codigo}`, codigo: x.codigo, nombre: x.nombre, estado: x.estado }))
            : [];
    const rutas = rutasDe(mods).filter((x) => !base || x === base || x.startsWith(base + '/'));
    const resumen = nivel === 'app' ? `${mods.length} módulos · ${rutas.length} acciones` : nivel === 'modulo' ? `${mod!.opciones.length} opciones · ${rutas.length} acciones` : nivel === 'opcion' ? `${rutas.length} acciones` : '';
    const perfiles = this.seg
      .catalogo()
      .filter((p) => p.app === this.app() && (p.permisos ?? []).some((x) => !base || x === base || x.startsWith(base + '/')))
      .map((p) => p.nombre);
    return {
      nivel,
      nombre: item?.nombre ?? this.nombreApp(),
      codigo: item?.codigo ?? '',
      estado: (item?.estado ?? 'activo') as EstadoRecurso,
      apagado: (nivel === 'opcion' || nivel === 'accion') && (mod?.estado === 'inactivo' || (nivel === 'accion' && op?.estado === 'inactivo')),
      camino: [this.nombreApp(), mod?.nombre, op?.nombre, ac?.nombre].filter(Boolean).join(' › '),
      hijos,
      resumen,
      perfiles,
    };
  });

  protected readonly historial = computed(() => {
    const i = this.info();
    return this.bitacora.eventos().filter((e) => e.aplicativo === this.app() && e.tipo === 'estructura' && (i.nivel === 'app' || e.detalle.includes(i.nombre)));
  });

  /** Nombres ya usados en otros aplicativos, para reutilizarlos al agregar un módulo u opción. */
  protected readonly sugerencias = computed<OpcionSelector[]>(() => {
    const i = this.info();
    const ya = new Set(i.hijos.map((h) => h.nombre.toLowerCase()));
    const vistos = new Set<string>();
    const out: OpcionSelector[] = [];
    for (const c of this.idp.clientes()) {
      const mods = c.clientId === this.app() ? this.mods() : this.seg.estructura(c.clientId);
      const items = i.nivel === 'app' ? mods.map((m) => ({ codigo: m.codigo, nombre: m.nombre })) : mods.flatMap((m) => m.opciones.map((o) => ({ codigo: o.codigo, nombre: o.nombre })));
      for (const x of items) {
        const k = x.nombre.toLowerCase();
        if (ya.has(k) || vistos.has(k)) continue;
        vistos.add(k);
        out.push({ valor: `${x.codigo}|${x.nombre}`, etiqueta: x.nombre, detalle: `${x.codigo} · ${c.nombre}`, grupo: c.clientId === this.app() ? 'En este aplicativo' : 'En otros aplicativos' });
      }
    }
    return out;
  });

  /** Acciones que se pueden agregar a la opción elegida: las comunes y las usadas en otros lugares. */
  protected readonly opcionesAccion = computed<OpcionSelector[]>(() => {
    const ya = new Set(this.info().hijos.map((h) => h.codigo));
    const comunes = Object.entries(ACCIONES_BASE)
      .filter(([c]) => !ya.has(c))
      .map(([codigo, nombre]) => ({ valor: codigo, etiqueta: nombre, detalle: codigo, grupo: 'Comunes' }));
    const otras = new Map<string, string>();
    for (const c of this.idp.clientes())
      for (const m of c.clientId === this.app() ? this.mods() : this.seg.estructura(c.clientId))
        for (const o of m.opciones) for (const a of o.acciones) if (!ACCIONES_BASE[a.codigo] && !ya.has(a.codigo)) otras.set(a.codigo, a.nombre);
    return [...comunes, ...[...otras].map(([codigo, nombre]) => ({ valor: codigo, etiqueta: nombre, detalle: codigo, grupo: 'Usadas en otros lugares' }))];
  });

  protected readonly errCodigo = computed(() => {
    const c = this.fCodigo();
    if (!c) return 'Escribe el código.';
    if (!/^[A-Z0-9]{2,8}$/.test(c)) return 'De 2 a 8 letras o números, sin espacios.';
    if (this.modo() === 'agregar' && this.info().hijos.some((h) => h.codigo === c)) return `Ya existe ${c} en este nivel.`;
    return '';
  });
  protected readonly errNombre = computed(() => {
    const n = this.fNombre().trim();
    if (!n) return this.modo() === 'agregar' ? 'Elige o escribe un nombre.' : 'Escribe el nombre.';
    if (n.length < 3) return 'Mínimo 3 caracteres.';
    if (this.modo() === 'agregar' && this.info().hijos.some((h) => h.nombre.toLowerCase() === n.toLowerCase())) return 'Ya existe con ese nombre en este nivel.';
    return '';
  });
  protected readonly errAcciones = computed(() => (this.fAcciones().length ? '' : 'Elige o crea al menos una acción.'));

  protected tono(n: Nivel): string {
    return TONO_NIVEL[n];
  }
  protected corto(n: Nivel): string {
    return CORTO_NIVEL[n];
  }
  protected nombreNivel(n: Nivel): string {
    return NOMBRE_NIVEL[n];
  }
  protected hijo(n: Nivel): string {
    return HIJO_NIVEL[n];
  }
  protected hijosTitulo(n: Nivel): string {
    return n === 'app' ? 'Módulos' : n === 'modulo' ? 'Opciones' : 'Acciones';
  }

  /** Solo se ordena dentro del mismo nivel y del mismo padre. */
  protected hermanos(ruta: string): boolean {
    const o = this.arr.origen();
    if (!o) return false;
    const padre = (r: string) => r.split('/').slice(0, -1).join('/');
    return o.split('/').length === ruta.split('/').length && padre(o) === padre(ruta);
  }
  private hermanosDe(mods: ModuloApp[], ruta: string): { codigo: string; nombre: string }[] {
    const [m, o] = ruta.split('/');
    const n = ruta.split('/').length;
    if (n === 1) return mods;
    const mod = mods.find((x) => x.codigo === m);
    if (n === 2) return mod?.opciones ?? [];
    return mod?.opciones.find((x) => x.codigo === o)?.acciones ?? [];
  }
  protected soltar(e: DragEvent): void {
    const r = this.arr.soltar(e);
    if (r) this.moverA(r.origen, r.destino, r.antes);
  }
  protected moverUno(d: -1 | 1): void {
    const r = this.sel();
    const l = this.hermanosDe(this.mods(), r);
    const i = l.findIndex((x) => x.codigo === r.split('/').pop());
    const j = i + d;
    if (i < 0 || j < 0 || j >= l.length) return;
    this.moverA(r, [...r.split('/').slice(0, -1), l[j].codigo].join('/'), d < 0);
  }
  private moverA(origen: string, destino: string, antes: boolean): void {
    const actual = this.hermanosDe(this.mods(), origen);
    const i = actual.findIndex((x) => x.codigo === origen.split('/').pop());
    const j = actual.findIndex((x) => x.codigo === destino.split('/').pop());
    if (i < 0 || j < 0) return;
    const nueva = reordenar(actual, i, j, antes);
    if (nueva.every((x, k) => x === actual[k])) return;
    const n = origen.split('/').length;
    const nivel: Nivel = n === 1 ? 'modulo' : n === 2 ? 'opcion' : 'accion';
    this.ed.modificar(this.app(), `movió ${NOMBRE_NIVEL[nivel].toLowerCase()} ${actual[i].nombre} ${antes ? 'antes de' : 'después de'} ${actual[j].nombre}`, (mods) => {
      const l = this.hermanosDe(mods, origen) as unknown[];
      const r = reordenar(l, i, j, antes);
      l.splice(0, l.length, ...r);
    });
    this.sel.set(origen);
  }

  protected elegir(ruta: string): void {
    this.sel.set(ruta);
    this.modo.set('ver');
    this.borrando.set(false);
    if (window.innerWidth < 1024) setTimeout(() => this.detalle()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
  }
  protected alternar(ruta: string): void {
    this.colapsados.update((s) => {
      const n = new Set(s);
      if (n.has(ruta)) n.delete(ruta);
      else n.add(ruta);
      return n;
    });
  }
  protected todo(expandir: boolean): void {
    this.colapsados.set(expandir ? new Set() : new Set(this.mods().flatMap((m) => [m.codigo, ...m.opciones.map((o) => `${m.codigo}/${o.codigo}`)])));
  }

  private abrirFormulario(modo: 'editar' | 'agregar'): void {
    this.modo.set(modo);
    this.intento.set(false);
    this.fAcciones.set([]);
    this.fSugerida.set('');
    const i = this.info();
    this.fCodigo.set(modo === 'editar' ? i.codigo : '');
    this.fNombre.set(modo === 'editar' ? i.nombre : '');
    setTimeout(() => (this.host.nativeElement.querySelector('#f-nom, #f-acc') as HTMLInputElement | null)?.focus(), 80);
  }
  protected editar(): void {
    this.abrirFormulario('editar');
  }
  protected agregar(): void {
    this.abrirFormulario('agregar');
  }
  protected cancelar(): void {
    this.modo.set('ver');
  }
  protected codigo(e: Event): void {
    const el = e.target as HTMLInputElement;
    const v = el.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    el.value = v;
    this.fCodigo.set(v);
  }
  /** Código sugerido a partir del nombre, sin chocar con los que ya existen en el nivel. */
  private sugerirCodigo(nombre: string, usados: Set<string>): string {
    const palabras = nombre
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9 ]/g, '')
      .split(' ')
      .filter((p) => p.length > 2);
    let base = (palabras.length > 1 ? palabras.map((p) => p[0]).join('') : (palabras[0] ?? 'NUEVO')).slice(0, palabras.length > 1 ? 4 : 3);
    if (base.length < 2) base = (base + 'X').slice(0, 2);
    let c = base;
    for (let n = 2; usados.has(c); n++) c = `${base.slice(0, 6)}${n}`;
    return c;
  }
  /** Elegir un nombre existente copia su código; uno creado ahora recibe un código sugerido. */
  protected elegirSugerencia(v: string): void {
    this.fSugerida.set(v);
    const usados = new Set(this.info().hijos.map((h) => h.codigo));
    if (!v) {
      this.fNombre.set('');
      this.fCodigo.set('');
      return;
    }
    const [codigo, nombre] = v.includes('|') ? v.split('|') : ['', v];
    this.fNombre.set(nombre);
    this.fCodigo.set(codigo && !usados.has(codigo) ? codigo : this.sugerirCodigo(nombre, usados));
  }

  protected aplicar(): void {
    this.intento.set(true);
    const i = this.info();
    const app = this.app();
    const [m, o, a] = this.sel().split('/');
    if (this.modo() === 'agregar' && i.nivel === 'opcion') {
      if (this.errAcciones()) return;
      const conocidas = new Map(this.opcionesAccion().map((x) => [x.valor, x.etiqueta]));
      const usados = new Set(i.hijos.map((h) => h.codigo));
      const nuevas = this.fAcciones().map((v) => {
        const codigo = conocidas.has(v) ? v : this.sugerirCodigo(v, usados);
        usados.add(codigo);
        return { codigo, nombre: conocidas.get(v) ?? v };
      });
      this.ed.modificar(app, `agregó ${nuevas.length === 1 ? 'la acción' : 'las acciones'} ${nuevas.map((x) => `${x.nombre}`).join(', ')} en ${i.nombre}`, (mods) => {
        const op = mods.find((x) => x.codigo === m)!.opciones.find((x) => x.codigo === o)!;
        for (const x of nuevas) op.acciones.push({ ...x, estado: 'activo' });
      });
      this.modo.set('ver');
      return;
    }
    if (this.errCodigo() || this.errNombre()) return;
    const nombre = this.fNombre().trim();
    if (this.modo() === 'editar') {
      if (nombre !== i.nombre)
        this.ed.modificar(app, `renombró ${NOMBRE_NIVEL[i.nivel].toLowerCase()} ${i.nombre} a ${nombre}`, (mods) => {
          const x = this.buscar(mods, m, o, a);
          if (x) x.nombre = nombre;
        });
      this.modo.set('ver');
      return;
    }
    const codigo = this.fCodigo();
    if (i.nivel === 'app') {
      this.ed.modificar(app, `agregó el módulo ${nombre} (${codigo})`, (mods) => mods.push({ codigo, nombre, estado: 'activo', opciones: [] }));
      this.sel.set(codigo);
    } else if (i.nivel === 'modulo') {
      this.ed.modificar(app, `agregó la opción ${nombre} en ${i.nombre}`, (mods) => mods.find((x) => x.codigo === m)!.opciones.push({ codigo, nombre, estado: 'activo', acciones: [] }));
      this.sel.set(`${m}/${codigo}`);
    }
    this.colapsados.update((s) => {
      const n = new Set(s);
      n.delete(m ?? '');
      return n;
    });
    this.modo.set('ver');
  }

  private buscar(mods: ModuloApp[], m?: string, o?: string, a?: string): { nombre: string; estado: EstadoRecurso } | undefined {
    const mod = mods.find((x) => x.codigo === m);
    if (!o) return mod;
    const op = mod?.opciones.find((x) => x.codigo === o);
    if (!a) return op;
    return op?.acciones.find((x) => x.codigo === a);
  }

  protected alternarEstado(): void {
    const i = this.info();
    const [m, o, a] = this.sel().split('/');
    const nuevo: EstadoRecurso = i.estado === 'activo' ? 'inactivo' : 'activo';
    this.ed.modificar(this.app(), `${nuevo === 'activo' ? 'activó' : 'desactivó'} ${NOMBRE_NIVEL[i.nivel].toLowerCase()} ${i.nombre}`, (mods) => {
      const x = this.buscar(mods, m, o, a);
      if (x) x.estado = nuevo;
    });
  }

  protected eliminar(): void {
    const i = this.info();
    const partes = this.sel().split('/');
    const [m, o, a] = partes;
    this.ed.modificar(this.app(), `eliminó ${NOMBRE_NIVEL[i.nivel].toLowerCase()} ${i.nombre}`, (mods) => {
      if (a) {
        const op = mods.find((x) => x.codigo === m)!.opciones.find((x) => x.codigo === o)!;
        op.acciones = op.acciones.filter((x) => x.codigo !== a);
      } else if (o) {
        const mod = mods.find((x) => x.codigo === m)!;
        mod.opciones = mod.opciones.filter((x) => x.codigo !== o);
      } else mods.splice(mods.findIndex((x) => x.codigo === m), 1);
    });
    this.borrando.set(false);
    this.sel.set(partes.slice(0, -1).join('/'));
  }

  protected descartar(): void {
    this.ed.descartarEstructura(this.app());
    this.descartando.set(false);
    this.sel.set('');
    this.modo.set('ver');
  }

  protected revisar(): void {
    const id = this.borradores.guardar('estructura', { app: this.app(), modulos: this.mods(), cambios: this.cambios() });
    void this.router.navigateByUrl(this.acc.url('guardar-estructura', id));
  }
}

// =====================================================================
// Pestaña: perfiles y permisos (matriz)
// =====================================================================
interface Falta {
  t: string;
  id: string;
}

@Component({
  selector: 'app-pestana-perfiles',
  imports: [Icono, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .paso-n { display: inline-flex; width: 24px; height: 24px; flex-shrink: 0; align-items: center; justify-content: center; border-radius: 9999px; background: #f1f5f9; color: var(--color-tinta-2); font-size: 12px; font-weight: 600; box-shadow: inset 0 0 0 1px var(--color-linea); transition: background-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease; }
    .paso-n.listo { background: var(--color-marca-600); color: #fff; box-shadow: inset 0 0 0 1px var(--color-marca-600); }
    .inicio-op { display: flex; height: 100%; width: 100%; flex-direction: column; align-items: flex-start; gap: 4px; border: 1px solid var(--color-linea); border-radius: 12px; background: #fff; padding: 12px; text-align: left; transition: border-color 0.2s ease, background-color 0.2s ease; }
    button.inicio-op:hover { border-color: var(--color-marca-300); background: color-mix(in srgb, var(--color-marca-50) 60%, white); }
    .col-accion { border-radius: 6px; padding: 2px 6px; text-decoration: underline dotted #cbd5e1; text-underline-offset: 4px; transition: color 0.2s ease, background-color 0.2s ease; }
    .col-accion:hover { background: #fff; color: var(--color-marca-700); text-decoration-color: var(--color-marca-400); }
    /* Opaco: la primera columna queda fija al desplazar a los lados. */
    .celda-marcada { background: color-mix(in srgb, var(--color-marca-50) 45%, white); }
  `,
  template: `
    <div class="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
      <!-- Lista de perfiles -->
      <section class="tarjeta overflow-clip" aria-labelledby="perf-t">
        <div class="lg:sticky lg:top-20">
          <div class="flex items-center justify-between gap-2 border-b border-linea px-3 py-2.5">
            <h2 id="perf-t" class="seccion-titulo">Perfiles <span class="text-tenue num">({{ perfiles().length }})</span></h2>
            <button type="button" class="btn-primario btn-sm" [disabled]="seleccion() === 'nuevo'" (click)="pedir('nuevo')"><app-icono n="mas" [tam]="15" /> Nuevo</button>
          </div>
          <ul class="escalonar max-h-[60vh] space-y-1 overflow-y-auto p-1.5">
            @if (seleccion() === 'nuevo') {
              <li>
                <div class="flex items-center gap-2.5 rounded-xl bg-marca-50 px-2.5 py-2 ring-1 ring-marca-200">
                  <span class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-marca-700"><app-icono n="mas" [tam]="16" /></span>
                  <span class="min-w-0 flex-1 leading-tight"><b class="block truncate text-[13px]">{{ borrador()?.nombre?.trim() || 'Sin nombre' }}</b><small class="text-[11.5px] text-amber-700">Creando · sin guardar</small></span>
                </div>
              </li>
            }
            @for (p of perfiles(); track p.id) {
              <li>
                <button type="button" class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-slate-50" [class.bg-marca-50]="seleccion() === p.id" [class.ring-1]="seleccion() === p.id" [class.ring-marca-200]="seleccion() === p.id" (click)="pedir(p.id)">
                  <span class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg" [class]="p.privilegiado ? 'bg-acento-50 text-acento-700' : 'bg-slate-100 text-tinta-2'"><app-icono n="credencial" [tam]="16" /></span>
                  <span class="min-w-0 flex-1 leading-tight"><b class="block truncate text-[13px]">{{ p.nombre }}</b><small class="text-[11.5px] text-tenue num">{{ (p.permisos ?? []).length }} permisos · {{ personas(p.id) }} {{ personas(p.id) === 1 ? 'persona' : 'personas' }}</small></span>
                  @if (seleccion() === p.id && sucio()) {
                    <span class="size-2 shrink-0 rounded-full bg-amber-500" title="Sin guardar"></span>
                  }
                </button>
              </li>
            }
          </ul>
        </div>
      </section>

      <!-- Editor -->
      @if (borrador(); as b) {
        <section class="tarjeta animar-aparecer min-w-0" aria-labelledby="ed-t">
          @if (pendiente()) {
            <div class="animar-aparecer flex flex-wrap items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-[13px] text-amber-900" role="alert">
              <app-icono n="alerta" [tam]="16" /><span class="flex-1">Tienes cambios sin guardar en {{ b.nombre || 'el perfil nuevo' }}.</span>
              <button type="button" class="btn btn-sm" (click)="pendiente.set(null)">Seguir editando</button>
              <button type="button" class="btn-peligro-suave btn-sm" (click)="descartarYCambiar()">Descartar</button>
            </div>
          }
          <div class="flex flex-wrap items-start gap-3 border-b border-linea px-4 py-3">
            <div class="min-w-0 flex-1">
              <h2 id="ed-t" class="seccion-titulo">{{ b.id ? 'Perfil: ' + nombreOriginal() : 'Nuevo perfil' }}</h2>
              @if (b.id) {
                <p class="mt-0.5 text-[12.5px] text-tenue">
                  @if (personas(b.id); as n) {
                    {{ n }} {{ n === 1 ? 'persona lo tiene' : 'personas lo tienen' }}. Lo que cambies les llega al guardar.
                  } @else {
                    Nadie lo tiene todavía.
                  }
                </p>
                @let rel = relacion(b.id);
                @if (rel.automatico.length || rel.prohibidos.length) {
                  <p class="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[12px]">
                    @if (rel.automatico.length) {
                      <span class="inline-flex items-center gap-1 text-tinta-2"><app-icono n="usuarios" [tam]="13" /> Llega solo a: {{ rel.automatico.join('; ') }}</span>
                    }
                    @if (rel.prohibidos.length) {
                      <span class="inline-flex items-center gap-1 text-red-700"><app-icono n="prohibido" [tam]="13" /> Nadie puede tenerlo junto con: {{ rel.prohibidos.join(', ') }}</span>
                    }
                  </p>
                }
              } @else {
                <p class="mt-0.5 text-[12.5px] text-tenue">Un perfil junta lo que alguien puede hacer en este aplicativo. Después se lo das a las personas.</p>
              }
            </div>
            @if (b.id && !sucio() && puedeDar()) {
              <a routerLink="/admin/accesos/dar" [queryParams]="{ app: app(), perfil: refPerfil(b.id), origen: origenes.aqui() }" class="btn btn-sm"><app-icono n="llave" [tam]="14" /> Dar este perfil</a>
            }
          </div>

          <div class="space-y-6 p-4">
            @if (mostrarInicio()) {
              <div class="animar-aparecer">
                <p class="etiqueta mb-2">Empieza más rápido</p>
                <div class="grid gap-2 sm:grid-cols-3">
                  <div class="inicio-op">
                    <span class="flex items-center gap-1.5 text-[13px] font-semibold"><app-icono n="copiar" [tam]="15" /> Copiar un perfil</span>
                    <small class="text-[12px] text-tenue">Parte de uno parecido y cambia lo que haga falta.</small>
                    @if (perfiles().length) {
                      <div class="mt-1.5 w-full">
                        <app-selector idCampo="p-copiar" etiqueta="Perfil a copiar" placeholder="Busca un perfil" [compacto]="true" [opciones]="opcionesCopiar()" [valor]="''" (valorChange)="copiar($event)" />
                      </div>
                    } @else {
                      <small class="mt-1 text-[12px] text-tenue">Aún no hay perfiles para copiar.</small>
                    }
                  </div>
                  <button type="button" class="inicio-op" (click)="empezarConsulta()">
                    <span class="flex items-center gap-1.5 text-[13px] font-semibold"><app-icono n="ojo" [tam]="15" /> Solo consultar</span>
                    <small class="text-[12px] text-tenue">Marca Consultar en todas las opciones. Útil para quien solo revisa.</small>
                  </button>
                  <button type="button" class="inicio-op" (click)="empezado.set(true)">
                    <span class="flex items-center gap-1.5 text-[13px] font-semibold"><app-icono n="lista" [tam]="15" /> En blanco</span>
                    <small class="text-[12px] text-tenue">Marca tú cada permiso, uno por uno.</small>
                  </button>
                </div>
              </div>
            } @else if (!b.id && copiadoDe()) {
              <div class="animar-aparecer flex flex-wrap items-center gap-2 rounded-xl bg-marca-50 px-3 py-2 text-[13px] text-marca-800 ring-1 ring-marca-200">
                <app-icono n="copiar" [tam]="15" /><span class="flex-1">Copiaste los permisos de <b>{{ copiadoDe() }}</b>. Cambia lo que haga falta.</span>
                <button type="button" class="btn btn-sm" (click)="empezarDeNuevo()">Empezar de nuevo</button>
              </div>
            }

            <!-- 1. Nombre -->
            <section aria-labelledby="s1-t">
              <div class="mb-2.5 flex items-center gap-2.5">
                <span class="paso-n" [class.listo]="!errNombre()">
                  @if (!errNombre()) {
                    <app-icono n="check" [tam]="13" />
                  } @else {
                    1
                  }
                </span>
                <h3 id="s1-t" class="text-[14px] font-semibold">Cómo se llama</h3>
              </div>
              <div class="grid gap-4 pl-[34px] md:grid-cols-2">
                <div>
                  <label class="etiqueta requerido" for="p-nom">Nombre</label>
                  <input id="p-nom" class="campo" maxlength="60" autocomplete="off" placeholder="Ejemplo: Revisor de entregas" [value]="b.nombre" (input)="cambiar({ nombre: $any($event.target).value })" [attr.aria-invalid]="!!errNombreVivo()" aria-describedby="p-nom-e" />
                  @if (errNombreVivo()) {
                    <p id="p-nom-e" class="error-campo">{{ errNombreVivo() }}</p>
                  }
                </div>
                <div>
                  <label class="etiqueta" for="p-des">Descripción <span class="font-normal text-tenue">(opcional)</span></label>
                  <input id="p-des" class="campo" maxlength="120" autocomplete="off" placeholder="Para qué sirve, en pocas palabras" [value]="b.descripcion" (input)="cambiar({ descripcion: $any($event.target).value })" />
                </div>
              </div>
            </section>

            <!-- 2. Quién -->
            <section aria-labelledby="s2-t" id="p-tipos" tabindex="-1" class="outline-none">
              <div class="mb-1 flex items-center gap-2.5">
                <span class="paso-n" [class.listo]="b.tipos.length > 0">
                  @if (b.tipos.length) {
                    <app-icono n="check" [tam]="13" />
                  } @else {
                    2
                  }
                </span>
                <h3 id="s2-t" class="text-[14px] font-semibold">Quién puede recibirlo</h3>
              </div>
              <p class="mb-2.5 pl-[34px] text-[12.5px] text-tenue">Solo se podrá dar a personas de los tipos que marques.</p>
              <div class="flex flex-wrap gap-1.5 pl-[34px]" role="group" aria-labelledby="s2-t">
                @for (t of TIPOS; track t.id) {
                  <button type="button" class="chip-filtro" [class.activo]="b.tipos.includes(t.id)" [attr.aria-pressed]="b.tipos.includes(t.id)" (click)="tipo(t.id)">
                    @if (b.tipos.includes(t.id)) {
                      <span class="inline-flex size-4 items-center justify-center rounded-full bg-marca-600 text-white"><app-icono n="check" [tam]="11" /></span>
                    } @else {
                      <span class="size-4 rounded-full border border-slate-300 bg-white" aria-hidden="true"></span>
                    }
                    {{ t.nombre }}
                  </button>
                }
              </div>
            </section>

            <!-- 3. Qué podrá hacer -->
            <section aria-labelledby="s3-t" id="p-permisos" tabindex="-1" class="outline-none">
              <div class="mb-1 flex flex-wrap items-center gap-2.5">
                <span class="paso-n" [class.listo]="b.permisos.length > 0">
                  @if (b.permisos.length) {
                    <app-icono n="check" [tam]="13" />
                  } @else {
                    3
                  }
                </span>
                <h3 id="s3-t" class="text-[14px] font-semibold">Qué podrá hacer</h3>
                <span class="i-marca num">{{ b.permisos.length }} de {{ todas().length }}</span>
                <span class="ml-auto flex flex-wrap items-center gap-1.5">
                  <span class="text-[12px] text-tenue">Marcar:</span>
                  <button type="button" class="btn btn-sm" (click)="soloConsulta()"><app-icono n="ojo" [tam]="14" /> Solo consultar</button>
                  <button type="button" class="btn btn-sm" (click)="fijarTodas(true)">Todo</button>
                  <button type="button" class="btn btn-sm" [disabled]="!b.permisos.length" (click)="fijarTodas(false)">Quitar todo</button>
                </span>
              </div>
              <p class="mb-2.5 pl-[34px] text-[12.5px] text-tenue">Marca las acciones de cada opción. Toca el nombre de una columna para marcarla en todas las opciones. Un punto quiere decir que esa opción no tiene esa acción.</p>
              <div class="overflow-x-auto rounded-xl border border-linea">
                <table class="w-full min-w-[620px] border-separate border-spacing-0 text-[13px]">
                  <thead>
                    <tr class="bg-slate-50 text-[12px] text-tenue">
                      <th class="sticky left-0 z-10 border-b border-linea bg-slate-50 px-3 py-2 text-left font-semibold">Módulo y opción</th>
                      <th class="border-b border-r border-linea px-2 py-2 text-center font-semibold">Toda la fila</th>
                      @for (c of columnas(); track c) {
                        <th class="border-b border-linea px-1 py-2 text-center font-semibold">
                          <button type="button" class="col-accion" [title]="'Marcar o quitar ' + nombreAccion(c) + ' en todas las opciones'" (click)="alternarRutas(rutasColumna(c))">{{ nombreAccion(c) }}</button>
                        </th>
                      }
                    </tr>
                  </thead>
                  <tbody>
                    @for (m of mods(); track m.codigo) {
                      <tr>
                        <td class="sticky left-0 z-10 border-b border-linea bg-marca-50 px-3 py-1.5 font-semibold text-marca-800">
                          <span class="mono mr-1 text-[11.5px] text-marca-700">{{ m.codigo }}</span>{{ m.nombre }}
                          <span class="ml-1.5 text-[11.5px] font-normal text-marca-700/80 num">{{ cuenta(rutasModulo(m)) }} de {{ rutasModulo(m).length }}</span>
                          @if (m.estado === 'inactivo') {
                            <span class="i-neutra ml-1">Inactivo</span>
                          }
                        </td>
                        <td class="border-b border-r border-linea bg-marca-50 text-center"><input type="checkbox" [checked]="todasEn(rutasModulo(m))" [indeterminate]="algunasEn(rutasModulo(m))" (change)="alternarRutas(rutasModulo(m))" [attr.aria-label]="'Todo el módulo ' + m.nombre" /></td>
                        <td class="border-b border-linea bg-marca-50" [attr.colspan]="columnas().length"></td>
                      </tr>
                      @for (o of m.opciones; track o.codigo) {
                        @let marcadas = cuenta(rutasOpcion(m.codigo, o));
                        <tr class="group" [class.opacity-60]="o.estado === 'inactivo' || m.estado === 'inactivo'">
                          <td class="sticky left-0 z-10 border-b border-linea py-2 pr-3 pl-6 transition-colors" [class]="marcadas ? 'celda-marcada font-medium text-tinta' : 'bg-white text-tinta-2 group-hover:bg-slate-50'">{{ o.nombre }}</td>
                          <td class="border-b border-r border-linea text-center transition-colors" [class]="marcadas ? 'celda-marcada' : 'group-hover:bg-slate-50'"><input type="checkbox" [checked]="todasEn(rutasOpcion(m.codigo, o))" [indeterminate]="algunasEn(rutasOpcion(m.codigo, o))" (change)="alternarRutas(rutasOpcion(m.codigo, o))" [attr.aria-label]="'Todas las acciones de ' + o.nombre" /></td>
                          @for (c of columnas(); track c) {
                            <td class="border-b border-linea text-center transition-colors" [class]="marcadas ? 'celda-marcada' : 'group-hover:bg-slate-50'">
                              @if (tiene(o.acciones, c)) {
                                <input type="checkbox" [checked]="b.permisos.includes(m.codigo + '/' + o.codigo + '/' + c)" (change)="alternarRutas([m.codigo + '/' + o.codigo + '/' + c])" [attr.aria-label]="nombreAccion(c) + ' en ' + o.nombre" />
                              } @else {
                                <span class="text-slate-300" aria-hidden="true">·</span>
                              }
                            </td>
                          }
                        </tr>
                      }
                    } @empty {
                      <tr><td class="px-3 py-6 text-center text-tenue" [attr.colspan]="columnas().length + 2">Este aplicativo aún no tiene estructura.</td></tr>
                    }
                  </tbody>
                </table>
              </div>
            </section>

            <!-- Resumen y guardar: siempre a la vista -->
            <div class="sticky bottom-0 z-20 -mx-4 -mb-4 flex flex-wrap items-center gap-3 rounded-b-xl border-t border-linea bg-white/95 px-4 py-3 backdrop-blur">
              <div class="min-w-0 flex-1 text-[13px]" aria-live="polite">
                @if (faltan().length) {
                  <span class="text-tenue">Para guardar falta:</span>
                  @for (f of faltan(); track f.id) {
                    <button type="button" class="ml-1.5 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[12.5px] text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100" (click)="irA(f.id)">{{ f.t }}</button>
                  }
                } @else {
                  <span class="inline-flex items-start gap-1.5 text-tinta-2"><app-icono n="check" [tam]="15" class="mt-0.5 shrink-0 text-marca-600" /><span>{{ resumen() }}</span></span>
                }
              </div>
              @if (b.id ? sucio() : tocado()) {
                <button type="button" class="btn" (click)="descartar()">{{ b.id ? 'Descartar' : 'Cancelar' }}</button>
              }
              <button type="button" class="btn-primario" [disabled]="!sucio() || faltan().length > 0" (click)="revisar()"><app-icono n="check" [tam]="16" /> {{ b.id ? 'Revisar y guardar' : 'Revisar y crear' }}</button>
            </div>
          </div>
        </section>
      } @else {
        <section class="tarjeta tarjeta-cuerpo flex flex-col items-center gap-2 py-10 text-tenue">
          <app-icono n="credencial" [tam]="28" />
          <p class="text-[13px]">Un perfil junta lo que alguien puede hacer en este aplicativo.</p>
          <button type="button" class="btn-primario btn-sm mt-1" (click)="pedir('nuevo')"><app-icono n="mas" [tam]="15" /> Crear el primer perfil</button>
        </section>
      }
    </div>
  `,
})
export class PestanaPerfiles implements OnInit {
  private readonly seg = inject(SegApi);
  protected readonly origenes = inject(Origenes);
  private readonly ed = inject(EdicionAplicativo);
  private readonly refs = inject(Refs);
  private readonly borradores = inject(Borradores);
  private readonly acc = inject(Acciones);
  private readonly router = inject(Router);
  private readonly vig = inject(Vigilante);
  private readonly idp = inject(Idp);
  readonly app = input.required<string>();
  readonly perfilRef = input<string>();
  protected readonly TIPOS = TIPOS_USUARIO;
  protected readonly seleccion = signal<string | null>(null);
  protected readonly pendiente = signal<string | null>(null);
  /** El perfil nuevo ya eligió cómo empezar (o lo dejó en blanco). */
  protected readonly empezado = signal(false);
  protected readonly copiadoDe = signal('');

  protected readonly perfiles = computed(() => this.seg.catalogo().filter((p) => p.app === this.app()));
  protected readonly mods = computed(() => this.seg.estructura(this.app()));
  protected readonly todas = computed(() => rutasDe(this.mods()));
  protected readonly columnas = computed(() => {
    const usadas = new Set(this.mods().flatMap((m) => m.opciones.flatMap((o) => o.acciones.map((a) => a.codigo))));
    const orden = Object.keys(ACCIONES_BASE);
    return [...usadas].sort((a, b) => (orden.indexOf(a) + 1 || 99) - (orden.indexOf(b) + 1 || 99));
  });
  private readonly original = computed<BorradorPerfil | null>(() => {
    const s = this.seleccion();
    if (s === 'nuevo') return { app: this.app(), nombre: '', descripcion: '', tipos: [], permisos: [] };
    const p = this.perfiles().find((x) => x.id === s);
    return p ? { id: p.id, app: p.app, nombre: p.nombre, descripcion: p.descripcion, tipos: [...p.tipos], permisos: [...(p.permisos ?? [])] } : null;
  });
  protected readonly borrador = computed(() => {
    const d = this.ed.perfil(this.app());
    const o = this.original();
    if (d && o && (d.id ?? 'nuevo') === (o.id ?? 'nuevo')) return d;
    return o;
  });
  protected readonly nombreOriginal = computed(() => this.perfiles().find((p) => p.id === this.seleccion())?.nombre ?? '');
  protected readonly sucio = computed(() => {
    const b = this.borrador();
    const o = this.original();
    if (!b || !o) return false;
    if (!b.id) return true;
    const igual = (x: string[], y: string[]) => x.length === y.length && x.every((v) => y.includes(v));
    return b.nombre !== o.nombre || b.descripcion !== o.descripcion || !igual(b.tipos, o.tipos) || !igual(b.permisos, o.permisos);
  });
  /** El perfil nuevo ya tiene algo escrito o marcado. */
  protected readonly tocado = computed(() => {
    const b = this.borrador();
    return !!b && (!!b.nombre.trim() || !!b.descripcion.trim() || b.tipos.length > 0 || b.permisos.length > 0);
  });
  /** Las tarjetas para empezar solo salen en un perfil nuevo que aún no tiene permisos ni tipos. */
  protected readonly mostrarInicio = computed(() => {
    const b = this.borrador();
    return !!b && !b.id && !this.empezado() && !b.tipos.length && !b.permisos.length;
  });
  private readonly duplicado = computed(() => {
    const b = this.borrador();
    const n = b?.nombre.trim().toLowerCase() ?? '';
    return !!n && this.perfiles().some((p) => p.id !== b?.id && p.nombre.toLowerCase() === n);
  });
  protected readonly errNombre = computed(() => {
    const n = this.borrador()?.nombre.trim() ?? '';
    if (!n) return 'Escribe el nombre del perfil.';
    if (n.length < 3) return 'Mínimo 3 caracteres.';
    if (this.duplicado()) return 'Ya hay un perfil con ese nombre.';
    return '';
  });
  /** Mientras escribe solo se avisa lo que no se arregla escribiendo más: el nombre repetido. */
  protected readonly errNombreVivo = computed(() => (this.duplicado() ? 'Ya hay un perfil con ese nombre en este aplicativo.' : ''));
  protected readonly faltan = computed<Falta[]>(() => {
    const b = this.borrador();
    if (!b) return [];
    const n = b.nombre.trim();
    return [
      ...(this.errNombre() ? [{ t: !n ? 'Nombre' : n.length < 3 ? 'Nombre más largo' : 'Otro nombre', id: 'p-nom' }] : []),
      ...(!b.tipos.length ? [{ t: 'Quién puede recibirlo', id: 'p-tipos' }] : []),
      ...(!b.permisos.length ? [{ t: 'Al menos un permiso', id: 'p-permisos' }] : []),
    ];
  });
  /** En palabras simples: qué podrá hacer y para quién. */
  protected readonly resumen = computed(() => {
    const b = this.borrador();
    if (!b) return '';
    const partes = this.columnas()
      .map((c) => ({ c, n: b.permisos.filter((r) => r.endsWith('/' + c)).length }))
      .filter((x) => x.n > 0)
      .map((x, k) => `${this.nombreAccion(x.c).toLowerCase()} en ${x.n}${k === 0 ? (x.n === 1 ? ' opción' : ' opciones') : ''}`);
    const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : (partes[0] ?? '');
    const tipos = b.tipos.map((t) => TIPOS_USUARIO.find((x) => x.id === t)?.nombre ?? t).join(', ');
    return `Podrá ${lista}. Para: ${tipos}.`;
  });
  protected readonly opcionesCopiar = computed<OpcionSelector[]>(() =>
    this.perfiles().map((p) => ({ valor: p.id, etiqueta: p.nombre, detalle: `${(p.permisos ?? []).length} permisos · ${p.tipos.map((t) => TIPOS_USUARIO.find((x) => x.id === t)?.nombre ?? t).join(', ')}` })),
  );
  protected readonly puedeDar = computed(() => this.vig.contexto().permisos.has('accesos.asignar'));

  ngOnInit(): void {
    const d = this.ed.perfil(this.app());
    const porRef = this.refs.resolver('perfil', this.perfilRef());
    if (d) this.seleccion.set(d.id ?? 'nuevo');
    else if (porRef && this.perfiles().some((p) => p.id === porRef)) this.seleccion.set(porRef);
    else this.seleccion.set(this.perfiles()[0]?.id ?? null);
  }

  protected personas(id: string): number {
    return new Set(this.seg.estado().asignaciones.filter((a) => a.perfil === id).map((a) => a.sub)).size;
  }
  protected refPerfil(id: string): string {
    return this.refs.de('perfil', id);
  }
  /** Lo que antes había que buscar en otra pantalla: a quién le llega solo y con qué perfiles no se junta. */
  protected relacion(id: string): { automatico: string[]; prohibidos: string[] } {
    const automatico = this.seg
      .reglas()
      .filter((r) => r.estado === 'vigente' && r.perfil === id)
      .map((r) => (r.cargos?.length ? `quien sea ${r.cargos.join(', ')}` : `${r.unidades.join(', ') || 'todas las unidades'}`));
    const prohibidos = this.seg
      .restriccionesVigentes()
      .filter((r) => r.perfiles.includes(id))
      .map((r) => {
        const otro = r.perfiles.find((x) => x !== id)!;
        const p = this.seg.perfil(otro);
        return p ? (p.app === this.app() ? p.nombre : `${p.nombre} (${this.idp.cliente(p.app)?.nombre ?? 'Consola'})`) : otro;
      });
    return { automatico, prohibidos };
  }
  protected nombreAccion(c: string): string {
    return ACCIONES_BASE[c] ?? this.mods().flatMap((m) => m.opciones.flatMap((o) => o.acciones)).find((a) => a.codigo === c)?.nombre ?? c;
  }
  protected tiene(acciones: { codigo: string }[], c: string): boolean {
    return acciones.some((a) => a.codigo === c);
  }
  protected rutasModulo(m: ModuloApp): string[] {
    return m.opciones.flatMap((o) => this.rutasOpcion(m.codigo, o));
  }
  protected rutasOpcion(m: string, o: { codigo: string; acciones: { codigo: string }[] }): string[] {
    return o.acciones.map((a) => `${m}/${o.codigo}/${a.codigo}`);
  }
  protected rutasColumna(c: string): string[] {
    return this.todas().filter((r) => r.endsWith('/' + c));
  }
  protected cuenta(rs: string[]): number {
    const p = this.borrador()?.permisos ?? [];
    return rs.filter((r) => p.includes(r)).length;
  }
  protected todasEn(rs: string[]): boolean {
    return rs.length > 0 && this.cuenta(rs) === rs.length;
  }
  protected algunasEn(rs: string[]): boolean {
    const n = this.cuenta(rs);
    return n > 0 && n < rs.length;
  }

  protected cambiar(c: Partial<BorradorPerfil>): void {
    const b = this.borrador();
    if (b) this.ed.fijarPerfil(this.app(), { ...b, ...c });
  }
  protected tipo(t: TipoUsuarioId): void {
    const b = this.borrador();
    if (b) this.cambiar({ tipos: b.tipos.includes(t) ? b.tipos.filter((x) => x !== t) : [...b.tipos, t] });
  }
  protected alternarRutas(rs: string[]): void {
    const b = this.borrador();
    if (!b) return;
    const todas = rs.every((r) => b.permisos.includes(r));
    this.cambiar({ permisos: todas ? b.permisos.filter((r) => !rs.includes(r)) : [...new Set([...b.permisos, ...rs])] });
  }
  protected fijarTodas(si: boolean): void {
    this.cambiar({ permisos: si ? [...this.todas()] : [] });
  }
  protected soloConsulta(): void {
    this.cambiar({ permisos: this.todas().filter((r) => r.endsWith('/CON')) });
  }

  /** Copia tipos y permisos de otro perfil del mismo aplicativo; el nombre lo pone quien crea. */
  protected copiar(id: string): void {
    const p = this.perfiles().find((x) => x.id === id);
    if (!p) return;
    const validas = new Set(this.todas());
    this.copiadoDe.set(p.nombre);
    this.empezado.set(true);
    this.cambiar({ tipos: [...p.tipos], permisos: (p.permisos ?? []).filter((r) => validas.has(r)) });
  }
  protected empezarConsulta(): void {
    this.empezado.set(true);
    this.soloConsulta();
  }
  protected empezarDeNuevo(): void {
    this.copiadoDe.set('');
    this.empezado.set(false);
    this.cambiar({ tipos: [], permisos: [] });
  }
  protected irA(id: string): void {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.focus({ preventScroll: true });
  }

  /** Cambiar de perfil con cambios sin guardar pide confirmar en la misma pantalla. */
  protected pedir(id: string): void {
    if (id === this.seleccion()) return;
    if (this.sucio() && this.ed.perfil(this.app())) {
      this.pendiente.set(id);
      return;
    }
    this.ir(id);
  }
  private ir(id: string): void {
    this.ed.fijarPerfil(this.app(), null);
    this.pendiente.set(null);
    this.empezado.set(false);
    this.copiadoDe.set('');
    this.seleccion.set(id);
  }
  protected descartarYCambiar(): void {
    const p = this.pendiente();
    if (p) this.ir(p);
  }
  protected descartar(): void {
    this.ed.fijarPerfil(this.app(), null);
    this.empezado.set(false);
    this.copiadoDe.set('');
    if (this.seleccion() === 'nuevo') this.seleccion.set(this.perfiles()[0]?.id ?? null);
  }
  protected revisar(): void {
    const b = this.borrador();
    if (!b || this.faltan().length) return;
    const id = this.borradores.guardar('perfil', { ...b, nombre: b.nombre.trim(), descripcion: b.descripcion.trim() || `Perfil de ${b.nombre.trim().toLowerCase()}.` });
    void this.router.navigateByUrl(this.acc.url('guardar-perfil', id));
  }
}

// =====================================================================
// Pestaña: personas con acceso
// =====================================================================
/** Una fila por persona, con todos sus perfiles en este aplicativo. */
interface FilaPersona {
  sub: string;
  persona: string;
  usuario: string;
  accesos: { perfil: string; ambito: string }[];
  ambitos: string[];
  desde: number;
}

@Component({
  selector: 'app-pestana-personas',
  imports: [Tabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="mb-3 text-[13px] text-tinta-2 num">{{ resumen() }}</p>
    <app-tabla [filas]="filas()" [columnas]="columnas" [idFila]="idFila" buscador="Buscar persona, perfil o ámbito" ordenInicial="desde" [descendente]="true" vacio="Nadie tiene acceso a este aplicativo todavía." (abrir)="abrir($event)" />
  `,
})
export class PestanaPersonas {
  private readonly seg = inject(SegApi);
  private readonly idp = inject(Idp);
  private readonly refs = inject(Refs);
  private readonly router = inject(Router);
  readonly app = input.required<string>();
  protected readonly idFila = (f: FilaPersona) => f.sub;
  protected readonly filas = computed<FilaPersona[]>(() => {
    const porPersona = new Map<string, FilaPersona>();
    for (const a of this.seg.personasCon(this.app())) {
      const i = this.idp.identidad(a.sub);
      const f = porPersona.get(a.sub) ?? { sub: a.sub, persona: i?.nombre ?? a.sub, usuario: i?.usuario ?? '', accesos: [], ambitos: [], desde: a.desde };
      f.accesos.push({ perfil: this.seg.perfil(a.perfil)?.nombre ?? a.perfil, ambito: a.ambito });
      if (!f.ambitos.includes(a.ambito)) f.ambitos.push(a.ambito);
      f.desde = Math.min(f.desde, a.desde);
      porPersona.set(a.sub, f);
    }
    for (const f of porPersona.values()) f.accesos.sort((x, y) => x.perfil.localeCompare(y.perfil, 'es') || x.ambito.localeCompare(y.ambito, 'es'));
    return [...porPersona.values()];
  });
  protected readonly resumen = computed(() => {
    const p = this.filas().length;
    const a = this.filas().reduce((n, f) => n + f.accesos.length, 0);
    return p ? `${p === 1 ? '1 persona' : `${p} personas`} con ${a === 1 ? '1 acceso' : `${a} accesos`} en total. Toca una persona para ver su ficha.` : '';
  });
  /** El ámbito va en cada perfil solo si la persona tiene más de uno; si no, basta la columna Ámbito. */
  private readonly texto = (f: FilaPersona) => f.accesos.map((a) => (f.ambitos.length > 1 ? `${a.perfil} (${a.ambito})` : a.perfil)).join(', ');
  protected readonly columnas: Columna<FilaPersona>[] = [
    { id: 'persona', titulo: 'Persona', valor: (f) => f.persona, sub: (f) => f.usuario },
    { id: 'perfiles', titulo: 'Perfiles', valor: this.texto, etiquetas: (f) => f.accesos.map((a) => ({ t: a.perfil, sub: f.ambitos.length > 1 ? a.ambito : undefined })), orden: (f) => f.accesos.length, movil: true },
    { id: 'ambito', titulo: 'Ámbito', valor: (f) => (f.ambitos.length > 1 ? `${f.ambitos.length} ámbitos` : f.ambitos[0]), orden: (f) => f.ambitos.join(', ') },
    { id: 'desde', titulo: 'Desde', valor: (f) => fecha(f.desde), orden: (f) => f.desde, movil: true },
  ];
  private readonly origenes = inject(Origenes);
  /** La ficha de la persona recuerda de qué aplicativo vienes, para volver con un toque. */
  protected abrir(f: FilaPersona): void {
    this.origenes.verPersona(f.sub);
  }
}

// =====================================================================
// Pestaña: probar un permiso (evaluador de autorización)
// =====================================================================
@Component({
  selector: 'app-pestana-probar',
  imports: [Icono, FormsModule, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid gap-4 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
      <form class="tarjeta tarjeta-cuerpo space-y-4" (ngSubmit)="evaluar()" novalidate aria-labelledby="eva-t">
        <h2 id="eva-t" class="seccion-titulo flex items-center gap-2"><app-icono n="escudo-check" [tam]="17" class="text-marca-600" /> Probar un permiso</h2>
        <div>
          <label class="etiqueta requerido" for="ev-p">Persona</label>
          <app-selector idCampo="ev-p" placeholder="Busca por nombre o usuario" [opciones]="personas()" [valor]="persona()" (valorChange)="persona.set($event); resultado.set(null)" [invalido]="intento() && !persona()" />
          @if (intento() && !persona()) {
            <p class="error-campo">Elige una persona.</p>
          }
        </div>
        <div>
          <label class="etiqueta requerido" for="ev-a">Acción</label>
          <app-selector idCampo="ev-a" placeholder="Busca una acción" [opciones]="acciones()" [valor]="ruta()" (valorChange)="ruta.set($event); resultado.set(null)" [invalido]="intento() && !ruta()" />
          @if (intento() && !ruta()) {
            <p class="error-campo">Elige una acción.</p>
          }
        </div>
        <button type="submit" class="btn-primario w-full" [class.btn-cargando]="evaluando()"><app-icono n="play" [tam]="16" /> Evaluar</button>
      </form>

      <section class="tarjeta tarjeta-cuerpo min-h-56" aria-live="polite" aria-label="Resultado">
        @if (resultado(); as r) {
          <div class="animar-aparecer">
            <div class="flex items-center gap-3">
              <span class="inline-flex size-12 items-center justify-center rounded-2xl" [class]="r.permitido ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'"><app-icono [n]="r.permitido ? 'check' : 'prohibido'" [tam]="26" /></span>
              <div><p class="text-[20px] leading-tight font-semibold" [class]="r.permitido ? 'text-emerald-800' : 'text-red-800'">{{ r.permitido ? 'Permitido' : 'Denegado' }}</p><p class="text-[13px] text-tinta-2">{{ texto() }}</p></div>
            </div>
            <ol class="escalonar mt-4 space-y-2 text-[13.5px]">
              @for (p of r.pasos; track p.n) {
                <li class="flex gap-2.5 rounded-xl border border-linea p-2.5"><span class="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full" [class]="p.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'"><app-icono [n]="p.ok ? 'check' : 'x'" [tam]="12" /></span>{{ p.texto }}</li>
              }
            </ol>
          </div>
        } @else {
          <div class="flex h-full min-h-48 flex-col items-center justify-center gap-2 text-tenue">
            <app-icono n="escudo" [tam]="30" />
            <p>El resultado aparece aquí.</p>
          </div>
        }
      </section>
    </div>
  `,
})
export class PestanaProbar {
  private readonly seg = inject(SegApi);
  private readonly idp = inject(Idp);
  private readonly vig = inject(Vigilante);
  readonly app = input.required<string>();
  protected readonly persona = signal('');
  protected readonly ruta = signal('');
  protected readonly intento = signal(false);
  protected readonly evaluando = signal(false);
  protected readonly resultado = signal<Evaluacion | null>(null);
  protected readonly mods = computed(() => this.seg.estructura(this.app()));
  private readonly subsConAcceso = computed(() => new Set(this.seg.personasCon(this.app()).map((a) => a.sub)));
  protected readonly personas = computed<OpcionSelector[]>(() =>
    [...this.idp.identidades()]
      .sort((a, b) => Number(this.subsConAcceso().has(b.sub)) - Number(this.subsConAcceso().has(a.sub)))
      .map((i) => ({ valor: i.sub, etiqueta: i.nombre, detalle: `${i.usuario} · ${i.unidad}`, grupo: this.subsConAcceso().has(i.sub) ? 'Con perfiles aquí' : 'Sin perfiles aquí' })),
  );
  protected readonly acciones = computed<OpcionSelector[]>(() =>
    this.mods().flatMap((m) => m.opciones.flatMap((o) => o.acciones.map((a) => ({ valor: `${m.codigo}/${o.codigo}/${a.codigo}`, etiqueta: `${o.nombre} › ${a.nombre}`, detalle: `${m.codigo}/${o.codigo}/${a.codigo}`, grupo: m.nombre })))),
  );
  protected readonly texto = computed(() => `${this.idp.identidad(this.persona())?.nombre ?? ''} · ${this.seg.recurso(this.app(), this.ruta()).texto}`);

  protected async evaluar(): Promise<void> {
    this.intento.set(true);
    if (!this.persona() || !this.ruta()) return;
    this.evaluando.set(true);
    this.resultado.set(null);
    await esperar(600);
    this.resultado.set(this.seg.evaluar(this.persona(), this.app(), this.ruta(), this.vig.actor()!));
    this.evaluando.set(false);
  }
}

// =====================================================================
// Detalle de un aplicativo con pestañas
// =====================================================================
const PESTANAS = [
  { id: 'resumen', t: 'Resumen', icono: 'apps' },
  { id: 'estructura', t: 'Estructura', icono: 'arbol' },
  { id: 'perfiles', t: 'Perfiles y permisos', icono: 'rejilla' },
  { id: 'personas', t: 'Personas', icono: 'usuarios' },
  { id: 'probar', t: 'Probar permiso', icono: 'escudo-check' },
];

@Component({
  selector: 'app-aplicativo-detalle',
  imports: [Encabezado, Icono, RouterLink, Esqueleto, PestanaResumen, PestanaEstructura, PestanaPerfiles, PestanaPersonas, PestanaProbar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (cliente(); as c) {
      <app-encabezado [titulo]="c.nombre">
        @if (c.ejecutable) {
          <a [routerLink]="['/app', c.clientId]" class="btn"><app-icono n="externo" [tam]="16" /> Abrir</a>
        }
        <button type="button" class="btn" (click)="alternar(c.clientId)"><app-icono [n]="c.estado === 'activo' ? 'pausa' : 'play'" [tam]="16" /> {{ c.estado === 'activo' ? 'Desactivar' : 'Activar' }}</button>
        <a [routerLink]="['/admin/aplicativos', ref(), 'editar']" class="btn"><app-icono n="ajustes" [tam]="16" /> Editar</a>
        @if (c.estado === 'activo') {
          <a routerLink="/admin/accesos/dar" [queryParams]="{ app: c.clientId, origen: origenes.aqui() }" class="btn-primario"><app-icono n="llave" [tam]="16" /> Dar acceso</a>
        }
      </app-encabezado>
      <div class="mt-1.5 flex flex-wrap items-center gap-2">
        <span class="inline-flex size-6 items-center justify-center rounded-md" [class]="tono(c)"><app-icono [n]="c.tipo === 'movil' ? 'movil' : 'capas'" [tam]="14" /></span>
        <span class="mono text-tenue">{{ c.clientId }}</span>
        <span [class]="c.estado === 'activo' ? 'i-ok' : 'i-neutra'">{{ c.estado === 'activo' ? 'Activo' : 'Inactivo' }}</span>
      </div>

      <nav class="pestanas mt-3" aria-label="Secciones del aplicativo">
        @for (t of PESTANAS; track t.id) {
          <a routerLink="." [queryParams]="{ pestana: t.id === 'resumen' ? null : t.id }" class="pestana" [class.activa]="actual() === t.id" [attr.aria-current]="actual() === t.id ? 'page' : null"><app-icono [n]="t.icono" [tam]="16" /> {{ t.t }}</a>
        }
      </nav>

      @if (!listo()) {
        <app-esqueleto class="mt-4" [tipo]="actual() === 'resumen' ? 'tarjetas' : 'tabla'" [cantidad]="actual() === 'resumen' ? 2 : 6" />
      } @else {
        <div class="mt-4">
          @switch (actual()) {
            @case ('estructura') {
              <app-pestana-estructura [app]="c.clientId" />
            }
            @case ('perfiles') {
              <app-pestana-perfiles [app]="c.clientId" [perfilRef]="perfil()" />
            }
            @case ('personas') {
              <div class="animar-aparecer"><app-pestana-personas [app]="c.clientId" /></div>
            }
            @case ('probar') {
              <div class="animar-aparecer"><app-pestana-probar [app]="c.clientId" /></div>
            }
            @default {
              <div class="animar-aparecer"><app-pestana-resumen [app]="c.clientId" /></div>
            }
          }
        </div>
      }
    }
  `,
})
export class AplicativoDetalle implements OnInit {
  private readonly idp = inject(Idp);
  protected readonly origenes = inject(Origenes);
  private readonly refs = inject(Refs);
  private readonly ui = inject(Interfaz);
  private readonly vig = inject(Vigilante);
  private readonly acc = inject(Acciones);
  private readonly router = inject(Router);
  readonly ref = input.required<string>();
  readonly pestana = input<string>();
  readonly perfil = input<string>();
  protected readonly PESTANAS = PESTANAS;
  protected readonly listo = cargaInicial();
  protected readonly cliente = computed(() => {
    const id = this.refs.resolver('cliente', this.ref());
    return id ? this.idp.cliente(id) : undefined;
  });
  protected readonly actual = computed(() => (PESTANAS.some((t) => t.id === this.pestana()) ? this.pestana()! : 'resumen'));

  ngOnInit(): void {
    const c = this.cliente();
    if (!c) {
      this.refs.rechazar(this.ref(), this.vig.actor());
      return;
    }
    this.ui.fijar(c.nombre, [MIGA_ADMIN, { t: 'Aplicativos', url: '/admin/aplicativos' }, { t: c.nombre }]);
  }
  protected tono(c: ClienteOidc): string {
    return TONO_APP[c.color];
  }
  protected alternar(id: string): void {
    void this.router.navigateByUrl(this.acc.url('alternar-aplicativo', id));
  }
}


// =====================================================================
// Registrar o editar un aplicativo (cliente OIDC)
// =====================================================================
const COLORES: { id: ClienteOidc['color']; clase: string }[] = [
  { id: 'violeta', clase: 'bg-marca-500' },
  { id: 'turquesa', clase: 'bg-teal-500' },
  { id: 'ambar', clase: 'bg-amber-400' },
  { id: 'cielo', clase: 'bg-sky-500' },
  { id: 'rosa', clase: 'bg-rose-400' },
];
const PASOS = [
  { n: 1, t: 'Datos' },
  { n: 2, t: 'Estructura' },
  { n: 3, t: 'Perfiles y permisos' },
];
interface PerfilAsistente {
  id: string;
  nombre: string;
  tipos: string[];
  permisos: string[];
}

/** Código corto a partir del nombre, sin chocar con los que ya existen en el mismo nivel. */
function codigoDe(nombre: string, usados: Set<string>): string {
  const palabras = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .split(' ')
    .filter((p) => p.length > 2);
  let base = (palabras.length > 1 ? palabras.map((p) => p[0]).join('') : (palabras[0] ?? 'NUEVO')).slice(0, palabras.length > 1 ? 4 : 3);
  if (base.length < 2) base = (base + 'X').slice(0, 2);
  let c = base;
  for (let n = 2; usados.has(c); n++) c = `${base.slice(0, 6)}${n}`;
  return c;
}

// =====================================================================
// Registrar (asistente de 3 pasos) o editar un aplicativo
// =====================================================================
@Component({
  selector: 'app-aplicativo-formulario',
  imports: [Encabezado, RouterLink, Icono, Selector, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado [titulo]="editando() ? 'Editar aplicativo' : 'Nuevo aplicativo'" />

    @if (!editando()) {
      <ol class="pasos-asistente mt-4" aria-label="Pasos para registrar el aplicativo">
        @for (p of PASOS; track p.n) {
          <li class="paso" [class.hecho]="paso() > p.n" [class.actual]="paso() === p.n">
            <button type="button" [disabled]="p.n >= paso()" (click)="irPaso(p.n)" [attr.aria-current]="paso() === p.n ? 'step' : null">
              <span class="paso-circulo">
                @if (paso() > p.n) {
                  <app-icono n="check" [tam]="14" />
                } @else {
                  {{ p.n }}
                }
              </span>
              <span class="min-w-0"><b>{{ p.t }}</b><small>{{ resumenPaso(p.n) }}</small></span>
            </button>
          </li>
        }
      </ol>
    }

    <div class="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <form class="tarjeta tarjeta-cuerpo space-y-6" (ngSubmit)="siguiente()" novalidate>
        @if (editando() || paso() === 1) {
          <section class="animar-aparecer space-y-4" aria-labelledby="s1">
            <h2 id="s1" class="seccion-titulo flex items-center gap-2"><app-icono n="capas" [tam]="17" class="text-marca-600" /> El sistema</h2>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="sm:col-span-2">
                <label class="etiqueta requerido" for="a-nom">Nombre</label>
                <input id="a-nom" class="campo" maxlength="60" autocomplete="off" placeholder="SGI-PAE · Compras" [value]="nombre()" (input)="alNombre($any($event.target).value)" [attr.aria-invalid]="intento() && !!e().nombre" />
                @if (intento() && e().nombre) {
                  <p class="error-campo">{{ e().nombre }}</p>
                }
              </div>
              <div>
                <label class="etiqueta requerido" for="a-id">Identificador (client_id)</label>
                <input id="a-id" class="campo mono" maxlength="30" autocomplete="off" [value]="clientId()" (input)="alId($any($event.target).value)" [disabled]="editando()" [attr.aria-invalid]="intento() && !!e().id" />
                @if (intento() && e().id) {
                  <p class="error-campo">{{ e().id }}</p>
                }
              </div>
              <div>
                <span class="etiqueta requerido" id="a-tipo">Tipo</span>
                <div class="grid grid-cols-2 gap-1 rounded-lg border border-linea bg-slate-50 p-1" role="radiogroup" aria-labelledby="a-tipo">
                  @for (t of TIPOS_APP; track t.id) {
                    <button type="button" role="radio" class="flex min-h-8 items-center justify-center gap-1.5 rounded-md text-[13px] transition-colors" [class]="tipo() === t.id ? 'bg-white font-semibold text-marca-700 ring-1 ring-linea' : 'text-tinta-2 hover:text-tinta'" [attr.aria-checked]="tipo() === t.id" (click)="tipo.set(t.id)"><app-icono [n]="t.icono" [tam]="15" />{{ t.t }}</button>
                  }
                </div>
              </div>
              <div class="sm:col-span-2">
                <label class="etiqueta requerido" for="a-resp">Unidad responsable</label>
                <app-selector idCampo="a-resp" placeholder="Busca la unidad responsable" [opciones]="unidades()" [(valor)]="responsable" [invalido]="intento() && !!e().responsable" />
                @if (intento() && e().responsable) {
                  <p class="error-campo">{{ e().responsable }}</p>
                }
              </div>
              <div class="sm:col-span-2">
                <label class="etiqueta" for="a-des">Para qué sirve</label>
                <input id="a-des" class="campo" maxlength="120" autocomplete="off" placeholder="Registro y seguimiento de compras" [value]="descripcion()" (input)="descripcion.set($any($event.target).value)" />
              </div>
              <div class="sm:col-span-2">
                <span class="etiqueta">Color</span>
                <div class="flex gap-2.5">
                  @for (c of COLORES; track c.id) {
                    <button type="button" class="size-8 rounded-full ring-2 ring-offset-2 transition-transform hover:scale-110" [class]="c.clase" [class.ring-tinta]="color() === c.id" [class.ring-transparent]="color() !== c.id" [attr.aria-label]="'Color ' + c.id" [attr.aria-pressed]="color() === c.id" (click)="color.set(c.id)"></button>
                  }
                </div>
              </div>
            </div>
          </section>

          <section class="animar-aparecer space-y-4" aria-labelledby="s2">
            <h2 id="s2" class="seccion-titulo flex items-center gap-2"><app-icono n="red" [tam]="17" class="text-marca-600" /> Direcciones</h2>
            <div class="grid gap-4 lg:grid-cols-3">
              <div>
                <label class="etiqueta requerido" for="a-ini">Inicio</label>
                <input id="a-ini" class="campo mono" autocomplete="off" [value]="inicio()" (input)="inicio.set($any($event.target).value)" [attr.aria-invalid]="intento() && !!e().inicio" />
                @if (intento() && e().inicio) {
                  <p class="error-campo">{{ e().inicio }}</p>
                }
              </div>
              <div>
                <label class="etiqueta requerido" for="a-ret">Retorno (redirect_uri)</label>
                <input id="a-ret" class="campo mono" autocomplete="off" [value]="retorno()" (input)="retorno.set($any($event.target).value)" [attr.aria-invalid]="intento() && !!e().retorno" />
                @if (intento() && e().retorno) {
                  <p class="error-campo">{{ e().retorno }}</p>
                }
              </div>
              <div>
                <label class="etiqueta" for="a-sal">Al salir</label>
                <input id="a-sal" class="campo mono" autocomplete="off" [value]="salida()" (input)="salida.set($any($event.target).value)" [attr.aria-invalid]="intento() && !!e().salida" />
                @if (intento() && e().salida) {
                  <p class="error-campo">{{ e().salida }}</p>
                }
              </div>
            </div>
          </section>
        }

        @if (!editando() && paso() === 2) {
          <section class="animar-aparecer space-y-4" aria-labelledby="s3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 id="s3" class="seccion-titulo requerido flex items-center gap-2"><app-icono n="arbol" [tam]="17" class="text-marca-600" /> Módulos, opciones y acciones</h2>
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-[12.5px] text-tenue">Empezar con</span>
                <button type="button" class="chip-filtro" [class.activo]="base() === 'blanco'" (click)="usarBase('blanco')">En blanco</button>
                @for (c of otrasApps(); track c.clientId) {
                  <button type="button" class="chip-filtro" [class.activo]="base() === c.clientId" (click)="usarBase(c.clientId)"><app-icono n="copiar" [tam]="13" /> {{ c.nombre }}</button>
                }
              </div>
            </div>
            @if (intento2() && e2()) {
              <p class="aviso-peligro animar-aparecer"><app-icono n="alerta" />{{ e2() }}</p>
            }

            <div class="escalonar space-y-3">
              @for (m of modulos(); track m.codigo; let mi = $index) {
                <section class="overflow-hidden rounded-2xl border border-linea" [class.border-red-300]="intento2() && !m.opciones.length">
                  <header class="flex items-center gap-2 border-b border-linea bg-slate-50/70 px-3 py-2">
                    <span class="chip-nivel">{{ m.codigo }}</span>
                    <input class="min-w-0 flex-1 rounded-md bg-transparent px-1 py-0.5 text-[14px] font-semibold outline-none focus:bg-white focus:ring-1 focus:ring-marca-200" [value]="m.nombre" (change)="renombrar(mi, null, $any($event.target).value)" aria-label="Nombre del módulo" />
                    <span class="hidden text-[12px] text-tenue sm:inline">{{ m.opciones.length }} {{ m.opciones.length === 1 ? 'opción' : 'opciones' }}</span>
                    <button type="button" class="btn-icono size-8 text-tenue hover:bg-red-50 hover:text-red-700" (click)="quitarModulo(mi)" [attr.aria-label]="'Quitar el módulo ' + m.nombre"><app-icono n="papelera" [tam]="15" /></button>
                  </header>
                  <ul class="divide-y divide-linea">
                    @for (o of m.opciones; track o.codigo; let oi = $index) {
                      <li class="grid gap-2 px-3 py-2.5 md:grid-cols-[minmax(0,230px)_minmax(0,1fr)_auto] md:items-center">
                        <div class="flex min-w-0 items-center gap-2">
                          <span class="chip-nivel">{{ o.codigo }}</span>
                          <input class="campo min-h-9 py-1" [value]="o.nombre" (change)="renombrar(mi, oi, $any($event.target).value)" aria-label="Nombre de la opción" />
                        </div>
                        <app-selector [multiple]="true" crear="acción" placeholder="Acciones" [opciones]="opcionesAccion()" [valores]="codigosDe(o)" (valoresChange)="fijarAcciones(mi, oi, $event)" [invalido]="intento2() && !o.acciones.length" />
                        <button type="button" class="btn-icono size-8 justify-self-end text-tenue hover:bg-red-50 hover:text-red-700" (click)="quitarOpcion(mi, oi)" [attr.aria-label]="'Quitar la opción ' + o.nombre"><app-icono n="x" [tam]="15" /></button>
                      </li>
                    }
                    <li class="flex items-center gap-2 px-3 py-2">
                      <app-icono n="mas" [tam]="15" class="shrink-0 text-marca-600" />
                      <input class="min-w-0 flex-1 bg-transparent py-1 text-[13.5px] outline-none placeholder:text-tenue" placeholder="Nueva opción + Enter" (keydown.enter)="agregarOpcion(mi, $event)" [attr.aria-label]="'Agregar opción a ' + m.nombre" />
                    </li>
                  </ul>
                </section>
              }
            </div>

            <div class="rounded-2xl border border-dashed border-marca-200 bg-marca-50/40 p-3">
              <label class="etiqueta" for="nuevo-mod">Agregar módulo</label>
              <app-selector #selMod idCampo="nuevo-mod" crear="módulo" placeholder="Busca uno de otro aplicativo o escribe uno nuevo" [opciones]="sugerenciasModulo()" (valorChange)="agregarModulo($event, selMod)" />
            </div>
          </section>
        }

        @if (!editando() && paso() === 3) {
          <section class="animar-aparecer space-y-4" aria-labelledby="s4">
            <h2 id="s4" class="seccion-titulo requerido flex items-center gap-2"><app-icono n="credencial" [tam]="17" class="text-marca-600" /> Perfiles y permisos</h2>
            @if (intento3() && e3()) {
              <p class="aviso-peligro animar-aparecer"><app-icono n="alerta" />{{ e3() }}</p>
            }
            <div class="space-y-3">
              @for (p of perfiles(); track p.id; let pi = $index) {
                @let n = validos(p).length;
                <section class="overflow-hidden rounded-2xl border transition-colors" [class]="abierto() === p.id ? 'border-marca-300' : intento3() && (!n || !p.tipos.length || !p.nombre.trim()) ? 'border-red-300' : 'border-linea'">
                  <div class="flex items-center gap-3 px-3 py-2.5">
                    <button type="button" class="flex min-w-0 flex-1 items-center gap-3 text-left" (click)="abierto.set(abierto() === p.id ? null : p.id)" [attr.aria-expanded]="abierto() === p.id">
                      <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-marca-50 text-marca-700"><app-icono n="credencial" [tam]="17" /></span>
                      <span class="min-w-0 flex-1">
                        <b class="block truncate text-[14px]">{{ p.nombre || 'Perfil sin nombre' }}</b>
                        <small class="block truncate text-[12px] text-tenue">{{ n }} de {{ rutas().length }} permisos · {{ nombresTipos(p.tipos) }}</small>
                      </span>
                      <span class="hidden h-1.5 w-24 overflow-hidden rounded-full bg-slate-100 sm:block" aria-hidden="true"><span class="block h-full rounded-full bg-marca-500 transition-all duration-500" [style.width.%]="rutas().length ? (n * 100) / rutas().length : 0"></span></span>
                      <app-icono n="chevron-abajo" [tam]="16" class="shrink-0 text-tenue transition-transform duration-300" [class.rotate-180]="abierto() === p.id" />
                    </button>
                    <button type="button" class="btn-icono size-8 text-tenue hover:bg-red-50 hover:text-red-700" (click)="quitarPerfil(pi)" [attr.aria-label]="'Quitar el perfil ' + p.nombre"><app-icono n="papelera" [tam]="15" /></button>
                  </div>
                  @if (abierto() === p.id) {
                    <div class="animar-aparecer space-y-4 border-t border-linea p-3">
                      <div class="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label class="etiqueta requerido" [for]="'pn-' + p.id">Nombre</label>
                          <input [id]="'pn-' + p.id" class="campo" maxlength="60" [value]="p.nombre" (input)="editarPerfil(pi, { nombre: $any($event.target).value })" [attr.aria-invalid]="intento3() && !p.nombre.trim()" />
                        </div>
                        <div>
                          <label class="etiqueta requerido" [for]="'pt-' + p.id">Tipos de usuario</label>
                          <app-selector [idCampo]="'pt-' + p.id" [multiple]="true" placeholder="Elige" [opciones]="tiposUsuario" [valores]="p.tipos" (valoresChange)="editarPerfil(pi, { tipos: $event })" [invalido]="intento3() && !p.tipos.length" />
                        </div>
                      </div>
                      <div>
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <span class="etiqueta requerido mb-0">Permisos</span>
                          <div class="flex flex-wrap gap-1.5">
                            @for (pr of PRESETS; track pr.id) {
                              <button type="button" class="chip-filtro" [class.activo]="esPreset(p, pr.id)" (click)="aplicarPreset(pi, pr.id)">{{ pr.t }}</button>
                            }
                          </div>
                        </div>
                        <div class="mt-2 space-y-2">
                          @for (m of modulos(); track m.codigo) {
                            <div class="overflow-hidden rounded-xl border border-linea">
                              <div class="flex items-center gap-2 border-b border-linea bg-slate-50/70 px-3 py-1.5">
                                <span class="chip-nivel">{{ m.codigo }}</span>
                                <b class="min-w-0 flex-1 truncate text-[13px]">{{ m.nombre }}</b>
                                <button type="button" class="enlace text-[12px]" (click)="alternarModulo(pi, m)">{{ moduloCompleto(p, m) ? 'Quitar todo' : 'Dar todo' }}</button>
                              </div>
                              @for (o of m.opciones; track o.codigo) {
                                <div class="flex flex-wrap items-center gap-1.5 border-b border-linea px-3 py-2 last:border-0">
                                  <span class="w-full truncate text-[13px] text-tinta-2 sm:w-44 sm:shrink-0">{{ o.nombre }}</span>
                                  @for (a of o.acciones; track a.codigo) {
                                    @let r = m.codigo + '/' + o.codigo + '/' + a.codigo;
                                    <button type="button" class="permiso-chip" [class.activo]="p.permisos.includes(r)" [attr.aria-pressed]="p.permisos.includes(r)" (click)="alternarPermiso(pi, r)" [title]="r">
                                      @if (p.permisos.includes(r)) {
                                        <app-icono n="check" [tam]="12" />
                                      }
                                      {{ a.nombre }}
                                    </button>
                                  }
                                </div>
                              }
                            </div>
                          }
                        </div>
                      </div>
                    </div>
                  }
                </section>
              }
            </div>
            <div class="rounded-2xl border border-dashed border-marca-200 bg-marca-50/40 p-3">
              <label class="etiqueta" for="nuevo-perf">Agregar perfil</label>
              <app-selector #selPerf idCampo="nuevo-perf" crear="perfil" placeholder="Busca uno usado en otro aplicativo o escribe uno nuevo" [opciones]="plantillas()" (valorChange)="agregarPerfil($event, selPerf)" />
            </div>
          </section>
        }

        <div class="flex flex-col-reverse gap-2 border-t border-linea pt-4 sm:flex-row sm:items-center">
          @if (!editando() && paso() > 1) {
            <button type="button" class="btn" (click)="irPaso(paso() - 1)"><app-icono n="chevron-izq" [tam]="16" /> Atrás</button>
          } @else {
            <a [routerLink]="volver()" class="btn">Cancelar</a>
          }
          <span class="flex-1"></span>
          @if (!editando()) {
            <span class="hidden text-[12.5px] text-tenue sm:inline">Paso {{ paso() }} de 3</span>
          }
          <button type="submit" class="btn-primario">
            {{ editando() ? 'Revisar y guardar' : paso() === 1 ? 'Siguiente: estructura' : paso() === 2 ? 'Siguiente: perfiles' : 'Revisar y registrar' }}
            <app-icono [n]="editando() || paso() === 3 ? 'check' : 'chevron-der'" [tam]="16" />
          </button>
        </div>
      </form>

      <aside class="tarjeta tarjeta-cuerpo" aria-label="Vista previa">
<div class="xl:sticky xl:top-20">
        <p class="ey">Vista previa</p>
        <div class="mt-3 flex gap-3 rounded-2xl border border-linea p-3">
          <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-xl" [class]="tonoColor()"><app-icono [n]="tipo() === 'movil' ? 'movil' : 'capas'" [tam]="20" /></span>
          <span class="min-w-0"><b class="block truncate">{{ nombre() || 'Nombre del aplicativo' }}</b><span class="mono block truncate text-[12px] text-tenue">{{ clientId() || 'client_id' }}</span></span>
        </div>
        @if (!editando()) {
          <dl class="mt-3 grid grid-cols-2 gap-2">
            @for (x of numeros(); track x.t) {
              <div class="rounded-xl bg-slate-50 px-3 py-2"><dt class="text-[11.5px] text-tenue">{{ x.t }}</dt><dd class="text-[18px] font-semibold num">{{ x.v }}</dd></div>
            }
          </dl>
        }
        <dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[12.5px]">
          <dt class="text-tenue">Responsable</dt><dd class="truncate">{{ responsable() || '—' }}</dd>
          <dt class="text-tenue">Retorno</dt><dd class="mono break-all">{{ retorno() || '—' }}</dd>
        </dl>
      </div>
</aside>
    </div>
  `,
})
export class AplicativoFormulario implements OnInit {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly acc = inject(Acciones);
  private readonly borradores = inject(Borradores);
  private readonly refs = inject(Refs);
  private readonly vig = inject(Vigilante);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  private readonly reloj = inject(Reloj);
  readonly ref = input<string>();
  /** Al volver desde la confirmación, el asistente se restaura desde este borrador. */
  readonly borrador = input<string>();
  protected readonly COLORES = COLORES;
  protected readonly PASOS = PASOS;
  protected readonly TIPOS_APP = [
    { id: 'spa' as const, t: 'Web', icono: 'monitor' },
    { id: 'movil' as const, t: 'App móvil', icono: 'movil' },
  ];
  protected readonly PRESETS = [
    { id: 'todo', t: 'Todo' },
    { id: 'lectura', t: 'Consultar y exportar' },
    { id: 'consulta', t: 'Solo consultar' },
    { id: 'nada', t: 'Nada' },
  ] as const;
  protected readonly tiposUsuario: OpcionSelector[] = TIPOS_USUARIO.map((t) => ({ valor: t.id, etiqueta: t.nombre, grupo: t.externo ? 'Externos' : 'Internos' }));

  protected readonly existente = computed(() => {
    const id = this.refs.resolver('cliente', this.ref());
    return id ? this.idp.cliente(id) : undefined;
  });
  protected readonly editando = computed(() => !!this.existente());
  protected readonly paso = signal(1);
  protected readonly nombre = signal('');
  protected readonly clientId = signal('');
  protected readonly tipo = signal<ClienteOidc['tipo']>('spa');
  protected readonly descripcion = signal('');
  protected readonly responsable = signal('');
  protected readonly color = signal<ClienteOidc['color']>('turquesa');
  protected readonly inicio = signal('/app/nuevo-aplicativo');
  protected readonly retorno = signal('/app/nuevo-aplicativo/callback');
  protected readonly salida = signal('/app/nuevo-aplicativo');
  protected readonly intento = signal(false);
  protected readonly intento2 = signal(false);
  protected readonly intento3 = signal(false);
  private idManual = false;

  // Paso 2: estructura
  protected readonly modulos = signal<ModuloApp[]>([]);
  protected readonly base = signal<string>('blanco');
  private readonly accionesCreadas = signal<Record<string, string>>({});
  // Paso 3: perfiles
  protected readonly perfiles = signal<PerfilAsistente[]>([]);
  protected readonly abierto = signal<string | null>(null);

  protected readonly otrasApps = computed(() => this.idp.clientes().filter((c) => this.seg.estructura(c.clientId).length));
  protected readonly rutas = computed(() => rutasDe(this.modulos()));
  protected readonly numeros = computed(() => {
    const c = cifras(this.modulos());
    return [
      { t: 'Módulos', v: c.modulos },
      { t: 'Opciones', v: c.opciones },
      { t: 'Acciones', v: c.acciones },
      { t: 'Perfiles', v: this.perfiles().length },
    ];
  });
  protected readonly opcionesAccion = computed<OpcionSelector[]>(() => {
    const base = Object.entries(ACCIONES_BASE).map(([valor, etiqueta]) => ({ valor, etiqueta, detalle: valor, grupo: 'Comunes' }));
    const propias = new Map<string, string>(Object.entries(this.accionesCreadas()));
    for (const m of this.modulos()) for (const o of m.opciones) for (const a of o.acciones) if (!ACCIONES_BASE[a.codigo]) propias.set(a.codigo, a.nombre);
    return [...base, ...[...propias].map(([valor, etiqueta]) => ({ valor, etiqueta, detalle: valor, grupo: 'De este aplicativo' }))];
  });
  protected readonly sugerenciasModulo = computed<OpcionSelector[]>(() => {
    const usados = new Set(this.modulos().map((m) => m.nombre.toLowerCase()));
    return this.otrasApps().flatMap((c) =>
      this.seg
        .estructura(c.clientId)
        .filter((m) => !usados.has(m.nombre.toLowerCase()))
        .map((m) => ({ valor: `copiar:${c.clientId}:${m.codigo}`, etiqueta: m.nombre, detalle: `${m.opciones.length} opciones`, grupo: `Copiar de ${c.nombre}` })),
    );
  });
  protected readonly unidades = computed<OpcionSelector[]>(() => {
    return this.seg
      .unidadesActivas()
      .filter((u) => u.tipo === 'sede' || u.tipo === 'oficina' || u.tipo === 'ut')
      .map((u) => ({ valor: u.nombre, etiqueta: u.nombre, grupo: u.tipo === 'ut' ? 'Unidades territoriales' : 'Sede central' }));
  });
  protected readonly plantillas = computed<OpcionSelector[]>(() => {
    const vistos = new Set(this.perfiles().map((p) => p.nombre.toLowerCase()));
    return this.seg
      .catalogo()
      .filter((p) => p.app !== 'consola')
      .filter((p) => !vistos.has(p.nombre.toLowerCase()) && !!vistos.add(p.nombre.toLowerCase()))
      .map((p) => ({ valor: p.nombre, etiqueta: p.nombre, detalle: p.descripcion, grupo: `Usado en ${this.idp.cliente(p.app)?.nombre ?? p.app}` }));
  });
  protected readonly tonoColor = computed(() => TONO_APP[this.color()]);
  protected readonly volver = computed(() => (this.existente() ? `/admin/aplicativos/${this.ref()}` : '/admin/aplicativos'));

  /** Errores del paso 1, en palabras simples. */
  protected readonly e = computed(() => {
    const url = /^(\/[^\s]*|https:\/\/[^\s]+)$/;
    const id = this.clientId();
    return {
      nombre: !this.nombre().trim() ? 'Escribe el nombre.' : this.nombre().trim().length < 3 ? 'Mínimo 3 caracteres.' : '',
      id: this.editando() ? '' : !id ? 'Escribe el identificador.' : !/^[a-z0-9][a-z0-9-]{2,29}$/.test(id) ? 'De 3 a 30 caracteres: minúsculas, números y guiones.' : this.idp.cliente(id) ? 'Ya existe un aplicativo con ese identificador.' : '',
      responsable: this.responsable() ? '' : 'Elige o crea la unidad responsable.',
      inicio: !this.inicio().trim() ? 'Escribe la dirección de inicio.' : url.test(this.inicio().trim()) ? '' : 'Debe empezar con / o con https://',
      retorno: !this.retorno().trim() ? 'Escribe la dirección de retorno.' : url.test(this.retorno().trim()) ? '' : 'Debe empezar con / o con https://',
      salida: !this.salida().trim() || url.test(this.salida().trim()) ? '' : 'Debe empezar con / o con https://',
    };
  });
  protected readonly e2 = computed(() => {
    const mods = this.modulos();
    if (!mods.length) return 'Agrega al menos un módulo.';
    const sinOpc = mods.find((m) => !m.opciones.length);
    if (sinOpc) return `El módulo ${sinOpc.nombre} no tiene opciones.`;
    for (const m of mods) for (const o of m.opciones) if (!o.acciones.length) return `La opción ${o.nombre} no tiene acciones.`;
    return '';
  });
  protected readonly e3 = computed(() => {
    const ps = this.perfiles();
    if (!ps.length) return 'Agrega al menos un perfil.';
    const sinNombre = ps.find((p) => !p.nombre.trim());
    if (sinNombre) return 'Hay un perfil sin nombre.';
    const nombres = ps.map((p) => p.nombre.trim().toLowerCase());
    if (new Set(nombres).size !== nombres.length) return 'Hay dos perfiles con el mismo nombre.';
    const sinTipo = ps.find((p) => !p.tipos.length);
    if (sinTipo) return `Elige los tipos de usuario de ${sinTipo.nombre}.`;
    const sinPermiso = ps.find((p) => !this.validos(p).length);
    if (sinPermiso) return `Marca al menos un permiso para ${sinPermiso.nombre}.`;
    return '';
  });

  ngOnInit(): void {
    const c = this.existente();
    if (this.ref() && !c) {
      this.refs.rechazar(this.ref(), this.vig.actor());
      return;
    }
    if (c) {
      this.nombre.set(c.nombre);
      this.clientId.set(c.clientId);
      this.tipo.set(c.tipo);
      this.descripcion.set(c.descripcion);
      this.responsable.set(c.responsable ?? '');
      this.color.set(c.color);
      this.inicio.set(c.inicio);
      this.retorno.set(c.uris[0] ?? '');
      this.salida.set(c.urisSalida[0] ?? '');
      this.ui.fijar('Editar aplicativo', [MIGA_ADMIN, { t: 'Aplicativos', url: '/admin/aplicativos' }, { t: c.nombre, url: `/admin/aplicativos/${this.ref()}` }, { t: 'Editar' }]);
      return;
    }
    this.ui.fijar('Nuevo aplicativo', [MIGA_ADMIN, { t: 'Aplicativos', url: '/admin/aplicativos' }, { t: 'Nuevo' }]);
    const b = this.borrador() ? this.borradores.leer<BorradorAplicativo>(this.borrador()!, 'cliente') : null;
    if (b) {
      this.idManual = true;
      this.nombre.set(b.nombre);
      this.clientId.set(b.clientId);
      this.tipo.set(b.tipo);
      this.descripcion.set(b.descripcion);
      this.responsable.set(b.responsable ?? '');
      this.color.set(b.color);
      this.inicio.set(b.inicio);
      this.retorno.set(b.uris[0] ?? '');
      this.salida.set(b.urisSalida[0] ?? '');
      this.modulos.set(b.estructura ?? []);
      this.perfiles.set((b.perfilesNuevos ?? []).map((p, i) => ({ id: `pf${i}-${Math.random().toString(36).slice(2, 6)}`, nombre: p.nombre, tipos: [...p.tipos], permisos: [...p.permisos] })));
      this.paso.set(3);
    }
  }

  protected resumenPaso(n: number): string {
    if (n === 1) return this.nombre() ? this.nombre() : 'Nombre, unidad y direcciones';
    if (n === 2) {
      const c = cifras(this.modulos());
      return c.modulos ? `${c.modulos} módulos · ${c.acciones} acciones` : 'Qué se puede hacer';
    }
    return this.perfiles().length ? `${this.perfiles().length} perfiles` : 'Quién hace qué';
  }
  protected irPaso(n: number): void {
    if (n < 1 || n > 3) return;
    this.paso.set(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------- Paso 1 ----------
  protected alNombre(v: string): void {
    this.nombre.set(v);
    if (!this.idManual && !this.editando())
      this.fijarId(
        v
          .normalize('NFD')
          .replace(/[̀-ͯ]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 30),
      );
  }
  protected alId(v: string): void {
    this.idManual = true;
    this.fijarId(v.toLowerCase().replace(/[^a-z0-9-]/g, ''));
  }
  /** Las direcciones de la demo siguen al identificador mientras no las cambien a mano. */
  private fijarId(id: string): void {
    const anterior = this.clientId() || 'nuevo-aplicativo';
    this.clientId.set(id);
    const base = id || 'nuevo-aplicativo';
    if (this.inicio() === `/app/${anterior}`) this.inicio.set(`/app/${base}`);
    if (this.retorno() === `/app/${anterior}/callback`) this.retorno.set(`/app/${base}/callback`);
    if (this.salida() === `/app/${anterior}`) this.salida.set(`/app/${base}`);
  }

  // ---------- Paso 2 ----------
  protected usarBase(app: string): void {
    this.base.set(app);
    if (app === 'blanco') {
      this.modulos.set([]);
      return;
    }
    this.modulos.set(structuredClone(this.seg.estructura(app)).map((m) => ({ ...m, estado: 'activo' as EstadoRecurso, opciones: m.opciones.map((o) => ({ ...o, estado: 'activo' as EstadoRecurso, acciones: o.acciones.map((a) => ({ ...a, estado: 'activo' as EstadoRecurso })) })) })));
    this.ui.avisar(`Estructura copiada de ${this.idp.cliente(app)?.nombre ?? app}`, 'ok');
  }
  protected agregarModulo(v: string, sel: Selector): void {
    if (!v) return;
    const usados = new Set(this.modulos().map((m) => m.codigo));
    let nuevo: ModuloApp;
    if (v.startsWith('copiar:')) {
      const [, app, cod] = v.split(':');
      const m = structuredClone(this.seg.estructura(app).find((x) => x.codigo === cod)!);
      nuevo = { ...m, codigo: usados.has(m.codigo) ? codigoDe(m.nombre, usados) : m.codigo, estado: 'activo' };
    } else nuevo = { codigo: codigoDe(v, usados), nombre: v, estado: 'activo', opciones: [] };
    this.modulos.update((l) => [...l, nuevo]);
    setTimeout(() => sel.valor.set(''));
  }
  protected quitarModulo(mi: number): void {
    this.modulos.update((l) => l.filter((_, i) => i !== mi));
  }
  protected agregarOpcion(mi: number, e: Event): void {
    e.preventDefault();
    const el = e.target as HTMLInputElement;
    const nombre = el.value.trim().replace(/\s+/g, ' ');
    if (nombre.length < 2) return;
    this.modulos.update((l) =>
      l.map((m, i) => {
        if (i !== mi) return m;
        const codigo = codigoDe(nombre, new Set(m.opciones.map((o) => o.codigo)));
        return { ...m, opciones: [...m.opciones, { codigo, nombre, estado: 'activo' as EstadoRecurso, acciones: [{ codigo: 'CON', nombre: 'Consultar', estado: 'activo' as EstadoRecurso }] }] };
      }),
    );
    el.value = '';
  }
  protected quitarOpcion(mi: number, oi: number): void {
    this.modulos.update((l) => l.map((m, i) => (i === mi ? { ...m, opciones: m.opciones.filter((_, j) => j !== oi) } : m)));
  }
  protected renombrar(mi: number, oi: number | null, v: string): void {
    const nombre = v.trim().replace(/\s+/g, ' ');
    if (nombre.length < 2) return;
    this.modulos.update((l) => l.map((m, i) => (i !== mi ? m : oi === null ? { ...m, nombre } : { ...m, opciones: m.opciones.map((o, j) => (j === oi ? { ...o, nombre } : o)) })));
  }
  protected codigosDe(o: { acciones: { codigo: string }[] }): string[] {
    return o.acciones.map((a) => a.codigo);
  }
  protected fijarAcciones(mi: number, oi: number, valores: string[]): void {
    const nombres = new Map(this.opcionesAccion().map((x) => [x.valor, x.etiqueta]));
    const creadas: Record<string, string> = {};
    const usados = new Set<string>();
    const acciones = valores.map((v) => {
      if (nombres.has(v)) {
        usados.add(v);
        return { codigo: v, nombre: nombres.get(v)!, estado: 'activo' as EstadoRecurso };
      }
      const codigo = codigoDe(v, new Set([...usados, ...nombres.keys()]));
      usados.add(codigo);
      creadas[codigo] = v;
      return { codigo, nombre: v, estado: 'activo' as EstadoRecurso };
    });
    if (Object.keys(creadas).length) this.accionesCreadas.update((x) => ({ ...x, ...creadas }));
    this.modulos.update((l) => l.map((m, i) => (i !== mi ? m : { ...m, opciones: m.opciones.map((o, j) => (j === oi ? { ...o, acciones } : o)) })));
  }

  // ---------- Paso 3 ----------
  protected validos(p: PerfilAsistente): string[] {
    const r = new Set(this.rutas());
    return p.permisos.filter((x) => r.has(x));
  }
  protected nombresTipos(t: string[]): string {
    return t.length ? t.map((x) => TIPOS_USUARIO.find((u) => u.id === x)?.nombre ?? x).join(', ') : 'sin tipo de usuario';
  }
  private preset(id: string): string[] {
    const r = this.rutas();
    if (id === 'todo') return [...r];
    if (id === 'lectura') return r.filter((x) => x.endsWith('/CON') || x.endsWith('/EXP'));
    if (id === 'consulta') return r.filter((x) => x.endsWith('/CON'));
    return [];
  }
  protected esPreset(p: PerfilAsistente, id: string): boolean {
    const a = new Set(this.validos(p));
    const b = this.preset(id);
    return a.size === b.length && b.every((x) => a.has(x));
  }
  protected aplicarPreset(pi: number, id: string): void {
    this.editarPerfil(pi, { permisos: this.preset(id) });
  }
  protected editarPerfil(pi: number, cambio: Partial<PerfilAsistente>): void {
    this.perfiles.update((l) => l.map((p, i) => (i === pi ? { ...p, ...cambio } : p)));
  }
  protected alternarPermiso(pi: number, r: string): void {
    const p = this.perfiles()[pi];
    this.editarPerfil(pi, { permisos: p.permisos.includes(r) ? p.permisos.filter((x) => x !== r) : [...p.permisos, r] });
  }
  protected moduloCompleto(p: PerfilAsistente, m: ModuloApp): boolean {
    const del = rutasDe([m]);
    return del.every((r) => p.permisos.includes(r));
  }
  protected alternarModulo(pi: number, m: ModuloApp): void {
    const p = this.perfiles()[pi];
    const del = rutasDe([m]);
    this.editarPerfil(pi, { permisos: this.moduloCompleto(p, m) ? p.permisos.filter((r) => !del.includes(r)) : [...new Set([...p.permisos, ...del])] });
  }
  protected agregarPerfil(v: string, sel: Selector): void {
    if (!v) return;
    const plantilla = this.seg.catalogo().find((p) => p.nombre === v && p.app !== 'consola');
    const id = `pf-${Math.random().toString(36).slice(2, 8)}`;
    this.perfiles.update((l) => [...l, { id, nombre: v, tipos: plantilla ? [...plantilla.tipos] : ['personal_pae'], permisos: this.preset('consulta') }]);
    this.abierto.set(id);
    setTimeout(() => sel.valor.set(''));
  }
  protected quitarPerfil(pi: number): void {
    this.perfiles.update((l) => l.filter((_, i) => i !== pi));
  }
  /** Al llegar al paso 3 por primera vez se proponen dos perfiles listos para ajustar. */
  private proponerPerfiles(): void {
    if (this.perfiles().length) return;
    this.perfiles.set([
      { id: 'pf-admin', nombre: 'Administrador del aplicativo', tipos: ['personal_pae'], permisos: this.preset('todo') },
      { id: 'pf-consulta', nombre: 'Consulta', tipos: ['personal_pae'], permisos: this.preset('consulta') },
    ]);
    this.abierto.set('pf-admin');
  }

  private enfocarError(): void {
    setTimeout(() => (document.querySelector('[aria-invalid="true"], .selector.invalido, .aviso-peligro') as HTMLElement | null)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 30);
  }

  protected siguiente(): void {
    const errores1 = Object.values(this.e()).some(Boolean);
    if (this.editando() || this.paso() === 1) {
      this.intento.set(true);
      if (errores1) return this.enfocarError();
      if (this.editando()) return this.guardar();
      return this.irPaso(2);
    }
    if (this.paso() === 2) {
      this.intento2.set(true);
      if (this.e2()) return this.enfocarError();
      this.proponerPerfiles();
      return this.irPaso(3);
    }
    this.intento3.set(true);
    if (this.e3()) return this.enfocarError();
    this.guardar();
  }

  private guardar(): void {
    const previo = this.existente();
    const id = this.clientId();
    const retorno = this.retorno().trim();
    const borrador: BorradorAplicativo = {
      clientId: id,
      nombre: this.nombre().trim(),
      descripcion: this.descripcion().trim() || 'Aplicativo registrado desde la consola.',
      tipo: this.tipo(),
      uris: [retorno],
      urisSalida: this.salida().trim() ? [this.salida().trim()] : [],
      estado: previo?.estado ?? 'activo',
      color: this.color(),
      inicio: this.inicio().trim(),
      ejecutable: this.tipo() === 'spa' && retorno === `/app/${id}/callback`,
      creado: previo?.creado ?? this.reloj.ahora(),
      responsable: this.responsable(),
      ...(previo
        ? {}
        : {
            estructura: this.modulos(),
            perfilesNuevos: this.perfiles().map((p) => ({ nombre: p.nombre.trim(), tipos: p.tipos as TipoUsuarioId[], permisos: this.validos(p) })),
          }),
    };
    void this.router.navigateByUrl(this.acc.url('guardar-aplicativo', this.borradores.guardar('cliente', borrador)));
  }
}
