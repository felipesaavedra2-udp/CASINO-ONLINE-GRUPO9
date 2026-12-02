const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { falla } = require('./errores');

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ID = /^[a-fA-F0-9]{24}$/;
const DURACION_JWT = /^[1-9]\d*(s|m|h|d|w|y)$/;
const LOGIN_FALLIDO = 'Correo o contraseña incorrectos';
const COSTO_HASH = 10;

function normalizar(correo) {
  return correo.trim().toLowerCase();
}

function validarCuerpo(datos, permitidos) {
  if (!datos) {
    throw falla(400, 'El cuerpo debe ser un objeto JSON');
  }
  if (typeof datos !== 'object') {
    throw falla(400, 'El cuerpo debe ser un objeto JSON');
  }
  if (Array.isArray(datos)) {
    throw falla(400, 'El cuerpo debe ser un objeto JSON');
  }

  const campos = Object.keys(datos);
  if (campos.length === 0) {
    throw falla(400, 'El cuerpo no puede estar vacío');
  }
  for (const campo of campos) {
    if (!permitidos.includes(campo)) {
      throw falla(400, 'El cuerpo contiene campos no permitidos');
    }
  }
}

function validarCredenciales(correo, clave) {
  if (typeof correo !== 'string') {
    throw falla(400, 'Ingresa un correo válido');
  }
  if (!CORREO.test(correo.trim())) {
    throw falla(400, 'Ingresa un correo válido');
  }
  if (typeof clave !== 'string') {
    throw falla(400, 'La contraseña debe tener al menos 4 caracteres y no estar en blanco');
  }
  if (clave.trim() === '') {
    throw falla(400, 'La contraseña debe tener al menos 4 caracteres y no estar en blanco');
  }
  if (clave.length < 4) {
    throw falla(400, 'La contraseña debe tener al menos 4 caracteres y no estar en blanco');
  }
  // bcrypt usa como máximo 72 bytes: rechazar evita truncar una clave sin avisar.
  if (Buffer.byteLength(clave, 'utf8') > 72) {
    throw falla(400, 'La contraseña no puede superar 72 bytes en UTF-8');
  }
}

class AuthService {
  // Contrato async del repo: agregar(datos), buscarConHash(correo), buscarPorId(id).
  constructor(repo, { secreto, expira }) {
    if (typeof secreto !== 'string') {
      throw new Error('Falta la variable JWT_SECRET');
    }
    if (secreto.trim() === '') {
      throw new Error('Falta la variable JWT_SECRET');
    }
    if (typeof expira !== 'string') {
      throw new Error('JWT_EXPIRA debe ser una duración positiva con unidad, por ejemplo 1h');
    }
    if (!DURACION_JWT.test(expira)) {
      throw new Error('JWT_EXPIRA debe ser una duración positiva con unidad, por ejemplo 1h');
    }
    this.repo = repo;
    this.secreto = secreto;
    this.expira = expira;
  }

  crearSesion(usuario) {
    const token = jwt.sign({ correo: usuario.correo }, this.secreto, {
      algorithm: 'HS256',
      subject: usuario.id,
      expiresIn: this.expira,
    });
    return { token, usuario };
  }

  async registrar(datos) {
    validarCuerpo(datos, ['nombre', 'correo', 'clave', 'confirmar']);
    if (typeof datos.nombre !== 'string') {
      throw falla(400, 'El nombre debe tener entre 2 y 40 caracteres');
    }
    const nombre = datos.nombre.trim();
    if (nombre.length < 2) {
      throw falla(400, 'El nombre debe tener entre 2 y 40 caracteres');
    }
    if (nombre.length > 40) {
      throw falla(400, 'El nombre debe tener entre 2 y 40 caracteres');
    }
    validarCredenciales(datos.correo, datos.clave);
    if (typeof datos.confirmar !== 'string') {
      throw falla(400, 'Las contraseñas no coinciden');
    }
    if (datos.clave !== datos.confirmar) {
      throw falla(400, 'Las contraseñas no coinciden');
    }

    const hash = await bcrypt.hash(datos.clave, COSTO_HASH);
    const usuario = await this.repo.agregar({
      nombre,
      correo: normalizar(datos.correo),
      hash,
      rol: 'jugador',
      saldo: 1000,
    });
    return this.crearSesion(usuario);
  }

  async login(datos) {
    validarCuerpo(datos, ['correo', 'clave']);
    if (typeof datos.correo !== 'string') {
      throw falla(400, 'Ingresa un correo y una contraseña válidos');
    }
    if (!CORREO.test(datos.correo.trim())) {
      throw falla(400, 'Ingresa un correo y una contraseña válidos');
    }
    if (typeof datos.clave !== 'string') {
      throw falla(400, 'Ingresa un correo y una contraseña válidos');
    }
    if (datos.clave.trim() === '') {
      throw falla(400, 'Ingresa un correo y una contraseña válidos');
    }
    // Una clave incorrecta también debe dar 401 si tiene menos de cuatro caracteres.
    if (Buffer.byteLength(datos.clave, 'utf8') > 72) {
      throw falla(401, LOGIN_FALLIDO);
    }
    const encontrado = await this.repo.buscarConHash(normalizar(datos.correo));
    if (!encontrado) {
      throw falla(401, LOGIN_FALLIDO);
    }

    const claveCorrecta = await bcrypt.compare(datos.clave, encontrado.hash);
    if (!claveCorrecta) {
      throw falla(401, LOGIN_FALLIDO);
    }

    // Elegir los campos públicos explícitamente deja el hash fuera de la respuesta.
    const usuario = {
      id: encontrado.id,
      nombre: encontrado.nombre,
      correo: encontrado.correo,
      rol: encontrado.rol,
      saldo: encontrado.saldo,
      creado: encontrado.creado,
    };
    return this.crearSesion(usuario);
  }

  verificar(token) {
    try {
      const datos = jwt.verify(token, this.secreto, { algorithms: ['HS256'] });
      if (typeof datos.sub !== 'string') {
        throw falla(401, 'Token inválido');
      }
      if (!ID.test(datos.sub)) {
        throw falla(401, 'Token inválido');
      }
      if (typeof datos.exp !== 'number') {
        throw falla(401, 'Token inválido');
      }
      return { id: datos.sub, correo: datos.correo };
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw falla(401, 'El token venció');
      }
      throw falla(401, 'Token inválido');
    }
  }

  async obtenerUsuario(id, usuarioId) {
    if (typeof id !== 'string') {
      throw falla(400, 'El id no es válido');
    }
    if (!ID.test(id)) {
      throw falla(400, 'El id no es válido');
    }
    const usuario = await this.repo.buscarPorId(id);
    if (!usuario) {
      throw falla(404, 'El usuario no existe');
    }
    if (usuario.id !== usuarioId) {
      throw falla(403, 'No puedes consultar otro usuario');
    }
    return usuario;
  }
}

module.exports = { AuthService };
