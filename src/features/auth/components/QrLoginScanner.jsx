import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, RefreshCw, Loader2, AlertCircle, Keyboard } from 'lucide-react';

export const QrLoginScanner = ({ onScan, loading = false }) => {
  const containerId = 'gs-qr-login-reader';
  const scannerRef = useRef(null);
  const scannedRef = useRef(false);
  const mountedRef = useRef(true);
  const onScanRef = useRef(onScan);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  const [cameraError, setCameraError] = useState(null);
  const [starting, setStarting] = useState(true);
  const [cameras, setCameras] = useState([]);
  const [cameraIndex, setCameraIndex] = useState(0);
  const [manualCode, setManualCode] = useState('');

  // Permite volver a escanear si el intento anterior terminó (ej. error de login)
  useEffect(() => {
    if (!loading) {
      scannedRef.current = false;
    }
  }, [loading]);

  const stopScanner = useCallback(async () => {
    const instance = scannerRef.current;
    if (!instance) return;
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
    } catch {
      // Ignorar errores al detener si ya estaba detenido
    }
    try {
      instance.clear();
    } catch {
      // Ignorar errores de limpieza DOM
    }
    scannerRef.current = null;
  }, []);

  const startScanner = useCallback(
    async (preferredIndex = 0) => {
      setStarting(true);
      setCameraError(null);

      await stopScanner();

      if (!mountedRef.current) return;

      try {
        const availableCameras = await Html5Qrcode.getCameras();
        if (!mountedRef.current) return;

        if (!availableCameras || availableCameras.length === 0) {
          setCameraError('No se encontró ninguna cámara disponible en este dispositivo.');
          setStarting(false);
          return;
        }

        setCameras(availableCameras);

        // Priorizar cámara trasera si es el primer inicio
        let selectedIdx = preferredIndex;
        if (preferredIndex === 0) {
          const backIdx = availableCameras.findIndex((cam) =>
            /back|rear|trasera|environment/i.test(cam.label || '')
          );
          if (backIdx !== -1) selectedIdx = backIdx;
        }
        selectedIdx = selectedIdx % availableCameras.length;
        setCameraIndex(selectedIdx);

        const html5QrCode = new Html5Qrcode(containerId);
        scannerRef.current = html5QrCode;

        await html5QrCode.start(
          availableCameras[selectedIdx].id,
          {
            fps: 10,
            qrbox: { width: 200, height: 200 },
            aspectRatio: 1.0,
          },
          (decodedText) => {
            if (scannedRef.current) return;
            const trimmed = (decodedText || '').trim();
            if (!trimmed) return;
            scannedRef.current = true;
            onScanRef.current(trimmed);
          },
          () => {
            // Frame sin QR detectado: ignorar silenciosamente
          }
        );
      } catch (err) {
        if (!mountedRef.current) return;
        const msg = String(err?.message || err || '');
        if (/permission|denied|NotAllowedError/i.test(msg)) {
          setCameraError('Permiso de cámara denegado. Habilita el acceso a la cámara para escanear tu QR.');
        } else {
          setCameraError('No se pudo iniciar la cámara. Puedes usar un lector USB o intentar nuevamente.');
        }
      } finally {
        if (mountedRef.current) {
          setStarting(false);
        }
      }
    },
    [stopScanner]
  );

  useEffect(() => {
    mountedRef.current = true;
    startScanner(0);

    return () => {
      mountedRef.current = false;
      stopScanner();
    };
  }, [startScanner, stopScanner]);

  const handleSwitchCamera = () => {
    if (cameras.length < 2) return;
    const nextIdx = (cameraIndex + 1) % cameras.length;
    startScanner(nextIdx);
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const trimmed = manualCode.trim();
    if (!trimmed || loading) return;
    scannedRef.current = true;
    onScan(trimmed);
    setManualCode('');
  };

  return (
    <div className="space-y-4">
      <div className="relative rounded-2xl overflow-hidden bg-black/50 border border-white/10 min-h-[240px] flex flex-col items-center justify-center">
        <div id={containerId} className="w-full" />

        {starting && !cameraError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-900/80 text-zinc-300 gap-2">
            <Loader2 className="animate-spin text-yellow-500" size={28} />
            <span className="text-[11px] font-bold uppercase tracking-wider">Activando cámara...</span>
          </div>
        )}

        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-900/85 text-white gap-2 z-10">
            <Loader2 className="animate-spin text-yellow-500" size={32} />
            <span className="text-xs font-black uppercase tracking-wider">Validando QR...</span>
          </div>
        )}

        {cameraError && (
          <div className="p-5 text-center space-y-3">
            <AlertCircle className="mx-auto text-yellow-500" size={28} />
            <p className="text-xs text-zinc-300 leading-relaxed">{cameraError}</p>
            <button
              type="button"
              onClick={() => startScanner(cameraIndex)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold uppercase transition-all"
            >
              <RefreshCw size={14} /> Reintentar cámara
            </button>
          </div>
        )}
      </div>

      {cameras.length > 1 && !cameraError && (
        <button
          type="button"
          onClick={handleSwitchCamera}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 text-[11px] font-bold uppercase tracking-wider transition-all"
        >
          <Camera size={14} /> Cambiar cámara
        </button>
      )}

      {/* Soporte para lector de códigos USB / pegado manual */}
      <form onSubmit={handleManualSubmit} className="pt-2 border-t border-white/10 space-y-2">
        <label className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
          <Keyboard size={12} className="text-yellow-500" /> ¿Usas lector USB? Escanea aquí
        </label>
        <div className="flex gap-2">
          <input
            type="password"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Enfoca aquí y escanea con lector USB"
            disabled={loading}
            className="flex-1 px-3.5 py-2.5 bg-white/5 border border-white/10 text-white placeholder:text-zinc-500 rounded-xl text-xs focus:border-yellow-500 outline-none"
          />
          <button
            type="submit"
            disabled={loading || !manualCode.trim()}
            className="px-4 py-2.5 rounded-xl bg-yellow-500 hover:bg-yellow-400 text-black font-black text-xs uppercase disabled:opacity-40 transition-all"
          >
            Entrar
          </button>
        </div>
      </form>
    </div>
  );
};
