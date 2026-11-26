export const CONTRACT_ADDRESS = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS ||
  "") as `0x${string}`;

export const TARGET_CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID || 43113);

export const SNOWTRACE_URL = "https://testnet.snowtrace.io";

export const REGISTRO_ENVIOS_ABI = [
  {
    type: "function",
    name: "registrar",
    stateMutability: "nonpayable",
    inputs: [
      { name: "idEnvio", type: "string" },
      { name: "huella", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "verificar",
    stateMutability: "view",
    inputs: [
      { name: "idEnvio", type: "string" },
      { name: "huella", type: "bytes32" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "actualizarEstado",
    stateMutability: "nonpayable",
    inputs: [
      { name: "idEnvio", type: "string" },
      { name: "nuevoEstado", type: "string" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "obtenerEnvio",
    stateMutability: "view",
    inputs: [{ name: "idEnvio", type: "string" }],
    outputs: [
      { name: "huella", type: "bytes32" },
      { name: "fechaRegistro", type: "uint256" },
      { name: "registrador", type: "address" },
      { name: "estado", type: "string" },
      { name: "existe", type: "bool" },
    ],
  },
  {
    type: "event",
    name: "EnvioRegistrado",
    inputs: [
      { name: "idEnvio", type: "string", indexed: false },
      { name: "huella", type: "bytes32", indexed: false },
      { name: "registrador", type: "address", indexed: true },
      { name: "fechaRegistro", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "EstadoActualizado",
    inputs: [
      { name: "idEnvio", type: "string", indexed: false },
      { name: "nuevoEstado", type: "string", indexed: false },
      { name: "registrador", type: "address", indexed: true },
      { name: "fechaActualizacion", type: "uint256", indexed: false },
    ],
  },
] as const;
