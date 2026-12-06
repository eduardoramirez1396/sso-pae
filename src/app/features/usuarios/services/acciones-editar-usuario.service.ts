import { inject, Injectable } from '@angular/core';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { volverSeguro } from '@core/navegacion/volver.util';
import { fecha } from '@core/tiempo/fechas.util';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { DefAccion } from '@features/confirmaciones/models/accion.model';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { MIGA_USUARIOS } from '../data/migas.data';
import { BorradorPersona } from '../models/borradores-usuario.model';
import { CuentaPersona } from '../models/cuenta-persona.model';
import { Identidad } from '../models/identidad.model';
import { DatosPersona } from '../models/persona.model';
import { cambiosCuenta, cambiosPersona } from '../utils/cambios-persona.util';
import { celularTexto, documentoTexto, nombreCompleto, textoSexo } from '../utils/nombre.util';
import { datosDe, limpiarPersona } from '../utils/persona.util';
import { CicloVidaService } from './ciclo-vida.service';
import { ConsultaUsuariosService } from './consulta-usuarios.service';
import { CredencialesService } from './credenciales.service';
import { TiposUsuarioService } from './tipos-usuario.service';
import { UsuariosService } from './usuarios.service';
import { VistaPersonaService } from './vista-persona.service';

@Injectable({ providedIn: 'root' })
export class AccionesEditarUsuarioService {
  private readonly borradoresService = inject(BorradoresService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly refsService = inject(RefsService);
  private readonly cicloVidaService = inject(CicloVidaService);
  private readonly sesionesService = inject(SesionesService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly credencialesService = inject(CredencialesService);
  private readonly catalogosService = inject(CatalogosService);
  private readonly vistaPersonaService = inject(VistaPersonaService);
  private readonly usuariosService = inject(UsuariosService);
  private readonly politicasService = inject(PoliticasService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly acciones: Record<string, DefAccion> = {
    'editar-persona': {
      tipoRef: 'borrador',
      permiso: 'identidades.editar',
      vista: (id) => {
        const b = this.borradoresService.leer<BorradorPersona>(id, 'persona');
        const i = b ? this.consultaUsuariosService.identidad(b.sub) : undefined;
        if (!b || !i) return null;
        const a = datosDe(i);
        const d = limpiarPersona(b.persona);
        const fila = (t: string, x: string, y: string): [string, string][] => (x === y ? [] : [[t, `${x || '—'} → ${y || '—'}`]]);
        const doc = (p: DatosPersona) =>
          documentoTexto({ tipoDocumento: p.tipoDocumento || undefined, numeroDocumento: p.numeroDocumento });
        const ref = this.refsService.de('identidad', i.sub);
        const cuenta = b.cuenta ? cambiosCuenta(i, b.cuenta, this.tiposUsuarioService.nombre) : [];
        const ef =
          b.cuenta && cuenta.length
            ? this.cicloVidaService.efectoCambioCuenta(i.sub, b.cuenta, this.sesionesService.personaActual()?.sub ?? '')
            : null;
        const nombreP = (id: string) =>
          `${this.perfilesService.perfil(id)?.nombre ?? id} de ${this.consultaAplicativosService.cliente(this.perfilesService.perfil(id)?.app ?? '')?.nombre ?? 'la consola'}`;
        const pasaACuenta = !!b.cuenta && this.pasaACuentaPae(i, b.cuenta);
        const consCuenta = ef
          ? [
              ...(ef.problema ? [`No se puede guardar: ${ef.problema}`] : []),
              ...ef.quitar.map((q) => `Se le quita ${nombreP(q.perfil)} en ${q.ambito}. ${q.motivo}.`),
              ...ef.llegan.map((q) => `Le llega solo ${nombreP(q.perfil)} en ${q.ambito}, ${q.motivo}.`),
              ...(ef.dejaDeSer
                ? [
                    `Deja de ser responsable de accesos de ${ef.dejaDeSer}: solo se atiende la unidad donde uno trabaja. Esa unidad se queda sin responsable hasta que nombres a otra persona.`,
                  ]
                : []),
              ...(ef.revisiones
                ? [
                    `${ef.revisiones === 1 ? '1 acceso que tenía por revisar pasa' : `${ef.revisiones} accesos que tenía por revisar pasan`} a otra persona.`,
                  ]
                : []),
              ...ef.pedidos.map((q) => `Se cancela su pedido de ${nombreP(q.perfil)} en ${q.ambito}. ${q.motivo}.`),
              ...(b.cuenta!.tipo !== i.tipo
                ? [
                    `Desde ahora rige la política de ${this.tiposUsuarioService.nombre(b.cuenta!.tipo)}.${ef.sesiones ? ` Se cierran sus ${ef.sesiones === 1 ? 'sesión abierta' : ef.sesiones + ' sesiones abiertas'}.` : ''}`,
                  ]
                : []),
              ...(pasaACuenta
                ? [
                    this.credencialesService.modoClave({ ...i, ...b.cuenta! }) === 'documento'
                      ? 'Ya no entra con su cuenta de red: su primera contraseña será su número de documento y deberá cambiarla.'
                      : 'Ya no entra con su cuenta de red: le llega un enlace para crear su contraseña.',
                  ]
                : []),
              ...(!ef.quitar.length && !ef.llegan.length && !ef.problema && !ef.dejaDeSer && !ef.pedidos.length
                ? ['Sus accesos no cambian.']
                : []),
            ]
          : [];
        return {
          titulo: `Corregir los datos de ${i.nombre}`,
          descripcion: cuenta.length
            ? 'Revisa lo que cambia. Su usuario y su contraseña no cambian; sus accesos se ajustan como ves abajo.'
            : 'Revisa lo que cambia. Su usuario, sus accesos y su contraseña no cambian.',
          objeto: {
            titulo: nombreCompleto(d),
            subtitulo: [i.cargo, i.unidad].filter(Boolean).join(' · '),
            datos: [
              ...fila('Nombres y apellidos', i.nombre, nombreCompleto(d)),
              ...fila('Documento', doc(a), doc(d)),
              ...fila('Sexo', textoSexo(a.sexo), textoSexo(d.sexo)),
              ...fila(
                'Fecha de nacimiento',
                a.nacimiento ? fecha(new Date(a.nacimiento + 'T12:00').getTime()) : '',
                d.nacimiento ? fecha(new Date(d.nacimiento + 'T12:00').getTime()) : '',
              ),
              ...fila('Celular', celularTexto(a.celular), celularTexto(d.celular)),
              ...fila('Grado académico', this.catalogosService.nombre('grado', a.grado), this.catalogosService.nombre('grado', d.grado)),
              ...fila(
                'Modalidad de trabajo',
                this.catalogosService.nombre('modalidad', i.modalidad),
                this.catalogosService.nombre('modalidad', b.modalidad),
              ),
              ...fila('Correo institucional', i.correo, b.correo.trim().toLowerCase()),
              ...fila('Correo personal', i.correoPersonal ?? '', b.correoPersonal?.trim().toLowerCase() ?? ''),
              ...((i.foto ?? '') !== (b.foto ?? '')
                ? [['Foto', !b.foto ? 'Se quita' : i.foto ? 'Cambia por la nueva' : 'Se agrega'] as [string, string]]
                : []),
              ...cuenta.map((c): [string, string] => [
                c.campo.charAt(0).toUpperCase() + c.campo.slice(1),
                `${c.antes || '—'} → ${c.despues || '—'}`,
              ]),
            ],
          },
          consecuencias: [
            ...consCuenta,
            ...(i.correo !== b.correo.trim().toLowerCase()
              ? ['Se avisa al correo anterior y al nuevo. Desde ahora los enlaces de contraseña llegan al nuevo.']
              : []),
            'Los aplicativos conectados ven los datos nuevos en su siguiente consulta.',
            'Queda en la bitácora con tu nombre y el motivo.',
          ],
          motivo: true,
          confirmar: 'Guardar cambios',
          tono: ef?.quitar.length ? 'aviso' : 'primario',
          icono: 'usuario',
          migas: [
            MIGA_ADMIN,
            MIGA_USUARIOS,
            { t: i.nombre, url: `/admin/identidades/${ref}` },
            { t: 'Editar datos', url: `/admin/identidades/${ref}/editar` },
            { t: 'Confirmar' },
          ],
          volver: `/admin/identidades/${ref}/editar?b=${id}`,
        };
      },
      autorizado: (id, a) => {
        const b = this.borradoresService.leer<BorradorPersona>(id, 'persona');
        return !!b && this.vistaPersonaService.sobreIdentidad('identidades.editar', b.sub, a);
      },
      ejecutar: async (id, motivo, actor) => {
        const b = this.borradoresService.leer<BorradorPersona>(id, 'persona')!;
        const i = this.consultaUsuariosService.identidad(b.sub);
        if (!i) throw new Error('La cuenta ya no existe.');
        const persona = cambiosPersona(i, b.persona, b.correo.trim().toLowerCase(), b.modalidad, {
          correoPersonal: b.correoPersonal,
          foto: b.foto,
        });
        const cuenta = b.cuenta ? cambiosCuenta(i, b.cuenta, this.tiposUsuarioService.nombre) : [];
        if (!persona.length && !cuenta.length) throw new Error('No cambiaste ningún dato.');
        this.catalogosService.exigirVigentes(b.persona.grado, b.modalidad, { grado: i.grado, modalidad: i.modalidad });
        if (cuenta.length) {
          const p = this.cicloVidaService.efectoCambioCuenta(i.sub, b.cuenta!, actor.sub).problema;
          if (p) throw new Error(p);
        }
        const pasaACuenta = !!b.cuenta && this.pasaACuentaPae(i, b.cuenta);
        const hechos: string[] = persona.length ? this.usuariosService.editarPersona(b.sub, b, motivo, actor) : [];
        let extra = '';
        if (cuenta.length) {
          const r = this.cicloVidaService.cambiarCuenta(b.sub, b.cuenta!, motivo, actor);
          hechos.push(...r.cambios.map((c) => c.campo));
          extra = [
            r.dejaDeSer ? `dejó de ser responsable de accesos de ${r.dejaDeSer}` : '',
            r.quitados ? `se ${r.quitados === 1 ? 'quitó 1 acceso' : `quitaron ${r.quitados} accesos`}` : '',
            r.dados ? `le ${r.dados === 1 ? 'llegó 1 acceso' : `llegaron ${r.dados} accesos`} por su cargo o grupo` : '',
            r.revisiones ? `${r.revisiones === 1 ? '1 revisión pasó' : `${r.revisiones} revisiones pasaron`} a otra persona` : '',
            r.pedidos ? `se ${r.pedidos === 1 ? 'canceló 1 pedido' : `cancelaron ${r.pedidos} pedidos`}` : '',
          ]
            .filter(Boolean)
            .join(', ')
            .replace(/, (?=[^,]*$)/, ' y ');
          if (pasaACuenta && this.consultaUsuariosService.identidad(b.sub)?.estado === 'activa')
            await this.credencialesService.reiniciarClave(b.sub, `Ya no entra con su cuenta de red. ${motivo}`, actor, false);
        }
        this.borradoresService.borrar(id);
        return {
          mensaje: `Se guardaron los cambios: ${hechos.join(', ')}.${extra ? ` ${extra.charAt(0).toUpperCase()}${extra.slice(1)}.` : ''}`,
          ir: volverSeguro(b.volver) ?? `/admin/identidades/${this.refsService.de('identidad', b.sub)}`,
        };
      },
    },
  };

  private pasaACuentaPae(i: Identidad, c: CuentaPersona): boolean {
    return (
      this.politicasService.viaIngreso(i) === 'directorio' &&
      this.politicasService.viaIngreso({ ...i, ...c }) === 'cuenta_pae' &&
      !i.claveHash
    );
  }
}
