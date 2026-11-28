import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Loader2, Printer, ArrowLeft, Package, AlertCircle } from 'lucide-react';
import { inventoryService } from '../../inventory/services/inventoryService';
import { printService } from '../../../shared/services/printService';

const formatQty = (value) => {
  const num = Number(value || 0);
  if (Number.isInteger(num)) return String(num);
  return num.toLocaleString('es-CO', { maximumFractionDigits: 2 });
};

export const IslandInventoryTicketView = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const shiftMeta = location.state || {};

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [items, setItems] = useState([]);
  const [onlyWithStock, setOnlyWithStock] = useState(true);
  const [printedAt] = useState(() => new Date());

  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || '{}');
    } catch {
      return {};
    }
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await inventoryService.getMyWarehouseStock();
        if (!active) return;
        if (res?.status) {
          setItems(Array.isArray(res.data) ? res.data : []);
        } else {
          setError(res?.message || 'No se pudo consultar el inventario de tu isla.');
        }
      } catch {
        if (active) setError('Error de conexión al consultar el inventario de tu isla.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  // Excluir combustible y ordenar alfabéticamente por nombre de producto
  const filteredItems = useMemo(() => {
    return items
      .filter((item) => {
        const cat = String(item?.producto?.categoria_producto?.nombre || '').trim().toLowerCase();
        if (cat === 'combustible') return false;
        if (onlyWithStock && Number(item?.cantidad || 0) <= 0) return false;
        return true;
      })
      .sort((a, b) =>
        String(a?.producto?.nombre || '').localeCompare(String(b?.producto?.nombre || ''), 'es')
      );
  }, [items, onlyWithStock]);

  const bodegaNombre = useMemo(() => {
    const fromItems = items.find((i) => i?.bodega?.nombre)?.bodega?.nombre;
    return fromItems || user?.bodega?.nombre || 'ISLA / BODEGA ASIGNADA';
  }, [items, user]);

  const totalUnidades = useMemo(
    () => filteredItems.reduce((acc, item) => acc + Number(item?.cantidad || 0), 0),
    [filteredItems]
  );

  const handlePrint = useCallback(async () => {
    try {
      const dateSlug = printedAt.toISOString().slice(0, 10);
      await printService.printInvoice(`Inventario_Isla_${dateSlug}`);
    } catch (err) {
      console.error('Error al imprimir inventario de isla:', err);
      alert(err?.message || 'No se pudo iniciar la impresión en el dispositivo.');
    }
  }, [printedAt]);

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-4 flex flex-col items-center justify-start text-left print:bg-white print:p-0 print:min-h-0 print:block">
      {/* Barra superior de acciones (se oculta al imprimir) */}
      <div className="w-full max-w-xl flex flex-wrap items-center justify-between gap-3 mb-4 print:hidden">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 bg-white border border-slate-300 text-slate-700 px-4 py-2 rounded-xl text-xs font-bold uppercase shadow-sm hover:bg-slate-50 transition-colors"
        >
          <ArrowLeft size={15} /> Volver
        </button>

        <div className="flex items-center gap-2 flex-wrap">
          <label className="inline-flex items-center gap-2 bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 cursor-pointer select-none shadow-sm">
            <input
              type="checkbox"
              checked={onlyWithStock}
              onChange={(e) => setOnlyWithStock(e.target.checked)}
              className="rounded border-slate-300 text-zinc-900 focus:ring-zinc-900"
            />
            Solo con stock (&gt; 0)
          </label>

          <button
            type="button"
            onClick={handlePrint}
            disabled={loading || Boolean(error)}
            className="inline-flex items-center gap-2 bg-zinc-900 text-white px-5 py-2 rounded-xl text-xs font-black uppercase shadow-md hover:bg-black transition-colors disabled:opacity-40"
          >
            <Printer size={15} /> Imprimir Ticket
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 flex flex-col items-center gap-3 text-slate-500 shadow-sm">
          <Loader2 className="animate-spin text-zinc-900" size={30} />
          <p className="text-xs font-bold uppercase tracking-wider">Cargando productos de la isla...</p>
        </div>
      ) : error ? (
        <div className="bg-white rounded-2xl border border-red-200 p-6 max-w-md w-full text-center space-y-2 shadow-sm">
          <AlertCircle className="mx-auto text-red-500" size={28} />
          <p className="text-xs font-bold text-red-600">{error}</p>
        </div>
      ) : (
        /* Ticket térmico 58mm ultra-compacto */
        <div className="invoice-container bg-white w-full max-w-[58mm] mx-auto p-1 text-black font-sans text-[9px] font-bold leading-tight shadow-md print:shadow-none print:w-full">
          {/* Cabecera */}
          <div className="text-center pb-1 border-b border-dashed border-black leading-tight">
            <h1 className="text-[10px] font-black uppercase text-black leading-tight">
              {shiftMeta.estacionNombre || 'ESTACIÓN DE SERVICIO'}
            </h1>
            <p className="text-[9px] font-black uppercase text-black leading-tight">
              INVENTARIO ISLA · {bodegaNombre}
            </p>
          </div>

          {/* Datos del turno / entrega */}
          <div className="py-1 border-b border-dashed border-black text-[8.5px] font-bold leading-tight space-y-0.5">
            <div className="flex justify-between gap-1">
              <span>FECHA:</span>
              <span className="text-right">{printedAt.toLocaleString('es-CO')}</span>
            </div>
            <div className="flex justify-between gap-1">
              <span>ENTREGA:</span>
              <span className="text-right uppercase truncate">{user?.name || 'Islero'}</span>
            </div>
            {shiftMeta.turnoId && (
              <div className="flex justify-between gap-1">
                <span>TURNO:</span>
                <span className="text-right">#{shiftMeta.turnoId}</span>
              </div>
            )}
          </div>

          {/* Listado de productos (1 sola línea por producto, sin código ni FIS) */}
          <div className="py-1 border-b border-dashed border-black">
            <div className="flex justify-between text-[8.5px] font-black uppercase pb-0.5 border-b border-black">
              <span className="flex-1 pr-1">PRODUCTO</span>
              <span className="w-8 text-right">CANT</span>
            </div>

            {filteredItems.length === 0 ? (
              <div className="py-2 text-center text-[8.5px] font-bold flex flex-col items-center gap-1">
                <Package size={14} className="print:hidden" />
                <span>Sin productos disponibles en esta isla.</span>
              </div>
            ) : (
              <div>
                {filteredItems.map((item) => {
                  const prod = item.producto || {};
                  return (
                    <div
                      key={item.id}
                      className="py-[1.5px] flex items-center justify-between gap-1 text-[8.5px] leading-tight border-b border-dotted border-black/30 last:border-b-0"
                    >
                      <span className="flex-1 min-w-0 truncate whitespace-nowrap font-bold uppercase text-black">
                        {prod.nombre || `Producto #${item.producto_id}`}
                      </span>
                      <span className="w-8 text-right font-black shrink-0">
                        {formatQty(item.cantidad)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Resumen en una sola línea */}
          <div className="py-1 border-b border-dashed border-black flex justify-between text-[8.5px] font-black">
            <span>REF: {filteredItems.length}</span>
            <span>UND: {formatQty(totalUnidades)}</span>
          </div>

          {/* Firmas compactas de entrega de turno */}
          <div className="pt-2 pb-1 space-y-2.5 text-[8.5px] font-black leading-tight">
            <div className="flex items-end gap-1">
              <span className="shrink-0">ENTREGA:</span>
              <div className="border-b border-black flex-1" />
            </div>
            <div className="flex items-end gap-1">
              <span className="shrink-0">RECIBE:</span>
              <div className="border-b border-black flex-1" />
            </div>
          </div>
        </div>
      )}

      {/* Estilos estrictos para impresión térmica continua 58mm */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
        @media print {
          html, body, #root {
            height: auto !important;
            overflow: visible !important;
            background: #fff !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .invoice-container {
            position: static !important;
            width: 58mm !important;
            max-width: 58mm !important;
            height: auto !important;
            overflow: visible !important;
            margin: 0 !important;
            padding: 1mm 2mm !important;
            box-sizing: border-box !important;
            box-shadow: none !important;
            font-weight: 900 !important;
            color: #000 !important;
          }
          @page {
            size: 58mm auto;
            margin: 0;
          }
        }
      `,
        }}
      />
    </div>
  );
};
