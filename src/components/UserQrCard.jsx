import React, { useEffect, useState, useCallback, useRef } from 'react';
import QRCode from 'qrcode';
import { QrCode, Download, RefreshCw, Loader2, ShieldAlert } from 'lucide-react';
import { useToast } from '../context/ToastContext';

const slugify = (text = 'usuario') =>
  text
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'usuario';

export const UserQrCard = ({
  fetchQr,
  regenerateQr,
  canRegenerate = true,
  userName = '',
  subtitle = 'Escanea este código en el inicio de sesión para ingresar rápido.',
}) => {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [qrToken, setQrToken] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [userInfo, setUserInfo] = useState(null);
  const [error, setError] = useState(null);
  const fetchQrRef = useRef(fetchQr);

  useEffect(() => {
    fetchQrRef.current = fetchQr;
  }, [fetchQr]);

  const renderQrImage = useCallback(async (token) => {
    if (!token) return;
    const dataUrl = await QRCode.toDataURL(token, {
      width: 180,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });
    setQrDataUrl(dataUrl);
  }, []);

  const loadQr = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchQrRef.current();
      if (res?.status && res?.data?.qr_token) {
        setQrToken(res.data.qr_token);
        setUserInfo(res.data.user || null);
        await renderQrImage(res.data.qr_token);
      } else {
        setError(res?.message || 'No se pudo cargar el código QR.');
      }
    } catch {
      setError('Error de conexión al obtener el código QR.');
    } finally {
      setLoading(false);
    }
  }, [renderQrImage]);

  useEffect(() => {
    loadQr();
  }, [loadQr]);

  const handleRegenerate = async () => {
    if (!regenerateQr) return;
    setRegenerating(true);
    try {
      const res = await regenerateQr();
      if (res?.status && res?.data?.qr_token) {
        setQrToken(res.data.qr_token);
        setUserInfo(res.data.user || userInfo);
        await renderQrImage(res.data.qr_token);
        setConfirmRegen(false);
        showToast(res.message || 'Código QR regenerado correctamente.', 'success');
      } else {
        showToast(res?.message || 'No se pudo regenerar el código QR.', 'error');
      }
    } catch {
      showToast('Error al regenerar el código QR.', 'error');
    } finally {
      setRegenerating(false);
    }
  };

  const handleDownload = async () => {
    if (!qrToken) return;
    try {
      const displayName = (userInfo?.name || userName || 'Usuario').toUpperCase();
      const displayRole = (userInfo?.rol || '').toUpperCase();

      // Tarjeta compacta lista para imprimir (300 x 365 px ≈ carnet pequeño)
      const canvas = document.createElement('canvas');
      canvas.width = 300;
      canvas.height = 365;
      const ctx = canvas.getContext('2d');

      // Fondo blanco
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Borde sutil de recorte
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

      // Encabezado compacto
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ACCESO RÁPIDO QR', canvas.width / 2, 34);

      // QR nítido en el centro
      const qrCanvas = document.createElement('canvas');
      await QRCode.toCanvas(qrCanvas, qrToken, {
        width: 224,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      });
      ctx.drawImage(qrCanvas, (canvas.width - 224) / 2, 46);

      // Nombre del usuario debajo del QR
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 14px sans-serif';
      const trimmedName = displayName.length > 26 ? `${displayName.slice(0, 25)}…` : displayName;
      ctx.fillText(trimmedName, canvas.width / 2, 304);

      if (displayRole) {
        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(displayRole, canvas.width / 2, 326);
      }

      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px sans-serif';
      ctx.fillText('Uso personal e intransferible', canvas.width / 2, 346);

      const link = document.createElement('a');
      link.download = `qr-acceso-${slugify(displayName)}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch {
      showToast('No se pudo descargar la imagen del QR.', 'error');
    }
  };

  const displayName = userInfo?.name || userName;
  const displayRole = userInfo?.rol;

  return (
    <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-100 shadow-sm space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
            <QrCode size={14} className="text-yellow-500" /> Código QR de Acceso
          </h3>
          <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
        </div>
      </div>

      {loading ? (
        <div className="py-10 flex flex-col items-center justify-center text-slate-400 gap-2">
          <Loader2 className="animate-spin" size={28} />
          <span className="text-[10px] font-bold uppercase tracking-widest">Generando QR...</span>
        </div>
      ) : error ? (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-100 text-red-600 text-xs font-semibold text-center">
          {error}
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-6">
          {/* Vista previa compacta del QR */}
          <div className="flex flex-col items-center bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 shrink-0">
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`Código QR de ${displayName || 'usuario'}`}
                className="w-36 h-36 rounded-lg bg-white p-1 border border-slate-100"
              />
            )}
            {displayName && (
              <span className="mt-2 text-[11px] font-black text-slate-700 uppercase text-center max-w-[150px] truncate">
                {displayName}
              </span>
            )}
            {displayRole && (
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                {displayRole}
              </span>
            )}
          </div>

          {/* Acciones */}
          <div className="flex-1 w-full space-y-3">
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleDownload}
                className="flex-1 min-w-[150px] flex items-center justify-center gap-2 bg-zinc-900 text-white px-4 py-3 rounded-2xl font-bold text-xs uppercase hover:bg-black transition-all shadow-sm"
              >
                <Download size={15} /> Descargar QR
              </button>

              {canRegenerate && regenerateQr && !confirmRegen && (
                <button
                  type="button"
                  onClick={() => setConfirmRegen(true)}
                  disabled={regenerating}
                  className="flex items-center justify-center gap-2 bg-slate-100 text-slate-700 px-4 py-3 rounded-2xl font-bold text-xs uppercase hover:bg-slate-200 transition-all disabled:opacity-50"
                >
                  <RefreshCw size={15} /> Regenerar
                </button>
              )}
            </div>

            {confirmRegen && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-2.5">
                <div className="flex items-start gap-2 text-amber-800 text-[11px] font-semibold leading-snug">
                  <ShieldAlert size={15} className="shrink-0 mt-0.5 text-amber-600" />
                  <span>Al regenerar, el QR impreso anteriormente dejará de funcionar de inmediato. ¿Continuar?</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRegenerate}
                    disabled={regenerating}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold uppercase flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {regenerating ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                    Sí, regenerar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRegen(false)}
                    disabled={regenerating}
                    className="px-3.5 py-1.5 rounded-xl bg-white border border-amber-200 text-amber-800 text-[11px] font-bold uppercase hover:bg-amber-100/50"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            <p className="text-[10px] text-slate-400 leading-relaxed">
              Formato pequeño ideal para imprimir en carnet o adhesivo. Si extravías tu QR, usa <strong>Regenerar</strong> para anular el anterior.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
