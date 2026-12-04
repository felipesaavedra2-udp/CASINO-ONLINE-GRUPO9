import { Repository } from './Repository.js';
import { LocalStorageRepository } from './LocalStorageRepository.js';

export const TOKEN_KEY = 'casino:token';
const COLECCIONES_API = new Set(['partidas']);

function storageNavegador() {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function obtenerToken() {
  const storage = storageNavegador();
  if (!storage) return null;
  const token = storage.getItem(TOKEN_KEY);
  if (!token || token.trim().split('.').length !== 3) return null;
  return token.trim();
}

export function guardarToken(token) {
  const storage = storageNavegador();
  if (!storage) return;
  if (token && String(token).trim().split('.').length === 3) {
    storage.setItem(TOKEN_KEY, String(token).trim());
  }
}

export function limpiarToken() {
  const storage = storageNavegador();
  storage?.removeItem(TOKEN_KEY);
}

function obtenerBaseApi() {
  if (typeof window !== 'undefined' && typeof window.API_URL === 'string' && window.API_URL.trim() !== '') {
    return window.API_URL.replace(/\/+$/, '');
  }
  const guardada = storageNavegador()?.getItem('apiUrl');
  if (guardada && guardada.trim() !== '') {
    return guardada.replace(/\/+$/, '');
  }
  return '/api';
}

function mapearApuestaParaBackend(apuesta) {
  const tipo = String(apuesta?.tipo ?? '').trim().toLowerCase();
  const valor = String(apuesta?.valor ?? '').trim().toLowerCase();
  const monto = Number(apuesta?.monto);

  if (tipo === 'numero') {
    return { tipoApuesta: 'numero', valorApostado: valor === '' ? '' : Number(valor), apuesta: monto };
  }
  if (tipo === 'color') {
    return { tipoApuesta: 'color', valorApostado: valor, apuesta: monto };
  }
  if (tipo === 'rango' || tipo === 'mitad') {
    const mitad = valor === '1-18' || valor === 'bajo' ? 'bajo' : (valor === '19-36' || valor === 'alto' ? 'alto' : valor);
    return { tipoApuesta: 'mitad', valorApostado: mitad, apuesta: monto };
  }
  return { tipoApuesta: tipo, valorApostado: valor, apuesta: monto };
}

function normalizarPartidaRemota(p) {
  const juegoCrudo = String(p.juego ?? 'ruleta');
  const juego = juegoCrudo.charAt(0).toUpperCase() + juegoCrudo.slice(1);
  const neto = Number(p.deltaSaldo ?? p.neto ?? 0);
  let resultado = p.resultado;
  if (!resultado) {
    if (neto === 0 && p.gano === false && p.juego === 'blackjack') resultado = 'Empate';
    else resultado = p.gano ? 'Ganó' : 'Perdió';
  }

  return {
    id: p.id,
    usuarioId: p.usuarioId,
    usuario: p.usuario ?? p.nombreUsuario ?? p.jugador?.nombre ?? 'Jugador',
    juego,
    monto: Number(p.montoApuesta ?? p.monto ?? 0),
    resultado,
    neto,
    fecha: p.creado ?? p.fecha ?? new Date().toISOString(),
    detalle: p.detalle ?? (p.numeroGanador !== undefined
      ? `Apostó a ${p.tipoApuesta} ${p.valorApostado}; salió el ${p.numeroGanador} (${p.colorGanador})`
      : ''),
  };
}

export class ApiRepository extends Repository {
  constructor({ baseUrl = null, almacen = globalThis.localStorage, bloqueos = globalThis.navigator?.locks } = {}) {
    super();
    this.esRemoto = true;
    this.baseUrl = baseUrl;
    this.local = new LocalStorageRepository(almacen, bloqueos);
  }

  async peticion(ruta, opciones = {}) {
    const token = obtenerToken();
    if (!token) {
      const err = new Error('No hay una sesión activa. Inicia sesión para continuar.');
      err.status = 401;
      throw err;
    }

    const base = this.baseUrl ? this.baseUrl.replace(/\/+$/, '') : obtenerBaseApi();
    const respuesta = await fetch(`${base}${ruta}`, {
      ...opciones,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(opciones.headers || {}),
      },
    });

    const datos = await respuesta.json().catch(() => ({}));
    if (respuesta.status === 401) {
      limpiarToken();
      const err = new Error(datos.error || datos.mensaje || 'Tu sesión expiró. Inicia sesión nuevamente.');
      err.status = 401;
      throw err;
    }
    if (!respuesta.ok) {
      throw new Error(datos.error || datos.mensaje || `Error del servidor (${respuesta.status})`);
    }
    return datos;
  }

  async obtenerSaldo() {
    const perfil = await this.peticion('/usuarios/me');
    return Number(perfil.saldo ?? 0);
  }

  async jugarRuleta(apuesta) {
    const payload = mapearApuestaParaBackend(apuesta);
    const respuesta = await this.peticion('/partidas/ruleta', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    const p = respuesta.partida || {};
    const saldo = Number(respuesta.saldo ?? p.saldoResultante ?? 0);

    return {
      numero: p.numeroGanador,
      color: p.colorGanador,
      gano: Boolean(p.gano),
      neto: Number(p.deltaSaldo ?? 0),
      saldo,
    };
  }

  async buscar(coleccion, id) {
    if (coleccion === 'partidas') {
      const partida = await this.peticion(`/partidas/${id}`);
      return normalizarPartidaRemota(partida);
    }
    const items = await this.listar(coleccion);
    return items.find(item => item.id === id) ?? null;
  }

  async listar(coleccion) {
    if (coleccion === 'partidas') {
      const lista = await this.peticion('/partidas/historial');
      return Array.isArray(lista) ? lista.map(normalizarPartidaRemota) : [];
    }
    return this.local.listar(coleccion);
  }

  async crear(coleccion, item) {
    if (coleccion === 'partidas') {
      return this.jugarRuleta(item);
    }
    return this.local.crear(coleccion, item);
  }

  async editar(coleccion, item) {
    if (COLECCIONES_API.has(coleccion)) {
      throw new Error('Operación no disponible sobre partidas remotas.');
    }
    return this.local.editar(coleccion, item);
  }

  async eliminar(coleccion, id) {
    if (COLECCIONES_API.has(coleccion)) {
      throw new Error('Operación no disponible sobre partidas remotas.');
    }
    return this.local.eliminar(coleccion, id);
  }
}