const NUMEROS_ROJOS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18,
  19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

function crearError(mensaje, status = 400) {
  const err = new Error(mensaje);
  err.status = status;
  return err;
}

function obtenerColorNumero(numero) {
  if (numero === 0) return 'verde';
  return NUMEROS_ROJOS.has(numero) ? 'rojo' : 'negro';
}

class PartidaService {
  constructor(partidaRepo, usuarioService) {
    this.partidaRepo = partidaRepo;
    this.usuarioService = usuarioService;
  }

  async jugarRuleta(usuarioId, { tipoApuesta, valorApostado, apuesta }) {
    if (!usuarioId) {
      throw crearError('Debes iniciar sesión para jugar.', 401);
    }

    const monto = Number(apuesta);
    if (!Number.isInteger(monto) || monto <= 0) {
      throw crearError('La apuesta debe ser un número entero mayor a 0.');
    }

    const tipo = String(tipoApuesta || '').trim().toLowerCase();
    const tiposValidos = ['numero', 'color', 'paridad', 'mitad'];
    if (!tiposValidos.includes(tipo)) {
      throw crearError('Tipo de apuesta inválido. Usa: numero, color, paridad o mitad.');
    }

    this._validarValorApuesta(tipo, valorApostado);

    const usuario = await this.usuarioService.obtener(usuarioId);
    if (usuario.saldo < monto) {
      throw crearError('Saldo insuficiente para realizar esta apuesta.');
    }

    const numeroGanador = Math.floor(Math.random() * 37);
    const colorGanador = obtenerColorNumero(numeroGanador);
    const { gano, multiplicador, valorNormalizado } = this._evaluarRuleta(
      tipo,
      valorApostado,
      numeroGanador,
      colorGanador
    );

    const ganancia = gano ? monto * multiplicador : 0;
    const variacionSaldo = ganancia - monto;
    const resultado = gano ? 'ganada' : 'perdida';

    const usuarioActualizado = await this.usuarioService.ajustarSaldo(
      usuarioId,
      variacionSaldo
    );

    const partida = await this.partidaRepo.crear({
      usuarioId,
      juego: 'ruleta',
      apuesta: monto,
      ganancia,
      resultado,
      detalle: {
        tipoApuesta: tipo,
        valorApostado: valorNormalizado,
        numeroGanador,
        color: colorGanador,
        multiplicador,
      },
    });

    return {
      partida,
      saldoActual: usuarioActualizado.saldo,
    };
  }

  async historialUsuario(usuarioId) {
    if (!usuarioId) {
      throw crearError('Debes iniciar sesión para ver tu historial.', 401);
    }
    return this.partidaRepo.listarPorUsuario(usuarioId);
  }

  async listarRecientes() {
    return this.partidaRepo.listar();
  }

  _validarValorApuesta(tipo, valor) {
    if (tipo === 'numero') {
      const n = Number(valor);
      if (!Number.isInteger(n) || n < 0 || n > 36) {
        throw crearError('Para apuesta por número debes elegir un entero entre 0 y 36.');
      }
      return;
    }

    const texto = String(valor || '').trim().toLowerCase();
    if (tipo === 'color' && !['rojo', 'negro'].includes(texto)) {
      throw crearError('Para apuesta por color debes elegir rojo o negro.');
    }
    if (tipo === 'paridad' && !['par', 'impar'].includes(texto)) {
      throw crearError('Para apuesta por paridad debes elegir par o impar.');
    }
    if (tipo === 'mitad' && !['bajo', 'alto'].includes(texto)) {
      throw crearError('Para apuesta por mitad debes elegir bajo (1-18) o alto (19-36).');
    }
  }

  _evaluarRuleta(tipo, valor, numeroGanador, colorGanador) {
    if (tipo === 'numero') {
      const n = Number(valor);
      const gano = numeroGanador === n;
      return { gano, multiplicador: gano ? 36 : 0, valorNormalizado: n };
    }

    const texto = String(valor).trim().toLowerCase();
    if (numeroGanador === 0) {
      return { gano: false, multiplicador: 0, valorNormalizado: texto };
    }

    let gano = false;
    if (tipo === 'color') gano = colorGanador === texto;
    if (tipo === 'paridad') {
      gano = texto === 'par' ? numeroGanador % 2 === 0 : numeroGanador % 2 !== 0;
    }
    if (tipo === 'mitad') {
      gano = texto === 'bajo' ? numeroGanador <= 18 : numeroGanador >= 19;
    }

    return { gano, multiplicador: gano ? 2 : 0, valorNormalizado: texto };
  }
}

module.exports = { PartidaService, obtenerColorNumero };