import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { fecha } from '@core/tiempo/fechas.util';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ReglasAccesoService } from '@features/accesos/services/reglas-acceso.service';
import { DefAccion } from '@features/confirmaciones/models/accion.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { SolicitudesService } from '@features/solicitudes/services/solicitudes.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { BorradorAplicativo, BorradorEstructura, BorradorPerfil } from '../models/borradores-aplicativo.model';
import { rutasDe } from '../utils/estructura.util';
import { motivosEstadoAplicativo } from '../utils/motivos-estado.util';
import { AplicativosService } from './aplicativos.service';
import { ConsultaAplicativosService } from './consulta-aplicativos.service';
import { ConsultaConexionesService } from './consulta-conexiones.service';
import { EdicionAplicativoService } from './edicion-aplicativo.service';
import { EstructurasService } from './estructuras.service';
import { PerfilesService } from './perfiles.service';

@Injectable({ providedIn: 'root' })
export class AccionesAplicativosService {
  private readonly borradoresService = inject(BorradoresService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly refsService = inject(RefsService);
  private readonly permisosService = inject(PermisosService);
  private readonly aplicativosService = inject(AplicativosService);
  private readonly estructurasService = inject(EstructurasService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly edicionAplicativoService = inject(EdicionAplicativoService);
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly consultaConexionesService = inject(ConsultaConexionesService);
  private readonly solicitudesService = inject(SolicitudesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly reglasAccesoService = inject(ReglasAccesoService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly acciones: Record<string, DefAccion> = {
    'guardar-aplicativo': {
      tipoRef: 'borrador',
      permiso: 'aplicativos',
      vista: (id) => {
        const c = this.borradoresService.leer<BorradorAplicativo>(id, 'cliente');
        if (!c) return null;
        const existe = !!this.consultaAplicativosService.cliente(c.clientId);
        return {
          titulo: existe ? `Guardar cambios en ${c.nombre}` : `Registrar ${c.nombre}`,
          descripcion: 'Aplicativo cliente OIDC del PAE: flujo de código con PKCE obligatorio (S256) y sin pantalla de consentimiento.',
          objeto: {
            titulo: c.nombre,
            subtitulo: c.clientId,
            datos: [
              ['Tipo', c.tipo === 'spa' ? 'Web (cliente público)' : 'Móvil (cliente público)'],
              ['Direcciones de retorno', c.uris.join(' · ')],
              ['Retorno al salir', c.urisSalida.join(' · ') || '—'],
              ['Estado', c.estado === 'activo' ? 'Activo' : 'Inactivo'],
              ...(c.responsable ? [['Unidad responsable', c.responsable] as [string, string]] : []),
              ...(c.estructura?.length
                ? [
                    [
                      'Estructura',
                      `${c.estructura.length} módulos · ${c.estructura.reduce((n, m) => n + m.opciones.length, 0)} opciones · ${rutasDe(c.estructura).length} acciones`,
                    ] as [string, string],
                  ]
                : []),
              ...(c.perfilesNuevos?.length
                ? [['Perfiles', c.perfilesNuevos.map((p) => `${p.nombre} (${p.permisos.length})`).join(', ')] as [string, string]]
                : []),
              ...(c.perfiles?.length ? [['Perfiles', c.perfiles.join(', ')] as [string, string]] : []),
            ],
          },
          consecuencias: [
            'Solo se aceptan las direcciones de retorno registradas, comparadas de forma exacta.',
            'El aplicativo valida la credencial con el JWKS: no necesita secreto.',
            ...(c.estructura?.length
              ? [`Queda con ${c.estructura.length} módulos y ${c.perfilesNuevos?.length ?? 0} perfiles con sus permisos: listo para usar.`]
              : []),
            ...(c.perfilesNuevos?.length || c.perfiles?.length
              ? ['Después, en Usuarios, das estos perfiles a cada persona y el aplicativo aparece en su inicio.']
              : []),
          ],
          motivo: false,
          confirmar: existe ? 'Guardar cambios' : 'Registrar aplicativo',
          tono: 'primario',
          icono: 'capas',
          migas: [MIGA_ADMIN, { t: 'Aplicativos', url: '/admin/aplicativos' }, { t: c.nombre }, { t: 'Confirmar' }],
          volver: existe
            ? `/admin/aplicativos/${this.refsService.de('cliente', c.clientId)}/editar`
            : `/admin/aplicativos/nuevo?borrador=${id}`,
        };
      },
      autorizado: (_id, a) => this.permisosService.puede(a, 'aplicativos'),
      ejecutar: async (id, _m, actor) => {
        const { perfiles, tiposPerfil, estructura, perfilesNuevos, ...c } = this.borradoresService.leer<BorradorAplicativo>(id, 'cliente')!;
        const existia = !!this.consultaAplicativosService.cliente(c.clientId);
        this.aplicativosService.guardarCliente(c, actor);
        if (estructura?.length)
          this.estructurasService.guardarEstructura(
            c.clientId,
            estructura,
            [`estructura inicial con ${estructura.length} módulos y ${rutasDe(estructura).length} acciones`],
            actor,
          );
        for (const p of perfilesNuevos ?? [])
          this.perfilesService.guardarPerfil(
            {
              app: c.clientId,
              nombre: p.nombre,
              descripcion: `Perfil de ${p.nombre.toLowerCase()} en el aplicativo.`,
              tipos: p.tipos,
              permisos: p.permisos,
            },
            actor,
          );
        if (perfiles?.length) this.perfilesService.agregarPerfiles(c.clientId, perfiles, tiposPerfil ?? ['personal_pae']);
        this.borradoresService.borrar(id);
        const ref = this.refsService.de('cliente', c.clientId);
        if (existia) return { mensaje: 'Aplicativo actualizado.', ir: `/admin/aplicativos/${ref}` };
        return estructura?.length
          ? { mensaje: 'Aplicativo registrado y listo para usar.', ir: `/admin/aplicativos/${ref}` }
          : { mensaje: 'Aplicativo registrado. Ahora arma su estructura.', ir: `/admin/aplicativos/${ref}?pestana=estructura` };
      },
    },
    'guardar-estructura': {
      tipoRef: 'borrador',
      permiso: 'aplicativos',
      vista: (id) => {
        const b = this.borradoresService.leer<BorradorEstructura>(id, 'estructura');
        const c = b && this.consultaAplicativosService.cliente(b.app);
        if (!b || !c) return null;
        const ref = this.refsService.de('cliente', c.clientId);
        const opciones = b.modulos.reduce((n, m) => n + m.opciones.length, 0);
        const validas = new Set(rutasDe(b.modulos));
        const pierden = this.perfilesService.catalogo().filter((p) => p.app === b.app && (p.permisos ?? []).some((r) => !validas.has(r)));
        return {
          titulo: `Guardar la estructura de ${c.nombre}`,
          descripcion: `${b.cambios.length} ${b.cambios.length === 1 ? 'cambio' : 'cambios'} en módulos, opciones y acciones.`,
          objeto: {
            titulo: c.nombre,
            subtitulo: c.clientId,
            datos: [
              ['Módulos', String(b.modulos.length)],
              ['Opciones', String(opciones)],
              ['Acciones', String(validas.size)],
            ],
          },
          consecuencias: [
            ...b.cambios.slice(0, 8).map((x) => x.charAt(0).toUpperCase() + x.slice(1) + '.'),
            ...(b.cambios.length > 8 ? [`Y ${b.cambios.length - 8} cambios más.`] : []),
            ...(pierden.length ? [`Se quitan las acciones eliminadas de: ${pierden.map((p) => p.nombre).join(', ')}.`] : []),
            'Las acciones desactivadas se niegan desde la siguiente consulta del aplicativo.',
          ],
          motivo: false,
          confirmar: 'Guardar estructura',
          tono: 'primario',
          icono: 'arbol',
          migas: [
            MIGA_ADMIN,
            { t: 'Aplicativos', url: '/admin/aplicativos' },
            { t: c.nombre, url: `/admin/aplicativos/${ref}` },
            { t: 'Confirmar' },
          ],
          volver: `/admin/aplicativos/${ref}?pestana=estructura`,
        };
      },
      autorizado: (_id, a) => this.permisosService.puede(a, 'aplicativos'),
      ejecutar: async (id, _m, actor) => {
        const b = this.borradoresService.leer<BorradorEstructura>(id, 'estructura')!;
        this.estructurasService.guardarEstructura(b.app, b.modulos, b.cambios, actor);
        this.edicionAplicativoService.descartarEstructura(b.app);
        this.borradoresService.borrar(id);
        return { mensaje: 'Estructura guardada.', ir: `/admin/aplicativos/${this.refsService.de('cliente', b.app)}?pestana=estructura` };
      },
    },
    'guardar-perfil': {
      tipoRef: 'borrador',
      permiso: 'aplicativos',
      vista: (id) => {
        const b = this.borradoresService.leer<BorradorPerfil>(id, 'perfil');
        const c = b && this.consultaAplicativosService.cliente(b.app);
        if (!b || !c) return null;
        const ref = this.refsService.de('cliente', c.clientId);
        const antes = b.id ? this.perfilesService.perfil(b.id) : undefined;
        const previos = new Set(antes?.permisos ?? []);
        const mas = b.permisos.filter((r) => !previos.has(r));
        const menos = [...previos].filter((r) => !b.permisos.includes(r));
        const nombreRuta = (r: string) => this.estructurasService.recurso(b.app, r).texto;
        const personas = b.id
          ? new Set(
              this.seguridadStore
                .valor()
                .asignaciones.filter((a) => a.perfil === b.id)
                .map((a) => a.sub),
            ).size
          : 0;
        const lista = (rs: string[]) => rs.slice(0, 4).map(nombreRuta).join('; ') + (rs.length > 4 ? ` y ${rs.length - 4} más` : '');
        return {
          titulo: b.id ? `Guardar el perfil ${b.nombre}` : `Crear el perfil ${b.nombre}`,
          descripcion: `Perfil de ${c.nombre}.`,
          objeto: {
            titulo: b.nombre,
            subtitulo: c.nombre,
            datos: [
              ['Tipos de usuario', this.tiposUsuarioService.nombres(b.tipos)],
              ['Permisos', String(b.permisos.length)],
              ...(b.id ? [['Personas con este perfil', String(personas)] as [string, string]] : []),
            ],
          },
          consecuencias: [
            ...(mas.length ? [`Gana ${mas.length}: ${lista(mas)}.`] : []),
            ...(menos.length ? [`Pierde ${menos.length}: ${lista(menos)}.`] : []),
            ...(b.id && personas
              ? [`Aplica de inmediato a ${personas} ${personas === 1 ? 'persona' : 'personas'}, sin volver a ingresar.`]
              : []),
            ...(!b.id ? ['Nadie lo tiene todavía. Después se lo das a las personas con Dar este perfil.'] : []),
          ],
          motivo: false,
          confirmar: b.id ? 'Guardar perfil' : 'Crear perfil',
          tono: 'primario',
          icono: 'credencial',
          migas: [
            MIGA_ADMIN,
            { t: 'Aplicativos', url: '/admin/aplicativos' },
            { t: c.nombre, url: `/admin/aplicativos/${ref}` },
            { t: 'Confirmar' },
          ],
          volver: `/admin/aplicativos/${ref}?pestana=perfiles`,
        };
      },
      autorizado: (_id, a) => this.permisosService.puede(a, 'aplicativos'),
      ejecutar: async (id, _m, actor) => {
        const b = this.borradoresService.leer<BorradorPerfil>(id, 'perfil')!;
        const pid = this.perfilesService.guardarPerfil(b, actor);
        this.edicionAplicativoService.fijarPerfil(b.app, null);
        this.borradoresService.borrar(id);
        return {
          mensaje: b.id ? 'Perfil guardado.' : 'Perfil creado. Ya puedes darlo a las personas.',
          ir: `/admin/aplicativos/${this.refsService.de('cliente', b.app)}?pestana=perfiles&perfil=${this.refsService.de('perfil', pid)}`,
        };
      },
    },
    'alternar-aplicativo': {
      tipoRef: 'cliente',
      permiso: 'aplicativos',
      vista: (id) => {
        const c = this.consultaAplicativosService.cliente(id);
        if (!c) return null;
        const baja = c.estado === 'activo';
        const personas = new Set(this.consultaAccesosService.personasCon(id).map((a) => a.sub)).size;
        const conexiones = this.consultaConexionesService.conexiones().filter((x) => x.aplicativo === id && x.estado === 'activa');
        const pedidos = this.solicitudesService
          .solicitudes()
          .filter((s) => s.estado === 'pendiente' && this.perfilesService.perfil(s.perfil)?.app === id).length;
        const url = `/admin/aplicativos/${this.refsService.de('cliente', id)}`;
        return {
          titulo: baja ? `Dar de baja ${c.nombre}` : `Activar ${c.nombre}`,
          descripcion: '',
          objeto: {
            titulo: c.nombre,
            subtitulo: c.clientId,
            datos: [
              ['Personas con acceso', String(personas)],
              ['Perfiles', String(this.perfilesService.catalogo().filter((p) => p.app === id).length)],
              ...(conexiones.length ? [['Conexiones', conexiones.map((x) => x.nombre).join(', ')] as [string, string]] : []),
              ...(pedidos ? [['Solicitudes por decidir', String(pedidos)] as [string, string]] : []),
              ...(!baja && c.baja ? [['De baja desde', fecha(c.baja)] as [string, string]] : []),
              ...(!baja && c.motivoBaja ? [['Motivo de la baja', c.motivoBaja] as [string, string]] : []),
            ],
          },
          consecuencias: baja
            ? [
                personas
                  ? `${personas === 1 ? '1 persona deja' : `${personas} personas dejan`} de poder entrar. Sus accesos no se borran.`
                  : 'Nadie podrá entrar.',
                'No se podrán agregar módulos, perfiles ni accesos. Sí se podrá cambiar su nombre y sus datos.',
                ...(conexiones.length ? ['Sus conexiones con otros sistemas dejan de funcionar.'] : []),
                'Puedes volver a activarlo cuando quieras.',
              ]
            : [
                personas
                  ? `${personas === 1 ? '1 persona vuelve' : `${personas} personas vuelven`} a entrar con los accesos que tenían.`
                  : 'Ya se podrá entrar.',
                'Se pueden agregar módulos, perfiles y accesos otra vez.',
              ],
          motivo: true,
          sugerencias: motivosEstadoAplicativo(!baja, { nombre: c.nombre, personas, motivoBaja: c.motivoBaja }),
          confirmar: baja ? 'Dar de baja' : 'Activar',
          tono: baja ? 'peligro' : 'primario',
          icono: 'capas',
          migas: [
            MIGA_ADMIN,
            { t: 'Aplicativos', url: '/admin/aplicativos' },
            { t: c.nombre, url },
            { t: baja ? 'Dar de baja' : 'Activar' },
          ],
          volver: url,
        };
      },
      autorizado: (_id, a) => this.permisosService.puede(a, 'aplicativos'),
      ejecutar: async (id, motivo, actor) => {
        const c = this.consultaAplicativosService.cliente(id)!;
        const desde = c.baja;
        const baja = c.estado === 'activo';
        this.aplicativosService.alternarCliente(id, motivo, actor);
        if (baja) {
          this.edicionAplicativoService.descartarEstructura(id);
          this.edicionAplicativoService.fijarPerfil(id, null);
        } else if (desde) this.darLoPendiente(id, desde, actor);
        return {
          mensaje: baja ? `${c.nombre} quedó de baja.` : `${c.nombre} está activo otra vez.`,
          ir: `/admin/aplicativos/${this.refsService.de('cliente', id)}`,
        };
      },
    },
  };

  private darLoPendiente(app: string, desde: number, actor: Actor): void {
    for (const i of this.consultaUsuariosService.identidades())
      if (i.estado === 'activa' && i.creado >= desde) this.reglasAccesoService.aplicarReglas(i.sub, actor, app);
  }
}
