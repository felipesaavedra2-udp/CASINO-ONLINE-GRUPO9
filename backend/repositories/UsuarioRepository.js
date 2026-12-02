const { Usuario } = require('../models/Usuario');

class UsuarioRepository {
  async listar() {
    const usuarios = await Usuario.find().sort({ creado: 1 });
    return usuarios.map((u) => u.toJSON());
  }

  async obtenerPorId(id) {
    const usuario = await Usuario.findById(id);
    return usuario ? usuario.toJSON() : null;
  }

  async obtenerPorCorreo(correo) {
    const normalizado = String(correo ?? '').trim().toLowerCase();
    return Usuario.findOne({ correo: normalizado });
  }

  async existeCorreo(correo, excluirId = null) {
    const normalizado = String(correo ?? '').trim().toLowerCase();
    const filtro = { correo: normalizado };
    if (excluirId) filtro._id = { $ne: excluirId };
    const existente = await Usuario.exists(filtro);
    return Boolean(existente);
  }

  async contarAdmins() {
    return Usuario.countDocuments({ rol: 'admin' });
  }

  async crear(datos) {
    const usuario = await Usuario.create(datos);
    return usuario.toJSON();
  }

  async editar(id, cambios) {
    const usuario = await Usuario.findByIdAndUpdate(
      id,
      { $set: cambios },
      { new: true, runValidators: true }
    );
    return usuario ? usuario.toJSON() : null;
  }

  async eliminar(id) {
    const usuario = await Usuario.findByIdAndDelete(id);
    return Boolean(usuario);
  }
}

module.exports = { UsuarioRepository };