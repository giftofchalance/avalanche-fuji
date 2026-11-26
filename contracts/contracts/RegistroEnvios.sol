// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/**
 * @title RegistroEnvios
 * @notice Registra la huella digital (hash SHA-256) de documentos de envio (como guias de despacho)
 *         en Avalanche Fuji para garantizar que no fueron alterados, sin guardar el documento en la blockchain.
 */
contract RegistroEnvios {
    struct Envio {
        bytes32 huella;
        uint256 fechaRegistro;
        address registrador;
        string estado;
        bool existe;
    }

    mapping(string => Envio) private envios;

    event EnvioRegistrado(
        string idEnvio,
        bytes32 huella,
        address indexed registrador,
        uint256 fechaRegistro
    );

    event EstadoActualizado(
        string idEnvio,
        string nuevoEstado,
        address indexed registrador,
        uint256 fechaActualizacion
    );

    /**
     * @notice Registra un nuevo envio con su huella digital. No permite sobrescribir un ID existente.
     */
    function registrar(string calldata idEnvio, bytes32 huella) external {
        require(bytes(idEnvio).length > 0, "El ID de envio no puede estar vacio");
        require(huella != bytes32(0), "La huella digital no puede estar vacia");
        require(!envios[idEnvio].existe, "Este ID de envio ya fue registrado");

        envios[idEnvio] = Envio({
            huella: huella,
            fechaRegistro: block.timestamp,
            registrador: msg.sender,
            estado: "Registrado",
            existe: true
        });

        emit EnvioRegistrado(idEnvio, huella, msg.sender, block.timestamp);
    }

    /**
     * @notice Verifica si la huella de un documento coincide con la registrada para ese envio.
     */
    function verificar(string calldata idEnvio, bytes32 huella) external view returns (bool) {
        if (!envios[idEnvio].existe) {
            return false;
        }
        return envios[idEnvio].huella == huella;
    }

    /**
     * @notice Permite a quien registro el envio actualizar su estado logistico (ej: "En transito", "Entregado").
     *         Nunca modifica la huella digital ni la fecha original.
     */
    function actualizarEstado(string calldata idEnvio, string calldata nuevoEstado) external {
        require(envios[idEnvio].existe, "El envio no existe");
        require(
            msg.sender == envios[idEnvio].registrador,
            "Solo quien registro el envio puede actualizar su estado"
        );
        require(bytes(nuevoEstado).length > 0, "El estado no puede estar vacio");

        envios[idEnvio].estado = nuevoEstado;

        emit EstadoActualizado(idEnvio, nuevoEstado, msg.sender, block.timestamp);
    }

    /**
     * @notice Consulta todos los datos guardados de un envio.
     */
    function obtenerEnvio(
        string calldata idEnvio
    )
        external
        view
        returns (
            bytes32 huella,
            uint256 fechaRegistro,
            address registrador,
            string memory estado,
            bool existe
        )
    {
        Envio storage envio = envios[idEnvio];
        return (
            envio.huella,
            envio.fechaRegistro,
            envio.registrador,
            envio.estado,
            envio.existe
        );
    }
}
