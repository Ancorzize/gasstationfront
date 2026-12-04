import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, ShieldAlert,
  Fuel, Package, CreditCard, Receipt, FileText, Loader2, Printer
} from 'lucide-react';
import { shiftService } from '../services/shiftService';
import { ShiftOperationsSection } from '../components/ShiftOperationsSection';
import { ShiftDropsSummaryCard } from '../components/ShiftDropsSummaryCard';

export const IsleroTurnoDetalleView = ({ selectedTurno, onBack }) => {
  const navigate = useNavigate();
  const turnoId = typeof selectedTurno === 'object' ? selectedTurno?.id : selectedTurno;
  const [summary, setSummary] = useState(null);
  const [creditosOps, setCreditosOps] = useState([]);
  const [abonosOps, setAbonosOps] = useState([]);
  const [descarguesData, setDescarguesData] = useState({
    descargues: [],
    total_descargues: 0,
  });
  const [loading, setLoading] = useState(true);

  const openPrintTicket = (sections = null) => {
    if (!turnoId) return;
    navigate(`/operacion/turno-comprobante/${turnoId}`, {
      state: sections ? { sections } : undefined,
    });
  };

  useEffect(() => {
    if (turnoId) {
      const fetchDetail = async () => {
        setLoading(true);
        try {
          const [resDetail, resSummary, resCreditos, resAbonos, resDescargues] = await Promise.allSettled([
            shiftService.getShiftDetail(turnoId),
            shiftService.getClosingSummary(turnoId),
            shiftService.getShiftOperationsByType(turnoId, 'creditos'),
            shiftService.getShiftOperationsByType(turnoId, 'abonos'),
            shiftService.getShiftDrops(turnoId),
          ]);

          if (resSummary.status === 'fulfilled' && resSummary.value?.status) {
            setSummary(resSummary.value.data);
          } else if (resDetail.status === 'fulfilled' && resDetail.value?.status && resDetail.value?.data) {
            setSummary({ turno: resDetail.value.data });
          } else if (typeof selectedTurno === 'object') {
            setSummary({ turno: selectedTurno });
          }

          if (resCreditos.status === 'fulfilled' && resCreditos.value?.status) {
            setCreditosOps(resCreditos.value.data?.items || []);
          }

          if (resAbonos.status === 'fulfilled' && resAbonos.value?.status) {
            setAbonosOps(resAbonos.value.data?.items || []);
          }

          if (resDescargues.status === 'fulfilled' && resDescargues.value?.status) {
            setDescarguesData({
              descargues: resDescargues.value.data?.descargues || [],
              total_descargues: Number(resDescargues.value.data?.total_descargues || 0),
            });
          } else if (typeof selectedTurno === 'object' && Array.isArray(selectedTurno?.descargues)) {
            setDescarguesData({
              descargues: selectedTurno.descargues,
              total_descargues: Number(selectedTurno.total_descargues || 0),
            });
          }
        } catch (e) {
          if (typeof selectedTurno === 'object') {
            setSummary(selectedTurno);
          }
        } finally {
          setLoading(false);
        }
      };
      fetchDetail();
    }
  }, [turnoId]);

  const turnoData = summary?.turno || (typeof selectedTurno === 'object' ? selectedTurno : null);
  const totales = summary?.totales_sistema || {};

  const totalCombustible = Number(
    totales.ventas_combustible ??
    summary?.turno?.total_ventas_combustible ??
    turnoData?.total_ventas_combustible ??
    0
  );
  const totalLubricantes = Number(
    totales.ventas_lubricantes ??
    summary?.turno?.total_ventas_lubricantes ??
    turnoData?.total_ventas_lubricantes ??
    0
  );
  const totalCreditos = Number(
    totales.creditos ??
    summary?.turno?.total_creditos ??
    turnoData?.total_creditos ??
    0
  );
  const totalAbonos = Number(
    totales.abonos ??
    summary?.turno?.total_abonos ??
    turnoData?.total_abonos ??
    0
  );

  const totalEsperado = (totalCombustible + totalLubricantes) - totalCreditos + totalAbonos;

  const recaudosList = summary?.destinos_recaudo || turnoData?.recaudos || [];
  let totalReportado = 0;
  if (recaudosList.length > 0) {
    totalReportado = recaudosList.reduce((acc, d) => {
      if (d.pagos) {
        return acc + Object.values(d.pagos).reduce((sum, val) => sum + Number(val || 0), 0);
      }
      return acc + Number(d.total || 0);
    }, 0) + totalAbonos + Number(
      summary?.turno?.otros_movimientos ||
      summary?.datos_cierre_pendiente?.otros_movimientos ||
      summary?.resumen?.otros_movimientos ||
      turnoData?.otros_movimientos ||
      0
    );
  } else {
    totalReportado = Number(turnoData?.total_reportado || 0);
  }

  const rawBalance = totalReportado - totalEsperado;
  const balance = Math.abs(rawBalance) < 100 ? 0 : rawBalance;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="animate-spin text-zinc-900" size={40} />
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">
          Cargando detalle del turno...
        </p>
      </div>
    );
  }

  if (!turnoData && !summary) {
    return (
      <div className="p-4 md:p-8 text-left max-w-6xl mx-auto space-y-6">
        {onBack && (
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-xs font-black uppercase text-yellow-600 hover:text-yellow-700 transition-colors"
          >
            <ArrowLeft size={16} /> Volver
          </button>
        )}
        <div className="text-center py-20 text-slate-400 font-bold uppercase text-xs">
          No se encontró información para este turno
        </div>
      </div>
    );
  }

  const estadoActual = turnoData?.estado || 'cerrado';
  const esDevuelto = estadoActual === 'devuelto' || turnoData?.observacion_devolucion;

  return (
    <div className="p-0 md:p-8 text-left max-w-6xl mx-auto space-y-3 md:space-y-6 pb-16 md:pb-20">
      <div className="space-y-3 md:space-y-6">
        {/* Botón de Volver */}
        {onBack && (
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-[11px] md:text-xs font-black uppercase text-slate-500 hover:text-zinc-900 transition-colors"
          >
            <ArrowLeft size={15} /> Volver al listado
          </button>
        )}

        {/* Encabezado (fijo solo en PC md:, libre en móvil para aprovechar toda la pantalla) */}
        <div className="md:sticky md:top-0 md:z-40 bg-slate-50/90 md:backdrop-blur-md pt-1 pb-2 md:pt-2 md:pb-4 space-y-2.5 md:space-y-4">
          <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-3">
            <div className="flex items-center justify-between md:justify-start gap-2">
              <span className="text-[9px] md:text-[10px] font-black px-2.5 py-1 rounded-full bg-zinc-900 text-white uppercase shrink-0">
                Turno #{turnoData?.id} · {estadoActual}
              </span>
              <div className="text-right md:hidden">
                <h2 className="text-sm font-black text-slate-800 uppercase tracking-tight leading-tight">
                  Detalle de Turno
                </h2>
                <p className="text-[9px] font-bold text-slate-400 uppercase truncate max-w-[180px]">
                  {turnoData?.estacion?.nombre} · {turnoData?.usuario?.name || turnoData?.user?.name}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
              <button
                type="button"
                onClick={() => openPrintTicket(null)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 md:px-3.5 md:py-2 rounded-xl bg-zinc-900 hover:bg-black text-white text-[9px] md:text-[10px] font-black uppercase tracking-wider shadow-sm transition-colors"
              >
                <Printer size={13} /> Resumen Completo
              </button>
              <button
                type="button"
                onClick={() =>
                  openPrintTicket({
                    combustible: true,
                    lubricantes: false,
                    creditos: false,
                    abonos: false,
                    totales: false,
                  })
                }
                className="inline-flex items-center gap-1 px-2 py-1.5 md:px-2.5 md:py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-500 text-slate-700 text-[9px] md:text-[10px] font-black uppercase transition-colors"
                title="Imprimir solo combustible"
              >
                <Fuel size={12} className="text-blue-600" /> Comb.
              </button>
              <button
                type="button"
                onClick={() =>
                  openPrintTicket({
                    combustible: false,
                    lubricantes: true,
                    creditos: false,
                    abonos: false,
                    totales: false,
                  })
                }
                className="inline-flex items-center gap-1 px-2 py-1.5 md:px-2.5 md:py-2 rounded-xl bg-white border border-slate-200 hover:border-zinc-900 text-slate-700 text-[9px] md:text-[10px] font-black uppercase transition-colors"
                title="Imprimir solo lubricantes / productos"
              >
                <Package size={12} className="text-zinc-800" /> Lubr.
              </button>
              <button
                type="button"
                onClick={() =>
                  openPrintTicket({
                    combustible: false,
                    lubricantes: false,
                    creditos: true,
                    abonos: true,
                    totales: false,
                  })
                }
                className="inline-flex items-center gap-1 px-2 py-1.5 md:px-2.5 md:py-2 rounded-xl bg-white border border-slate-200 hover:border-emerald-600 text-slate-700 text-[9px] md:text-[10px] font-black uppercase transition-colors"
                title="Imprimir solo créditos y abonos"
              >
                <Receipt size={12} className="text-emerald-600" /> Créd/Abon
              </button>
            </div>

            <div className="hidden md:block text-right">
              <h2 className="text-xl md:text-2xl font-black text-slate-800 uppercase tracking-tight italic">
                Detalle Informativo de Turno
              </h2>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                Estación: {turnoData?.estacion?.nombre} | Islero: {turnoData?.usuario?.name || turnoData?.user?.name}
              </p>
            </div>
          </header>

          {/* Banner de Esperado, Reportado y Balance */}
          <div
            className={`p-3 md:p-5 rounded-2xl md:rounded-[2rem] shadow-sm md:shadow-md border flex items-center justify-between gap-2 transition-colors ${
              balance === 0
                ? 'bg-emerald-50 border-emerald-100 text-emerald-900'
                : balance < 0
                ? 'bg-rose-50 border-rose-100 text-rose-900'
                : 'bg-blue-50 border-blue-100 text-blue-900'
            }`}
          >
            <div className="min-w-0">
              <h4 className="text-[9px] md:text-xs font-black uppercase tracking-wider">
                Balance del Turno
              </h4>
              <p className="text-[9px] md:text-[10px] font-bold opacity-80 leading-snug">
                Esp: ${totalEsperado.toLocaleString()} · Rep: ${totalReportado.toLocaleString()}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs md:text-xl font-black">
                {balance >= 0 ? 'Sobrante' : 'Faltante'}: ${Math.abs(balance).toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        {/* Alerta si fue devuelto */}
        {esDevuelto && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl md:rounded-3xl p-3.5 md:p-6 text-rose-800 space-y-1.5">
            <div className="flex items-center gap-2 text-[11px] md:text-xs font-black uppercase tracking-wider">
              <ShieldAlert size={16} /> Turno devuelto por el administrador
            </div>
            <p className="text-[10px] font-bold uppercase leading-relaxed text-slate-700">
              <span className="text-rose-600 font-black">Observación:</span> {turnoData.observacion_devolucion || 'Sin observaciones detalladas.'}
            </p>
          </div>
        )}

        {/* StatCards resumidos (2x2 compacto en móvil, 4 columnas en escritorio) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-4">
          <StatCard icon={Fuel} label="Combustible" value={totalCombustible} color="bg-blue-600" />
          <StatCard icon={Package} label="Lubricantes" value={totalLubricantes} color="bg-zinc-900" />
          <StatCard icon={CreditCard} label="Créditos" value={totalCreditos} color="bg-rose-500" />
          <StatCard icon={Receipt} label="Abonos" value={totalAbonos} color="bg-emerald-600" />
        </div>

        {/* Detalle de Mangueras */}
        <div className="bg-white rounded-2xl md:rounded-[2.5rem] border border-slate-100 overflow-hidden shadow-sm">
          <div className="px-3.5 py-3 md:p-6 border-b border-slate-50 bg-slate-50/30 flex items-center justify-between">
            <h3 className="text-[11px] md:text-xs font-black text-slate-800 uppercase tracking-tight">
              Detalle de Mangueras y Lecturas
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left border-b border-slate-50">
                  <th className="p-2.5 md:p-5 text-[8.5px] md:text-[9px] font-black text-slate-400 uppercase tracking-wider">
                    Manguera
                  </th>
                  <th className="p-2.5 md:p-5 text-[8.5px] md:text-[9px] font-black text-slate-400 uppercase tracking-wider">
                    Inicial
                  </th>
                  <th className="p-2.5 md:p-5 text-[8.5px] md:text-[9px] font-black text-slate-400 uppercase tracking-wider hidden sm:table-cell">
                    Precio Galón
                  </th>
                  <th className="p-2.5 md:p-5 text-[8.5px] md:text-[9px] font-black text-slate-400 uppercase tracking-wider">
                    Gal.
                  </th>
                  <th className="p-2.5 md:p-5 text-[8.5px] md:text-[9px] font-black text-slate-400 uppercase tracking-wider text-right">
                    Subtotal
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {(summary?.lecturas || turnoData?.lecturas || []).map((l) => (
                  <tr
                    key={l.id}
                    className="hover:bg-slate-50/50 transition-colors text-[11px] md:text-xs font-bold"
                  >
                    <td className="p-2.5 md:p-5 uppercase text-left">
                      <p className="text-slate-800 leading-tight">{l.manguera?.nombre || `Manguera #${l.manguera_id}`}</p>
                      <p className="text-[8.5px] md:text-[9px] text-slate-400 italic leading-tight">
                        {l.manguera?.producto?.nombre}
                      </p>
                    </td>
                    <td className="p-2.5 md:p-5 text-slate-600 text-left whitespace-nowrap">
                      {Number(l.lectura_inicial).toLocaleString()}
                    </td>
                    <td className="p-2.5 md:p-5 text-slate-600 text-left whitespace-nowrap hidden sm:table-cell">
                      $ {Number(l.precio_galon).toLocaleString()}
                    </td>
                    <td className="p-2.5 md:p-5 text-zinc-900 font-black text-left whitespace-nowrap">
                      {Number(l.galones_vendidos_sistema || l.galones_vendidos || 0).toLocaleString()}
                    </td>
                    <td className="p-2.5 md:p-5 text-right font-black text-slate-800 whitespace-nowrap">
                      $ {Number(l.total_venta_sistema || l.total_venta || 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Ventas a Crédito y Abonos de Cartera */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-8">
          {/* Ventas a Crédito */}
          <div className="bg-white rounded-2xl md:rounded-[2rem] border border-slate-100 p-3.5 md:p-6 shadow-sm">
            <h3 className="text-[11px] md:text-xs font-black text-slate-800 uppercase mb-2.5 md:mb-4 flex items-center gap-2">
              <CreditCard size={15} className="text-rose-500" /> Ventas a Crédito del Turno
            </h3>
            {creditosOps.length > 0 ? (
              creditosOps.map((c) => (
                <div key={c.id} className="flex justify-between text-xs py-2 border-b border-slate-50 font-bold">
                  <div>
                    <p className="text-slate-800 uppercase">{c.cliente?.nombre || c.cliente || 'Cliente Crédito'}</p>
                    <p className="text-[9px] text-slate-400">Venta #{c.consecutivo || c.id} | Saldo: ${Number(c.saldo_pendiente || 0).toLocaleString()}</p>
                  </div>
                  <span className="font-black text-rose-600">$ {Number(c.total || 0).toLocaleString()}</span>
                </div>
              ))
            ) : summary?.ventas_credito?.length > 0 ? (
              summary.ventas_credito.map((c) => (
                <div key={c.id} className="flex justify-between text-xs py-2 border-b border-slate-50 font-bold">
                  <div>
                    <p className="text-slate-800 uppercase">{c.cliente}</p>
                    <p className="text-[9px] text-slate-400">Venta #{c.id}</p>
                  </div>
                  <span className="font-black text-rose-600">$ {Number(c.total || 0).toLocaleString()}</span>
                </div>
              ))
            ) : (
              <p className="text-[10px] text-slate-400 italic font-bold">No hay ventas a crédito registradas en este turno</p>
            )}
          </div>

          {/* Abonos de Cartera */}
          <div className="bg-white rounded-2xl md:rounded-[2rem] border border-slate-100 p-3.5 md:p-6 shadow-sm">
            <h3 className="text-[11px] md:text-xs font-black text-slate-800 uppercase mb-2.5 md:mb-4 flex items-center gap-2">
              <Receipt size={15} className="text-emerald-500" /> Abonos de Cartera del Turno
            </h3>
            {abonosOps.length > 0 ? (
              abonosOps.map((a) => (
                <div key={a.id} className="flex justify-between text-xs py-2 border-b border-slate-50 font-bold">
                  <div>
                    <p className="text-slate-800 uppercase">{a.cliente?.nombre || a.cliente || 'Cliente Abono'}</p>
                    <p className="text-[9px] text-slate-400">Abono #{a.id} | Medio: {a.medio_pago || 'efectivo'}</p>
                  </div>
                  <span className="font-black text-emerald-600">$ {Number(a.monto || a.valor || 0).toLocaleString()}</span>
                </div>
              ))
            ) : summary?.abonos_recibidos?.length > 0 ? (
              summary.abonos_recibidos.map((a) => (
                <div key={a.id || a.cliente} className="flex justify-between text-xs py-2 border-b border-slate-50 font-bold">
                  <div>
                    <p className="text-slate-800 uppercase">{a.cliente}</p>
                    <p className="text-[9px] text-slate-400">Abono #{a.id || ''}</p>
                  </div>
                  <span className="font-black text-emerald-600">$ {Number(a.monto || a.valor || 0).toLocaleString()}</span>
                </div>
              ))
            ) : (
              <p className="text-[10px] text-slate-400 italic font-bold">No hay abonos a cartera registrados en este turno</p>
            )}
          </div>
        </div>

        {/* Sección Ajustes y Observaciones */}
        <div className="bg-white rounded-2xl md:rounded-[2.5rem] border border-slate-100 p-3.5 md:p-8 shadow-sm space-y-3 md:space-y-4 text-left">
          <h3 className="text-[11px] md:text-xs font-black uppercase flex items-center gap-2 text-slate-800">
            <FileText size={15} /> Ajustes y Observaciones
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-400 uppercase block">
                Otros Movimientos
              </label>
              <input
                type="text"
                readOnly
                disabled
                className="w-full p-3 bg-slate-100 border border-slate-200 rounded-xl text-xs font-black text-right text-slate-800 outline-none cursor-not-allowed"
                value={`$ ${Number(summary?.turno?.otros_movimientos || summary?.datos_cierre_pendiente?.otros_movimientos || summary?.resumen?.otros_movimientos || turnoData?.otros_movimientos || 0).toLocaleString()}`}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-400 uppercase block">
                Detalle Movimientos
              </label>
              <input
                type="text"
                readOnly
                disabled
                className="w-full p-3 bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none cursor-not-allowed"
                value={summary?.turno?.otros_movimientos_detalle || summary?.datos_cierre_pendiente?.otros_movimientos_detalle || summary?.resumen?.otros_movimientos_detalle || turnoData?.otros_movimientos_detalle || "-"}
              />
            </div>
          </div>

          <div className="space-y-1 pt-2">
            <label className="text-[9px] font-bold text-slate-400 uppercase block">
              Observación de Cierre
            </label>
            <textarea
              rows="2"
              readOnly
              disabled
              className="w-full p-3 bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none cursor-not-allowed resize-none"
              value={summary?.turno?.observacion_cierre || summary?.datos_cierre_pendiente?.observacion_cierre || summary?.resumen?.observacion_cierre || turnoData?.observacion_cierre || "-"}
            />
          </div>
        </div>

        {/* Bloque de Descargues de Dinero en Modo SOLO LECTURA */}
        <ShiftDropsSummaryCard
          mode="detalle"
          descargues={descarguesData.descargues}
          totalDescargues={descarguesData.total_descargues}
          efectivoTotal={
            turnoData?.pagos_efectivo !== undefined && turnoData?.pagos_efectivo !== null
              ? Number(turnoData.pagos_efectivo)
              : recaudosList.reduce(
                  (acc, r) => acc + Number(r?.pagos?.efectivo ?? r?.efectivo ?? 0),
                  0
                )
          }
        />

        {/* Sección de Operaciones en Modo SOLO LECTURA */}
        <ShiftOperationsSection
          turnoId={turnoId}
          turnoEstado="cerrado"
        />
      </div>
    </div>
  );
};

const StatCard = ({ icon: Icon, label, value, color }) => (
  <div className="bg-white rounded-2xl md:rounded-[2rem] p-3 md:p-6 border border-slate-100 flex md:block items-center gap-2.5 md:space-y-4 text-left shadow-sm">
    <div
      className={`w-8 h-8 md:w-10 md:h-10 ${color} rounded-xl flex items-center justify-center text-white shrink-0`}
    >
      <Icon size={16} className="md:w-5 md:h-5" />
    </div>
    <div className="min-w-0">
      <p className="text-[8.5px] md:text-[9px] font-black text-slate-400 uppercase tracking-wider leading-none mb-1 truncate">
        {label}
      </p>
      <p className="text-xs md:text-sm font-black text-slate-800 truncate">
        $ {Number(value || 0).toLocaleString()}
      </p>
    </div>
  </div>
);