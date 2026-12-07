import { GrupoNav, ItemNav } from './navegacion.model';

export const MI_ESPACIO: ItemNav[] = [
  { t: 'Solicitar acceso', url: '/solicitudes', icono: 'enviar' },
  { t: 'Mi cuenta', url: '/cuenta', icono: 'usuario' },
];

export const GRUPOS_ADMIN: GrupoNav[] = [
  {
    t: 'Consola',
    items: [{ t: 'Resumen', url: '/admin', icono: 'apps', permiso: 'consola', exacto: true }],
  },
  {
    t: 'Organización',
    items: [
      { t: 'Unidades', url: '/admin/unidades', icono: 'edificio', permiso: 'unidades', paso: 1 },
      {
        t: 'Catálogos generales',
        url: '/admin/catalogos',
        icono: 'lista',
        permiso: 'catalogos',
        paso: 2,
        claves: 'tipos de usuario tipos de documento modalidad',
      },
    ],
  },
  {
    t: 'Catálogo de sistemas',
    items: [
      {
        t: 'Aplicativos',
        url: '/admin/aplicativos',
        icono: 'capas',
        permiso: 'aplicativos',
        paso: 3,
        claves: 'sistemas perfiles permisos modulos opciones conexiones api',
      },
    ],
  },
  {
    t: 'Autenticación',
    items: [
      {
        t: 'Políticas de ingreso',
        url: '/admin/politicas',
        icono: 'escudo',
        permiso: 'politicas.ver',
        claves: 'tipos de usuario doble factor bloqueo contraseña intentos duracion de sesion',
      },
      { t: 'Sesiones activas', url: '/admin/sesiones', icono: 'monitor', permiso: 'sesiones' },
    ],
  },
  {
    t: 'Identidades',
    items: [
      {
        t: 'Responsables',
        url: '/admin/organizadores',
        icono: 'red',
        permiso: 'delegaciones',
        paso: 4,
        claves: 'responsables de accesos delegar encargado representante organizador registrar usuarios compañeros dar accesos unidad',
      },
      { t: 'Usuarios', url: '/admin/identidades', icono: 'usuarios', permiso: 'identidades.ver', paso: 5 },
    ],
  },
  {
    t: 'Gobierno de acceso',
    items: [
      {
        t: 'Accesos',
        url: '/admin/accesos',
        icono: 'llave',
        permiso: 'accesos.asignar',
        claves: 'perfiles dar quitar renovar vencer automaticos grupo cargo reemplazo vacaciones licencia',
        tambien: ['/admin/accesos'],
        alterno: { url: '/admin/accesos/reemplazos', permiso: 'reemplazos' },
        paso: 6,
      },
      {
        t: 'Por aprobar',
        url: '/admin/solicitudes',
        icono: 'usuario-check',
        permiso: 'solicitudes',
        claves: 'aprobaciones solicitudes pedidos altas revision periodica',
        tambien: ['/admin/revisiones'],
        alterno: { url: '/admin/revisiones', permiso: 'revisiones.revisar' },
        contador: 'aprobar',
        paso: 7,
      },
    ],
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

export const ADMIN: ItemNav[] = GRUPOS_ADMIN.flatMap((g) => g.items);
