const Usuario = require('../models/Usuario');

// Solo estos campos salen del repositorio hacia las respuestas públicas.
function usuarioPublico(documento) {
  return {
    id: documento.id,
    nombre: documento.nombre,
    correo: documento.correo,
    rol: documento.rol,
    saldo: documento.saldo,
    creado: documento.creado.toISOString(),
  };
}

class UsuarioRepositoryMongo {
  async listar() {
    const documentos = await Usuario.find();
    return documentos.map(usuarioPublico);
  }

  async agregar(datos) {
    // Esperar el índice único antes de aceptar el primer registro.
    await Usuario.init();
    const documento = await Usuario.create(datos);
    return usuarioPublico(documento);
  }

  async buscarConHash(correo) {
    const documento = await Usuario.findOne({ correo }).select('+hash');
    if (!documento) {
      return null;
    }
    // Este método es interno: solo lo consume el login del servicio.
    const usuario = usuarioPublico(documento);
    usuario.hash = documento.hash;
    return usuario;
  }

  async buscarPorId(id) {
    const documento = await Usuario.findById(id);
    if (!documento) {
      return null;
    }
    return usuarioPublico(documento);
  }

  async editar(id, cambios) {
    const documento = await Usuario.findByIdAndUpdate(id, cambios, {
      new: true,
      runValidators: true,
    });
    if (!documento) {
      return null;
    }
    return usuarioPublico(documento);
  }

  async contarAdmins() {
    return Usuario.countDocuments({ rol: 'admin' });
  }

  async eliminar(id) {
    const resultado = await Usuario.deleteOne({ _id: id });
    return resultado.deletedCount === 1;
  }
}

module.exports = { UsuarioRepositoryMongo };
