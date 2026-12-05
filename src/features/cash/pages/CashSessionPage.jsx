import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wallet, Plus, ArrowUpCircle, ArrowDownCircle, ArrowLeftRight,
  Banknote, CreditCard, History, Loader2, Power, X, Tag,
  Clock, User, ChevronLeft, ChevronRight
} from 'lucide-react';
import { cashService } from '../services/cashService';
import { useToast } from '../../../context/ToastContext';
import { usePermissions } from '../../../hooks/usePermissions';
import { CashOpenModal } from '../components/CashOpenModal';
import { CashCloseModal } from '../components/CashCloseModal';
import { CashIncomeModal } from '../components/CashIncomeModal';
import { CashWithdrawalModal } from '../components/CashWithdrawalModal';
import { CashTransferModal } from '../components/CashTransferModal';

const formatMovementDate = (dateStr) => {
  if (!dateStr) return '---';
  return new Date(dateStr).toLocaleString('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const CashSessionPage = () => {
  const navigate = useNavigate();
  const [cashSessions, setCashSessions] = useState([]);
  const [summary, setSummary] = useState([]);
  const [movements, setMovements] = useState([]);
  const [pagination, setPagination] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 20,
    total: 0,
  });
  const [perPage, setPerPage] = useState(20);
  const [loading, setLoading] = useState(true);
  const [loadingMovements, setLoadingMovements] = useState(false);
  const [selectedCajaId, setSelectedCajaId] = useState(null);
  
  const [isOpenModalOpen, setIsOpenModalOpen] = useState(false);
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false);
  const [isIncomeModalOpen, setIsIncomeModalOpen] = useState(false);
  const [isWithdrawalModalOpen, setIsWithdrawalModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();

  const fetchMovements = async (cajaId, page = 1, limit = perPage) => {
    if (!cajaId) {
      setMovements([]);
      setPagination({ current_page: 1, last_page: 1, per_page: limit, total: 0 });
      return;
    }

    setLoadingMovements(true);
    try {
      const res = await cashService.getMovements({
        caja_id: cajaId,
        page,
        per_page: limit,
      });

      if (res.status) {
        setMovements(res.data?.items || []);
        const pag = res.data?.pagination || {};
        setPagination({
          current_page: Number(pag.current_page || page),
          last_page: Number(pag.last_page || 1),
          per_page: Number(pag.per_page || limit),
          total: Number(pag.total ?? (res.data?.items?.length || 0)),
        });
      } else {
        setMovements([]);
      }
    } catch {
      showToast("Error al filtrar movimientos", "error");
      setMovements([]);
    } finally {
      setLoadingMovements(false);
    }
  };

  const loadInitialData = async (cajaIdToKeep = selectedCajaId) => {
    setLoading(true);
    try {
      const res = await cashService.getCurrentCash();
      if (res.status === true) {
        setCashSessions(res.data || []);
        const sumRes = await cashService.getSummary();
        if (sumRes.status) setSummary(sumRes.data || []);

        if (cajaIdToKeep) {
          await fetchMovements(cajaIdToKeep, 1, perPage);
        } else {
          setMovements([]);
        }
      }
    } catch {
      showToast("Error al sincronizar datos de caja", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCajaClick = async (id) => {
    if (selectedCajaId === id) {
      setSelectedCajaId(null);
      setMovements([]);
      setPagination({ current_page: 1, last_page: 1, per_page: perPage, total: 0 });
    } else {
      setSelectedCajaId(id);
      await fetchMovements(id, 1, perPage);
    }
  };

  const handlePerPageChange = async (newLimit) => {
    const parsed = Number(newLimit);
    setPerPage(parsed);
    if (selectedCajaId) {
      await fetchMovements(selectedCajaId, 1, parsed);
    }
  };

  const handlePageChange = async (nextPage) => {
    if (!selectedCajaId || nextPage < 1 || nextPage > pagination.last_page) return;
    await fetchMovements(selectedCajaId, nextPage, perPage);
  };

  const selectedCaja = cashSessions.find((c) => c.id === selectedCajaId) || null;
  const rangeStart = pagination.total === 0 ? 0 : (pagination.current_page - 1) * pagination.per_page + 1;
  const rangeEnd = Math.min(pagination.current_page * pagination.per_page, pagination.total);

  const isCashOpen = cashSessions.length > 0;

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
      <Loader2 className="animate-spin text-zinc-900" size={40} />
    </div>
  );

  return (
    <div className="p-4 md:p-8 space-y-6">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h2 className="text-2xl font-black text-slate-800 uppercase flex items-center gap-3">
          <Wallet className={isCashOpen ? "text-emerald-500" : "text-slate-300"} size={28} /> Control de Caja
        </h2>
        <div className="flex flex-wrap gap-2">
          {isCashOpen && (
            <>
              {hasPermission('ingreso_manual_caja') && (
                <button onClick={() => setIsIncomeModalOpen(true)} className="px-4 py-3 bg-emerald-50 text-emerald-700 rounded-2xl font-black text-[10px] uppercase hover:bg-emerald-100 shadow-sm flex items-center gap-1">
                  <ArrowUpCircle size={16} /> Ingreso
                </button>
              )}
              {hasPermission('retiro_manual_caja') && (
                <button onClick={() => setIsWithdrawalModalOpen(true)} className="px-4 py-3 bg-rose-50 text-rose-700 rounded-2xl font-black text-[10px] uppercase hover:bg-rose-100 shadow-sm flex items-center gap-1">
                  <ArrowDownCircle size={16} /> Retiro
                </button>
              )}
              {hasPermission('transferencia_caja') && (
                <button onClick={() => setIsTransferModalOpen(true)} className="px-4 py-3 bg-blue-50 text-blue-700 rounded-2xl font-black text-[10px] uppercase hover:bg-blue-100 shadow-sm flex items-center gap-1">
                  <ArrowLeftRight size={16} /> Transferencia
                </button>
              )}
            </>
          )}
          {hasPermission('ver_caja') && (
            <button onClick={() => navigate('/caja/historico')} className="px-4 py-3 bg-white border border-slate-200 rounded-2xl font-black text-[10px] uppercase hover:bg-slate-50 shadow-sm">
              <History size={16} />
            </button>
          )}
          {hasPermission('abrir_caja') && (
            <button onClick={() => setIsOpenModalOpen(true)} className="px-4 py-3 bg-zinc-900 text-white rounded-2xl font-black text-[10px] uppercase hover:bg-black shadow-lg">
              <Plus size={16} /> Nueva Caja
            </button>
          )}
          {isCashOpen && hasPermission('cerrar_caja') && (
            <button onClick={() => setIsCloseModalOpen(true)} className="px-4 py-3 bg-red-50 text-red-600 rounded-2xl font-black text-[10px] uppercase hover:bg-red-600 hover:text-white transition-all shadow-sm">
              <Power size={16} /> Cerrar Cajas
            </button>
          )}
        </div>
      </header>

      {isCashOpen ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {cashSessions.map((caja) => {
            const data = Array.isArray(summary) ? summary.find(s => s.id === caja.id) : null;
            const isSelected = selectedCajaId === caja.id;
            return (
              <div 
                key={caja.id} 
                onClick={() => handleCajaClick(caja.id)} 
                className={`cursor-pointer p-6 rounded-[2rem] border-2 transition-all duration-300 flex flex-col justify-between ${
                  isSelected ? 'border-zinc-900 bg-slate-50 shadow-md' : 'border-slate-100 bg-white hover:border-slate-200 shadow-sm'
                }`}
              >
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">{caja.nombre}</span>
                    {caja.tipo_caja === 'efectivo' ? (
                      <Banknote className="text-emerald-500 shrink-0" size={18} />
                    ) : (
                      <CreditCard className="text-blue-500 shrink-0" size={18} />
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 mb-4">
                    <span className="text-[8px] font-black uppercase px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md">
                      {caja.tipo_caja}
                    </span>
                    {caja.destino_recaudo && (
                      <span className="text-[8px] font-black uppercase px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded-md flex items-center gap-1">
                        <Tag size={10} /> {caja.destino_recaudo.codigo} - {caja.destino_recaudo.nombre}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Saldo Sistema</p>
                  <p className="text-2xl font-black text-slate-800">$ {Number(data?.saldo_sistema || 0).toLocaleString()}</p>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center p-12 border-2 border-dashed border-slate-100 rounded-[3rem] text-slate-400 font-black uppercase text-xs">No hay cajas abiertas</div>
      )}

      <div className="bg-white rounded-2xl md:rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden text-left">
        <div className="p-4 md:p-6 border-b flex flex-wrap justify-between items-center gap-3 bg-slate-50/50">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-xs font-black text-slate-600 uppercase">
              Movimientos filtrados{selectedCaja ? ` · ${selectedCaja.nombre}` : ''}
            </h3>
            {selectedCajaId && (
              <span className="px-2.5 py-0.5 rounded-full bg-zinc-900 text-white text-[10px] font-black uppercase">
                {pagination.total} {pagination.total === 1 ? 'movimiento' : 'movimientos'}
              </span>
            )}
          </div>

          {selectedCajaId && (
            <div className="flex items-center gap-2 flex-wrap">
              <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase">
                <span>Mostrar:</span>
                <select
                  value={perPage}
                  onChange={(e) => handlePerPageChange(e.target.value)}
                  className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[10px] font-black text-slate-700 outline-none focus:border-zinc-900"
                >
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={500}>Todos (500)</option>
                </select>
              </label>

              <button 
                onClick={() => handleCajaClick(selectedCajaId)} 
                className="text-[9px] font-black text-red-500 bg-red-50 px-3 py-1.5 rounded-lg flex items-center gap-1 hover:bg-red-100 transition-all"
              >
                <X size={12}/> Quitar filtro
              </button>
            </div>
          )}
        </div>
        
        {!selectedCajaId ? (
          <div className="p-12 text-center text-slate-400 font-bold uppercase text-xs">
            Seleccione una caja para ver los movimientos
          </div>
        ) : loadingMovements ? (
          <div className="p-20 text-center text-slate-400"><Loader2 className="animate-spin mx-auto text-zinc-900" /></div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <tbody className="divide-y divide-slate-100">
                  {movements.length > 0 ? movements.map((mov) => {
                    const isIngreso = mov.tipo_movimiento === 'ingreso';
                    const fechaMov = mov.fecha_movimiento || mov.created_at;
                    return (
                      <tr key={mov.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3.5 md:px-6 md:py-4">
                          <div className="flex items-start gap-3 md:gap-4">
                            <div className={`w-9 h-9 md:w-10 md:h-10 rounded-xl md:rounded-2xl flex items-center justify-center shrink-0 mt-0.5 ${isIngreso ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                              {isIngreso ? <ArrowUpCircle size={18} /> : <ArrowDownCircle size={18} />}
                            </div>
                            <div className="min-w-0 space-y-1">
                              <p className="text-xs font-black text-slate-800 uppercase leading-snug">
                                {mov.descripcion || 'Movimiento de caja'}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-bold text-slate-500">
                                <span className="inline-flex items-center gap-1 text-slate-600">
                                  <Clock size={11} className="text-slate-400" />
                                  {formatMovementDate(fechaMov)}
                                </span>
                                {mov.categoria_movimiento && (
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[9px] font-black uppercase">
                                    {String(mov.categoria_movimiento).replace(/_/g, ' ')}
                                  </span>
                                )}
                                {mov.medio_pago && (
                                  <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[9px] font-black uppercase">
                                    {mov.medio_pago}
                                  </span>
                                )}
                                {mov.origen_modulo && (
                                  <span className="text-[9px] font-bold text-slate-400 uppercase">
                                    Origen: {mov.origen_modulo}{mov.origen_id ? ` #${mov.origen_id}` : ''}
                                  </span>
                                )}
                                {mov.usuario?.name && (
                                  <span className="inline-flex items-center gap-1 text-[9px] font-bold text-slate-500 uppercase">
                                    <User size={11} className="text-slate-400" />
                                    {mov.usuario.name}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className={`px-4 py-3.5 md:px-6 md:py-4 text-right font-black text-xs md:text-sm whitespace-nowrap align-top ${isIngreso ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {isIngreso ? '+' : '-'} $ {Number(mov.monto || 0).toLocaleString('es-CO')}
                        </td>
                      </tr>
                    );
                  }) : (
                    <tr><td colSpan="2" className="text-center py-10 text-[10px] font-black text-slate-400 uppercase">No hay movimientos registrados para esta caja</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {pagination.total > 0 && (
              <div className="px-4 py-3.5 md:px-6 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-[10px] font-bold text-slate-500 uppercase">
                  Mostrando {rangeStart}–{rangeEnd} de {pagination.total} movimientos
                </p>

                {pagination.last_page > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePageChange(pagination.current_page - 1)}
                      disabled={pagination.current_page <= 1 || loadingMovements}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[10px] font-black uppercase text-slate-700 hover:border-zinc-900 disabled:opacity-40 transition-all"
                    >
                      <ChevronLeft size={14} /> Anterior
                    </button>
                    <span className="text-[10px] font-black text-slate-700 uppercase px-2">
                      Pág. {pagination.current_page} / {pagination.last_page}
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePageChange(pagination.current_page + 1)}
                      disabled={pagination.current_page >= pagination.last_page || loadingMovements}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[10px] font-black uppercase text-slate-700 hover:border-zinc-900 disabled:opacity-40 transition-all"
                    >
                      Siguiente <ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <CashOpenModal isOpen={isOpenModalOpen} onClose={() => setIsOpenModalOpen(false)} onSave={() => loadInitialData()} />
      <CashCloseModal isOpen={isCloseModalOpen} onClose={() => setIsCloseModalOpen(false)} summary={summary} onSave={() => loadInitialData()} />
      
      <CashIncomeModal isOpen={isIncomeModalOpen} onClose={() => setIsIncomeModalOpen(false)} cashSessions={cashSessions} summary={summary} onSave={() => loadInitialData()} />
      <CashWithdrawalModal isOpen={isWithdrawalModalOpen} onClose={() => setIsWithdrawalModalOpen(false)} cashSessions={cashSessions} summary={summary} onSave={() => loadInitialData()} />
      <CashTransferModal isOpen={isTransferModalOpen} onClose={() => setIsTransferModalOpen(false)} cashSessions={cashSessions} summary={summary} onSave={() => loadInitialData()} />
    </div>
  );
};