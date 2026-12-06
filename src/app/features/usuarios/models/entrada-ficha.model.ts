import { Signal } from '@angular/core';

export interface EntradaFicha {
  ref: Signal<string>;
  origen: Signal<string | undefined>;
  app: Signal<string | undefined>;
}
