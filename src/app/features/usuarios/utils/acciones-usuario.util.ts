import { ItemMenu } from '@core/interfaz/interfaz.model';
import { Permiso } from '@features/permisos/models/permiso.model';
import { EstadoClave } from '../models/estado-clave.model';
import { Identidad } from '../models/identidad.model';

export const ACCIONES_CLAVE = ['reiniciar-clave', 'reenviar-activacion', 'reiniciar-factor'];

export function accionClave(i: Identidad, c: EstadoClave): ItemMenu | null {
  if (i.estado !== 'activa' || c.tipo === 'red') return null;
  if ((c.tipo === 'pendiente' || c.tipo === 'vencida') && c.origen === 'activar')
    return { id: 'reenviar-activacion', etiqueta: 'Reenviar activación', icono: 'correo' };
  if (c.tipo === 'temporal_vencida') return { id: 'reiniciar-clave', etiqueta: 'Renovar contraseña temporal', icono: 'llave' };
  return { id: 'reiniciar-clave', etiqueta: 'Reiniciar contraseña', icono: 'llave' };
}

export function accionesDe(i: Identidad, puede: (p: Permiso, i: Identidad) => boolean, clave?: EstadoClave): ItemMenu[] {
  const l: ItemMenu[] = [{ id: 'ver', etiqueta: 'Ver detalle', icono: 'ojo' }];
  if (i.estado === 'pendiente') {
    if (puede('identidades.aprobar', i))
      l.push(
        { id: 'aprobar-alta', etiqueta: 'Aprobar alta', icono: 'usuario-check' },
        { id: 'rechazar-alta', etiqueta: 'Rechazar alta', icono: 'prohibido', tono: 'peligro' },
      );
    return l;
  }
  if (i.estado !== 'baja' && puede('accesos.asignar', i)) l.push({ id: 'dar', etiqueta: 'Dar acceso', icono: 'llave' });
  if (i.bloqueada && puede('identidades.desbloquear', i)) l.push({ id: 'desbloquear', etiqueta: 'Desbloquear', icono: 'candado-abierto' });
  const ac = clave && puede('identidades.clave', i) ? accionClave(i, clave) : null;
  if (ac) l.push(ac);
  if (i.estado !== 'baja' && puede('identidades.editar', i)) l.push({ id: 'editar', etiqueta: 'Editar datos', icono: 'usuario' });
  if (i.estado === 'activa' && puede('identidades.suspender', i)) l.push({ id: 'suspender', etiqueta: 'Suspender', icono: 'pausa' });
  if ((i.estado === 'suspendida' || (i.estado === 'baja' && !i.rechazada)) && puede('identidades.reactivar', i))
    l.push({ id: 'reactivar', etiqueta: i.estado === 'baja' ? 'Reactivar su cuenta' : 'Reactivar', icono: 'play' });
  if (i.estado === 'activa' && puede('identidades.sesiones', i))
    l.push({ id: 'cerrar-sesiones', etiqueta: 'Cerrar sus sesiones', icono: 'salir' });
  if (i.estado !== 'baja' && puede('identidades.baja', i))
    l.push({ id: 'baja', etiqueta: 'Dar de baja', icono: 'papelera', tono: 'peligro' });
  return l;
}
