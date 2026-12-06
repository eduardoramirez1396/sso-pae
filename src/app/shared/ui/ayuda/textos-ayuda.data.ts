export const AYUDA = {
  ambito:
    'De qué unidad verá y registrará datos con este perfil. Ejemplo: con ámbito UT XYZ solo trabaja con los datos de UT XYZ. Ya viene puesto el de su unidad; cámbialo solo si trabajará para otra.',
  perfil:
    'Lo que la persona puede hacer dentro del aplicativo: qué opciones ve y qué botones puede usar. Alguien puede tener varios perfiles.',
  acceso: 'Un acceso es un perfil en un aplicativo, con un ámbito y, si quieres, una fecha de fin. Es lo único que da permisos.',
  tipo: 'Define cómo ingresa: si usa doble factor, cuánto dura su sesión y cuándo se bloquea. Cada tipo tiene su política de ingreso.',
  cargo: 'Su puesto de trabajo. Es solo informativo: no da permisos. Lo que puede hacer lo deciden sus accesos.',
  unidad:
    'Dónde trabaja la persona. Decide quién la administra (el responsable de accesos de esa unidad) y qué accesos a grupos le llegan solos.',
  organizador:
    'Una persona de la unidad que registra a sus compañeros y les da accesos, sin esperar a tecnología. Solo en su unidad, solo en los sistemas y perfiles que se le permitan, y nunca perfiles de seguridad.',
  automatico: 'Si lo marcas, quien se registre después en este grupo recibe el acceso solo, sin que nadie lo dé a mano.',
} as const;
