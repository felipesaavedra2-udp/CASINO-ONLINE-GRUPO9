const express = require('express');
const logger = require('./middleware/logger');
const { noEncontrado, manejadorErrores } = require('./middleware/manejadorErrores');
const { estadoBD } = require('./config/db');
const crearRouterSalud = require('./api/salud');
const { jwtSecret, jwtExpira } = require('./config/entorno');
const { UsuarioRepositoryMongo } = require('./repositories/UsuarioRepositoryMongo');
const { PartidaRepositoryMongo } = require('./repositories/PartidaRepositoryMongo');
const { AuthService } = require('./services/AuthService');
const { PartidaService } = require('./services/PartidaService');
const { crearRouterAuth } = require('./api/auth');
const { crearRouterUsuarios } = require('./api/usuarios');
const { crearRouterPartidas } = require('./api/partidas');
const { crearExigirToken } = require('./middleware/exigirToken');

function crearApp({
  auth,
  partidaService,
  obtenerEstadoBD = estadoBD,
  usarLogger = true,
} = {}) {
  const app = express();

  if (usarLogger) {
    app.use(logger);
  }
  app.use(express.json());

  app.use('/api/salud', crearRouterSalud(obtenerEstadoBD));

  const exigirToken = crearExigirToken(auth);

  app.use('/api/auth', crearRouterAuth(auth));
  app.use('/api/usuarios', exigirToken, crearRouterUsuarios(auth));
  app.use('/api/partidas', exigirToken, crearRouterPartidas(partidaService));

  app.use(noEncontrado);
  app.use(manejadorErrores);

  return app;
}

const usuariosRepo = new UsuarioRepositoryMongo();
const partidasRepo = new PartidaRepositoryMongo();
const auth = new AuthService(usuariosRepo, { secreto: jwtSecret, expira: jwtExpira });
const partidaService = new PartidaService(partidasRepo);

const app = crearApp({ auth, partidaService });
app.crearApp = crearApp;

module.exports = app;
