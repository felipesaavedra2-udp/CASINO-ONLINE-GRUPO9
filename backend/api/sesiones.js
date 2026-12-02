const express = require('express');
const { falla } = require('../services/errores');

function extraerToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

function crearRouterSesiones(usuarioService) {
  const router = express.Router();

  router.get('/actual', async (req, res, next) => {
    try {
      const token = extraerToken(req);
      const usuario = await usuarioService.sesionActual(token);
      if (!usuario) {
        throw falla(401, 'No hay una sesión activa.');
      }
      res.json({ usuario });
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const { correo, clave } = req.body || {};
      const resultado = await usuarioService.iniciarSesion(correo, clave);
      res.json(resultado);
    } catch (err) {
      next(err);
    }
  });

  router.post('/registro', async (req, res, next) => {
    try {
      const resultado = await usuarioService.registrar(req.body || {});
      res.status(201).json(resultado);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/actual', async (req, res, next) => {
    try {
      const token = extraerToken(req);
      await usuarioService.cerrarSesion(token);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { crearRouterSesiones, extraerToken };