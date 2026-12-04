const express = require('express');

function crearRouterUsuarios(usuarios) {
  const router = express.Router();

  // La ruta fija va primero para que "me" no se interprete como un id.
  router.get('/me', async (req, res) => {
    res.json(await usuarios.obtener(req.usuario.id, req.usuario.id));
  });

  router.get('/', async (req, res) => {
    res.json(await usuarios.listar(req.usuario.id));
  });

  router.get('/:id', async (req, res) => {
    res.json(await usuarios.obtener(req.params.id, req.usuario.id));
  });

  router.post('/', async (req, res) => {
    const usuario = await usuarios.crear(req.body, req.usuario.id);
    res.location(`/api/usuarios/${usuario.id}`).status(201).json(usuario);
  });

  router.put('/:id', async (req, res) => {
    res.json(await usuarios.editar(req.params.id, req.body, req.usuario.id, { parcial: false }));
  });

  router.patch('/:id', async (req, res) => {
    res.json(await usuarios.editar(req.params.id, req.body, req.usuario.id, { parcial: true }));
  });

  router.delete('/:id', async (req, res) => {
    await usuarios.eliminar(req.params.id, req.usuario.id);
    res.status(204).end();
  });

  return router;
}

module.exports = { crearRouterUsuarios };
