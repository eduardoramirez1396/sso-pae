export const enmascararCorreo = (c: string): string => {
  const [u, d] = c.split('@');
  return `${u.slice(0, 1)}${'•'.repeat(Math.max(3, u.length - 1))}@${d ?? ''}`;
};

export const enmascarar = (t: string): string => (t.length <= 2 ? '••' : `${t.slice(0, 2)}${'•'.repeat(Math.min(6, t.length - 2))}`);
