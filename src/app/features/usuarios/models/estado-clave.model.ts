export interface EstadoClave {
  tipo: 'red' | 'creada' | 'temporal' | 'temporal_vencida' | 'pendiente' | 'vencida';
  origen?: 'activar' | 'reinicio';
  vence?: number;
  cambiada?: number;
}
