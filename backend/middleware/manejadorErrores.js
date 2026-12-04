function noEncontrado(req, res) {
  res.status(404).json({ error: `No existe ${req.method} ${req.originalUrl}` });
}

function manejadorErrores(err, req, res, next) {
  console.error(err);

  if (res.headersSent) {
    return next(err);
  }

  let status = err.status || 500;
  let mensaje = err.message;

  if (err.name === 'ValidationError') {
    status = 400;
    mensaje = Object.values(err.errors).map((e) => e.message).join('. ');
  } else if (err.name === 'CastError') {
    status = 400;
    mensaje = 'El id no es válido';
  } else if (err.code === 11000) {
    status = 409;
    const campo = Object.keys(err.keyPattern || {})[0];
    mensaje = campo ? `Ya existe un registro con ese ${campo}` : 'Ya existe un registro con esos datos';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    mensaje = 'El JSON enviado no es válido';
  }

  if (status === 401) {
    res.set('WWW-Authenticate', 'Bearer');
  }

  if (status >= 500) {
    status = 500;
    mensaje = 'Error interno del servidor';
  }

  res.status(status).json({ error: mensaje });
}

module.exports = { noEncontrado, manejadorErrores };
