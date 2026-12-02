class ErrorHttp extends Error {
  constructor(status, mensaje) {
    super(mensaje);
    this.name = 'ErrorHttp';
    this.status = status;
  }
}

function falla(status, mensaje) {
  return new ErrorHttp(status, mensaje);
}

module.exports = { ErrorHttp, falla };
