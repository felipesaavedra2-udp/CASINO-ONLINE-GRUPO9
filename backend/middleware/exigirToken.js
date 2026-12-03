const { falla } = require('../services/errores');

function crearExigirToken(auth) {
  return (req, res, next) => {
    const cabecera = req.get('Authorization') || '';
    const partes = cabecera.split(' ');
    if (partes.length !== 2) {
      throw falla(401, 'Falta un token Bearer válido');
    }

    const esquema = partes[0];
    const token = partes[1];
    if (esquema.toLowerCase() !== 'bearer') {
      throw falla(401, 'Falta un token Bearer válido');
    }
    if (!token) {
      throw falla(401, 'Falta un token Bearer válido');
    }
    req.usuario = auth.verificar(token);
    next();
  };
}

module.exports = { crearExigirToken };
