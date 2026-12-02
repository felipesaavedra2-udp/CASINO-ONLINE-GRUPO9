const express = require('express');
const logger = require('./middleware/logger');
const { noEncontrado, manejadorErrores } = require('./middleware/manejadorErrores');
const { estadoBD } = require('./config/db');
const crearRouterSalud = require('./api/salud');
const { UsuarioRepository } = require('./repositories/UsuarioRepository');
const { SesionRepository } = require('./repositories/SesionRepository');
const { UsuarioService } = require('./services/UsuarioService');
const { crearRouterSesiones } = require('./api/sesiones');
const crearRouterUsuarios = require('./api/usuarios');

const app = express();

const usuarioRepo = new UsuarioRepository();
const sesionRepo = new SesionRepository();
const usuarioService = new UsuarioService(usuarioRepo, sesionRepo);

app.use(logger);
app.use(express.json());

app.use('/api/salud', crearRouterSalud(estadoBD));
app.use('/api/sesiones', crearRouterSesiones(usuarioService));
app.use('/api/usuarios', crearRouterUsuarios(usuarioService));

app.use(noEncontrado);
app.use(manejadorErrores);

module.exports = app;