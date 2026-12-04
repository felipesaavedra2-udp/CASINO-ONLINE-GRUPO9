const bcrypt = require('bcryptjs');
const { falla } = require('./errores');

const ID = /^[a-fA-F0-9]{24}$/;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CAMPOS_PERFIL = ['nombre', 'correo', 'rol', 'saldo'];

function validarId(id) {
  if (typeof id !== 'string' || !ID.test(id)) {
    throw falla(400, 'El id no es válido');
  }
}

async function validarDatos(datos, { parcial, creando = false }) {
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) {
    throw falla(400, 'El cuerpo debe ser un objeto JSON');
  }

  const campos = Object.keys(datos);
  if (campos.length === 0) throw falla(400, 'El cuerpo no puede estar vacío');
  if (campos.some(campo => campo !== 'clave' && !CAMPOS_PERFIL.includes(campo))) {
    throw falla(400, 'El cuerpo contiene campos no permitidos');
  }
  if (!parcial && CAMPOS_PERFIL.some(campo => !Object.hasOwn(datos, campo))) {
    throw falla(400, 'Nombre, correo, rol y saldo son obligatorios');
  }

  const cambios = {};
  if (Object.hasOwn(datos, 'nombre')) {
    const nombre = typeof datos.nombre === 'string' ? datos.nombre.trim() : '';
    if (nombre.length < 2 || nombre.length > 40) {
      throw falla(400, 'El nombre debe tener entre 2 y 40 caracteres');
    }
    cambios.nombre = nombre;
  }
  if (Object.hasOwn(datos, 'correo')) {
    const correo = typeof datos.correo === 'string' ? datos.correo.trim().toLowerCase() : '';
    if (!CORREO.test(correo)) throw falla(400, 'Ingresa un correo válido');
    cambios.correo = correo;
  }
  if (Object.hasOwn(datos, 'rol')) {
    if (!['jugador', 'admin'].includes(datos.rol)) throw falla(400, 'El rol no es válido');
    cambios.rol = datos.rol;
  }
  if (Object.hasOwn(datos, 'saldo')) {
    if (!Number.isSafeInteger(datos.saldo) || datos.saldo < 0) {
      throw falla(400, 'El saldo debe ser un entero no negativo');
    }
    cambios.saldo = datos.saldo;
  }
  if (creando || (Object.hasOwn(datos, 'clave') && datos.clave !== '')) {
    const clave = datos.clave;
    if (typeof clave !== 'string' || clave.length < 4 || clave.trim() === '') {
      throw falla(400, 'La contraseña debe tener al menos 4 caracteres y no estar en blanco');
    }
    if (Buffer.byteLength(clave, 'utf8') > 72) {
      throw falla(400, 'La contraseña no puede superar 72 bytes en UTF-8');
    }
    cambios.hash = await bcrypt.hash(clave, 10);
  }
  if (Object.keys(cambios).length === 0) throw falla(400, 'No hay campos para actualizar');
  return cambios;
}

class UsuarioService {
  constructor(repo) {
    this.repo = repo;
    this.cambiosAdmin = Promise.resolve();
  }

  async buscarExistente(id) {
    validarId(id);
    const usuario = await this.repo.buscarPorId(id);
    if (!usuario) throw falla(404, 'El usuario no existe');
    return usuario;
  }

  async exigirAdmin(actorId) {
    const actor = await this.repo.buscarPorId(actorId);
    if (actor?.rol !== 'admin') throw falla(403, 'Se requieren permisos de administrador');
  }

  async obtener(id, actorId) {
    const usuario = await this.buscarExistente(id);
    if (usuario.id !== actorId) {
      const actor = await this.repo.buscarPorId(actorId);
      if (actor?.rol !== 'admin') throw falla(403, 'No puedes consultar otro usuario');
    }
    return usuario;
  }

  async listar(actorId) {
    await this.exigirAdmin(actorId);
    return this.repo.listar();
  }

  async crear(datos, actorId) {
    await this.exigirAdmin(actorId);
    const usuario = await validarDatos(datos, { parcial: false, creando: true });
    return this.repo.agregar(usuario);
  }

  // La API corre en un proceso. Encolar cambios de rol y borrados evita
  // que dos peticiones comprueben a la vez que aún queda otro administrador.
  ejecutarCambioAdmin(operacion) {
    const resultado = this.cambiosAdmin.then(operacion);
    this.cambiosAdmin = resultado.catch(() => {});
    return resultado;
  }

  async exigirOtroAdmin() {
    if (await this.repo.contarAdmins() <= 1) {
      throw falla(409, 'Debe quedar al menos un administrador');
    }
  }

  editar(id, datos, actorId, { parcial }) {
    return this.ejecutarCambioAdmin(async () => {
      await this.exigirAdmin(actorId);
      validarId(id);
      const cambios = await validarDatos(datos, { parcial });
      if (cambios.rol === 'jugador') {
        const actual = await this.buscarExistente(id);
        if (actual.rol === 'admin') await this.exigirOtroAdmin();
      }
      const actualizado = await this.repo.editar(id, cambios);
      if (!actualizado) throw falla(404, 'El usuario no existe');
      return actualizado;
    });
  }

  eliminar(id, actorId) {
    return this.ejecutarCambioAdmin(async () => {
      await this.exigirAdmin(actorId);
      const usuario = await this.buscarExistente(id);
      if (usuario.id === actorId) throw falla(409, 'No puedes eliminar tu propia cuenta');
      if (usuario.rol === 'admin') await this.exigirOtroAdmin();
      if (!await this.repo.eliminar(id)) throw falla(404, 'El usuario no existe');
    });
  }
}

module.exports = { UsuarioService };
