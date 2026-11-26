import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { network } from "hardhat";
import { keccak256, toHex } from "viem";

describe("RegistroEnvios", async function () {
  const { viem } = await network.create();
  const publicClient = await viem.getPublicClient();
  const [empresa, tercero] = await viem.getWalletClients();

  const huellaOriginal = keccak256(toHex("Guia de despacho #1001 - 50 cajas"));
  const huellaAlterada = keccak256(toHex("Guia de despacho #1001 - 500 cajas"));
  const huellaVacia =
    "0x0000000000000000000000000000000000000000000000000000000000000000" as const;

  it("Registra un envio, guarda sus datos y emite el evento EnvioRegistrado", async function () {
    const contrato = await viem.deployContract("RegistroEnvios");
    const bloqueInicial = await publicClient.getBlockNumber();

    await contrato.write.registrar(["GD-1001", huellaOriginal]);

    const [huella, fechaRegistro, registrador, estado, existe] =
      await contrato.read.obtenerEnvio(["GD-1001"]);

    assert.equal(existe, true);
    assert.equal(huella, huellaOriginal);
    assert.ok(fechaRegistro > 0n);
    assert.equal(registrador.toLowerCase(), empresa.account.address.toLowerCase());
    assert.equal(estado, "Registrado");

    const eventos = await publicClient.getContractEvents({
      address: contrato.address,
      abi: contrato.abi,
      eventName: "EnvioRegistrado",
      fromBlock: bloqueInicial,
      strict: true,
    });

    assert.equal(eventos.length, 1);
    assert.equal(eventos[0].args.idEnvio, "GD-1001");
    assert.equal(eventos[0].args.huella, huellaOriginal);
  });

  it("Verifica como autentico el documento original y como modificado uno alterado", async function () {
    const contrato = await viem.deployContract("RegistroEnvios");
    await contrato.write.registrar(["GD-2002", huellaOriginal]);

    const esAutentico = await contrato.read.verificar(["GD-2002", huellaOriginal]);
    const esModificado = await contrato.read.verificar(["GD-2002", huellaAlterada]);
    const noExiste = await contrato.read.verificar(["GD-9999", huellaOriginal]);

    assert.equal(esAutentico, true);
    assert.equal(esModificado, false);
    assert.equal(noExiste, false);
  });

  it("Rechaza sobrescribir un ID de envio que ya existe", async function () {
    const contrato = await viem.deployContract("RegistroEnvios");
    await contrato.write.registrar(["GD-3003", huellaOriginal]);

    await assert.rejects(
      async () => {
        await contrato.write.registrar(["GD-3003", huellaAlterada]);
      },
      /Este ID de envio ya fue registrado/,
    );
  });

  it("Rechaza registrar con ID vacio o huella vacia", async function () {
    const contrato = await viem.deployContract("RegistroEnvios");

    await assert.rejects(
      async () => {
        await contrato.write.registrar(["", huellaOriginal]);
      },
      /El ID de envio no puede estar vacio/,
    );

    await assert.rejects(
      async () => {
        await contrato.write.registrar(["GD-4004", huellaVacia]);
      },
      /La huella digital no puede estar vacia/,
    );
  });

  it("Permite solo al registrador actualizar el estado sin alterar la huella", async function () {
    const contrato = await viem.deployContract("RegistroEnvios");
    await contrato.write.registrar(["GD-5005", huellaOriginal]);

    // Un tercero no autorizado intenta cambiar el estado -> rechazado
    await assert.rejects(
      async () => {
        await contrato.write.actualizarEstado(["GD-5005", "Entregado"], {
          account: tercero.account,
        });
      },
      /Solo quien registro el envio puede actualizar su estado/,
    );

    // La empresa que lo registro actualiza el estado -> aceptado
    await contrato.write.actualizarEstado(["GD-5005", "En transito"]);
    const [huella, , , estado] = await contrato.read.obtenerEnvio(["GD-5005"]);
    assert.equal(estado, "En transito");
    assert.equal(huella, huellaOriginal);
  });
});
