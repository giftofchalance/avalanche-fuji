"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  useAccount,
  useConnect,
  useDisconnect,
  usePublicClient,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { injected } from "wagmi/connectors";
import {
  CONTRACT_ADDRESS,
  REGISTRO_ENVIOS_ABI,
  SNOWTRACE_URL,
  TARGET_CHAIN_ID,
} from "@/lib/contract";
import {
  acortarDireccion,
  calcularHuellaArchivo,
  formatearFecha,
} from "@/lib/hash";

type ResultadoVerificacion = {
  estadoResultado: "autentico" | "modificado" | "no_registrado";
  idConsultado: string;
  huellaRegistrada?: `0x${string}`;
  fechaRegistro?: bigint;
  registrador?: `0x${string}`;
  estadoEnvio?: string;
};

function formatearErrorContrato(error: unknown): string {
  const mensaje = error instanceof Error ? error.message : String(error);
  if (mensaje.includes("Este ID de envio ya fue registrado")) {
    return "Ese ID de envío ya existe en la blockchain. Por seguridad, un registro no se puede sobrescribir.";
  }
  if (mensaje.includes("Solo quien registro el envio")) {
    return "Solo la wallet que registró originalmente este envío puede actualizar su estado.";
  }
  if (mensaje.includes("User rejected") || mensaje.includes("rejected")) {
    return "Cancelaste la firma en tu wallet.";
  }
  if (mensaje.includes("insufficient funds")) {
    return "Tu wallet no tiene suficiente AVAX de prueba en Fuji para pagar el gas.";
  }
  return "No se pudo completar la operación. Verifica que estás conectado a Avalanche Fuji (43113).";
}

export default function HomePage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const { address, isConnected, chainId } = useAccount();
  const { connect, isPending: conectandoWallet, error: errorConexion } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: cambiandoRed } = useSwitchChain();
  const publicClient = usePublicClient({ chainId: TARGET_CHAIN_ID });

  const redCorrecta = isConnected && chainId === TARGET_CHAIN_ID;
  const contratoConfigurado =
    CONTRACT_ADDRESS.startsWith("0x") && CONTRACT_ADDRESS.length === 42;

  // --- Estado Caja 1: Registrar envío ---
  const [regId, setRegId] = useState("");
  const [regArchivoNombre, setRegArchivoNombre] = useState("");
  const [regHuella, setRegHuella] = useState<`0x${string}` | "">("");
  const [regCalculando, setRegCalculando] = useState(false);
  const [regErrorLocal, setRegErrorLocal] = useState("");

  const {
    data: regTxHash,
    writeContract: escribirRegistro,
    isPending: regFirmando,
    error: regErrorWrite,
    reset: resetRegistro,
  } = useWriteContract();

  const { isLoading: regConfirmando, isSuccess: regConfirmado } =
    useWaitForTransactionReceipt({
      hash: regTxHash,
      chainId: TARGET_CHAIN_ID,
    });

  // --- Estado Caja 2: Verificar documento ---
  const [verId, setVerId] = useState("");
  const [verArchivoNombre, setVerArchivoNombre] = useState("");
  const [verHuella, setVerHuella] = useState<`0x${string}` | "">("");
  const [verCalculando, setVerCalculando] = useState(false);
  const [verConsultando, setVerConsultando] = useState(false);
  const [verError, setVerError] = useState("");
  const [resultado, setResultado] = useState<ResultadoVerificacion | null>(null);

  // --- Estado Opcional: Actualizar estado logístico ---
  const {
    data: estadoTxHash,
    writeContract: escribirEstado,
    isPending: estadoFirmando,
    error: estadoError,
    reset: resetEstado,
  } = useWriteContract();

  const { isLoading: estadoConfirmando, isSuccess: estadoConfirmado } =
    useWaitForTransactionReceipt({
      hash: estadoTxHash,
      chainId: TARGET_CHAIN_ID,
    });

  async function manejarArchivoRegistro(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setRegErrorLocal("");
    resetRegistro();
    if (!file) {
      setRegArchivoNombre("");
      setRegHuella("");
      return;
    }
    setRegCalculando(true);
    try {
      const hash = await calcularHuellaArchivo(file);
      setRegArchivoNombre(file.name);
      setRegHuella(hash);
    } catch {
      setRegErrorLocal("No se pudo calcular la huella digital del archivo.");
    } finally {
      setRegCalculando(false);
    }
  }

  function manejarSubmitRegistro(e: FormEvent) {
    e.preventDefault();
    setRegErrorLocal("");
    const idLimpio = regId.trim();
    if (!idLimpio) {
      setRegErrorLocal("Ingresa un ID de envío (por ejemplo GD-1001).");
      return;
    }
    if (!regHuella) {
      setRegErrorLocal("Sube un archivo para calcular su huella digital.");
      return;
    }
    if (!contratoConfigurado) {
      setRegErrorLocal("Falta configurar NEXT_PUBLIC_CONTRACT_ADDRESS.");
      return;
    }
    escribirRegistro({
      address: CONTRACT_ADDRESS,
      abi: REGISTRO_ENVIOS_ABI,
      functionName: "registrar",
      args: [idLimpio, regHuella],
      chainId: TARGET_CHAIN_ID,
    });
  }

  async function manejarArchivoVerificacion(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setVerError("");
    setResultado(null);
    resetEstado();
    if (!file) {
      setVerArchivoNombre("");
      setVerHuella("");
      return;
    }
    setVerCalculando(true);
    try {
      const hash = await calcularHuellaArchivo(file);
      setVerArchivoNombre(file.name);
      setVerHuella(hash);
    } catch {
      setVerError("No se pudo calcular la huella digital del archivo.");
    } finally {
      setVerCalculando(false);
    }
  }

  async function consultarEnvio(idLimpio: string, huellaActual: `0x${string}`) {
    if (!publicClient) {
      setVerError("No se pudo conectar al nodo público de Avalanche Fuji.");
      return;
    }
    if (!contratoConfigurado) {
      setVerError("Falta configurar NEXT_PUBLIC_CONTRACT_ADDRESS.");
      return;
    }
    setVerConsultando(true);
    setVerError("");
    try {
      const [coincide, datos] = await Promise.all([
        publicClient.readContract({
          address: CONTRACT_ADDRESS,
          abi: REGISTRO_ENVIOS_ABI,
          functionName: "verificar",
          args: [idLimpio, huellaActual],
        }),
        publicClient.readContract({
          address: CONTRACT_ADDRESS,
          abi: REGISTRO_ENVIOS_ABI,
          functionName: "obtenerEnvio",
          args: [idLimpio],
        }),
      ]);

      const [huellaRegistrada, fechaRegistro, registrador, estadoEnvio, existe] = datos;

      if (!existe) {
        setResultado({
          estadoResultado: "no_registrado",
          idConsultado: idLimpio,
        });
      } else if (coincide) {
        setResultado({
          estadoResultado: "autentico",
          idConsultado: idLimpio,
          huellaRegistrada,
          fechaRegistro,
          registrador,
          estadoEnvio,
        });
      } else {
        setResultado({
          estadoResultado: "modificado",
          idConsultado: idLimpio,
          huellaRegistrada,
          fechaRegistro,
          registrador,
          estadoEnvio,
        });
      }
    } catch {
      setVerError("Error al consultar el contrato en Avalanche Fuji. Intenta nuevamente.");
    } finally {
      setVerConsultando(false);
    }
  }

  async function manejarSubmitVerificacion(e: FormEvent) {
    e.preventDefault();
    resetEstado();
    const idLimpio = verId.trim();
    if (!idLimpio) {
      setVerError("Ingresa el ID de envío que quieres verificar.");
      return;
    }
    if (!verHuella) {
      setVerError("Sube el archivo que quieres verificar.");
      return;
    }
    await consultarEnvio(idLimpio, verHuella);
  }

  // Refrescar el estado mostrado en pantalla cuando se confirma un cambio de estado
  useEffect(() => {
    if (estadoConfirmado && resultado?.idConsultado && verHuella) {
      void consultarEnvio(resultado.idConsultado, verHuella);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estadoConfirmado]);

  function manejarActualizarEstado(nuevoEstado: string) {
    if (!resultado?.idConsultado || !contratoConfigurado) return;
    escribirEstado({
      address: CONTRACT_ADDRESS,
      abi: REGISTRO_ENVIOS_ABI,
      functionName: "actualizarEstado",
      args: [resultado.idConsultado, nuevoEstado],
      chainId: TARGET_CHAIN_ID,
    });
  }

  const esRegistrador =
    mounted &&
    isConnected &&
    address &&
    resultado?.registrador &&
    address.toLowerCase() === resultado.registrador.toLowerCase();

  return (
    <div className="min-h-screen flex flex-col">
      {/* Encabezado */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-red-600 text-white font-bold text-sm">
                S
              </span>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                Stellar · Guías de Despacho Verificables
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Notaría digital en Avalanche Fuji (Chain ID 43113) · Solo se guarda la huella SHA-256, nunca el documento.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {mounted && isConnected ? (
              <>
                <span
                  className={`text-xs font-medium px-2.5 py-1.5 rounded-full border ${
                    redCorrecta
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-800 border-amber-300"
                  }`}
                >
                  {redCorrecta ? "Fuji (43113)" : `Red incorrecta (${chainId})`}
                </span>
                <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2.5 py-1.5 rounded-lg border border-slate-200">
                  {acortarDireccion(address || "")}
                </span>
                <button
                  type="button"
                  onClick={() => disconnect()}
                  className="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Desconectar
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={!mounted || conectandoWallet}
                onClick={() => connect({ connector: injected() })}
                className="text-sm font-semibold px-4 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {conectandoWallet ? "Conectando..." : "Conectar Wallet"}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8 space-y-6">
        {/* Aviso si falta wallet instalada */}
        {mounted && errorConexion && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            No se detectó una wallet en tu navegador. Instala <strong>Core</strong> o{" "}
            <strong>MetaMask</strong> y recarga la página.
          </div>
        )}

        {/* Aviso obligatorio si está en otra red */}
        {mounted && isConnected && !redCorrecta && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-sm text-amber-900">
              <strong>Red equivocada:</strong> tu wallet está conectada a la red{" "}
              <code className="font-mono">{chainId}</code>. Esta aplicación funciona
              únicamente en <strong>Avalanche Fuji Testnet (43113)</strong>.
            </div>
            <button
              type="button"
              disabled={cambiandoRed}
              onClick={() => switchChain({ chainId: TARGET_CHAIN_ID })}
              className="shrink-0 text-sm font-semibold px-4 py-2 rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
            >
              {cambiandoRed ? "Cambiando..." : "Cambiar a Fuji (43113)"}
            </button>
          </div>
        )}

        {/* Dos cajas principales */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* CAJA 1: REGISTRAR */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-red-600">
                Caja 1 · Empresa emisora
              </span>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                Registrar guía de despacho
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Calcula la huella digital del documento en tu navegador y guárdala de
                forma inmutable en Avalanche Fuji.
              </p>
            </div>

            <form onSubmit={manejarSubmitRegistro} className="space-y-4">
              <div>
                <label
                  htmlFor="reg-id"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  ID de envío
                </label>
                <input
                  id="reg-id"
                  type="text"
                  placeholder="Ej: GD-1001"
                  value={regId}
                  onChange={(e) => {
                    setRegId(e.target.value);
                    setRegErrorLocal("");
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-file"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Documento de envío (PDF, imagen, TXT, etc.)
                </label>
                <input
                  id="reg-file"
                  type="file"
                  onChange={manejarArchivoRegistro}
                  className="block w-full text-sm text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-800 hover:file:bg-slate-200 cursor-pointer"
                />
              </div>

              {regCalculando && (
                <p className="text-xs text-slate-500">Calculando huella SHA-256...</p>
              )}

              {regHuella && (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1">
                  <p className="text-xs font-medium text-slate-700">
                    Archivo: <span className="font-normal">{regArchivoNombre}</span>
                  </p>
                  <p className="text-xs font-medium text-slate-700">
                    Huella digital (SHA-256):
                  </p>
                  <p className="text-xs font-mono text-slate-600 break-all">
                    {regHuella}
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  !mounted ||
                  !redCorrecta ||
                  !regId.trim() ||
                  !regHuella ||
                  regFirmando ||
                  regConfirmando
                }
                className="w-full py-2.5 px-4 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:bg-slate-300 disabled:text-slate-500 cursor-pointer disabled:cursor-not-allowed"
              >
                {!mounted || !isConnected
                  ? "Conecta tu wallet para registrar"
                  : !redCorrecta
                    ? "Cambia a la red Fuji para registrar"
                    : regFirmando
                      ? "Confirma en tu wallet..."
                      : regConfirmando
                        ? "Confirmando en Avalanche Fuji..."
                        : "Registrar huella en Fuji"}
              </button>
            </form>

            {(regErrorLocal || regErrorWrite) && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {regErrorLocal || formatearErrorContrato(regErrorWrite)}
              </div>
            )}

            {regTxHash && (
              <div
                className={`rounded-lg border p-3 text-xs space-y-1.5 ${
                  regConfirmado
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-sky-200 bg-sky-50 text-sky-900"
                }`}
              >
                <p className="font-semibold">
                  {regConfirmado
                    ? "¡Envío registrado con éxito en Avalanche Fuji!"
                    : "Transacción enviada, esperando confirmación..."}
                </p>
                <p className="font-mono break-all text-[11px] opacity-80">
                  Tx: {regTxHash}
                </p>
                <a
                  href={`${SNOWTRACE_URL}/tx/${regTxHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-semibold underline hover:opacity-80"
                >
                  Ver transacción en testnet.snowtrace.io ↗
                </a>
              </div>
            )}
          </section>

          {/* CAJA 2: VERIFICAR */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Caja 2 · Auditoría pública (Gratis)
              </span>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                Verificar documento
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Sube una copia del documento para comprobar si coincide exactamente con la
                huella registrada en la blockchain.
              </p>
            </div>

            <form onSubmit={manejarSubmitVerificacion} className="space-y-4">
              <div>
                <label
                  htmlFor="ver-id"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  ID de envío
                </label>
                <input
                  id="ver-id"
                  type="text"
                  placeholder="Ej: GD-1001"
                  value={verId}
                  onChange={(e) => {
                    setVerId(e.target.value);
                    setVerError("");
                    setResultado(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label
                  htmlFor="ver-file"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Archivo a verificar
                </label>
                <input
                  id="ver-file"
                  type="file"
                  onChange={manejarArchivoVerificacion}
                  className="block w-full text-sm text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-800 hover:file:bg-slate-200 cursor-pointer"
                />
              </div>

              {verCalculando && (
                <p className="text-xs text-slate-500">Calculando huella SHA-256...</p>
              )}

              {verHuella && (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1">
                  <p className="text-xs font-medium text-slate-700">
                    Archivo: <span className="font-normal">{verArchivoNombre}</span>
                  </p>
                  <p className="text-xs font-mono text-slate-600 break-all">
                    {verHuella}
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={!verId.trim() || !verHuella || verConsultando}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-500 cursor-pointer disabled:cursor-not-allowed"
              >
                {verConsultando ? "Consultando en Fuji..." : "Verificar autenticidad"}
              </button>
            </form>

            {verError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {verError}
              </div>
            )}

            {resultado && (
              <div
                className={`rounded-xl border p-4 space-y-2 ${
                  resultado.estadoResultado === "autentico"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                    : resultado.estadoResultado === "modificado"
                      ? "border-rose-300 bg-rose-50 text-rose-950"
                      : "border-slate-300 bg-slate-100 text-slate-800"
                }`}
              >
                <p className="text-base font-bold">
                  {resultado.estadoResultado === "autentico" && "✓ DOCUMENTO AUTÉNTICO"}
                  {resultado.estadoResultado === "modificado" && "✕ DOCUMENTO MODIFICADO"}
                  {resultado.estadoResultado === "no_registrado" && "Envío no registrado"}
                </p>
                <p className="text-xs">
                  {resultado.estadoResultado === "autentico" &&
                    "La huella coincide exactamente con el registro inmutable en Avalanche Fuji."}
                  {resultado.estadoResultado === "modificado" &&
                    "Alerta: este archivo fue alterado respecto al documento original registrado."}
                  {resultado.estadoResultado === "no_registrado" &&
                    `No existe ningún envío con el ID "${resultado.idConsultado}" en el contrato.`}
                </p>

                {resultado.estadoResultado !== "no_registrado" && (
                  <div className="pt-2 border-t border-black/10 text-xs space-y-1">
                    <p>
                      <strong>Estado logístico:</strong> {resultado.estadoEnvio}
                    </p>
                    <p>
                      <strong>Fecha de registro:</strong>{" "}
                      {resultado.fechaRegistro
                        ? formatearFecha(resultado.fechaRegistro)
                        : "-"}
                    </p>
                    <p className="font-mono break-all">
                      <strong>Registrado por:</strong>{" "}
                      {resultado.registrador ? acortarDireccion(resultado.registrador) : "-"}
                    </p>
                  </div>
                )}

                {/* Controles opcionales de estado: visibles solo para quien registró el envío */}
                {esRegistrador && redCorrecta && (
                  <div className="pt-3 border-t border-black/10 space-y-2">
                    <p className="text-xs font-semibold">
                      Actualizar estado del envío (solo registrador):
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={estadoFirmando || estadoConfirmando}
                        onClick={() => manejarActualizarEstado("En transito")}
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                      >
                        Marcar &quot;En tránsito&quot;
                      </button>
                      <button
                        type="button"
                        disabled={estadoFirmando || estadoConfirmando}
                        onClick={() => manejarActualizarEstado("Entregado")}
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                      >
                        Marcar &quot;Entregado&quot;
                      </button>
                    </div>
                    {estadoError && (
                      <p className="text-xs text-rose-700">
                        {formatearErrorContrato(estadoError)}
                      </p>
                    )}
                    {estadoTxHash && (
                      <a
                        href={`${SNOWTRACE_URL}/tx/${estadoTxHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-xs font-semibold underline"
                      >
                        {estadoConfirmado
                          ? "Estado actualizado · Ver en Snowtrace ↗"
                          : "Actualizando estado · Ver en Snowtrace ↗"}
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Pie de página */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
          <span>Equipo Stellar · Hackathon Avalanche Fuji (IN3863)</span>
          {contratoConfigurado && (
            <a
              href={`${SNOWTRACE_URL}/address/${CONTRACT_ADDRESS}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-slate-700 underline hover:text-red-600"
            >
              Contrato: {acortarDireccion(CONTRACT_ADDRESS)} en Snowtrace ↗
            </a>
          )}
        </div>
      </footer>
    </div>
  );
}
