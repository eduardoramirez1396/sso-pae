export const TRAZOS_ICONO: Record<string, string> = {
  inicio: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  cambiar: '<path d="M7 4 3 8l4 4M3 8h13a4 4 0 0 1 4 4M17 20l4-4-4-4M21 16H8a4 4 0 0 1-4-4"/>',
  arbol:
    '<rect x="3" y="3" width="6" height="5" rx="1.2"/><rect x="15" y="9.5" width="6" height="5" rx="1.2"/><rect x="15" y="16" width="6" height="5" rx="1.2"/><path d="M6 8v10.5h9M6 12h9"/>',
  rejilla: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  apps: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  credencial:
    '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.4 1.8-2 3-2s2.4.6 3 2M14 10h4M14 14h3"/>',
  usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  usuarios:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .6 3.2 2.2 3.5 5"/>',
  'usuario-mas': '<circle cx="10" cy="8" r="4"/><path d="M3 21c1.5-4 4-6 7-6 1.4 0 2.7.4 3.8 1.2M19 14v6M16 17h6"/>',
  'usuario-check': '<circle cx="10" cy="8" r="4"/><path d="M3 21c1.5-4 4-6 7-6 1.4 0 2.7.4 3.8 1.2M15.5 18l2 2 4-4"/>',
  campana: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/>',
  escudo: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
  'escudo-check': '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  candado: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  'candado-abierto': '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
  salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  entrar: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  puntos:
    '<circle cx="12" cy="5" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.6" fill="currentColor" stroke="none"/>',
  'chevron-der': '<path d="m9 6 6 6-6 6"/>',
  'chevron-izq': '<path d="m15 6-6 6 6 6"/>',
  'chevron-abajo': '<path d="m6 9 6 6 6-6"/>',
  'chevron-arriba': '<path d="m6 15 6-6 6 6"/>',
  'flecha-izq': '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  'flecha-der': '<path d="M5 12h14M12 5l7 7-7 7"/>',
  'flecha-arriba': '<path d="M12 19V5M5 12l7-7 7 7"/>',
  'flecha-abajo': '<path d="M12 5v14M19 12l-7 7-7-7"/>',
  agrandar: '<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>',
  achicar: '<path d="M3 8h5V3M21 8h-5V3M3 16h5v5M21 16h-5v5"/>',
  agarre:
    '<circle cx="9" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.5" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.5" fill="currentColor" stroke="none"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alerta: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  correo: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  movil: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
  monitor: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  ajustes: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  servidor:
    '<rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  refrescar: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  capas: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5M2 17l10 5 10-5"/>',
  ojo: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  prohibido: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  pausa: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
  play: '<path d="m7 4 13 8-13 8z"/>',
  papelera: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  matraz: '<path d="M9 3h6M10 3v6L4.2 19.5A1 1 0 0 0 5 21h14a1 1 0 0 0 .8-1.5L14 9V3"/><path d="M7 15h10"/>',
  historial: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  externo: '<path d="M14 4h6v6M20 4 10 14M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  camara:
    '<path d="M14.5 4h-5L7.5 6.5H5a2 2 0 0 0-2 2V18a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5a2 2 0 0 0-2-2h-2.5z"/><circle cx="12" cy="13" r="3.5"/>',
  copiar: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  edificio:
    '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M9 7h.01M15 7h.01M9 11h.01M15 11h.01M9 15h.01M15 15h.01M10 21v-3h4v3"/>',
  red: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M12 7.5v4M12 11.5 6.5 17M12 11.5l5.5 5.5"/>',
  descargar: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  filtro: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  llave: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M17 6l3 3M14 9l2 2"/>',
  huella:
    '<path d="M12 11v4M8.5 7.5A5 5 0 0 1 17 11v2M7 11v3a5 5 0 0 0 1.5 3.5M17 16a5 5 0 0 1-1 2.5M12 3a8 8 0 0 0-8 8v1M20 12v-1a8 8 0 0 0-3-6.2"/>',
  enviar: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
  rayo: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  ubicacion: '<path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  clic: '<path d="M9 3v2M3 9h2M5.6 5.6l1.4 1.4M12 12l9 3-4 2-2 4z"/>',
  adjuntar:
    '<path d="m20.5 11.500-8.600 8.600a5.600 5.600 0 0 1-7.900-7.900l8.600-8.600a3.700 3.700 0 0 1 5.300 5.300l-8.600 8.500a1.900 1.900 0 0 1-2.700-2.600l7.900-7.900"/>',
  documento: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  chispas:
    '<path d="M10 3.5 11.6 8a2 2 0 0 0 1.3 1.3l4.6 1.6-4.6 1.6a2 2 0 0 0-1.3 1.3L10 18.4l-1.6-4.6A2 2 0 0 0 7.1 12.5L2.5 11l4.6-1.6A2 2 0 0 0 8.4 8z"/><path d="M18.5 3v4M16.5 5h4M18 16v3M16.5 17.5h3"/>',
  lapiz: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4"/><path d="m13.5 6.5 4 4"/>',
  ramas:
    '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="5.5" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.5 12H11c2.5 0 2-6.500 4.500-6.500M11 12c2.500 0 2 6.500 4.500 6.500"/>',
  calculadora:
    '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.500 7.500h7M8.500 12h.01M12 12h.01M15.500 12h.01M8.500 16h.01M12 16h.01M15.500 16h.01"/>',
  carrito: '<circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/><path d="M3 4h2.500l2.300 11h9.700L20 7.500H6.300"/>',
  alimento:
    '<path d="M3.500 12h17a8.500 8.500 0 0 1-5 7.700V21h-7v-1.300a8.500 8.500 0 0 1-5-7.700Z"/><path d="M8.500 8.500c-1.200-1.200 1-2.300 0-4M12.500 8.500c-1.200-1.200 1-2.300 0-4M16.500 8.500c-1.200-1.200 1-2.300 0-4"/>',
  camion:
    '<path d="M2.500 6h11.500v10.500H8.800M5 16.500H2.500V6M14 9.500h4l3.500 3.700v3.300h-2M15.800 16.500H14"/><circle cx="6.900" cy="17" r="1.900"/><circle cx="17.700" cy="17" r="1.900"/>',
  billete: '<rect x="2.500" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.600"/><path d="M6 9.500v5M18 9.500v5"/>',
  colegio: '<path d="M4 21V9.500l8-5 8 5V21M2.500 21h19M10 21v-4.500h4V21M12 4.500V2M8 12.500h.01M12 12.500h.01M16 12.500h.01"/>',
  caja: '<path d="M12 3l8 4.200v9.600L12 21l-8-4.200V7.200L12 3zM4 7.200l8 4.300 8-4.300M12 11.500V21M8 5.200l8 4.200"/>',
  conexion:
    '<circle cx="5.500" cy="12" r="2.500"/><circle cx="18.500" cy="6" r="2.500"/><circle cx="18.500" cy="18" r="2.500"/><path d="M8 11c4 0 4-4.500 8-4.500M8 13c4 0 4 4.500 8 4.500"/>',
  bombilla:
    '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.600 10.800c.700.600 1.100 1.300 1.100 2.200h5c0-.900.400-1.600 1.100-2.200A6 6 0 0 0 12 3z"/>',
  lluvia:
    '<path d="M7 15a4.500 4.500 0 0 1-.500-8.970A6 6 0 0 1 18 7.600 3.800 3.800 0 0 1 17.500 15M8.500 18l-1 3M12.500 16.500l-1.300 4M16.500 18l-1 3"/>',
  lupa: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="m20.500 20.500-5.300-5.300M8 10.700l1.900 1.900 3.300-3.600"/>',
  comparar:
    '<rect x="3" y="4" width="7.500" height="16" rx="1.500"/><rect x="13.500" y="4" width="7.500" height="16" rx="1.500"/><path d="M5.500 8.500h2.500M16 8.500h2.500M16 12h2.500"/>',
  mapa: '<rect x="2.500" y="9" width="6" height="6" rx="1.500"/><rect x="15.500" y="3.500" width="6" height="6" rx="1.500"/><rect x="15.500" y="14.500" width="6" height="6" rx="1.500"/><path d="M8.500 12H12M12 6.500v11M12 6.500h3.500M12 17.500h3.500"/>',
  almacen: '<path d="M3 20.500V9.500l9-5.500 9 5.500v11M7 20.500v-8h10v8M7 16.500h10"/>',
  ruta: '<circle cx="5.500" cy="18.500" r="2.500"/><circle cx="18.500" cy="5.500" r="2.500"/><path d="M8 18.500h8a3.500 3.500 0 0 0 0-7H8a3 3 0 0 1 0-6h8"/>',
  auto: '<circle cx="7.500" cy="16.500" r="2"/><circle cx="16.500" cy="16.500" r="2"/><path d="M5.500 16.500H3v-4l2-1 1.800-4.300A2 2 0 0 1 8.600 6h6.800a2 2 0 0 1 1.800 1.200L19 11.500l2 1v4h-2.500M9.500 16.500h5M5 11.500h14"/>',
};
