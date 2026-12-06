import { Miga } from './miga.model';

export interface Origen {
  t: string;
  url: string;
  migas: Miga[];
}
