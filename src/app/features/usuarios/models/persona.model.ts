import { GradoAcademico, Sexo, TipoDocumento } from './identidad.model';

export interface DatosPersona {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  tipoDocumento: TipoDocumento | '';
  numeroDocumento: string;
  sexo: Sexo | '';
  nacimiento: string;
  celular: string;
  grado: GradoAcademico | '';
}

export type CampoPersona = keyof DatosPersona;
