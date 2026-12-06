import { PerfilRapido } from '../models/perfil-rapido.model';

export const CLAVE_DEMO = 'Clave.Demo.2026';

export const PERFILES_RAPIDOS: PerfilRapido[] = [
  { usuario: 'lucia.ferrer', rol: 'Oficial de seguridad', resumen: 'Ve toda la consola. Publica políticas y desbloquea cuentas.' },
  { usuario: 'martin.rojas', rol: 'Administrador de accesos', resumen: 'Gestiona usuarios, aplicativos y conexiones entre sistemas.' },
  { usuario: 'carmen.aliaga', rol: 'Responsable de accesos · UT Amazonas', resumen: 'Crea y gestiona usuarios solo de su unidad.' },
  { usuario: 'jorge.paredes', rol: 'Miembro de CGC', resumen: 'Su política deja el doble factor como opcional.' },
  { usuario: 'elena.campos', rol: 'Proveedora · Empresa A', resumen: 'Externa. Código al correo en cada ingreso.' },
  { usuario: 'raul.mendoza', rol: 'Personal en campo', resumen: 'Sesión de 12 h. Usa aplicación autenticadora.' },
];
