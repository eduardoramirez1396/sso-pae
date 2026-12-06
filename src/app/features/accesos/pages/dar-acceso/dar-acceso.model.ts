export type Modo = 'grupo' | 'varias' | 'una';

export type Vence = 'sin' | '30' | '90' | '180' | 'fecha';

export interface PedidoAcceso {
  app?: string;
  modo?: string;
  persona?: string;
  nuevo?: string;
}
