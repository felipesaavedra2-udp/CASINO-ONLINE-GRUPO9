const { Sesion } = require('../models/Sesion');

class SesionRepository {
  async obtener(claveSesion = 'actual') {
    const sesion = await Sesion.findOne({ claveSesion });
    return sesion ? sesion.toJSON() : null;
  }

  async guardar(usuarioId, claveSesion = 'actual') {
    const sesion = await Sesion.findOneAndUpdate(
      { claveSesion },
      {
        $set: {
          claveSesion,
          usuarioId,
          creadaEn: new Date().toISOString(),
        },
      },
      { upsert: true, new: true, runValidators: true }
    );
    return sesion.toJSON();
  }

  async eliminar(claveSesion = 'actual') {
    const resultado = await Sesion.findOneAndDelete({ claveSesion });
    return Boolean(resultado);
  }

  async eliminarPorUsuario(usuarioId) {
    await Sesion.deleteMany({ usuarioId });
  }
}

module.exports = { SesionRepository };