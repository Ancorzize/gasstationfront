import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  X,
  History,
  Loader2,
  ArrowRight,
  Clock,
  User,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { inventoryService } from '../../inventory/services/inventoryService';
import { useToast } from '../../../context/ToastContext';

const formatDateTime = (dateStr) => {
  if (!dateStr) return '---';
  return new Date(dateStr).toLocaleString('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatQty = (val) => {
  const num = Number(val || 0);
  if (Number.isInteger(num)) return num.toLocaleString('es-CO');
  return num.toLocaleString('es-CO', { maximumFractionDigits: 2 });
};

const getBadgeStyle = (tipo) => {
  const t = String(tipo || '').toLowerCase();
  if (t.includes('entrada') || t.includes('compra') || t.includes('anulacion')) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (t.includes('traslado')) {
    return 'bg-blue-50 text-blue-700 border-blue-200';
  }
  if (t.includes('venta') || t.includes('salida')) {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200';
};

export const ProductMovementsModal = ({ isOpen, onClose, product }) => {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [movements, setMovements] = useState([]);
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [tipoFiltro, setTipoFiltro] = useState('');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [page, setPage] = useState(1);
  const perPage = 20;

  const loadMovements = useCallback(async (targetPage = page) => {
    if (!product?.id) return;
    setLoading(true);
    try {
      const res = await inventoryService.getProductMovements({
        producto_id: product.id,
        tipo_movimiento: tipoFiltro,
        fecha_desde: fechaDesde,
        fecha_hasta: fechaHasta,
        page: targetPage,
        per_page: perPage,
      });
      if (res?.status) {
        setMovements(res.data?.items || []);
        setPagination(
          res.data?.pagination || {
            current_page: targetPage,
            last_page: 1,
            total: (res.data?.items || []).length,
          }
        );
      } else {
        showToast(res?.message || 'No se pudieron cargar los movimientos.', 'error');
        setMovements([]);
      }
    } catch {
      showToast('Error de conexión al consultar movimientos del producto.', 'error');
      setMovements([]);
    } finally {
      setLoading(false);
    }
  }, [product, tipoFiltro, fechaDesde, fechaHasta, page, showToast]);

  useEffect(() => {
    setPage(1);
  }, [product?.id, tipoFiltro, fechaDesde, fechaHasta]);

  useEffect(() => {
    if (isOpen && product?.id) {
      loadMovements(page);
    }
  }, [isOpen, product, page, loadMovements]);

  const handleClose = () => {
    setTipoFiltro('');
    setFechaDesde('');
    setFechaHasta('');
    setPage(1);
    onClose();
  };

  const totalPages = Math.max(1, Number(pagination.last_page || 1));
  const paginatedMovements = movements;

  if (!isOpen || !product) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 md:p-6"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-2xl md:rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-4 md:px-6 md:py-5 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-yellow-500/20 text-yellow-400 flex items-center justify-center shrink-0">
              <History size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm md:text-base font-black uppercase tracking-tight truncate">
                Movimientos · {product.nombre}
              </h3>
              <p className="text-[10px] md:text-[11px] text-slate-400 font-bold uppercase truncate">
                Código: {product.codigo}
                {product.unidad_medida?.abreviatura ? ` · ${product.unidad_medida.abreviatura}` : ''}
                {` · ${movements.length} registros`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        {/* Filtros */}
        <div className="px-4 py-3 md:px-6 bg-slate-50 border-b border-slate-100 flex flex-wrap items-end gap-2.5">
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-black uppercase text-slate-400">Tipo</label>
            <select
              value={tipoFiltro}
              onChange={(e) => setTipoFiltro(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-zinc-900"
            >
              <option value="">Todos</option>
              <option value="entrada">Entrada</option>
              <option value="compra">Compra</option>
              <option value="traslado">Traslado</option>
              <option value="venta">Venta</option>
              <option value="salida">Salida</option>
              <option value="anulacion">Anulación</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-black uppercase text-slate-400">Desde</label>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-zinc-900"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-black uppercase text-slate-400">Hasta</label>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-zinc-900"
            />
          </div>

          <button
            type="button"
            onClick={loadMovements}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-zinc-900 text-white text-[10px] font-black uppercase hover:bg-black transition-colors disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Actualizar
          </button>

          {(tipoFiltro || fechaDesde || fechaHasta) && (
            <button
              type="button"
              onClick={() => {
                setTipoFiltro('');
                setFechaDesde('');
                setFechaHasta('');
              }}
              className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[10px] font-bold uppercase text-slate-500 hover:text-red-600 transition-colors"
            >
              Limpiar
            </button>
          )}
        </div>

        {/* Tabla de movimientos */}
        <div className="flex-1 overflow-y-auto overflow-x-auto">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="animate-spin text-zinc-900" size={32} />
              <span className="text-[10px] font-bold uppercase tracking-widest">
                Consultando historial...
              </span>
            </div>
          ) : paginatedMovements.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-xs font-bold uppercase">
              No hay movimientos registrados para este producto.
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-100 z-10">
                <tr className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Fecha y Hora</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4 text-right">Cantidad</th>
                  <th className="py-3 px-4">Bodega Origen → Destino</th>
                  <th className="py-3 px-4">Observación</th>
                  <th className="py-3 px-4">Usuario</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginatedMovements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap font-semibold text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock size={12} className="text-slate-400" />
                        {formatDateTime(m.created_at)}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase border ${getBadgeStyle(
                          m.tipo_movimiento
                        )}`}
                      >
                        {String(m.tipo_movimiento || '').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-black text-slate-900 whitespace-nowrap">
                      {formatQty(m.cantidad)}
                    </td>
                    <td className="py-3 px-4 text-[11px] font-bold text-slate-600 uppercase">
                      <div className="inline-flex items-center gap-1.5 flex-wrap">
                        <span>{m.bodega_origen?.nombre || '---'}</span>
                        <ArrowRight size={12} className="text-slate-400 shrink-0" />
                        <span>{m.bodega_destino?.nombre || '---'}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[11px] text-slate-600 max-w-[220px] break-words">
                      {m.observacion || <span className="text-slate-400 italic">Sin observación</span>}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-[11px] font-bold text-slate-600 uppercase">
                      <span className="inline-flex items-center gap-1">
                        <User size={12} className="text-slate-400" />
                        {m.usuario?.name || 'Sistema'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer paginación */}
        {movements.length > 0 && (
          <div className="px-4 py-3 md:px-6 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase text-slate-500">
              Mostrando {(page - 1) * perPage + 1}–{Math.min(page * perPage, movements.length)} de{' '}
              {movements.length} movimientos
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[10px] font-black uppercase text-slate-700 hover:border-zinc-900 disabled:opacity-40"
                >
                  <ChevronLeft size={13} /> Anterior
                </button>
                <span className="text-[10px] font-black uppercase text-slate-700">
                  Pág. {page} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[10px] font-black uppercase text-slate-700 hover:border-zinc-900 disabled:opacity-40"
                >
                  Siguiente <ChevronRight size={13} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
