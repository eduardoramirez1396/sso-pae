import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { fechaHora } from '@core/tiempo/fechas.util';
import { AccesosService } from '@features/accesos/services/accesos.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ReglasAccesoService } from '@features/accesos/services/reglas-acceso.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AvisosService } from '@features/avisos/services/avisos.service';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { DefAccion } from '@features/confirmaciones/models/accion.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { ambitoDe } from '@features/unidades/utils/unidad.util';
import { MIGA_USUARIOS } from '../data/migas.data';
import { BorradorIdentidad } from '../models/borradores-usuario.model';
import { documentoTexto } from '../utils/nombre.util';
import { CredencialesService } from './credenciales.service';
import { TiposUsuarioService } from './tipos-usuario.service';
import { UsuariosService } from './usuarios.service';
import { VistaPersonaService } from './vista-persona.service';

@Injectable({ providedIn: 'root' })
export class AccionesAltaService {
  private readonly borradoresService = inject(BorradoresService);
  private readonly politicasService = inject(PoliticasService);
  private readonly permisosService = inject(PermisosService);
  private readonly sesionesService = inject(SesionesService);
  private readonly catalogosService = inject(CatalogosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly responsablesService = inject(ResponsablesService);
  private readonly usuariosService = inject(UsuariosService);
  private readonly accesosService = inject(AccesosService);
  private readonly reglasAccesoService = inject(ReglasAccesoService);
  private readonly refsService = inject(RefsService);
  private readonly credencialesService = inject(CredencialesService);
  private readonly vistaPersonaService = inject(VistaPersonaService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly avisosService = inject(AvisosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly acciones: Record<string, DefAccion> = {
    'crear-identidad': {
      tipoRef: 'borrador',
      permiso: 'identidades.crear',
      vista: (id) => {
        const b = this.borradoresService.leer<BorradorIdentidad>(id, 'identidad');
        if (!b) return null;
        const pol = this.politicasService.politica(b.tipo);
        const sigue = !b.volver && this.permisosService.contexto(this.sesionesService.personaActual()?.sub).permisos.has('accesos.asignar');
        return {
          titulo: 'Confirmar el nuevo usuario',
          descripcion: sigue
            ? 'Paso 1 de 2. Revisa los datos. Al confirmar se crea la cuenta y pasas a elegir qué podrá usar.'
            : 'Revisa los datos. Al confirmar, se crea la cuenta y se le avisa a su correo cómo ingresar.',
          objeto: {
            titulo: b.nombre,
            subtitulo: [b.cargo, b.unidad].filter(Boolean).join(' · '),
            datos: [
              [
                'Documento',
                documentoTexto({ tipoDocumento: b.persona.tipoDocumento || undefined, numeroDocumento: b.persona.numeroDocumento }),
              ],
              ['Usuario', b.usuario],
              ['Correo institucional', b.correo],
              ...(b.correoPersonal ? [['Correo personal', b.correoPersonal] as [string, string]] : []),
              ...(b.foto ? [['Foto', 'Sí'] as [string, string]] : []),
              ['Tipo de usuario', this.tiposUsuarioService.nombre(b.tipo)],
              ...(b.modalidad
                ? [['Modalidad de trabajo', this.catalogosService.nombre('modalidad', b.modalidad)] as [string, string]]
                : []),
              [
                'Accesos',
                [
                  ...b.perfiles.map((p) => `${this.perfilesService.perfil(p)?.nombre ?? p} (${b.ambitos?.[p] ?? ambitoDe(b.unidad)})`),
                  ...(b.automaticos ?? []).map((t) => `${t} (por su grupo)`),
                ].join(', ') || (sigue ? 'Los eliges en el paso 2' : 'Se dan después, en Accesos'),
              ],
            ],
          },
          consecuencias: [
            `Su política: doble factor ${pol.dobleFactor}, sesión de ${pol.sesionMin / 60} h, bloqueo a los ${pol.intentos} intentos.`,
            pol.metodoIngreso === 'directorio' && !this.tiposUsuarioService.esExterno(b.tipo)
              ? 'Ingresa con su usuario y contraseña de red.'
              : pol.primeraClave === 'documento' && b.persona.numeroDocumento
                ? 'Su primera contraseña es su número de documento: debe cambiarla al ingresar (vence en 72 h).'
                : 'Crea su contraseña con el enlace (vence en 24 h). Nadie más la conoce.',
            'La credencial no llevará sus perfiles: se consultan aparte.',
          ],
          motivo: false,
          confirmar: sigue ? 'Crear y elegir accesos' : 'Crear usuario',
          tono: 'primario',
          icono: 'usuario-mas',
          migas: [MIGA_ADMIN, MIGA_USUARIOS, { t: 'Nuevo usuario', url: `/admin/identidades/nueva?b=${id}` }, { t: 'Confirmar' }],
          volver: `/admin/identidades/nueva?b=${id}`,
        };
      },
      autorizado: (id, a) => {
        const b = this.borradoresService.leer<BorradorIdentidad>(id, 'identidad');
        const c = this.permisosService.contexto(a);
        if (!b || !c.permisos.has('identidades.crear')) return false;
        if (c.rol === 'organizador')
          return (
            b.unidad === c.unidad &&
            !!c.delegacion?.tipos.includes(b.tipo) &&
            b.perfiles.every((p) => this.responsablesService.delegable(c.delegacion, p) && (b.ambitos?.[p] ?? b.unidad) === c.unidad)
          );
        return true;
      },
      ejecutar: async (id, _m, actor) => {
        const b = this.borradoresService.leer<BorradorIdentidad>(id, 'identidad')!;
        const pendiente = !!actor.comoOrganizador;
        this.catalogosService.exigirVigentes(b.persona.grado, b.modalidad);
        const r = await this.usuariosService.altaIdentidad(b, actor, pendiente);
        if (!r.ok) throw new Error(r.mensaje);
        for (const p of b.perfiles) this.accesosService.asignar(r.identidad.sub, p, b.ambitos?.[p] ?? ambitoDe(b.unidad), actor);
        const auto = this.reglasAccesoService.aplicarReglas(r.identidad.sub, actor);
        if (pendiente) this.avisarAprobadores(1, actor);
        this.borradoresService.borrar(id);
        const sigue = !b.volver && this.permisosService.contexto(actor.sub).permisos.has('accesos.asignar');
        const ref = this.refsService.de('identidad', r.identidad.sub);
        const extra =
          (auto ? ` Recibió ${auto} acceso${auto === 1 ? '' : 's'} de grupo automáticamente.` : '') +
          (sigue ? (pendiente ? ' Puedes dejar listos sus accesos: los usará cuando se apruebe.' : ' Ahora elige qué podrá usar.') : '');
        return {
          mensaje:
            (pendiente
              ? `Se pidió el alta de ${r.identidad.nombre}. Queda por aprobar.`
              : `Se creó la cuenta de ${r.identidad.nombre}. ${({ red: 'Ingresa con su cuenta de red.', documento: 'Ingresa con su número de documento y lo cambia al entrar.', enlace: 'Ya le llegó el correo para crear su contraseña.' } as const)[this.credencialesService.modoClave(r.identidad)]}`) +
            extra,
          ir: b.volver?.startsWith('/admin/')
            ? `${b.volver}${b.volver.includes('?') ? '&' : '?'}nuevo=${ref}`
            : sigue
              ? `/admin/accesos/dar?modo=una&nuevo=${ref}`
              : `/admin/identidades/${ref}`,
        };
      },
    },
    importar: {
      tipoRef: 'borrador',
      permiso: 'identidades.importar',
      vista: (id) => {
        const filas = this.borradoresService.leer<BorradorIdentidad[]>(id, 'importacion');
        if (!filas?.length) return null;
        const porTipo = new Map<string, number>();
        filas.forEach((f) =>
          porTipo.set(this.tiposUsuarioService.nombre(f.tipo), (porTipo.get(this.tiposUsuarioService.nombre(f.tipo)) ?? 0) + 1),
        );
        return {
          titulo: `Importar ${filas.length} ${filas.length === 1 ? 'usuario' : 'usuarios'}`,
          descripcion: 'Solo se importan las filas válidas de la vista previa. A cada persona le llega su propio aviso de activación.',
          objeto: {
            titulo: `${filas.length} filas válidas`,
            subtitulo: [...new Set(filas.map((f) => f.unidad))].join(' · '),
            datos: [...porTipo.entries()].map(([t, n]) => [t, String(n)] as [string, string]),
          },
          consecuencias: [
            'Cada cuenta queda con la política de su tipo de usuario.',
            'Las contraseñas las crea cada persona: el archivo no lleva contraseñas.',
            'Queda en la bitácora una línea por cada alta.',
          ],
          motivo: false,
          confirmar: 'Importar',
          tono: 'primario',
          icono: 'descargar',
          migas: [MIGA_ADMIN, MIGA_USUARIOS, { t: 'Importar', url: '/admin/identidades/importar' }, { t: 'Confirmar' }],
          volver: '/admin/identidades/importar',
        };
      },
      autorizado: (id, a) => {
        const filas = this.borradoresService.leer<BorradorIdentidad[]>(id, 'importacion');
        const c = this.permisosService.contexto(a);
        if (!filas || !c.permisos.has('identidades.importar')) return false;
        if (c.rol === 'organizador') return filas.every((f) => f.unidad === c.unidad && !!c.delegacion?.tipos.includes(f.tipo));
        return true;
      },
      ejecutar: async (id, _m, actor) => {
        const filas = this.borradoresService.leer<BorradorIdentidad[]>(id, 'importacion')!;
        const pendiente = !!actor.comoOrganizador;
        let n = 0;
        for (const f of filas) {
          if (!this.catalogosService.valido('grado', f.persona.grado || undefined)) f.persona.grado = '';
          const r = await this.usuariosService.altaIdentidad(f, actor, pendiente);
          if (r.ok) {
            n++;
            this.reglasAccesoService.aplicarReglas(r.identidad.sub, actor);
          }
        }
        if (pendiente && n) this.avisarAprobadores(n, actor);
        this.borradoresService.borrar(id);
        const saltadas = filas.length - n;
        const nota = saltadas
          ? ` ${saltadas} ${saltadas === 1 ? 'fila no se importó porque otra persona se registró' : 'filas no se importaron porque otras personas se registraron'} con el mismo usuario, correo o documento mientras tanto.`
          : '';
        return {
          mensaje: (pendiente ? `Se pidieron ${n} altas. Quedan por aprobar.` : `Se importaron ${n} usuarios.`) + nota,
          ir: '/admin/identidades',
        };
      },
    },
    'aprobar-alta': {
      tipoRef: 'identidad',
      permiso: 'identidades.aprobar',
      vista: (sub) => {
        const p = this.vistaPersonaService.persona(sub);
        if (!p || p.i.estado !== 'pendiente') return null;
        return {
          titulo: `Aprobar el alta de ${p.i.nombre}`,
          descripcion: `La pidió ${p.i.creadoPor} el ${fechaHora(p.i.creado)}.`,
          objeto: {
            ...p.objeto,
            datos: [
              ...p.objeto.datos.slice(0, 2),
              ['Correo', p.i.correo],
              [
                'Accesos pedidos',
                this.consultaAccesosService
                  .asignacionesDe(sub)
                  .map((a) => this.perfilesService.perfil(a.perfil)?.nombre ?? a.perfil)
                  .join(', ') || 'Ninguno',
              ],
            ],
          },
          consecuencias: ['La cuenta pasa a activa y recibe el aviso de activación.', 'Quien pidió el alta recibe una notificación.'],
          motivo: false,
          confirmar: 'Aprobar alta',
          tono: 'primario',
          icono: 'usuario-check',
          migas: [...p.migas, { t: 'Aprobar' }],
          volver: p.volver,
        };
      },
      autorizado: (sub, a) => this.vistaPersonaService.sobreIdentidad('identidades.aprobar', sub, a),
      ejecutar: async (sub, _m, actor) => (
        await this.usuariosService.aprobarAlta(sub, actor),
        { mensaje: 'Alta aprobada.', ir: '/admin/identidades' }
      ),
    },
    'rechazar-alta': {
      tipoRef: 'identidad',
      permiso: 'identidades.aprobar',
      vista: (sub) => {
        const p = this.vistaPersonaService.persona(sub);
        if (!p || p.i.estado !== 'pendiente') return null;
        return {
          titulo: `Rechazar el alta de ${p.i.nombre}`,
          descripcion: `La pidió ${p.i.creadoPor}.`,
          objeto: p.objeto,
          consecuencias: ['La cuenta no se activa.', 'Quien pidió el alta recibe el motivo.'],
          motivo: true,
          confirmar: 'Rechazar alta',
          tono: 'peligro',
          icono: 'prohibido',
          migas: [...p.migas, { t: 'Rechazar' }],
          volver: p.volver,
        };
      },
      autorizado: (sub, a) => this.vistaPersonaService.sobreIdentidad('identidades.aprobar', sub, a),
      ejecutar: async (sub, motivo, actor) => (
        this.usuariosService.rechazarAlta(sub, motivo, actor),
        { mensaje: 'Alta rechazada.', ir: '/admin/identidades' }
      ),
    },
  };

  private avisarAprobadores(n: number, actor: Actor): void {
    this.avisosService.avisarEvento(
      'alta_pendiente',
      this.permisosService.aprobadores(),
      n === 1 ? 'Un alta espera tu aprobación' : `${n} altas esperan tu aprobación`,
      `Las pidió ${actor.nombre}${actor.comoOrganizador ? ` (responsable de accesos de ${actor.comoOrganizador})` : ''}.`,
      'info',
      '/admin/identidades',
    );
  }
}
