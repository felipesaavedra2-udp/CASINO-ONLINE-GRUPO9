const { Juego } = require('../models/Juego');

// Compara nombres sin distinguir mayúsculas ("ruleta" = "Ruleta"), igual que el front.
const SIN_MAYUSCULAS = { locale: 'es', strength: 2 };

class JuegoRepository {
  async listar() {
    const juegos = await Juego.find().sort({ _id: 1 });
    return juegos.map((j) => j.toJSON());
  }

  async listarActivos() {
    const juegos = await Juego.find({ activo: true }).sort({ _id: 1 });
    return juegos.map((j) => j.toJSON());
  }

  async obtenerPorId(id) {
    const juego = await Juego.findById(id);
    return juego ? juego.toJSON() : null;
  }

  async obtenerPorNombre(nombre) {
    const normalizado = String(nombre ?? '').trim();
    const juego = await Juego.findOne({ nombre: normalizado }).collation(SIN_MAYUSCULAS);
    return juego ? juego.toJSON() : null;
  }

  async existeNombre(nombre, excluirId = null) {
    const filtro = { nombre: String(nombre ?? '').trim() };
    if (excluirId) filtro._id = { $ne: excluirId };
    const existente = await Juego.exists(filtro).collation(SIN_MAYUSCULAS);
    return Boolean(existente);
  }

  async crear(datos) {
    const juego = await Juego.create(datos);
    return juego.toJSON();
  }

  async editar(id, cambios) {
    const juego = await Juego.findByIdAndUpdate(
      id,
      { $set: cambios },
      { new: true, runValidators: true }
    );
    return juego ? juego.toJSON() : null;
  }

  async eliminar(id) {
    const juego = await Juego.findByIdAndDelete(id);
    return Boolean(juego);
  }
}

module.exports = { JuegoRepository };
