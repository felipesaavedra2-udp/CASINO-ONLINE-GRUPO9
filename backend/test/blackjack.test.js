process.env.MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'secreto-de-prueba-muy-largo-12345';
const { describe, it, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { crearApp } = require('../app');
const { AuthService } = require('../services/AuthService');
const { PartidaService } = require('../services/PartidaService');
const { JuegoService } = require('../services/JuegoService');
const { ManoService } = require('../services/ManoService');
const { Partida, partidaPublica } = require('../models/Partida');

const SECRETO = 'secreto-de-prueba-muy-largo-12345';
const VALORES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function nuevoId(n) {
  return String(n).padStart(24, '0');
}

function copia(objeto) {
  return objeto ? structuredClone(objeto) : null;
}

// Cada carta usa dos números de azar (valor y palo). Así el test decide qué cartas salen.
function azarDe(cartas) {
  const cola = [];
  for (const valor of cartas) {
    cola.push((VALORES.indexOf(valor) + 0.5) / VALORES.length, 0.1);
  }
  return () => (cola.length > 0 ? cola.shift() : 0.5);
}

class UsuarioRepositoryMemoria {
  constructor() {
    this.items = [];
    this.siguienteId = 1;
  }

  _publico(u) {
    return { id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol, saldo: u.saldo, creado: u.creado };
  }

  async agregar(datos) {
    if (this.items.some((u) => u.correo === datos.correo)) {
      const err = new Error('El correo ya está registrado');
      err.code = 11000;
      throw err;
    }
    const usuario = {
      id: nuevoId(this.siguienteId++),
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
    return u ? { ...this._publico(u), hash: u.hash } : null;
  }

  async buscarPorId(id) {
    const u = this.items.find((x) => x.id === id);
    return u ? this._publico(u) : null;
  }

  async editar(id, cambios) {
    const u = this.items.find((x) => x.id === id);
    if (!u) return null;
    Object.assign(u, cambios);
    return this._publico(u);
  }
}

// Historial compartido: lo usan Ruleta y Blackjack, igual que en producción.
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
  if (!usuario) return false;
  usuario.saldo -= deltaAplicado;
  return true;
}

  async crear(datos) {
    const partida = { id: nuevoId(this.siguienteId++), ...copia(datos), creado: new Date().toISOString() };
    this.items.push(partida);
    return copia(partida);
  }

  async buscarPorId(id) {
    return copia(this.items.find((p) => p.id === id));
  }

  async listarPorUsuario(usuarioId, limite = 20) {
    return this.items
      .filter((p) => p.usuarioId === usuarioId)
      .slice()
      .reverse()
      .slice(0, limite)
      .map(copia);
  }
}

class JuegoRepositoryMemoria {
  constructor() {
    this.items = [];
    this.siguienteId = 1;
  }

  async listar() {
    return this.items.map(copia);
  }

  async listarActivos() {
    return this.items.filter((j) => j.activo).map(copia);
  }

  async obtenerPorId(id) {
    return copia(this.items.find((j) => j.id === id));
  }

  async obtenerPorNombre(nombre) {
    const buscado = String(nombre).trim().toLowerCase();
    return copia(this.items.find((j) => j.nombre.toLowerCase() === buscado));
  }

  async existeNombre(nombre, excluirId = null) {
    const buscado = nombre.trim().toLowerCase();
    return this.items.some((j) => j.nombre.toLowerCase() === buscado && j.id !== excluirId);
  }

  async crear(datos) {
    const juego = { id: nuevoId(this.siguienteId++), ...copia(datos) };
    this.items.push(juego);
    return copia(juego);
  }

  async editar(id, cambios) {
    const juego = this.items.find((j) => j.id === id);
    if (!juego) return null;
    Object.assign(juego, cambios);
    return copia(juego);
  }

  async eliminar(id) {
    const antes = this.items.length;
    this.items = this.items.filter((j) => j.id !== id);
    return this.items.length !== antes;
  }
}

class ManoRepositoryMemoria {
  constructor() {
    this.items = [];
    this.siguienteId = 1;
  }

  async obtenerActivaPorUsuario(usuarioId) {
    return copia(this.items.find((m) => m.usuarioId === usuarioId && m.estado === 'jugando'));
  }

  async listarPorUsuario(usuarioId, estado = null) {
    return this.items
      .filter((m) => m.usuarioId === usuarioId && (!estado || m.estado === estado))
      .map(copia);
  }

  async obtenerPorId(id) {
    return copia(this.items.find((m) => m.id === id));
  }

  async crear(datos) {
    // Mismo efecto que el índice único parcial de Mongo: una sola mano en juego por usuario.
    if (this.items.some((m) => m.usuarioId === datos.usuarioId && m.estado === 'jugando')) {
      const err = new Error('duplicada');
      err.code = 11000;
      throw err;
    }
    const mano = { id: nuevoId(this.siguienteId++), estado: 'jugando', revision: 0, ...copia(datos) };
    this.items.push(mano);
    return copia(mano);
  }

  async actualizarConRevision(id, revisionEsperada, cambios) {
    const mano = this.items.find((m) => m.id === id && m.estado === 'jugando' && m.revision === revisionEsperada);
    if (!mano) return null;
    Object.assign(mano, copia(cambios));
    mano.revision += 1;
    return copia(mano);
  }
  async reabrir(id) {
  const mano = this.items.find((m) => m.id === id);
  if (!mano) return null;
  mano.estado = 'jugando';
  delete mano.resultado;
  delete mano.neto;
  mano.revision += 1;
  return copia(mano);
}


  async sumarReservadoUsuario(usuarioId) {
    return this.items
      .filter((m) => m.usuarioId === usuarioId && m.estado === 'jugando')
      .reduce((suma, m) => suma + m.monto, 0);
  }

  async existePorJuego(juegoId, soloEnJuego = true) {
    return this.items.some((m) => m.juegoId === juegoId && (!soloEnJuego || m.estado === 'jugando'));
  }
}

function crearEscenario(cartas = []) {
  const usuarioRepo = new UsuarioRepositoryMemoria();
  const partidaRepo = new PartidaRepositoryMemoria(usuarioRepo);
  const juegoRepo = new JuegoRepositoryMemoria();
  const manoRepo = new ManoRepositoryMemoria();

  const auth = new AuthService(usuarioRepo, { secreto: SECRETO, expira: '1h' });
  const partidaService = new PartidaService(partidaRepo, manoRepo);
  const juegoService = new JuegoService(juegoRepo, manoRepo);
  const manoService = new ManoService(usuarioRepo, juegoRepo, manoRepo, partidaRepo, azarDe(cartas));

  const app = crearApp({
    auth,
    partidaService,
    juegoService,
    manoService,
    usuariosRepo: usuarioRepo,
    obtenerEstadoBD: () => 'conectado',
    usarLogger: false,
  });

  return { app, usuarioRepo, partidaRepo, juegoRepo, manoRepo };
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
    return { status: res.status, datos, cabeceras: res.headers };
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

describe('Modelo Partida compartido (ruleta + blackjack)', () => {
  const usuarioId = new mongoose.Types.ObjectId();

  const jugadaBlackjack = {
    usuarioId,
    juego: 'blackjack',
    montoApuesta: 100,
    gano: true,
    pagoTotal: 200,
    deltaSaldo: 100,
    saldoResultante: 1100,
    manoId: nuevoId(7),
    detalle: 'Jugador 20 - Crupier 18',
    manoJugador: [{ valor: '10', palo: '♠' }, { valor: 'K', palo: '♥' }],
    manoCrupier: [{ valor: '10', palo: '♦' }, { valor: '8', palo: '♣' }],
  };

  it('sigue exigiendo todos los campos de la ruleta', () => {
    const error = new Partida({
      usuarioId,
      juego: 'ruleta',
      montoApuesta: 100,
      gano: false,
      pagoTotal: 0,
      deltaSaldo: -100,
      saldoResultante: 900,
    }).validateSync();

    for (const campo of ['tipoApuesta', 'valorApostado', 'numeroGanador', 'colorGanador', 'multiplicador']) {
      assert.ok(error.errors[campo], `debería exigir ${campo}`);
    }
  });

  it('acepta una partida de blackjack sin los campos de ruleta', () => {
    assert.equal(new Partida(jugadaBlackjack).validateSync(), undefined);
  });

  it('rechaza un juego que no existe', () => {
    const error = new Partida({ ...jugadaBlackjack, juego: 'poker' }).validateSync();
    assert.ok(error.errors.juego);
  });

  it('partidaPublica expone el detalle de blackjack solo cuando existe', () => {
    const blackjack = partidaPublica(new Partida(jugadaBlackjack));
    assert.equal(blackjack.juego, 'blackjack');
    assert.equal(blackjack.manoId, nuevoId(7));
    assert.equal(blackjack.detalle, 'Jugador 20 - Crupier 18');
    assert.deepEqual(blackjack.manoJugador, jugadaBlackjack.manoJugador);
    assert.deepEqual(blackjack.manoCrupier, jugadaBlackjack.manoCrupier);

    const ruleta = partidaPublica(new Partida({
      usuarioId,
      juego: 'ruleta',
      tipoApuesta: 'color',
      valorApostado: 'rojo',
      montoApuesta: 50,
      numeroGanador: 3,
      colorGanador: 'rojo',
      gano: true,
      multiplicador: 2,
      pagoTotal: 100,
      deltaSaldo: 50,
      saldoResultante: 1050,
    }));
    assert.equal(ruleta.tipoApuesta, 'color');
    assert.equal('manoId' in ruleta, false);
    assert.equal('manoJugador' in ruleta, false);
    assert.equal('manoCrupier' in ruleta, false);
  });
});

describe('API /api/manos (blackjack)', () => {
  beforeEach(() => {
    // El manejador de errores imprime cada 4xx; lo silenciamos para que el reporte quede legible.
    mock.method(console, 'error', () => {});
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it('rechaza peticiones sin token con 401', async () => {
    const { app } = crearEscenario();

    const pruebas = [
      ['GET', '/api/manos'],
      ['POST', '/api/manos'],
      ['POST', `/api/manos/${nuevoId(1)}/cartas`],
      ['PATCH', `/api/manos/${nuevoId(1)}`],
    ];
    for (const [metodo, ruta] of pruebas) {
      const cuerpo = metodo === 'GET' ? undefined : { monto: 100, revision: 0 };
      const res = await peticion(app, metodo, ruta, { cuerpo });
      assert.equal(res.status, 401, `${metodo} ${ruta}`);
      assert.equal(res.cabeceras.get('www-authenticate'), 'Bearer');
    }
  });

  it('no deja jugar la mano de otro jugador (403)', async () => {
    const { app } = crearEscenario(['10', '4', '10', '6']);
    const ana = await registrarYEntrar(app, 'Ana', 'ana@test.cl');
    const beto = await registrarYEntrar(app, 'Beto', 'beto@test.cl');

    const reparto = await peticion(app, 'POST', '/api/manos', { token: ana.token, cuerpo: { monto: 100 } });
    assert.equal(reparto.status, 201);
    const manoId = reparto.datos.id;

    const pedir = await peticion(app, 'POST', `/api/manos/${manoId}/cartas`, {
      token: beto.token,
      cuerpo: { revision: 0 },
    });
    assert.equal(pedir.status, 403);

    const plantarse = await peticion(app, 'PATCH', `/api/manos/${manoId}`, {
      token: beto.token,
      cuerpo: { estado: 'plantada', revision: 0 },
    });
    assert.equal(plantarse.status, 403);

    const sigueIgual = await peticion(app, 'GET', '/api/manos?estado=jugando', { token: ana.token });
    assert.equal(sigueIgual.datos.length, 1);
    assert.equal(sigueIgual.datos[0].revision, 0);

    const delOtro = await peticion(app, 'GET', '/api/manos', { token: beto.token });
    assert.equal(delOtro.datos.length, 0);
  });

  it('juega una partida completa y la registra en el historial junto a la ruleta', async () => {
    // Jugador 10+4, crupier 10+6. Pide un 4 (18) y al plantarse el crupier saca 10 y se pasa.
    const { app, usuarioRepo } = crearEscenario(['10', '4', '10', '6', '4', '10']);
    const { token, usuario } = await registrarYEntrar(app, 'Ana', 'ana@test.cl');

    const ruleta = await peticion(app, 'POST', '/api/partidas/ruleta', {
      token,
      cuerpo: { tipoApuesta: 'color', valorApostado: 'rojo', apuesta: 100 },
    });
    assert.equal(ruleta.status, 201);
    const saldoAntes = ruleta.datos.saldo;

    const reparto = await peticion(app, 'POST', '/api/manos', { token, cuerpo: { monto: 100 } });
    assert.equal(reparto.status, 201);
    assert.equal(reparto.cabeceras.get('location'), `/api/manos/${reparto.datos.id}`);
    assert.equal(reparto.datos.estado, 'jugando');
    assert.equal(reparto.datos.revision, 0);
    assert.equal(reparto.datos.saldo, saldoAntes - 100);
    assert.equal(usuarioRepo.items[0].saldo, saldoAntes, 'mientras se juega la mano el saldo no se toca');

    const manoId = reparto.datos.id;
    const pedir = await peticion(app, 'POST', `/api/manos/${manoId}/cartas`, {
      token,
      cuerpo: { revision: 0 },
    });
    assert.equal(pedir.status, 201);
    assert.equal(pedir.datos.estado, 'jugando');
    assert.equal(pedir.datos.revision, 1);
    assert.equal(pedir.datos.jugador.length, 3);

    const plantarse = await peticion(app, 'PATCH', `/api/manos/${manoId}`, {
      token,
      cuerpo: { estado: 'plantada', revision: 1 },
    });
    assert.equal(plantarse.status, 200);
    assert.equal(plantarse.datos.estado, 'terminada');
    assert.equal(plantarse.datos.resultado, 'Ganó');
    assert.equal(plantarse.datos.neto, 100);
    assert.equal(plantarse.datos.saldo, saldoAntes + 100);
    assert.equal(usuarioRepo.items[0].saldo, saldoAntes + 100);

    const historial = await peticion(app, 'GET', '/api/partidas/historial', { token });
    assert.equal(historial.status, 200);
    assert.equal(historial.datos.length, 2);
    assert.deepEqual(historial.datos.map((p) => p.juego).sort(), ['blackjack', 'ruleta']);

    const partida = historial.datos.find((p) => p.juego === 'blackjack');
    assert.equal(partida.usuarioId, usuario.id);
    assert.equal(partida.montoApuesta, 100);
    assert.equal(partida.gano, true);
    assert.equal(partida.pagoTotal, 200);
    assert.equal(partida.deltaSaldo, 100);
    assert.equal(partida.saldoResultante, saldoAntes + 100);
    assert.equal(partida.manoId, manoId);
    assert.equal(partida.detalle, 'Jugador 18 - Crupier 26');
    assert.equal(partida.manoJugador.length, 3);
    assert.equal(partida.manoCrupier.length, 3);

    const detalle = await peticion(app, 'GET', `/api/partidas/${partida.id}`, { token });
    assert.equal(detalle.status, 200);
    assert.equal(detalle.datos.manoId, manoId);
  });

  it('descuenta la apuesta cuando el jugador pierde', async () => {
    // Jugador 10+8 = 18, crupier 10+9 = 19.
    const { app, usuarioRepo, partidaRepo } = crearEscenario(['10', '8', '10', '9']);
    const { token } = await registrarYEntrar(app, 'Ana', 'ana@test.cl');

    const reparto = await peticion(app, 'POST', '/api/manos', { token, cuerpo: { monto: 250 } });
    const plantarse = await peticion(app, 'PATCH', `/api/manos/${reparto.datos.id}`, {
      token,
      cuerpo: { estado: 'plantada', revision: 0 },
    });

    assert.equal(plantarse.datos.resultado, 'Perdió');
    assert.equal(plantarse.datos.neto, -250);
    assert.equal(usuarioRepo.items[0].saldo, 750);
    assert.equal(partidaRepo.items[0].gano, false);
    assert.equal(partidaRepo.items[0].pagoTotal, 0);
    assert.equal(partidaRepo.items[0].deltaSaldo, -250);
  });

  it('paga 3 a 2 con blackjack natural y devuelve la apuesta en un empate', async () => {
    const natural = crearEscenario(['A', 'K', '5', '6']);
    const ana = await registrarYEntrar(natural.app, 'Ana', 'ana@test.cl');
    const ganada = await peticion(natural.app, 'POST', '/api/manos', { token: ana.token, cuerpo: { monto: 100 } });
    assert.equal(ganada.status, 201);
    assert.equal(ganada.datos.estado, 'terminada');
    assert.equal(ganada.datos.neto, 150);
    assert.equal(natural.usuarioRepo.items[0].saldo, 1150);
    assert.equal(natural.partidaRepo.items[0].pagoTotal, 250);

    const empate = crearEscenario(['10', '9', '10', '9']);
    const beto = await registrarYEntrar(empate.app, 'Beto', 'beto@test.cl');
    const mano = await peticion(empate.app, 'POST', '/api/manos', { token: beto.token, cuerpo: { monto: 100 } });
    const fin = await peticion(empate.app, 'PATCH', `/api/manos/${mano.datos.id}`, {
      token: beto.token,
      cuerpo: { estado: 'plantada', revision: 0 },
    });
    assert.equal(fin.datos.resultado, 'Empate');
    assert.equal(empate.usuarioRepo.items[0].saldo, 1000);
    assert.equal(empate.partidaRepo.items[0].pagoTotal, 100);
    assert.equal(empate.partidaRepo.items[0].deltaSaldo, 0);
  });

  it('rechaza una segunda mano mientras hay una en juego (409)', async () => {
    const { app, manoRepo } = crearEscenario(['10', '4', '10', '6']);
    const { token } = await registrarYEntrar(app, 'Ana', 'ana@test.cl');

    const primera = await peticion(app, 'POST', '/api/manos', { token, cuerpo: { monto: 100 } });
    assert.equal(primera.status, 201);

    const segunda = await peticion(app, 'POST', '/api/manos', { token, cuerpo: { monto: 50 } });
    assert.equal(segunda.status, 409);
    assert.equal(manoRepo.items.length, 1);
  });

  it('rechaza una revisión obsoleta (409)', async () => {
    const { app } = crearEscenario(['10', '4', '10', '6', '2']);
    const { token } = await registrarYEntrar(app, 'Ana', 'ana@test.cl');

    const reparto = await peticion(app, 'POST', '/api/manos', { token, cuerpo: { monto: 100 } });
    const manoId = reparto.datos.id;

    const pedir = await peticion(app, 'POST', `/api/manos/${manoId}/cartas`, { token, cuerpo: { revision: 0 } });
    assert.equal(pedir.status, 201);
    assert.equal(pedir.datos.revision, 1);

    const repetida = await peticion(app, 'POST', `/api/manos/${manoId}/cartas`, { token, cuerpo: { revision: 0 } });
    assert.equal(repetida.status, 409);

    const plantarse = await peticion(app, 'PATCH', `/api/manos/${manoId}`, {
      token,
      cuerpo: { estado: 'plantada', revision: 0 },
    });
    assert.equal(plantarse.status, 409);

    const sinRevision = await peticion(app, 'POST', `/api/manos/${manoId}/cartas`, { token, cuerpo: {} });
    assert.equal(sinRevision.status, 400);
  });

  it('rechaza una apuesta mayor al saldo disponible (409)', async () => {
    const { app, manoRepo } = crearEscenario(['10', '4', '10', '6']);
    const { token } = await registrarYEntrar(app, 'Ana', 'ana@test.cl');

    const excesiva = await peticion(app, 'POST', '/api/manos', { token, cuerpo: { monto: 5000 } });
    assert.equal(excesiva.status, 409);
    assert.equal(manoRepo.items.length, 0);

    const justa = await peticion(app, 'POST', '/api/manos', { token, cuerpo: { monto: 1000 } });
    assert.equal(justa.status, 201);
    assert.equal(justa.datos.saldo, 0);
  });

  it('rechaza repartir cuando el administrador desactivó Blackjack (409)', async () => {
    const { app, usuarioRepo, manoRepo } = crearEscenario(['10', '4', '10', '6']);
    const jugador = await registrarYEntrar(app, 'Ana', 'ana@test.cl');
    const admin = await registrarYEntrar(app, 'Admin', 'admin@test.cl');
    usuarioRepo.items.find((u) => u.id === admin.usuario.id).rol = 'admin';

    const juegos = await peticion(app, 'GET', '/api/juegos', { token: admin.token });
    assert.equal(juegos.status, 200);
    const blackjack = juegos.datos.find((j) => j.nombre === 'Blackjack');

    const apagar = await peticion(app, 'PATCH', `/api/juegos/${blackjack.id}`, {
      token: admin.token,
      cuerpo: { activo: false },
    });
    assert.equal(apagar.status, 200);

    const reparto = await peticion(app, 'POST', '/api/manos', { token: jugador.token, cuerpo: { monto: 100 } });
    assert.equal(reparto.status, 409);
    assert.match(reparto.datos.error, /desactivado/);
    assert.equal(manoRepo.items.length, 0);
  });

  it('exige un monto entero de tipo número (400)', async () => {
    const { app, manoRepo } = crearEscenario(['10', '4', '10', '6']);
    const { token } = await registrarYEntrar(app, 'Ana', 'ana@test.cl');

    for (const monto of ['100', 0, -5, 12.5, null, true]) {
      const res = await peticion(app, 'POST', '/api/manos', { token, cuerpo: { monto } });
      assert.equal(res.status, 400, `monto ${JSON.stringify(monto)}`);
    }
    const sinMonto = await peticion(app, 'POST', '/api/manos', { token, cuerpo: {} });
    assert.equal(sinMonto.status, 400);
    assert.equal(manoRepo.items.length, 0);
  });

  it('muestra solo la primera carta del crupier mientras juegas y las dos al terminar', async () => {
    const { app } = crearEscenario(['10', '4', '10', '6', '2', '3']);
    const { token } = await registrarYEntrar(app, 'Ana', 'ana@test.cl');

    const reparto = await peticion(app, 'POST', '/api/manos', { token, cuerpo: { monto: 100 } });
    assert.equal(reparto.datos.estado, 'jugando');
    assert.deepEqual(reparto.datos.crupier, [{ valor: '10', palo: '♠' }]);

    const activa = await peticion(app, 'GET', '/api/manos?estado=jugando', { token });
    assert.equal(activa.datos.length, 1);
    assert.equal(activa.datos[0].crupier.length, 1);

    const pedir = await peticion(app, 'POST', `/api/manos/${reparto.datos.id}/cartas`, {
      token,
      cuerpo: { revision: 0 },
    });
    assert.equal(pedir.datos.estado, 'jugando');
    assert.equal(pedir.datos.crupier.length, 1);

    const plantarse = await peticion(app, 'PATCH', `/api/manos/${reparto.datos.id}`, {
      token,
      cuerpo: { estado: 'plantada', revision: 1 },
    });
    assert.equal(plantarse.datos.estado, 'terminada');
    assert.deepEqual(plantarse.datos.crupier, [
      { valor: '10', palo: '♠' },
      { valor: '6', palo: '♠' },
      { valor: '3', palo: '♠' },
    ]);

    const terminadas = await peticion(app, 'GET', '/api/manos?estado=terminada', { token });
    assert.equal(terminadas.datos.length, 1);
    assert.equal(terminadas.datos[0].crupier.length, 3);
  });

  it('nunca liquida dos veces la misma mano', async () => {
    const { app, usuarioRepo, partidaRepo } = crearEscenario(['10', '8', '10', '9']);
    const { token } = await registrarYEntrar(app, 'Ana', 'ana@test.cl');

    const reparto = await peticion(app, 'POST', '/api/manos', { token, cuerpo: { monto: 100 } });
    const cuerpo = { estado: 'plantada', revision: 0 };

    const resultados = await Promise.all([
      peticion(app, 'PATCH', `/api/manos/${reparto.datos.id}`, { token, cuerpo }),
      peticion(app, 'PATCH', `/api/manos/${reparto.datos.id}`, { token, cuerpo }),
    ]);
    for (const res of resultados) {
      assert.ok([200, 409].includes(res.status), `status inesperado ${res.status}`);
    }
    assert.ok(resultados.some((res) => res.status === 200));

    const otraVez = await peticion(app, 'PATCH', `/api/manos/${reparto.datos.id}`, { token, cuerpo });
    assert.equal(otraVez.status, 200);
    assert.equal(otraVez.datos.estado, 'terminada');

    assert.equal(usuarioRepo.items[0].saldo, 900, 'la apuesta se descuenta una sola vez');
    assert.equal(partidaRepo.items.length, 1, 'se registra una sola partida');
  });

    it('impide que una pérdida deje el saldo negativo si otro juego gastó la reserva', async () => {
    const { app, usuarioRepo, partidaRepo } = crearEscenario(['10', '7', '10', '9']);
    const { token } = await registrarYEntrar(app, 'Ana', 'ana@test.cl');

    const reparto = await peticion(app, 'POST', '/api/manos', { token, cuerpo: { monto: 400 } });
    // Simulamos que otro juego gastó 800 créditos mientras la mano seguía abierta (quedan 200 < 400).
    usuarioRepo.items[0].saldo = 200;

    const plantarse = await peticion(app, 'PATCH', `/api/manos/${reparto.datos.id}`, {
      token,
      cuerpo: { estado: 'plantada', revision: 0 },
    });
    assert.equal(plantarse.status, 409);
    assert.equal(usuarioRepo.items[0].saldo, 200, 'el saldo nunca baja de 0');
    assert.equal(partidaRepo.items.length, 0);

    const activa = await peticion(app, 'GET', '/api/manos?estado=jugando', { token });
    assert.equal(activa.datos.length, 1);
    assert.equal(activa.datos[0].estado, 'jugando');
  });

  it('mantiene mano, saldo e historial coherentes si falla el guardado o la reversión', async () => {
    const { app, usuarioRepo, partidaRepo } = crearEscenario(['10', '9', '10', '8']);
    const { token } = await registrarYEntrar(app, 'Ana', 'ana@test.cl');
    const reparto = await peticion(app, 'POST', '/api/manos', { token, cuerpo: { monto: 100 } });

    const crearOriginal = partidaRepo.crear.bind(partidaRepo);
    partidaRepo.crear = async () => {
      throw new Error('Mongo caído');
    };

    const fallo = await peticion(app, 'PATCH', `/api/manos/${reparto.datos.id}`, {
      token,
      cuerpo: { estado: 'plantada', revision: 0 },
    });
    assert.equal(fallo.status, 500);
    assert.equal(fallo.datos.error, 'Error interno del servidor');

    assert.equal(usuarioRepo.items[0].saldo, 1000);
    assert.equal(partidaRepo.items.length, 0);

    // La mano volvió a estado 'jugando' con revisión incrementada, permitiendo reintentar.
    const activa = await peticion(app, 'GET', '/api/manos?estado=jugando', { token });
    assert.equal(activa.datos.length, 1);
    assert.equal(activa.datos[0].estado, 'jugando');

    // Al reintentar con la base recuperada, cierra bien y registra en el historial.
    partidaRepo.crear = crearOriginal;
    const reintento = await peticion(app, 'PATCH', `/api/manos/${reparto.datos.id}`, {
      token,
      cuerpo: { estado: 'plantada', revision: activa.datos[0].revision },
    });
    assert.equal(reintento.status, 200);
    assert.equal(reintento.datos.estado, 'terminada');
    assert.equal(usuarioRepo.items[0].saldo, 1100);
    assert.equal(partidaRepo.items.length, 1);

    // Caso crítico: si falla guardar el historial Y TAMBIÉN falla revertir el saldo.
    const reparto2 = await peticion(app, 'POST', '/api/manos', { token, cuerpo: { monto: 100 } });
    partidaRepo.crear = async () => {
      throw new Error('Mongo caído');
    };
    partidaRepo.revertirCambioSaldo = async () => false;

    const falloCritico = await peticion(app, 'PATCH', `/api/manos/${reparto2.datos.id}`, {
      token,
      cuerpo: { estado: 'plantada', revision: 0 },
    });
    assert.equal(falloCritico.status, 500);
    assert.equal(falloCritico.datos.error, 'Error interno del servidor');

        assert.equal(partidaRepo.items.length, 1);
    it('impide apostar en ruleta usando créditos reservados en una mano abierta de blackjack', async () => {
    const { app, usuarioRepo, partidaRepo } = crearEscenario(['10', '7', '10', '9']);
    const { token } = await registrarYEntrar(app, 'Ana', 'ana@test.cl');

    // Abre mano de Blackjack por 400 (quedan 600 disponibles de 1000).
    const reparto = await peticion(app, 'POST', '/api/manos', { token, cuerpo: { monto: 400 } });
    assert.equal(reparto.status, 201);
    assert.equal(reparto.datos.saldo, 600);

    // Intentar apostar 700 en ruleta usando parte de los 400 reservados se rechaza con 409.
    const ruletaExcesiva = await peticion(app, 'POST', '/api/partidas/ruleta', {
      token,
      cuerpo: { tipoApuesta: 'color', valorApostado: 'rojo', apuesta: 700 },
    });
    assert.equal(ruletaExcesiva.status, 409);
    assert.equal(usuarioRepo.items[0].saldo, 1000);
    assert.equal(partidaRepo.items.length, 0);

    // Apostar 500 (dentro de los 600 disponibles) sí funciona y al cerrar la mano todo cuadra.
    const ruletaValida = await peticion(app, 'POST', '/api/partidas/ruleta', {
      token,
      cuerpo: { tipoApuesta: 'color', valorApostado: 'rojo', apuesta: 500 },
    });
    assert.equal(ruletaValida.status, 201);
    const saldoTrasRuleta = ruletaValida.datos.saldo;

    const cierre = await peticion(app, 'PATCH', `/api/manos/${reparto.datos.id}`, {
      token,
      cuerpo: { estado: 'plantada', revision: 0 },
    });
    assert.equal(cierre.status, 200);
    assert.equal(cierre.datos.saldo, saldoTrasRuleta - 400);
    assert.equal(partidaRepo.items.length, 2);
  });
});
});
