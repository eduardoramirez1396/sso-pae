import { ClienteOidc } from '@features/aplicativos/models/cliente-oidc.model';
import { CuentaServicio } from '@features/aplicativos/models/cuenta-servicio.model';
import { ClaveFirma } from '@features/autenticacion/models/clave-firma.model';
import { CodigoAutorizacion } from '@features/autenticacion/models/codigo-autorizacion.model';
import { EnlaceUnico } from '@features/autenticacion/models/enlace-unico.model';
import { TxIngreso } from '@features/autenticacion/models/tx-ingreso.model';
import { Politica } from '@features/politicas/models/politica.model';
import { Sesion } from '@features/sesiones/models/sesion.model';
import { Identidad } from '@features/usuarios/models/identidad.model';
import { TipoUsuario } from '@features/usuarios/models/tipo-usuario.model';

export interface EstadoIdp {
  identidades: Identidad[];
  politicas: Politica[];
  clientes: ClienteOidc[];
  cuentas: CuentaServicio[];
  claves: ClaveFirma[];
  sesiones: Sesion[];
  txs: TxIngreso[];
  codigos: CodigoAutorizacion[];
  enlaces: EnlaceUnico[];
  directorioCaido: boolean;
  datosPersona?: number;
  versionSistemas?: number;
  tiposUsuario?: TipoUsuario[];
}
