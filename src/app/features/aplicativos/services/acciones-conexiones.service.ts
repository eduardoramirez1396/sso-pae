import { inject, Injectable } from '@angular/core';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { DIA, fecha } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { DefAccion } from '@features/confirmaciones/models/accion.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { DatosConexion } from '../models/conexion.model';
import { motivosEstadoConexion } from '../utils/motivos-estado.util';
import { ConexionesService } from './conexiones.service';
import { ConsultaAplicativosService } from './consulta-aplicativos.service';
import { ConsultaConexionesService } from './consulta-conexiones.service';

@Injectable({ providedIn: 'root' })
export class AccionesConexionesService {
  private readonly borradoresService = inject(BorradoresService);
  private readonly permisosService = inject(PermisosService);
  private readonly conexionesService = inject(ConexionesService);
  private readonly consultaConexionesService = inject(ConsultaConexionesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly refsService = inject(RefsService);
  private readonly relojService = inject(RelojService);

  private migas(app: string) {
    return [
      MIGA_ADMIN,
      { t: 'Aplicativos', url: '/admin/aplicativos' },
      { t: `Conexiones de ${this.consultaAplicativosService.nombreApp(app)}`, url: this.consultaConexionesService.ruta(app) },
    ];
  }

  readonly acciones: Record<string, DefAccion> = {
    'guardar-conexion': {
      tipoRef: 'borrador',
      permiso: 'cuentas',
      vista: (id) => {
        const c = this.borradoresService.leer<DatosConexion>(id, 'conexion');
        if (!c) return null;
        const antes = c.id ? this.consultaConexionesService.conexion(c.id) : undefined;
        const url = antes
          ? `/admin/aplicativos/conexiones/${this.refsService.de('cuenta', antes.id)}`
          : '/admin/aplicativos/conexiones/nueva';
        const app = this.consultaAplicativosService.nombreApp(c.aplicativo);
        return {
          titulo: antes ? `Guardar ${c.nombre}` : `Crear la conexión ${c.nombre}`,
          descripcion: '',
          objeto: {
            titulo: c.nombre,
            subtitulo: c.uso,
            datos: [
              ['Aplicativo', app],
              ['Se conecta a', c.destino],
              ['Datos', c.datos.join(', ')],
              ['Permiso', c.envia ? 'Lee y envía' : 'Solo lee'],
              ...(c.url ? [['Dirección', c.url] as [string, string]] : []),
              ['Clave', `${c.conClave ? 'La que escribiste' : antes ? 'La misma' : 'La crea el SSO'} · se cambia cada ${c.rotarDias} días`],
            ],
          },
          consecuencias: [
            `${app} podrá ${c.envia ? 'leer y enviar' : 'leer'} ${c.datos.join(', ').toLowerCase()} ${c.envia ? 'en' : 'de'} ${c.destino}. Nada más.`,
            antes ? 'Si cambiaste a qué se conecta, vuelve a probarla.' : 'La clave se guarda y nadie la ve.',
            ...(antes ? [] : ['Queda activa. Después pruébala desde su tarjeta.']),
          ],
          motivo: false,
          confirmar: antes ? 'Guardar' : 'Crear conexión',
          tono: 'primario',
          icono: 'servidor',
          migas: [...this.migas(c.aplicativo), { t: antes ? antes.nombre : 'Nueva', url }, { t: 'Confirmar' }],
          volver: `${url}?b=${id}`,
        };
      },
      autorizado: (_id, a) => this.permisosService.puede(a, 'cuentas'),
      ejecutar: async (id, _m, actor) => {
        const d = this.borradoresService.leer<DatosConexion>(id, 'conexion')!;
        const c = await this.conexionesService.guardar(d, actor, this.conexionesService.clavesPorGuardar.get(id));
        this.conexionesService.clavesPorGuardar.delete(id);
        this.borradoresService.borrar(id);
        return {
          mensaje: d.id ? `Se guardó ${c.nombre}.` : `Se creó ${c.nombre}. Pruébala para saber si responde.`,
          ir: this.consultaConexionesService.ruta(c.aplicativo),
        };
      },
    },
    'rotar-secreto': {
      tipoRef: 'cuenta',
      permiso: 'cuentas',
      vista: (id) => {
        const c = this.consultaConexionesService.conexion(id);
        if (!c || c.claveDada) return null;
        return {
          titulo: `Cambiar la clave de ${c.nombre}`,
          descripcion: '',
          objeto: {
            titulo: c.nombre,
            subtitulo: `Se conecta a ${c.destino ?? c.nombre}`,
            datos: [
              ['Último cambio', fecha(c.ultimaRotacion)],
              ['Se cambia', `cada ${c.rotarDias} días`],
            ],
          },
          consecuencias: [
            'La clave actual deja de servir.',
            'La nueva se crea sola y nadie la ve.',
            `Vence el ${fecha(this.relojService.ahora() + c.rotarDias * DIA)}.`,
          ],
          motivo: false,
          confirmar: 'Cambiar clave',
          tono: 'primario',
          icono: 'refrescar',
          migas: [...this.migas(c.aplicativo), { t: 'Cambiar clave' }],
          volver: this.consultaConexionesService.ruta(c.aplicativo),
        };
      },
      autorizado: (_id, a) => this.permisosService.puede(a, 'cuentas'),
      ejecutar: async (id, _m, actor) => {
        await this.conexionesService.cambiarClave(id, actor);
        const activa = this.consultaConexionesService.conexion(id)!.estado === 'activa';
        const r = activa ? await this.conexionesService.probar(id, actor) : null;
        return {
          mensaje: !r
            ? 'Clave cambiada.'
            : r.ok
              ? 'Clave cambiada. La conexión responde bien.'
              : `Clave cambiada, pero la conexión falla. ${r.detalle}`,
          ir: this.consultaConexionesService.ruta(this.consultaConexionesService.conexion(id)?.aplicativo),
        };
      },
    },
    'alternar-cuenta': {
      tipoRef: 'cuenta',
      permiso: 'cuentas',
      vista: (id) => {
        const c = this.consultaConexionesService.conexion(id);
        if (!c) return null;
        const quitar = c.estado === 'activa';
        const app = this.consultaAplicativosService.nombreApp(c.aplicativo);
        const destino = c.destino ?? c.nombre;
        const flujo = `${c.envia ? 'enviar datos a' : 'recibir datos de'} ${destino}`;
        return {
          titulo: `${quitar ? 'Desactivar' : 'Activar'} ${c.nombre}`,
          descripcion: '',
          objeto: {
            titulo: c.nombre,
            subtitulo: c.uso,
            datos: [
              ['Aplicativo', app],
              ['Se conecta a', destino],
              ['Datos', (c.datos ?? []).join(', ') || '—'],
            ],
          },
          consecuencias: quitar
            ? [
                `${app} deja de ${flujo}. Lo que ya recibió no se borra.`,
                `Las personas siguen entrando a ${app} como siempre.`,
                'Puedes volver a activarla cuando quieras.',
              ]
            : [`${app} vuelve a ${flujo}.`, 'Se prueba al activarla, para saber si responde.'],
          motivo: true,
          sugerencias: motivosEstadoConexion(!quitar, {
            nombre: c.nombre,
            falla: this.consultaConexionesService.estado(c).id === 'falla',
          }),
          confirmar: quitar ? 'Desactivar' : 'Activar',
          tono: quitar ? 'peligro' : 'primario',
          icono: 'servidor',
          migas: [...this.migas(c.aplicativo), { t: quitar ? 'Desactivar' : 'Activar' }],
          volver: this.consultaConexionesService.ruta(c.aplicativo),
        };
      },
      autorizado: (_id, a) => this.permisosService.puede(a, 'cuentas'),
      ejecutar: async (id, motivo, actor) => {
        this.conexionesService.alternar(id, motivo, actor);
        const c = this.consultaConexionesService.conexion(id)!;
        if (c.estado !== 'activa')
          return { mensaje: `${c.nombre} quedó desactivada.`, ir: this.consultaConexionesService.ruta(c.aplicativo) };
        const r = await this.conexionesService.probar(id, actor);
        return {
          mensaje: r.ok ? `${c.nombre} está activa y responde bien.` : `${c.nombre} está activa, pero falla. ${r.detalle}`,
          ir: this.consultaConexionesService.ruta(c.aplicativo),
        };
      },
    },
  };
}
