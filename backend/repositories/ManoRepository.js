const { Mano } = require('../models/Mano');

class ManoRepository {
  async obtenerActivaPorUsuario(usuarioId) {
    const mano = await Mano.findOne({ usuarioId, estado: 'jugando' });
    return mano ? mano.toJSON() : null;
  }

  async listarPorUsuario(usuarioId, estado = null) {
    const filtro = { usuarioId };
    if (estado) filtro.estado = estado;
    const manos = await Mano.find(filtro).sort({ _id: 1 });
    return manos.map((m) => m.toJSON());
  }

  async obtenerPorId(id) {
    const mano = await Mano.findById(id);
    return mano ? mano.toJSON() : null;
  }

  async crear(datos) {
    const mano = await Mano.create(datos);
    return mano.toJSON();
  }

  // Solo actualiza si la mano sigue en juego y nadie la tocó desde que la leímos.
  // Si devuelve null, la revisión era vieja (o la mano ya terminó).
  async actualizarConRevision(id, revisionEsperada, cambios) {
    const mano = await Mano.findOneAndUpdate(
      { _id: id, estado: 'jugando', revision: revisionEsperada },
      { $set: cambios, $inc: { revision: 1 } },
      { new: true, runValidators: true }
    );
    return mano ? mano.toJSON() : null;
  }

  // Si falla el registro del historial al cerrar, reabre la mano para que no quede inconsistente.
  async reabrir(id) {
    const mano = await Mano.findByIdAndUpdate(
      id,
      {
        $set: { estado: 'jugando' },
        $unset: { resultado: 1, neto: 1 },
        $inc: { revision: 1 },
      },
      { new: true, runValidators: true }
    );
    return mano ? mano.toJSON() : null;
  }

  async sumarReservadoUsuario(usuarioId) {
    const manos = await Mano.find({ usuarioId, estado: 'jugando' }).select('monto').lean();
    return manos.reduce((suma, m) => suma + m.monto, 0);
  }

  async existePorJuego(juegoId, soloEnJuego = true) {
    const filtro = { juegoId };
    if (soloEnJuego) filtro.estado = 'jugando';
    const existente = await Mano.exists(filtro);
    return Boolean(existente);
  }
}

module.exports = { ManoRepository };
