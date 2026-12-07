const CLAVE_MENU = 'motor-reglas:menu-oculto';

export function leerMenuOculto(): boolean {
  try {
    return localStorage.getItem(CLAVE_MENU) === '1';
  } catch {
    return false;
  }
}

export function guardarMenuOculto(oculto: boolean): void {
  try {
    localStorage.setItem(CLAVE_MENU, oculto ? '1' : '0');
  } catch {
    return;
  }
}
