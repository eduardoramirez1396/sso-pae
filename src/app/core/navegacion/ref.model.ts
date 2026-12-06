// La URL nunca lleva el identificador real, sino un token aleatorio que solo vale en esta pestaña.
export type TipoRef =
  | 'identidad'
  | 'sesion'
  | 'cuenta'
  | 'cliente'
  | 'delegacion'
  | 'evento'
  | 'asignacion'
  | 'borrador'
  | 'perfil'
  | 'solicitud'
  | 'unidad'
  | 'regla'
  | 'revision';
