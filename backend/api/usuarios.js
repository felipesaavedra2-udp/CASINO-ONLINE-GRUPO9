const express = require('express');
const { extraerToken } = require('./sesiones');

function crearRouterUsuarios(usuarioService) {
  const router = express.Router();

  router.get('/', async (req, res, next) => {
    try {
      const usuarios = await usuarioService.listar();
      res.json(usuarios);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const usuario = await usuarioService.obtener(req.params.id);
      res.json(usuario);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const usuario = await usuarioService.crear(req.body || {});
      res.status(201).json(usuario);
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const usuario = await usuarioService.editar(req.params.id, req.body || {});
      res.json(usuario);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id/saldo', async (req, res, next) => {
    try {
      const { variacion } = req.body || {};
      const usuario = await usuarioService.ajustarSaldo(req.params.id, variacion);
      res.json(usuario);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const token = extraerToken(req);
      const actual = await usuarioService.sesionActual(token);
      await usuarioService.eliminar(req.params.id, actual ? actual.id : null);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = crearRouterUsuarios;