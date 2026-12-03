const express = require('express');
const logger = require('./middleware/logger');
const { noEncontrado, manejadorErrores } = require('./middleware/manejadorErrores');
const { estadoBD } = require('./config/db');
const crearRouterSalud = require('./api/salud');
const { UsuarioRepository } = require('./repositories/UsuarioRepository');
const { SesionRepository } = require('./repositories/SesionRepository');
const { PartidaRepository } = require('./repositories/PartidaRepository');
const { UsuarioService } = require('./services/UsuarioService');
const { PartidaService } = require('./services/PartidaService');
const { crearRouterSesiones } = require('./api/sesiones');
const crearRouterUsuarios = require('./api/usuarios');
const { crearRouterPartidas } = require('./api/partidas');

const app = express();

const usuarioRepo = new UsuarioRepository();
const sesionRepo = new SesionRepository();
const partidaRepo = new PartidaRepository();

const usuarioService = new UsuarioService(usuarioRepo, sesionRepo);
const partidaService = new PartidaService(partidaRepo, usuarioService);

app.use(logger);
app.use(express.json());

app.use('/api/salud', crearRouterSalud(estadoBD));
app.use('/api/sesiones', crearRouterSesiones(usuarioService));
app.use('/api/usuarios', crearRouterUsuarios(usuarioService));
app.use('/api/partidas', crearRouterPartidas(partidaService, usuarioService));

app.use(noEncontrado);
app.use(manejadorErrores);

module.exports = app;