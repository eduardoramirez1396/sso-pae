export const mensajeError = (e: unknown) => (e instanceof Error ? e.message : 'No se pudo completar la acción.');
