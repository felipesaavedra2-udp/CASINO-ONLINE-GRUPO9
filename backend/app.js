const path = require('path');
const express = require('express');
const logger = require('./middleware/logger');
const { noEncontrado, manejadorErrores } = require('./middleware/manejadorErrores');
const { estadoBD } = require('./config/db');
const crearRouterSalud = require('./api/salud');

const app = express();

app.use(logger);
app.use(express.json());
app.use(express.static(require('path').join(__dirname, '..')));


app.use('/api/salud', crearRouterSalud(estadoBD));

app.use(noEncontrado);
app.use(manejadorErrores);

module.exports = app;
