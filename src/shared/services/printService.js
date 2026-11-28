import { Capacitor, registerPlugin } from '@capacitor/core';

// Registro del plugin nativo local de Capacitor 8
const PosPrinter = registerPlugin('PosPrinter');

export const printService = {
  /**
   * Imprime la factura actual respetando la plataforma de ejecución:
   * - En Android: activa el PrintManager nativo para enviar el documento a POSPrinter.
   * - En escritorio: ejecuta window.print().
   *
   * En caso de fallo en Android, propaga el error directamente al llamante sin recurrir
   * a window.print(), garantizando que no se oculte el problema en el WebView.
   *
   * @param {string} jobName - Nombre descriptivo para el trabajo de impresión.
   * @returns {Promise<{ started: boolean }>}
   */
  printInvoice: async (jobName = 'Factura_POS') => {
    if (Capacitor.isNativePlatform()) {
      try {
        // Medir altura real del ticket para rollo continuo 58mm sin recortes en POS NB55
        let heightMm = 297;
        const container = document.querySelector('.invoice-container');
        if (container) {
          const pxHeight = Math.max(container.scrollHeight, container.offsetHeight);
          if (pxHeight > 0) {
            // Conversión CSS px (96 dpi) a mm + margen extra de seguridad para evitar cortes
            heightMm = Math.max(120, Math.min(3000, Math.ceil((pxHeight / 96) * 25.4) + 30));
          }
        }

        const result = await PosPrinter.print({
          name: jobName,
          widthMm: 58,
          heightMm,
        });
        return result;
      } catch (error) {
        // En Android no se realiza fallback a window.print()
        throw new Error(error?.message || 'Error al iniciar la impresión nativa en el dispositivo');
      }
    } else {
      // En navegadores de escritorio convencionales
      window.print();
      return { started: true };
    }
  }
};
