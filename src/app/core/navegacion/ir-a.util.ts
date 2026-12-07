import { Router } from '@angular/router';

// Un sistema puede vivir fuera del ingreso único, en su propia dirección.
export const esExterna = (url: string) => /^https?:\/\//.test(url);

// Quien llama ya comprobó que la dirección está registrada.
export async function irA(router: Router, url: string): Promise<void> {
  if (esExterna(url)) location.replace(url);
  else await router.navigateByUrl(url, { replaceUrl: true });
}
