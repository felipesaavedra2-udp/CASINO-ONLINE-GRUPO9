

export function estadoVista() {
  return {
    cargando: false,
    error: '',
    sesionExpirada: false,

    showLoading(valor) {
      this.cargando = valor;
    },

    showError(mensaje) {
      this.error = mensaje;
    },

    irALogin() {
      window.location.href = '/index.html';
    },

    async ejecutar(accion) {
      this.showLoading(true);
      this.showError('');
      this.sesionExpirada = false;
      try {
        return await accion();
      } catch (e) {
        this.showError(e.message || 'Ocurrió un error inesperado.');
        if (e?.status === 401) {
          this.sesionExpirada = true;
          setTimeout(() => this.irALogin(), 1500);
        }
      } finally {
        this.showLoading(false);
      }
    },
  };
}
