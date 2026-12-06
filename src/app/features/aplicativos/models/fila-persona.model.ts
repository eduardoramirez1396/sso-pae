export interface FilaPersona {
  sub: string;
  persona: string;
  usuario: string;
  accesos: { perfil: string; ambito: string }[];
  ambitos: string[];
  desde: number;
}
