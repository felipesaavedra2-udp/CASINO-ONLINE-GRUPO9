const express = require('express');
const logger = require('./middleware/logger');
const { noEncontrado, manejadorErrores } = require('./middleware/manejadorErrores');
const { estadoBD } = require('./config/db');
const { jwtSecret, jwtExpira } = require('./config/entorno');
const { falla } = require('./services/errores');
const crearRouterSalud = require('./api/salud');
const { UsuarioRepositoryMongo } = require('./repositories/UsuarioRepositoryMongo');
const { JuegoRepository } = require('./repositories/JuegoRepository');
const { ManoRepository } = require('./repositories/ManoRepository');
const { AuthService } = require('./services/AuthService');
const { JuegoService } = require('./services/JuegoService');
const { ManoService } = require('./services/ManoService');
const { crearRouterAuth } = require('./api/auth');
const { crearRouterUsuarios } = require('./api/usuarios');
const crearRouterJuegos = require('./api/juegos');
const crearRouterManos = require('./api/manos');
const { crearExigirToken } = require('./middleware/exigirToken');

const app = express();

app.use(logger);
app.use(express.json());

app.use('/api/salud', crearRouterSalud(estadoBD));

const usuariosRepo = new UsuarioRepositoryMongo();
const juegoRepo = new JuegoRepository();
const manoRepo = new ManoRepository();

const auth = new AuthService(usuariosRepo, { secreto: jwtSecret, expira: jwtExpira });
const juegoService = new JuegoService(juegoRepo, manoRepo);
const manoService = new ManoService(usuariosRepo, juegoRepo, manoRepo, null);

const exigirToken = crearExigirToken(auth);
const exigirAdmin = async (req, res, next) => {
  const usuario = await usuariosRepo.buscarPorId(req.usuario.id);
  if (!usuario || usuario.rol !== 'admin') {
    throw falla(403, 'Se requieren permisos de administrador');
  }
  next();
};

app.use('/api/auth', crearRouterAuth(auth));
app.use('/api/usuarios', exigirToken, crearRouterUsuarios(auth));
app.use('/api/juegos', crearRouterJuegos(juegoService, exigirToken, exigirAdmin));

// Antes de repartir tiene que existir el juego Blackjack, así que nos aseguramos de que esté sembrado.
app.use('/api/manos', exigirToken, async (req, res, next) => {
  await juegoService.asegurar();
  next();
});
app.use('/api/manos', crearRouterManos(manoService));

app.use(noEncontrado);
app.use(manejadorErrores);

module.exports = app;
