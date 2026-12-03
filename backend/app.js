const express = require('express');
const logger = require('./middleware/logger');
const { noEncontrado, manejadorErrores } = require('./middleware/manejadorErrores');
const { estadoBD } = require('./config/db');
const crearRouterSalud = require('./api/salud');
const { UsuarioRepository } = require('./repositories/UsuarioRepository');
const { SesionRepository } = require('./repositories/SesionRepository');
const { JuegoRepository } = require('./repositories/JuegoRepository');
const { ManoRepository } = require('./repositories/ManoRepository');
const { UsuarioService } = require('./services/UsuarioService');
const { JuegoService } = require('./services/JuegoService');
const { ManoService } = require('./services/ManoService');
const { crearRouterSesiones } = require('./api/sesiones');
const crearRouterUsuarios = require('./api/usuarios');
const crearRouterJuegos = require('./api/juegos');
const crearRouterManos = require('./api/manos');

const app = express();

const usuarioRepo = new UsuarioRepository();
const sesionRepo = new SesionRepository();
const juegoRepo = new JuegoRepository();
const manoRepo = new ManoRepository();

const usuarioService = new UsuarioService(usuarioRepo, sesionRepo);
const juegoService = new JuegoService(juegoRepo, manoRepo);
const manoService = new ManoService(usuarioRepo, juegoRepo, manoRepo, null);

app.use(logger);
app.use(express.json());

app.use('/api/salud', crearRouterSalud(estadoBD));
app.use('/api/sesiones', crearRouterSesiones(usuarioService));
app.use('/api/usuarios', crearRouterUsuarios(usuarioService));
app.use('/api/juegos', crearRouterJuegos(juegoService));

// Antes de repartir tiene que existir el juego Blackjack, así que nos aseguramos de que esté sembrado.
app.use('/api/manos', async (req, res, next) => {
  await juegoService.asegurar();
  next();
});
app.use('/api/manos', crearRouterManos(manoService, usuarioService));

app.use(noEncontrado);
app.use(manejadorErrores);

module.exports = app;
