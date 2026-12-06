import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { Icono } from './icono';
import { Avatar, Cargando, esperar } from './comunes';
import { CambioPerfil } from './perfiles';
import { porDecidir, porRevisar } from './secciones';
import { SegApi } from '../nucleo/seg-api';
import { Interfaz } from '../nucleo/ui-estado';
import { Idp } from '../nucleo/idp';
import { Vigilante } from '../nucleo/vigilante';
import { Notificaciones } from '../nucleo/externos';
import { Permiso } from '../nucleo/seg-api';
import { duracion, hace, Reloj } from '../nucleo/reloj';
import { nombreTipo } from '../nucleo/semilla';

const CLAVE_MENU = 'sgi-sso:menu-oculto';
function leerMenuOculto(): boolean {
  try {
    return localStorage.getItem(CLAVE_MENU) === '1';
  } catch {
    return false;
  }
}

interface ItemNav {
  t: string;
  url: string;
  icono: string;
  permiso?: Permiso;
  exacto?: boolean;
  /** Otras palabras con las que se encuentra en el buscador (lo que la gente escribiría). */
  claves?: string;
  /** Otras rutas que también pertenecen a esta entrada (sus pestañas). */
  tambien?: string[];
  /** Si no tiene el permiso principal pero sí este, entra por esta otra ruta. */
  alterno?: { url: string; permiso: Permiso };
  /** Muestra un contador de pendientes junto al nombre. */
  contador?: 'aprobar';
  /** Orden de la puesta en marcha (se ve como un número). */
  paso?: number;
}

interface GrupoNav {
  t: string;
  items: ItemNav[];
}

const MI_ESPACIO: ItemNav[] = [
  { t: 'Inicio', url: '/inicio', icono: 'inicio' },
  { t: 'Mi pase de ingreso', url: '/credencial', icono: 'credencial' },
  { t: 'Solicitar acceso', url: '/solicitudes', icono: 'enviar' },
  { t: 'Mi cuenta', url: '/cuenta', icono: 'usuario' },
];
/** El menú sigue los dominios del sistema: quién es quién, qué sistemas hay, quién puede hacer qué, qué está prohibido, cómo se ingresa y qué quedó registrado. */
const GRUPOS_ADMIN: GrupoNav[] = [
  {
    t: 'Consola',
    items: [{ t: 'Resumen', url: '/admin', icono: 'apps', permiso: 'consola', exacto: true }],
  },
  {
    t: 'Organización',
    items: [
      { t: 'Unidades', url: '/admin/unidades', icono: 'edificio', permiso: 'unidades', paso: 1 },
      { t: 'Catálogos generales', url: '/admin/catalogos', icono: 'lista', permiso: 'catalogos' },
    ],
  },
  {
    t: 'Catálogo de sistemas',
    items: [{ t: 'Aplicativos y claves', url: '/admin/aplicativos', icono: 'capas', permiso: 'aplicativos', paso: 2, claves: 'sistemas perfiles permisos modulos opciones' }],
  },
  {
    t: 'Autenticación',
    items: [
      { t: 'Políticas de ingreso', url: '/admin/politicas', icono: 'ajustes', permiso: 'politicas.ver', paso: 3 },
      { t: 'Sesiones activas', url: '/admin/sesiones', icono: 'monitor', permiso: 'sesiones' },
    ],
  },
  {
    t: 'Identidades',
    items: [
      { t: 'Responsables', url: '/admin/organizadores', icono: 'red', permiso: 'delegaciones', paso: 4, claves: 'responsables de accesos delegar encargado representante organizador registrar usuarios compañeros dar accesos unidad' },
      { t: 'Usuarios', url: '/admin/identidades', icono: 'usuarios', permiso: 'identidades.ver', paso: 5 },
    ],
  },
  {
    t: 'Gobierno de acceso',
    items: [
      { t: 'Accesos', url: '/admin/accesos', icono: 'llave', permiso: 'accesos.asignar', claves: 'perfiles dar quitar renovar vencer automaticos grupo cargo reemplazo vacaciones licencia',  tambien: ['/admin/accesos'], alterno: { url: '/admin/accesos/reemplazos', permiso: 'reemplazos' }, paso: 6 },
      { t: 'Por aprobar', url: '/admin/solicitudes', icono: 'usuario-check', permiso: 'solicitudes', claves: 'aprobaciones solicitudes pedidos altas revision periodica',  tambien: ['/admin/revisiones'], alterno: { url: '/admin/revisiones', permiso: 'revisiones.revisar' }, contador: 'aprobar', paso: 7 },
    ],
  },
  {
    t: 'Controles y seguridad',
    items: [{ t: 'Combinaciones prohibidas', url: '/admin/restricciones', icono: 'prohibido', permiso: 'restricciones.ver', claves: 'separacion de funciones conflicto de intereses reglas perfiles juntos' }],
  },
  {
    t: 'Auditoría y notificaciones',
    items: [
      { t: 'Bitácora', url: '/admin/bitacora', icono: 'historial', permiso: 'bitacora' },
      { t: 'Reportes de auditoría', url: '/admin/reportes', icono: 'documento', permiso: 'reportes' },
      { t: 'Notificaciones', url: '/admin/notificaciones', icono: 'campana', permiso: 'notificaciones' },
    ],
  },
];
const ADMIN: ItemNav[] = GRUPOS_ADMIN.flatMap((g) => g.items);
/** La entrada tal como la ve esta persona: con su ruta principal, con la alterna o ninguna. */
function visible(i: ItemNav, p: Set<Permiso>): ItemNav | null {
  if (!i.permiso || p.has(i.permiso)) return i;
  return i.alterno && p.has(i.alterno.permiso) ? { ...i, url: i.alterno.url } : null;
}
/** Si la ruta abierta pertenece a esta entrada (o a una de sus pestañas). */
function coincide(i: ItemNav, ruta: string): boolean {
  if (i.exacto) return ruta === i.url;
  return [i.url, ...(i.tambien ?? []), ...(i.alterno ? [i.alterno.url] : [])].some((u) => ruta === u || ruta.startsWith(u + '/'));
}

/** Marco del portal: barra superior, menú lateral, migas, pie y barra inferior en móvil. */
@Component({
  selector: 'app-marco',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icono, Avatar, Cargando, CambioPerfil],
  host: { '(document:keydown.escape)': 'menu.set(false)', '(document:keydown.meta.k)': 'abrirBusqueda($event)', '(document:keydown.control.k)': 'abrirBusqueda($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a href="#contenido" class="solo-lector focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">Saltar al contenido</a>
    <div class="marco-grid min-h-dvh lg:grid" [class.menu-oculto]="menuOculto()">
      <!-- Menú lateral: se puede ocultar; oculto, se abre con suavidad al pasar el mouse o con el teclado -->
      <aside class="sticky top-0 z-40 hidden h-dvh lg:block" aria-label="Menú principal" (mouseenter)="entrarMenu()" (mouseleave)="salirMenu()" (focusin)="entrarMenu(true)" (focusout)="salirFoco($event)">
        <div class="panel-menu flex h-full flex-col border-r border-linea bg-white" [class.plegado]="plegado()" [class.flotando]="menuOculto() && menuAbierto()">
          <a routerLink="/inicio" class="logo-menu flex h-16 shrink-0 items-center gap-2.5 overflow-hidden border-b border-linea px-4">
            <img src="/marca/pae.png" alt="PAE · Programa de Alimentación Escolar" width="83" height="48" class="h-9 w-auto shrink-0" />
            <span class="texto-menu border-l border-linea pl-2.5 leading-tight whitespace-nowrap"><b class="block text-[14.5px]">SGI-PAE</b><small class="block text-[11.5px] text-tenue">Ingreso único</small></span>
          </a>
          <nav class="flex-1 overflow-x-hidden overflow-y-auto px-3 pt-2 pb-4">
            <p class="ey titulo-grupo px-2 pt-2 pb-1.5">Mi espacio</p>
            @for (i of MI_ESPACIO; track i.url) {
              <a [routerLink]="i.url" routerLinkActive="!bg-marca-50 !text-marca-700 font-semibold" class="relative mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2 whitespace-nowrap text-tinta-2 transition-colors hover:bg-slate-50 hover:text-tinta"><app-icono [n]="i.icono" class="shrink-0" /><span class="texto-menu">{{ i.t }}</span></a>
            }
            @for (g of grupos(); track g.t) {
              <p class="ey titulo-grupo px-2 pt-5 pb-1.5">{{ g.t }}</p>
              @for (i of g.items; track i.url) {
                <a [routerLink]="i.url" [class]="activa(i)" [attr.aria-current]="activa(i) ? 'page' : null" class="relative mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2 whitespace-nowrap text-tinta-2 transition-colors hover:bg-slate-50 hover:text-tinta"><app-icono [n]="i.icono" class="shrink-0" /><span class="texto-menu flex-1 truncate">{{ i.t }}</span>@if (contar(i); as n) {<span class="contador-nav" [attr.aria-label]="n + ' pendientes'">{{ n }}</span>}@if (i.paso) {<span class="paso-nav" [attr.aria-label]="'Paso ' + i.paso">{{ i.paso }}</span>}</a>
              }
            }
          </nav>
          <div class="shrink-0 border-t border-linea p-2">
            <button type="button" class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[13px] whitespace-nowrap text-tenue transition-colors hover:bg-slate-50 hover:text-tinta" [attr.aria-pressed]="menuOculto()" (click)="alternarMenu()">
              <app-icono [n]="menuOculto() ? 'menu' : 'chevron-izq'" class="shrink-0" />
              <span class="texto-menu">{{ menuOculto() ? 'Dejar el menú fijo' : 'Ocultar el menú' }}</span>
            </button>
          </div>
        </div>
      </aside>

      <div class="flex min-w-0 flex-col">
        <!-- Barra superior -->
        <header class="cabecera sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-linea bg-white/90 px-3 backdrop-blur-md sm:gap-2.5 sm:px-5">
          <button type="button" class="btn-icono -ml-1 lg:hidden" aria-label="Abrir el menú" [attr.aria-expanded]="menu()" aria-controls="menu-movil" (click)="menu.set(true)"><app-icono n="menu" [tam]="22" /></button>
          <a routerLink="/inicio" class="flex shrink-0 items-center gap-2 lg:hidden">
            <img src="/marca/pae.png" alt="PAE · Programa de Alimentación Escolar" width="83" height="48" class="h-7 w-auto" />
            <b class="hidden border-l border-linea pl-2 text-[14px] min-[420px]:block">SGI-PAE</b>
          </a>

          <!-- Buscador rápido de páginas -->
          <div class="relative hidden w-full max-w-sm md:block">
            <label class="buscador-cabecera" [class.activo]="buscando()">
              <app-icono n="buscar" [tam]="16" class="shrink-0 text-tenue" />
              <span class="solo-lector">Ir a una página</span>
              <input #buscador class="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-tenue" placeholder="Ir a…" autocomplete="off" role="combobox" aria-controls="resultados-cabecera" [attr.aria-expanded]="buscando()" [value]="busqueda()" (focus)="buscando.set(true)" (input)="busqueda.set($any($event.target).value); idx.set(0)" (keydown)="teclaBusqueda($event)" />
              <kbd class="tecla">{{ mac ? '⌘' : 'Ctrl' }} K</kbd>
            </label>
            @if (buscando()) {
              <div class="fixed inset-0 z-30" (click)="cerrarBusqueda()"></div>
              <ul id="resultados-cabecera" class="animar-aparecer absolute top-full right-0 left-0 z-40 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-linea bg-white p-1.5" role="listbox">
                @for (r of resultados(); track r.url; let i = $index) {
                  @if (i === 0 || resultados()[i - 1].grupo !== r.grupo) {
                    <li class="px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-tenue uppercase" role="presentation">{{ r.grupo }}</li>
                  }
                  <li role="option" [attr.aria-selected]="i === idx()">
                    <button type="button" class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13.5px] transition-colors" [class]="i === idx() ? 'bg-marca-50 text-marca-800' : 'text-tinta-2 hover:bg-slate-50'" (mouseenter)="idx.set(i)" (click)="ir(r.url)">
                      <span class="inline-flex size-7 shrink-0 items-center justify-center rounded-lg" [class]="i === idx() ? 'bg-white text-marca-700' : 'bg-slate-100 text-tenue'"><app-icono [n]="r.icono" [tam]="15" /></span>
                      <span class="flex-1 truncate">{{ r.t }}</span>
                      @if (i === idx()) {
                        <app-icono n="flecha-der" [tam]="14" class="text-marca-600" />
                      }
                    </button>
                  </li>
                } @empty {
                  <li class="px-3 py-6 text-center text-[13px] text-tenue">Sin coincidencias.</li>
                }
              </ul>
            }
          </div>

          <span class="ml-auto"></span>
          @if (perfiles().length > 1) {
            <app-cambio-perfil [opciones]="perfiles()" [actual]="perfilActual()?.clave" [ocupado]="cambiando()" (cambio)="cambiarPerfil($event)" />
          }
          @if (vig.restante(); as r) {
            <span class="reloj-sesion hidden sm:inline-flex" [class.por-vencer]="r.ms < 5 * 60000" [title]="r.motivo === 'inactividad' ? 'Se cierra si no hay actividad' : 'Duración máxima de la sesión'">
              <span class="punto-vivo"></span>
              <b class="num">{{ dur(r.ms) }}</b>
            </span>
          }
          <div class="relative shrink-0">
            <button type="button" class="boton-cabecera relative" aria-label="Notificaciones" [class.activo]="panel() === 'avisos'" [attr.aria-expanded]="panel() === 'avisos'" (click)="alternar('avisos')">
              <app-icono n="campana" [tam]="19" [class.campana-viva]="sinLeer() > 0" />
              @if (sinLeer() > 0) {
                <span class="absolute -top-1 -right-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-peru px-1 text-[10px] leading-[18px] font-bold text-white ring-2 ring-white num">{{ sinLeer() }}</span>
              }
            </button>
            @if (panel() === 'avisos') {
              <div class="animar-aparecer absolute right-0 z-40 mt-2 w-[min(92vw,360px)] overflow-hidden rounded-2xl border border-linea bg-white">
                <div class="flex items-center justify-between border-b border-linea px-4 py-3"><b class="text-[13.5px]">Notificaciones</b><button type="button" class="enlace text-[12.5px]" (click)="leerTodo()">Marcar como leídas</button></div>
                <ul class="max-h-80 overflow-y-auto">
                  @for (n of mias(); track n.id) {
                    <li class="flex gap-3 border-b border-linea px-4 py-3 last:border-0" [class.bg-marca-50]="!n.leida">
                      <span class="mt-1.5 size-2 shrink-0 rounded-full" [class]="n.leida ? 'bg-slate-200' : 'bg-marca-500'"></span>
                      <div class="min-w-0">
                        <p class="text-[13.5px] font-medium">{{ n.titulo }}</p>
                        <p class="text-[12.5px] text-tinta-2">{{ n.texto }}</p>
                        <p class="mt-0.5 text-[11.5px] text-tenue">{{ rel(n.t) }}</p>
                      </div>
                    </li>
                  } @empty {
                    <li class="px-4 py-10 text-center text-tenue"><app-icono n="campana" [tam]="22" class="mx-auto mb-1.5 text-slate-300" />No tienes notificaciones.</li>
                  }
                </ul>
              </div>
            }
          </div>
          @if (idp.personaActual(); as p) {
            <span class="hidden h-7 w-px bg-linea md:block" aria-hidden="true"></span>
            <div class="relative shrink-0">
              <button type="button" class="flex items-center gap-2.5 rounded-full p-1 transition-colors hover:bg-slate-50 md:pr-3" [class.bg-slate-50]="panel() === 'cuenta'" [attr.aria-expanded]="panel() === 'cuenta'" aria-label="Menú de tu cuenta" (click)="alternar('cuenta')">
                <span class="relative inline-flex rounded-full ring-2 ring-marca-100">
                  <app-avatar [nombre]="p.nombre" [foto]="p.foto" [tam]="34" />
                  <span class="absolute right-0 bottom-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-white" aria-hidden="true"></span>
                </span>
                <span class="hidden max-w-44 text-left leading-tight md:block"><b class="block truncate text-[13px]">{{ p.nombre }}</b><small class="block truncate text-[11.5px] text-tenue">{{ rol() }}</small></span>
                <app-icono n="chevron-abajo" [tam]="15" class="text-tenue transition-transform duration-300 max-md:hidden" [class.rotate-180]="panel() === 'cuenta'" />
              </button>
              @if (panel() === 'cuenta') {
                <div class="animar-aparecer absolute right-0 z-40 mt-2 w-72 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-linea bg-white">
                  @if (!confirmando()) {
                    <div class="flex items-center gap-3 border-b border-linea bg-linear-to-br from-marca-50 to-acento-50 px-4 py-3.5">
                      <app-avatar [nombre]="p.nombre" [foto]="p.foto" [tam]="40" />
                      <div class="min-w-0"><b class="block truncate text-[13.5px]">{{ p.nombre }}</b><small class="block truncate text-tinta-2">{{ rol() }}</small><small class="block truncate text-[11.5px] text-tenue">{{ p.unidad }}</small></div>
                    </div>
                    <div class="p-1.5">
                      <a routerLink="/cuenta" (click)="panel.set(null)" class="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-slate-100"><app-icono n="usuario" [tam]="16" /> Mi cuenta y sesiones</a>
                      <a routerLink="/credencial" (click)="panel.set(null)" class="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-slate-100"><app-icono n="credencial" [tam]="16" /> Ver mi pase</a>
                      <button type="button" (click)="confirmando.set(true)" class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-red-700 hover:bg-red-50"><app-icono n="salir" [tam]="16" /> Cerrar sesión en todo</button>
                    </div>
                  } @else {
                    <div class="animar-aparecer p-4" role="group" aria-labelledby="salir-t">
                      <span class="inline-flex size-10 items-center justify-center rounded-xl bg-red-50 text-red-700"><app-icono n="salir" [tam]="20" /></span>
                      <p id="salir-t" class="mt-2.5 font-semibold">¿Cerrar sesión en todo?</p>
                      @if (abiertos().length) {
                        <p class="mt-1 text-[12.5px] text-tinta-2">También en: {{ abiertos().join(', ') }}</p>
                      }
                      <div class="mt-3 grid grid-cols-2 gap-2">
                        <button type="button" class="btn btn-sm" (click)="confirmando.set(false)" [disabled]="cerrando()">Cancelar</button>
                        <button type="button" class="btn-peligro btn-sm" (click)="salir()" [disabled]="cerrando()">
                          @if (cerrando()) {
                            <app-cargando [tam]="14">Cerrando…</app-cargando>
                          } @else {
                            Sí, cerrar
                          }
                        </button>
                      </div>
                    </div>
                  }
                </div>
              }
            </div>
          }
        </header>
        @if (panel()) {
          <div class="fixed inset-0 z-20" (click)="cerrarPanel()"></div>
        }

        <!-- Aviso de sesión por vencer: una franja, no una ventana emergente -->
        @if (vig.aviso(); as a) {
          <div class="animar-aparecer flex flex-wrap items-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-[13.5px] text-amber-900" role="alert" data-sin-actividad>
            <app-icono n="reloj" />
            <span class="flex-1">{{ a.motivo === 'inactividad' ? 'Por inactividad, tu sesión se cerrará en' : 'Tu sesión llega a su duración máxima en' }} <b class="num">{{ dur(a.ms) }}</b>.{{ a.motivo === 'maximo' ? ' Guarda tu trabajo: tendrás que volver a ingresar.' : '' }}</span>
            @if (a.motivo === 'inactividad') {
              <button type="button" class="btn btn-sm" (click)="seguir()">Seguir conectado</button>
            }
          </div>
        }

        <main id="contenido" class="vt-contenido w-full min-w-0 flex-1 px-3 pt-3 pb-28 sm:px-4 sm:pt-4 lg:px-5 lg:pb-6">
          <router-outlet />
        </main>

        <footer class="hidden h-12 shrink-0 items-center gap-5 border-t border-linea bg-white px-5 text-[12.5px] whitespace-nowrap text-tenue lg:flex">
          <span class="truncate"><b class="text-tinta-2">Sistema de Gestión Integral del PAE (SGI-PAE)</b> · Ingreso único</span>
          <span class="hidden xl:inline">OpenID Connect · PKCE · JWT ES256</span>
          <span class="ml-auto">Prototipo con datos ficticios · sin servidor</span>
        </footer>
      </div>
    </div>

    <!-- Barra inferior estilo app nativa (móvil) -->
    <nav class="zona-segura-inferior fixed inset-x-0 bottom-0 z-30 grid border-t border-linea bg-white/95 backdrop-blur lg:hidden" [style.grid-template-columns]="'repeat(' + abajo().length + ', minmax(0, 1fr))'" aria-label="Navegación inferior">
      @for (i of abajo(); track i.url) {
        <a [routerLink]="i.url" routerLinkActive="!text-marca-700" #rla="routerLinkActive" [routerLinkActiveOptions]="{ exact: i.url === '/admin' ? false : !!i.exacto }" class="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-tenue">
          <span class="inline-flex h-7 w-12 items-center justify-center rounded-full transition-colors" [class.bg-marca-50]="rla.isActive"><app-icono [n]="i.icono" [tam]="20" /></span>
          {{ i.t }}
        </a>
      }
    </nav>

    <!-- Menú hamburguesa (móvil) -->
    <div class="fixed inset-0 z-[60] bg-tinta/30 backdrop-blur-[2px] transition-opacity duration-300 lg:hidden" [class.opacity-0]="!menu()" [class.pointer-events-none]="!menu()" (click)="menu.set(false)" aria-hidden="true"></div>
    <aside id="menu-movil" class="cajon fixed inset-y-0 left-0 z-[61] flex w-[min(84vw,320px)] flex-col bg-white lg:hidden" [class.abierto]="menu()" [attr.inert]="menu() ? null : ''" aria-label="Menú">
      <div class="flex items-center justify-between border-b border-linea px-4 py-3">
        <a routerLink="/inicio" class="flex items-center gap-2.5">
          <img src="/marca/pae.png" alt="PAE" width="83" height="48" class="h-8 w-auto" />
          <span class="border-l border-linea pl-2.5 leading-tight"><b class="block text-[14px]">SGI-PAE</b><small class="block text-[11px] text-tenue">Ingreso único</small></span>
        </a>
        <button type="button" class="btn-icono" aria-label="Cerrar el menú" (click)="menu.set(false)"><app-icono n="x" [tam]="20" /></button>
      </div>
      @if (idp.personaActual(); as p) {
        <div class="cajon-item mx-3 mt-3 flex items-center gap-3 rounded-2xl bg-linear-to-br from-marca-50 to-acento-50 p-3">
          <app-avatar [nombre]="p.nombre" [foto]="p.foto" [tam]="40" />
          <span class="min-w-0 leading-tight"><b class="block truncate text-[14px]">{{ p.nombre }}</b><small class="block truncate text-[12px] text-tinta-2">{{ rol() }}</small></span>
        </div>
      }
      <nav class="flex-1 overflow-y-auto px-3 pt-3 pb-4">
        <p class="ey px-2 pb-1.5">Mi espacio</p>
        @for (i of MI_ESPACIO; track i.url) {
          <a [routerLink]="i.url" routerLinkActive="!bg-marca-50 !text-marca-700 font-semibold" class="cajon-item mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-tinta-2 transition-colors hover:bg-slate-50"><app-icono [n]="i.icono" />{{ i.t }}</a>
        }
        @for (g of grupos(); track g.t) {
          <p class="ey px-2 pt-4 pb-1.5">{{ g.t }}</p>
          @for (i of g.items; track i.url) {
            <a [routerLink]="i.url" [class]="activa(i)" [attr.aria-current]="activa(i) ? 'page' : null" class="cajon-item mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-tinta-2 transition-colors hover:bg-slate-50"><app-icono [n]="i.icono" /><span class="flex-1 truncate">{{ i.t }}</span>@if (contar(i); as n) {<span class="contador-nav">{{ n }}</span>}@if (i.paso) {<span class="paso-nav" [attr.aria-label]="'Paso ' + i.paso">{{ i.paso }}</span>}</a>
          }
        }
      </nav>
      <div class="zona-segura-inferior border-t border-linea p-3">
        <button type="button" class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-red-700 hover:bg-red-50" (click)="salirDesdeMenu()"><app-icono n="salir" /> Cerrar sesión</button>
      </div>
    </aside>

    <!-- Una sola ventana a la vez -->
    @if (vig.otraVentana()) {
      <div class="fixed inset-0 z-[90] flex items-center justify-center bg-fondo/95 p-6 backdrop-blur-sm" role="alertdialog" aria-labelledby="otra-ventana-t">
        <div class="tarjeta max-w-md p-6 text-center">
          <span class="mx-auto mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-marca-50 text-marca-700"><app-icono n="monitor" [tam]="24" /></span>
          <h2 id="otra-ventana-t" class="text-[18px] font-semibold">El SGI-PAE está abierto en otra ventana</h2>
          <p class="mt-1 text-tinta-2">Por seguridad, tu política permite usar una sola ventana a la vez. Puedes seguir aquí; la otra quedará en pausa.</p>
          <button type="button" class="btn-primario mt-4" (click)="vig.tomar()">Usar en esta ventana</button>
        </div>
      </div>
    }
  `,
  styles: `
    /* El menú lateral fijo ocupa 264 px; oculto queda en una franja de íconos de 72 px. */
    @media (min-width: 1024px) {
      .marco-grid { grid-template-columns: 264px minmax(0, 1fr); transition: grid-template-columns 0.34s cubic-bezier(0.22, 0.8, 0.24, 1); }
      .marco-grid.menu-oculto { grid-template-columns: 72px minmax(0, 1fr); }
    }
    .panel-menu { position: absolute; inset: 0 auto 0 0; width: 264px; overflow: hidden; transition: width 0.34s cubic-bezier(0.22, 0.8, 0.24, 1), box-shadow 0.34s ease; }
    .panel-menu.plegado { width: 72px; }
    .panel-menu.flotando { box-shadow: 0 24px 60px -16px rgb(15 23 42 / 0.28); }
    .texto-menu, .panel-menu .paso-nav, .titulo-grupo { transition: opacity 0.22s ease 0.1s, color 0.22s ease 0.1s; }
    .logo-menu img { transition: height 0.34s cubic-bezier(0.22, 0.8, 0.24, 1); }
    .plegado .logo-menu img { height: 28px; }
    .plegado .texto-menu, .plegado .paso-nav { opacity: 0; transition-delay: 0s; }
    .titulo-grupo { position: relative; white-space: nowrap; }
    .plegado .titulo-grupo { color: transparent; transition-delay: 0s; }
    .titulo-grupo::after { content: ''; position: absolute; left: 12px; right: 12px; bottom: 10px; height: 1px; background: var(--color-linea); opacity: 0; transition: opacity 0.2s ease; }
    .plegado .titulo-grupo::after { opacity: 1; }
    /* Oculto, el contador de pendientes queda como un punto sobre el ícono. */
    .plegado .contador-nav { position: absolute; left: 28px; top: 2px; min-width: 16px; height: 15px; padding: 0 4px; font-size: 9.5px; box-shadow: 0 0 0 2px #fff; }
    @media (prefers-reduced-motion: reduce) {
      .marco-grid, .panel-menu, .texto-menu, .titulo-grupo, .logo-menu img { transition: none; }
    }
  `,
})
export class Marco {
  protected readonly idp = inject(Idp);
  protected readonly vig = inject(Vigilante);
  private readonly notif = inject(Notificaciones);
  private readonly reloj = inject(Reloj);
  private readonly router = inject(Router);
  protected readonly MI_ESPACIO = MI_ESPACIO;
  protected readonly panel = signal<'avisos' | 'cuenta' | null>(null);
  protected readonly confirmando = signal(false);
  protected readonly cerrando = signal(false);
  private readonly ui = inject(Interfaz);
  private readonly seg = inject(SegApi);
  protected readonly menu = signal(false);
  // Menú lateral oculto: se recuerda en este navegador.
  protected readonly menuOculto = signal(leerMenuOculto());
  protected readonly menuAbierto = signal(false);
  protected readonly plegado = computed(() => this.menuOculto() && !this.menuAbierto());
  private temporizadorMenu?: ReturnType<typeof setTimeout>;
  protected alternarMenu(): void {
    const oculto = !this.menuOculto();
    this.menuOculto.set(oculto);
    this.menuAbierto.set(false);
    try {
      localStorage.setItem(CLAVE_MENU, oculto ? '1' : '0');
    } catch {
      /* sin almacenamiento: solo dura esta visita */
    }
  }
  /** Se abre con una pequeña espera para no desplegarse al cruzar el mouse sin querer. */
  protected entrarMenu(ya = false): void {
    if (!this.menuOculto()) return;
    clearTimeout(this.temporizadorMenu);
    if (ya) this.menuAbierto.set(true);
    else this.temporizadorMenu = setTimeout(() => this.menuAbierto.set(true), 90);
  }
  protected salirMenu(): void {
    clearTimeout(this.temporizadorMenu);
    if (!this.menuAbierto()) return;
    this.temporizadorMenu = setTimeout(() => this.menuAbierto.set(false), 220);
  }
  protected salirFoco(e: FocusEvent): void {
    const dentro = e.relatedTarget instanceof Node && (e.currentTarget as HTMLElement).contains(e.relatedTarget);
    if (!dentro) this.salirMenu();
  }
  protected readonly cambiando = signal<string | null>(null);
  protected readonly perfiles = computed(() => {
    const p = this.idp.personaActual();
    return p ? this.seg.opciones(p.sub, 'consola') : [];
  });
  protected readonly perfilActual = computed(() => {
    const p = this.idp.personaActual();
    if (!p) return undefined;
    const ops = this.perfiles();
    return ops.find((o) => o.clave === this.seg.eleccion(p.sub, 'consola')) ?? ops[0];
  });
  // Buscador rápido de la cabecera
  protected readonly mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  private readonly buscador = viewChild<ElementRef<HTMLInputElement>>('buscador');
  protected readonly busqueda = signal('');
  protected readonly buscando = signal(false);
  protected readonly idx = signal(0);
  protected readonly resultados = computed(() => {
    const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const q = norm(this.busqueda().trim());
    const permisos = this.vig.contexto().permisos;
    const rapidas: (ItemNav & { grupo: string })[] = [
      ...(permisos.has('identidades.crear') ? [{ t: 'Nuevo usuario', url: '/admin/identidades/nueva', icono: 'usuario-mas', grupo: 'Acciones rápidas' }] : []),
      ...(permisos.has('aplicativos') ? [{ t: 'Nuevo aplicativo', url: '/admin/aplicativos/nuevo', icono: 'mas', grupo: 'Acciones rápidas' }] : []),
      ...(permisos.has('identidades.importar') ? [{ t: 'Importar usuarios (CSV)', url: '/admin/identidades/importar', icono: 'descargar', grupo: 'Acciones rápidas' }] : []),
      ...(permisos.has('accesos.asignar') ? [{ t: 'Dar acceso a un grupo o a varias personas', url: '/admin/accesos/dar', icono: 'llave', grupo: 'Acciones rápidas' }] : []),
      ...(permisos.has('unidades') ? [{ t: 'Nueva unidad', url: '/admin/unidades/nueva', icono: 'edificio', grupo: 'Acciones rápidas' }] : []),
      ...(permisos.has('delegaciones') ? [{ t: 'Nombrar responsable de accesos de la unidad', url: '/admin/organizadores', icono: 'red', grupo: 'Acciones rápidas', claves: 'delegar encargado representante permiso registrar usuarios compañeros dar accesos' }] : []),
      ...(permisos.has('revisiones') ? [{ t: 'Nueva revisión periódica de accesos', url: '/admin/revisiones/nueva', icono: 'escudo-check', grupo: 'Acciones rápidas' }] : []),
      ...(permisos.has('reemplazos') ? [{ t: 'Reemplazo por vacaciones o licencia', url: '/admin/accesos/reemplazos', icono: 'reloj', grupo: 'Acciones rápidas' }] : []),
      ...(permisos.has('restricciones') ? [{ t: 'Prohibir una combinación de perfiles', url: '/admin/restricciones', icono: 'prohibido', grupo: 'Acciones rápidas' }] : []),
    ];
    return [...MI_ESPACIO.map((i) => ({ ...i, grupo: 'Mi espacio' })), ...this.grupos().flatMap((g) => g.items.map((i) => ({ ...i, grupo: g.t }))), ...rapidas].filter((i) => !q || q.split(/\s+/).every((w) => norm(`${i.t} ${i.claves ?? ''}`).includes(w)));
  });
  protected readonly abiertos = computed(() => (this.idp.sesionActual()?.clientes ?? []).map((c) => this.idp.cliente(c)?.nombre ?? c));

  private readonly url = toSignal(this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)), { initialValue: this.router.url });
  protected readonly admin = computed(() => ADMIN.filter((i) => visible(i, this.vig.contexto().permisos)));
  protected readonly grupos = computed(() => {
    const p = this.vig.contexto().permisos;
    return GRUPOS_ADMIN.map((g) => ({ t: g.t, items: g.items.map((i) => visible(i, p)).filter((i): i is ItemNav => !!i) })).filter((g) => g.items.length);
  });
  /** Lo que espera a esta persona en Por aprobar: pedidos que puede decidir y accesos que le toca revisar. */
  protected readonly porAprobar = computed(() => {
    const yo = this.idp.personaActual()?.sub ?? '';
    return porDecidir(this.seg, yo, this.vig.contexto().permisos) + porRevisar(this.seg, yo);
  });
  protected contar(i: ItemNav): number {
    return i.contador === 'aprobar' ? this.porAprobar() : 0;
  }
  private readonly ruta = computed(() => this.url().split(/[?#]/)[0]);
  /** Clases de la entrada abierta: también cuenta cuando estás en una de sus pestañas. */
  protected activa(i: ItemNav): string {
    return coincide(i, this.ruta()) ? '!bg-marca-50 !text-marca-700 font-semibold' : '';
  }
  protected readonly abajo = computed<ItemNav[]>(() => [
    { t: 'Inicio', url: '/inicio', icono: 'inicio' },
    { t: 'Mi pase', url: '/credencial', icono: 'credencial' },
    ...(this.admin().length ? [{ t: 'Admin', url: '/admin', icono: 'escudo' }] : [{ t: 'Pedir acceso', url: '/solicitudes', icono: 'enviar' }]),
    { t: 'Cuenta', url: '/cuenta', icono: 'usuario' },
  ]);
  protected readonly mias = computed(() => {
    const p = this.idp.personaActual();
    return p ? this.notif.de(p.sub) : [];
  });
  protected readonly sinLeer = computed(() => this.mias().filter((n) => !n.leida).length);
  protected readonly rol = computed(() => {
    const c = this.vig.contexto();
    return c.rol ? c.rolNombre : this.tipo();
  });
  protected readonly tipo = computed(() => {
    const p = this.idp.personaActual();
    return p ? nombreTipo(p.tipo) : '';
  });

  constructor() {
    effect(() => {
      this.url();
      untracked(() => this.menu.set(false));
    });
    effect(() => {
      document.documentElement.style.overflow = this.menu() ? 'hidden' : '';
    });
    let visto = this.ui.pedirSalida();
    effect(() => {
      const n = this.ui.pedirSalida();
      if (n !== visto) {
        visto = n;
        untracked(() => {
          this.panel.set('cuenta');
          this.confirmando.set(true);
        });
      }
    });
  }

  protected async cambiarPerfil(clave: string): Promise<void> {
    this.cambiando.set(clave);
    await esperar(600);
    const op = this.vig.elegirPerfil('consola', clave);
    this.cambiando.set(null);
    if (!op) return;
    this.ui.avisar(`Ahora trabajas como ${op.nombre}`, 'ok');
    const url = this.router.url.split('?')[0];
    const item = [...ADMIN].reverse().find((i) => coincide(i, url));
    const permisos = this.vig.contexto().permisos;
    if (url.startsWith('/admin') && (!item || !visible(item, permisos))) void this.router.navigateByUrl(permisos.has('consola') ? '/admin' : '/inicio');
  }
  protected abrirBusqueda(e: Event): void {
    e.preventDefault();
    this.buscador()?.nativeElement.focus();
  }
  protected cerrarBusqueda(): void {
    this.buscando.set(false);
    this.busqueda.set('');
    this.idx.set(0);
  }
  protected teclaBusqueda(e: KeyboardEvent): void {
    const n = this.resultados().length;
    if (e.key === 'ArrowDown') this.idx.set(n ? (this.idx() + 1) % n : 0);
    else if (e.key === 'ArrowUp') this.idx.set(n ? (this.idx() - 1 + n) % n : 0);
    else if (e.key === 'Enter') {
      const r = this.resultados()[this.idx()];
      if (r) this.ir(r.url);
    } else if (e.key === 'Escape') {
      this.cerrarBusqueda();
      (e.target as HTMLInputElement).blur();
    } else return;
    e.preventDefault();
  }
  protected ir(url: string): void {
    this.cerrarBusqueda();
    this.buscador()?.nativeElement.blur();
    void this.router.navigateByUrl(url);
  }
  protected salirDesdeMenu(): void {
    this.menu.set(false);
    this.ui.confirmarSalida();
  }
  protected alternar(p: 'avisos' | 'cuenta'): void {
    this.confirmando.set(false);
    this.panel.set(this.panel() === p ? null : p);
  }
  protected cerrarPanel(): void {
    if (this.cerrando()) return;
    this.confirmando.set(false);
    this.panel.set(null);
  }
  protected async salir(): Promise<void> {
    this.cerrando.set(true);
    await new Promise((r) => setTimeout(r, 600));
    await this.vig.cerrarTodo();
    this.cerrando.set(false);
    this.confirmando.set(false);
    this.panel.set(null);
  }
  protected leerTodo(): void {
    const p = this.idp.personaActual();
    if (p) this.notif.marcarLeidas(p.sub);
  }
  protected seguir(): void {
    this.idp.tocarActividad();
  }
  protected dur(ms: number): string {
    return duracion(ms);
  }
  protected rel(t: number): string {
    return hace(t, this.reloj.ahoraSig());
  }
}
