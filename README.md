# Stellar · Guías de Despacho Verificables (Avalanche Fuji)

Prototipo funcional desarrollado por el **equipo Stellar** para el *Chile Team1 Avalanche Hackathon* (curso Aplicaciones de Blockchain y Criptomonedas — IN3863, Universidad de Chile).

## Qué problema resuelve

En la cadena de suministro, las guías de despacho y documentos de envío suelen circular por correo o PDF y pueden ser alterados después de su emisión, generando disputas entre emisor, transportista y receptor. Hoy, demostrar que un documento no fue modificado requiere depender de un intermediario o custodio centralizado.

**Nuestra solución:** una empresa registra la **huella digital (hash SHA-256)** de su documento de envío en un smart contract en **Avalanche Fuji**. Cualquier persona puede subir después su copia del documento y verificar al instante —sin intermediarios y gratis— si es **auténtico** o fue **modificado**.

- **Privacidad por diseño:** el documento **nunca** se sube a la blockchain ni sale del navegador del usuario; solo se registra su huella digital de 32 bytes.
- **Inmutabilidad garantizada:** una vez registrado un `idEnvio`, el contrato impide sobrescribirlo o alterarlo.

---

## Evidencia en Avalanche Fuji Testnet (Chain ID `43113`)

| Dato | Enlace / Valor |
| --- | --- |
| **Red** | Avalanche Fuji C-Chain (`Chain ID: 43113`) |
| **Smart Contract (`RegistroEnvios`)** | [`0x7B179cB014F200C3D3077E6Dd35A85FDE3400414`](https://testnet.snowtrace.io/address/0x7B179cB014F200C3D3077E6Dd35A85FDE3400414) |
| **Transacción de ejemplo (`GD-1001`)** | [`0x9a62b0...697ba97` en Snowtrace](https://testnet.snowtrace.io/tx/0x9a62b0096950d0b03c0301928bed428b30baa454ad93c9b38819e6b03697ba97) |
| **Demo en vivo (Vercel)** | [https://guias-despacho-in3863.vercel.app](https://guias-despacho-in3863.vercel.app) |

---

## Reglas del Smart Contract (`contracts/contracts/RegistroEnvios.sol`)

- `registrar(idEnvio, huella)`: guarda la huella digital (`bytes32`), la fecha (`block.timestamp`), la wallet registradora (`msg.sender`) y el estado `"Registrado"`. Rechaza la operación si el `idEnvio` ya existe. Emite el evento `EnvioRegistrado`.
- `verificar(idEnvio, huella)`: consulta de solo lectura (sin costo de gas) que devuelve `true` si la huella coincide con la registrada o `false` en caso contrario.
- `actualizarEstado(idEnvio, nuevoEstado)`: permite **únicamente** a la wallet que registró el envío actualizar el seguimiento logístico (ej. `"En transito"`, `"Entregado"`), sin modificar nunca la huella original. Emite `EstadoActualizado`.
- `obtenerEnvio(idEnvio)`: devuelve los metadatos completos del envío registrado.

---

## Estructura del proyecto

- `contracts/` — Smart contract en Solidity `0.8.28`, pruebas automáticas y configuración de Hardhat 3 + Viem.
- `web/` — Aplicación web de una sola pantalla en Next.js + Tailwind CSS + wagmi + viem.

---

## Cómo correrlo localmente

### 1. Probar el Smart Contract (gratis, sin wallet)

```bash
cd contracts
npm install
npx hardhat test
```

### 2. Correr la página web localmente

```bash
cd web
npm install
```

Crea `web/.env.local` basándote en `web/.env.example`:

```env
NEXT_PUBLIC_CONTRACT_ADDRESS=0x7B179cB014F200C3D3077E6Dd35A85FDE3400414
NEXT_PUBLIC_CHAIN_ID=43113
```

Inicia el servidor de desarrollo:

```bash
npm run dev
```

Abre `http://localhost:3000` en un navegador con **Core** o **MetaMask** conectado a **Avalanche Fuji (`43113`)**.
