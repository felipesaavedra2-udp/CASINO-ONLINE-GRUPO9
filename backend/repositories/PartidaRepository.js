const { Partida } = require('../models/Partida');

class PartidaRepository {
  async crear(datos) {
    const partida = await Partida.create(datos);
    return partida.toJSON();
  }

  async listar(limite = 50) {
    const partidas = await Partida.find()
      .sort({ creado: -1 })
      .limit(limite);
    return partidas.map((p) => p.toJSON());
  }

  async listarPorUsuario(usuarioId, limite = 50) {
    const partidas = await Partida.find({ usuarioId })
      .sort({ creado: -1 })
      .limit(limite);
    return partidas.map((p) => p.toJSON());
  }

  async obtenerPorId(id) {
    const partida = await Partida.findById(id);
    return partida ? partida.toJSON() : null;
  }
}

module.exports = { PartidaRepository };