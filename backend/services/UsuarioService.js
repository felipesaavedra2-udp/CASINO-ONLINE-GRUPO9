const crypto = require('crypto');
const { ROLES, CORREO } = require('../models/Usuario');
const { falla } = require('./errores');

const SALDO_INICIAL = 1000;

function normalizarCorreo(correo) {
  return String(correo ?? '').trim().toLowerCase();
}

function generarToken() {
  return crypto.randomBytes(24).toString('hex');
}

class UsuarioService {
  constructor(usuarioRepo, sesionRepo) {
    this.usuarioRepo = usuarioRepo;
    this.sesionRepo = sesionRepo;
  }

  async sembrar() {
    const existentes = await this.usuarioRepo.listar();
    if (existentes.length > 0) return;

    const creado = new Date().toISOString();
    const base = [
      { nombre: 'Administrador', correo: 'admin@casino.cl', clave: 'admin123', rol: 'admin', saldo: 0 },
      { nombre: 'Felipe', correo: 'felipe@casino.cl', clave: '1234', rol: 'jugador', saldo: 1250 },
      { nombre: 'Domingo', correo: 'domingo@casino.cl', clave: '1234', rol: 'jugador', saldo: 3150 },
      { nombre: 'Dautor', correo: 'dautor@casino.cl', clave: '1234', rol: 'jugador', saldo: 980 },
    ];

    for (const u of base) {
      await this.usuarioRepo.crear({ ...u, creado });
    }
  }

  async validar(datos, { creando, idActual = null } = {}) {
    const nombre = String(datos?.nombre ?? '').trim();
    const correo = normalizarCorreo(datos?.correo);
    const clave = String(datos?.clave ?? '');

    if (nombre.length < 2) {
      throw falla(400, 'El nombre debe tener al menos 2 caracteres.');
    }
    if (!CORREO.test(correo)) {
      throw falla(400, 'Ingresa un correo válido.');
    }
    if (creando && clave.length < 4) {
      throw falla(400, 'La contraseña debe tener al menos 4 caracteres.');
    }
    if (!creando && clave !== '' && clave.length < 4) {
      throw falla(400, 'La contraseña debe tener al menos 4 caracteres.');
    }

    const duplicado = await this.usuarioRepo.existeCorreo(correo, idActual);
    if (duplicado) {
      throw falla(409, 'Ya existe una cuenta con ese correo.');
    }

    return { nombre, correo, clave };
  }

  async listar() {
    await this.sembrar();
    return this.usuarioRepo.listar();
  }

  async obtener(id) {
    await this.sembrar();
    const usuario = await this.usuarioRepo.obtenerPorId(id);
    if (!usuario) throw falla(404, 'El usuario no existe.');
    return usuario;
  }

  async registrar(datos) {
    await this.sembrar();
    if (datos?.clave !== datos?.confirmar) {
      throw falla(400, 'Las contraseñas no coinciden.');
    }

    const limpio = await this.validar(datos, { creando: true });
    const usuario = await this.usuarioRepo.crear({
      ...limpio,
      rol: 'jugador',
      saldo: SALDO_INICIAL,
      creado: new Date().toISOString(),
    });

    const token = generarToken();
    await this.sesionRepo.guardar(usuario.id, token);
    await this.sesionRepo.guardar(usuario.id, 'actual');

    return { usuario, token };
  }

  async crear(datos) {
    await this.sembrar();
    const limpio = await this.validar(datos, { creando: true });
    const rol = ROLES.includes(datos?.rol) ? datos.rol : 'jugador';
    const saldo = datos?.saldo === undefined ? SALDO_INICIAL : Number(datos.saldo);

    if (!Number.isInteger(saldo) || saldo < 0) {
      throw falla(400, 'El saldo debe ser un entero mayor o igual a 0.');
    }

    return this.usuarioRepo.crear({
      ...limpio,
      rol,
      saldo,
      creado: new Date().toISOString(),
    });
  }

  async editar(id, datos) {
    await this.sembrar();
    const actual = await this.usuarioRepo.obtenerPorId(id);
    if (!actual) throw falla(404, 'El usuario no existe.');

    const limpio = await this.validar(datos, { creando: false, idActual: id });
    const rol = datos?.rol !== undefined && ROLES.includes(datos.rol) ? datos.rol : actual.rol;
    const saldo = datos?.saldo !== undefined ? Number(datos.saldo) : actual.saldo;

    if (!Number.isInteger(saldo) || saldo < 0) {
      throw falla(400, 'El saldo debe ser un entero mayor o igual a 0.');
    }

    const cambios = {
      nombre: limpio.nombre,
      correo: limpio.correo,
      rol,
      saldo,
    };
    if (limpio.clave !== '') cambios.clave = limpio.clave;

    return this.usuarioRepo.editar(id, cambios);
  }

  async eliminar(id, usuarioSolicitanteId = null) {
    await this.sembrar();
    const objetivo = await this.usuarioRepo.obtenerPorId(id);
    if (!objetivo) throw falla(404, 'El usuario ya no existe.');

    if (usuarioSolicitanteId && String(usuarioSolicitanteId) === String(id)) {
      throw falla(400, 'No puedes eliminar tu propia cuenta.');
    }

    if (objetivo.rol === 'admin') {
      const admins = await this.usuarioRepo.contarAdmins();
      if (admins <= 1) {
        throw falla(400, 'Debe quedar al menos un administrador.');
      }
    }

    await this.sesionRepo.eliminarPorUsuario(id);
    await this.usuarioRepo.eliminar(id);
  }

  async ajustarSaldo(id, variacion) {
    await this.sembrar();
    const usuario = await this.usuarioRepo.obtenerPorId(id);
    if (!usuario) throw falla(404, 'El usuario no existe.');

    const delta = Number(variacion);
    if (Number.isNaN(delta)) {
      throw falla(400, 'La variación de saldo debe ser numérica.');
    }

    const saldo = Math.max(0, Math.round(usuario.saldo + delta));
    return this.usuarioRepo.editar(id, { saldo });
  }

  async iniciarSesion(correo, clave) {
    await this.sembrar();
    const usuarioDoc = await this.usuarioRepo.obtenerPorCorreo(correo);
    if (!usuarioDoc || usuarioDoc.clave !== String(clave ?? '')) {
      throw falla(401, 'Correo o contraseña incorrectos.');
    }

    const usuario = usuarioDoc.toJSON();
    const token = generarToken();
    await this.sesionRepo.guardar(usuario.id, token);
    await this.sesionRepo.guardar(usuario.id, 'actual');

    return { usuario, token };
  }

  async sesionActual(token = null) {
    await this.sembrar();
    const claveSesion = token || 'actual';
    const sesion = await this.sesionRepo.obtener(claveSesion);
    if (!sesion) return null;

    const usuario = await this.usuarioRepo.obtenerPorId(sesion.usuarioId);
    if (!usuario) {
      await this.sesionRepo.eliminar(claveSesion);
      return null;
    }
    return usuario;
  }

  async cerrarSesion(token = null) {
    if (token) await this.sesionRepo.eliminar(token);
    await this.sesionRepo.eliminar('actual');
  }
}

module.exports = { UsuarioService };