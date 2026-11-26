import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("RegistroEnviosModule", (m) => {
  const registroEnvios = m.contract("RegistroEnvios");

  return { registroEnvios };
});
