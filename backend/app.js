const express = require('express');
const logger = require('./middleware/logger');
const { noEncontrado, manejadorErrores } = require('./middleware/manejadorErrores');
const { estadoBD } = require('./config/db');
const crearRouterSalud = require('./api/salud');
const { jwtSecret, jwtExpira } = require('./config/entorno');
const { UsuarioRepositoryMongo } = require('./repositories/UsuarioRepositoryMongo');
const { AuthService } = require('./services/AuthService');
const { crearRouterAuth } = require('./api/auth');
const { crearRouterUsuarios } = require('./api/usuarios');
const { crearExigirToken } = require('./middleware/exigirToken');

const app = express();

app.use(logger);
app.use(express.json());

app.use('/api/salud', crearRouterSalud(estadoBD));

const usuariosRepo = new UsuarioRepositoryMongo();
const auth = new AuthService(usuariosRepo, { secreto: jwtSecret, expira: jwtExpira });
const exigirToken = crearExigirToken(auth);

app.use('/api/auth', crearRouterAuth(auth));
app.use('/api/usuarios', exigirToken, crearRouterUsuarios(auth));

app.use(noEncontrado);
app.use(manejadorErrores);

module.exports = app;
