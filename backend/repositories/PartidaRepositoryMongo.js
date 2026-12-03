const Usuario = require('../models/Usuario');
const { Partida, partidaPublica } = require('../models/Partida');

class PartidaRepositoryMongo {
  async aplicarCambioSaldo(usuarioId, deltaSaldo, montoRequerido = 0) {
    const filtro = { _id: usuarioId };
    if (montoRequerido > 0) {
      filtro.saldo = { $gte: montoRequerido };
    }
    const actualizado = await Usuario.findOneAndUpdate(
      filtro,
      { $inc: { saldo: deltaSaldo } },
      { new: true, runValidators: true }
    );
    return actualizado ? actualizado.saldo : null;
  }

  async revertirCambioSaldo(usuarioId, deltaAplicado) {
    await Usuario.findByIdAndUpdate(usuarioId, { $inc: { saldo: -deltaAplicado } });
  }

  async crear(datos) {
    const documento = await Partida.create(datos);
    return partidaPublica(documento);
  }

  async buscarPorId(id) {
    const documento = await Partida.findById(id);
    if (!documento) {
      return null;
    }
    return partidaPublica(documento);
  }

  async listarPorUsuario(usuarioId, limite = 20) {
    const documentos = await Partida.find({ usuarioId })
      .sort({ creado: -1 })
      .limit(limite);
    return documentos.map(partidaPublica);
  }

  async listarRecientesPorUsuario(usuarioId, limite = 20) {
    return this.listarPorUsuario(usuarioId, limite);
  }
}

module.exports = { PartidaRepositoryMongo };
