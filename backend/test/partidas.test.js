process.env.MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'secreto-de-prueba-muy-largo-12345';
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { crearApp } = require('../app');
const { AuthService } = require('../services/AuthService');
const { PartidaService } = require('../services/PartidaService');

const SECRETO = 'secreto-de-prueba-muy-largo-12345';

class UsuarioRepositoryMemoria {
  constructor() {
    this.items = [];
    this.siguienteId = 1;
  }

  _publico(u) {
    return {
      id: u.id,
      nombre: u.nombre,
      correo: u.correo,
      rol: u.rol,
      saldo: u.saldo,
      creado: u.creado,
    };
  }

  async agregar(datos) {
    if (this.items.some((u) => u.correo === datos.correo)) {
      const err = new Error('El correo ya está registrado');
      err.code = 11000;
      throw err;
    }
    const usuario = {
      id: String(this.siguienteId++).padStart(24, '0'),
      nombre: datos.nombre,
      correo: datos.correo,
      hash: datos.hash,
      rol: datos.rol || 'jugador',
      saldo: datos.saldo ?? 1000,
      creado: new Date().toISOString(),
    };
    this.items.push(usuario);
    return this._publico(usuario);
  }

  async buscarConHash(correo) {
    const u = this.items.find((x) => x.correo === correo);
    if (!u) return null;
    return { ...this._publico(u), hash: u.hash };
  }

  async buscarPorId(id) {
    const u = this.items.find((x) => x.id === id);
    return u ? this._publico(u) : null;
  }
}

class PartidaRepositoryMemoria {
  constructor(usuarioRepo) {
    this.usuarioRepo = usuarioRepo;
    this.items = [];
    this.siguienteId = 1;
  }

  async aplicarCambioSaldo(usuarioId, deltaSaldo, montoRequerido = 0) {
    const usuario = this.usuarioRepo.items.find((u) => u.id === usuarioId);
    if (!usuario) return null;
    if (montoRequerido > 0 && usuario.saldo < montoRequerido) return null;
    usuario.saldo += deltaSaldo;
    return usuario.saldo;
  }

  async revertirCambioSaldo(usuarioId, deltaAplicado) {
    const usuario = this.usuarioRepo.items.find((u) => u.id === usuarioId);
    if (usuario) usuario.saldo -= deltaAplicado;
  }

  async crear(datos) {
    const id = String(this.siguienteId++).padStart(24, '0');
    const partida = { id, ...datos, creado: new Date().toISOString() };
    this.items.push(partida);
    return { ...partida };
  }

  async buscarPorId(id) {
    const partida = this.items.find((p) => p.id === id);
    return partida ? { ...partida } : null;
  }

  async listarPorUsuario(usuarioId, limite = 20) {
    return this.items
      .filter((p) => p.usuarioId === usuarioId)
      .slice()
      .reverse()
      .slice(0, limite)
      .map((p) => ({ ...p }));
  }
}

async function peticion(app, metodo, ruta, { cuerpo, token } = {}) {
  const servidor = app.listen(0);
  const { port } = servidor.address();
  try {
    const headers = {};
    if (cuerpo !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;

    const res = await fetch(`http://127.0.0.1:${port}${ruta}`, {
      method: metodo,
      headers,
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
    const datos = await res.json();
    return { status: res.status, datos };
  } finally {
    servidor.close();
  }
}

async function registrarYEntrar(app, nombre, correo) {
  const res = await peticion(app, 'POST', '/api/auth/registro', {
    cuerpo: { nombre, correo, clave: 'password123', confirmar: 'password123' },
  });
  assert.equal(res.status, 201);
  return res.datos;
}

describe('API /api/partidas (ruleta)', () => {
  let app;

  beforeEach(() => {
    const usuarioRepo = new UsuarioRepositoryMemoria();
    const partidaRepo = new PartidaRepositoryMemoria(usuarioRepo);
    const auth = new AuthService(usuarioRepo, { secreto: SECRETO, expira: '1h' });
    const partidaService = new PartidaService(partidaRepo);
    app = crearApp({
      auth,
      partidaService,
      obtenerEstadoBD: () => 'conectado',
      usarLogger: false,
    });
  });

  it('rechaza peticiones sin token con 401', async () => {
    const r1 = await peticion(app, 'POST', '/api/partidas/ruleta', {
      cuerpo: { tipoApuesta: 'color', valorApostado: 'rojo', apuesta: 100 },
    });
    assert.equal(r1.status, 401);

    const r2 = await peticion(app, 'GET', '/api/partidas/historial');
    assert.equal(r2.status, 401);
  });

  it('permite una jugada válida, actualiza saldo y guarda en historial', async () => {
    const { token, usuario } = await registrarYEntrar(app, 'Ana', 'ana@test.cl');

    const res = await peticion(app, 'POST', '/api/partidas/ruleta', {
      token,
      cuerpo: { tipoApuesta: 'color', valorApostado: 'rojo', apuesta: 100 },
    });

    assert.equal(res.status, 201);
    assert.equal(res.datos.partida.usuarioId, usuario.id);
    assert.equal(res.datos.partida.montoApuesta, 100);
    assert.equal(res.datos.saldo, 1000 + res.datos.partida.deltaSaldo);

    const hist = await peticion(app, 'GET', '/api/partidas/historial', { token });
    assert.equal(hist.status, 200);
    assert.equal(hist.datos.length, 1);
    assert.equal(hist.datos[0].id, res.datos.partida.id);

    const detalle = await peticion(app, 'GET', `/api/partidas/${res.datos.partida.id}`, { token });
    assert.equal(detalle.status, 200);
    assert.equal(detalle.datos.id, res.datos.partida.id);
  });

  it('rechaza entradas inválidas con 400', async () => {
    const { token } = await registrarYEntrar(app, 'Ana', 'ana@test.cl');

    const r1 = await peticion(app, 'POST', '/api/partidas/ruleta', {
      token,
      cuerpo: { tipoApuesta: 'color', valorApostado: 'rojo', apuesta: 0 },
    });
    assert.equal(r1.status, 400);

    const r2 = await peticion(app, 'POST', '/api/partidas/ruleta', {
      token,
      cuerpo: { tipoApuesta: 'invalido', valorApostado: 'rojo', apuesta: 50 },
    });
    assert.equal(r2.status, 400);

    const r3 = await peticion(app, 'POST', '/api/partidas/ruleta', {
      token,
      cuerpo: { tipoApuesta: 'numero', valorApostado: 99, apuesta: 50 },
    });
    assert.equal(r3.status, 400);
  });

  it('rechaza jugada por saldo insuficiente con 409', async () => {
    const { token } = await registrarYEntrar(app, 'Ana', 'ana@test.cl');

    const res = await peticion(app, 'POST', '/api/partidas/ruleta', {
      token,
      cuerpo: { tipoApuesta: 'color', valorApostado: 'negro', apuesta: 5000 },
    });
    assert.equal(res.status, 409);
  });

  it('impide que otro usuario vea partidas ajenas (403 y aislamiento de historial)', async () => {
    const ana = await registrarYEntrar(app, 'Ana', 'ana@test.cl');
    const beto = await registrarYEntrar(app, 'Beto', 'beto@test.cl');

    const jugada = await peticion(app, 'POST', '/api/partidas/ruleta', {
      token: ana.token,
      cuerpo: { tipoApuesta: 'paridad', valorApostado: 'par', apuesta: 50 },
    });
    assert.equal(jugada.status, 201);

    const intentoAjeno = await peticion(app, 'GET', `/api/partidas/${jugada.datos.partida.id}`, {
      token: beto.token,
    });
    assert.equal(intentoAjeno.status, 403);

    const historialBeto = await peticion(app, 'GET', '/api/partidas/historial', {
      token: beto.token,
    });
    assert.equal(historialBeto.status, 200);
    assert.equal(historialBeto.datos.length, 0);
  });
});


