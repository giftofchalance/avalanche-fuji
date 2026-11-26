/**
 * Calcula el hash SHA-256 de un archivo directamente en el navegador.
 * El archivo nunca sale del computador del usuario ni se sube a la blockchain.
 */
export async function calcularHuellaArchivo(file: File): Promise<`0x${string}`> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  return `0x${hashHex}`;
}

export function acortarDireccion(address: string): string {
  if (!address || address.length < 10) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function formatearFecha(timestampSegundos: bigint): string {
  const fecha = new Date(Number(timestampSegundos) * 1000);
  return fecha.toLocaleString("es-CL", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
