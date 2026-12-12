import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Loader2,
  CreditCard,
  DollarSign,
  TrendingUp,
  Activity,
  PlusCircle,
  Calendar,
  FileText,
  Wallet,
  X,
  AlertTriangle,
  HandCoins,
  Printer,
  Ban,
} from "lucide-react";
import { clientService } from "../services/clientService";
import { portfolioService } from "../../portfolio/services/portfolioService";
import { useToast } from "../../../context/ToastContext";
import { PaymentRegistrationModal } from "../../portfolio/components/PaymentRegistrationModal";
import { RegisterLoanModal } from "../../portfolio/components/RegisterLoanModal";
import { getTodayStr } from "../../../shared/utils/dateUtils";
import { usePermissions } from "../../../hooks/usePermissions";

export const CustomerStatementPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { hasPermission } = usePermissions();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);

  const [isInitialDebtModalOpen, setIsInitialDebtModalOpen] = useState(false);
  const [initialDebtData, setInitialDebtData] = useState({
    fecha_documento: getTodayStr(),
    valor: "",
    observacion: "",
  });
  const [submittingDebt, setSubmittingDebt] = useState(false);

  const fetchStatement = async () => {
    setLoading(true);
    try {
      const res = await clientService.getStatement(id);
      if (res.status) {
        setData(res.data);
      } else {
        showToast(res.message, "error");
        navigate("/clientes");
      }
    } catch (e) {
      showToast("Error al cargar el estado de cuenta", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatement();
  }, [id]);

  const handleRegisterInitialDebt = async (e) => {
    e.preventDefault();
    if (!initialDebtData.fecha_documento) {
      return showToast("La fecha es obligatoria", "error");
    }
    const val = parseFloat(initialDebtData.valor);
    if (!val || val <= 0) {
      return showToast("El valor debe ser mayor a 0", "error");
    }

    setSubmittingDebt(true);
    try {
      const res = await portfolioService.createInitialDebt({
        cliente_id: parseInt(id),
        fecha_documento: initialDebtData.fecha_documento,
        valor: val,
        observacion: initialDebtData.observacion,
      });

      if (res.status) {
        showToast(
          res.message || "Deuda inicial registrada correctamente.",
          "success",
        );
        setIsInitialDebtModalOpen(false);
        setInitialDebtData({
          fecha_documento: getTodayStr(),
          valor: "",
          observacion: "",
        });
        fetchStatement();
      } else {
        showToast(res.message || "Error al registrar deuda inicial", "error");
      }
    } catch (error) {
      showToast("Error al conectar con el servidor", "error");
    } finally {
      setSubmittingDebt(false);
    }
  };

  if (loading)
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="animate-spin text-zinc-900" size={40} />
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
          Generando estado de cuenta...
        </p>
      </div>
    );

  const {
    cliente,
    movimientos,
    cupo_credito,
    saldo_credito,
    cupo_disponible,
    saldo_a_favor,
    anticipos,
    prestamos = [],
  } =
    data;

  const handleAnularLoan = async (loan) => {
    const motivo = window.prompt(
      `Motivo para anular el préstamo ${loan.numero} por $${Number(loan.valor_original).toLocaleString()}:`
    );
    if (!motivo || motivo.trim().length < 3) return;

    try {
      const res = await portfolioService.anularLoan(loan.id, motivo.trim());
      if (res?.status) {
        showToast("Préstamo anulado correctamente.", "success");
        fetchStatement();
      } else {
        showToast(res?.message || "No se pudo anular el préstamo.", "error");
      }
    } catch {
      showToast("Error al anular el préstamo.", "error");
    }
  };

  return (
    <div className="p-4 md:p-8 space-y-8 pb-20">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate("/clientes")}
            className="p-3 bg-white border border-slate-100 rounded-2xl text-slate-400 hover:text-zinc-900 shadow-sm transition-all"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight">
              Estado de Cuenta
            </h2>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              {cliente?.nombre} {cliente?.apellidos} • {cliente?.documento}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {hasPermission("registrar_prestamos_desde_caja") && cliente?.maneja_credito && (
            <button
              onClick={() => setIsLoanModalOpen(true)}
              className="flex items-center justify-center gap-2 bg-amber-500 text-white px-6 py-4 rounded-2xl font-black text-[10px] uppercase hover:bg-amber-600 transition-all shadow-md shadow-amber-500/20"
            >
              <HandCoins size={18} /> Registrar Préstamo
            </button>
          )}

          {hasPermission("crear_saldos_iniciales_cartera") && (
            <button
              onClick={() => setIsInitialDebtModalOpen(true)}
              className="flex items-center justify-center gap-2 bg-white border border-slate-200 text-slate-700 px-6 py-4 rounded-2xl font-black text-[10px] uppercase hover:bg-slate-50 transition-all shadow-sm"
            >
              <PlusCircle size={18} className="text-blue-600" /> Registrar deuda
              inicial
            </button>
          )}

          {hasPermission('registrar_abonos_cartera') && (
            <button
              onClick={() => setIsPaymentModalOpen(true)}
              className="flex items-center justify-center gap-2 bg-zinc-900 text-white px-8 py-4 rounded-2xl font-black text-[10px] uppercase hover:bg-black transition-all shadow-xl shadow-zinc-200"
            >
              <PlusCircle size={18} /> Registrar Abono
            </button>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm flex items-center gap-5">
          <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center shrink-0">
            <CreditCard size={28} />
          </div>
          <div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
              Cupo Total
            </p>
            <p className="text-xl font-black text-slate-800">
              $ {Number(cupo_credito || 0).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm flex items-center gap-5">
          <div className="w-14 h-14 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center shrink-0">
            <Activity size={28} />
          </div>
          <div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
              Saldo Deuda
            </p>
            <p className="text-xl font-black text-slate-800">
              $ {Number(saldo_credito || 0).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm flex items-center gap-5">
          <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shrink-0">
            <TrendingUp size={28} />
          </div>
          <div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
              Cupo Disponible
            </p>
            <p className="text-xl font-black text-slate-800">
              $ {Number(cupo_disponible || 0).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm flex items-center gap-5">
          <div className="w-14 h-14 bg-teal-50 text-teal-600 rounded-2xl flex items-center justify-center shrink-0">
            <Wallet size={28} />
          </div>
          <div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
              Saldo a Favor
            </p>
            <p className="text-xl font-black text-teal-700">
              $ {Number(saldo_a_favor || 0).toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* SECCIÓN: ANTICIPOS Y SALDOS A FAVOR */}
      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden flex flex-col">
        <div className="p-6 border-b flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2">
            <Wallet size={16} className="text-teal-600" />
            <h3 className="text-xs font-black text-slate-700 uppercase tracking-tight">
              Anticipos y Saldos a Favor
            </h3>
          </div>
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
            {anticipos?.length || 0} {anticipos?.length === 1 ? "Anticipo registrado" : "Anticipos registrados"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/30 border-b border-slate-50">
                <th className="px-6 py-4">Número</th>
                <th className="px-6 py-4">Fecha</th>
                <th className="px-6 py-4">Origen</th>
                <th className="px-6 py-4 text-right">Monto Original</th>
                <th className="px-6 py-4 text-right">Saldo Disponible</th>
                <th className="px-6 py-4">Método Pago</th>
                <th className="px-6 py-4 text-center">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {anticipos && anticipos.length > 0 ? (
                anticipos.map((ant) => (
                  <tr key={ant.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="text-xs font-black text-slate-800 tracking-tight">
                          {ant.numero}
                        </span>
                        {ant.observacion && (
                          <span className="text-[9px] font-bold text-slate-400 line-clamp-1">
                            {ant.observacion}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 text-slate-500">
                        <Calendar size={14} className="text-slate-400" />
                        <span className="text-[10px] font-bold uppercase">
                          {ant.created_at ? new Date(ant.created_at).toLocaleDateString() : "N/A"}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2.5 py-1 rounded-lg text-[9px] font-black uppercase bg-slate-100 text-slate-600">
                        {ant.origen === "abono_excedente"
                          ? "Excedente Abono"
                          : ant.origen === "turno_islero"
                          ? "Turno Islero"
                          : ant.origen || "Directo"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right text-xs font-bold text-slate-600">
                      ${Number(ant.monto_original || 0).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-right text-xs font-black text-emerald-600">
                      ${Number(ant.saldo_disponible || 0).toLocaleString()}
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-[10px] font-bold text-slate-500 uppercase">
                        {ant.metodo_pago || "N/A"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span
                        className={`px-3 py-1 rounded-xl text-[9px] font-black uppercase ${
                          ant.estado === "disponible"
                            ? "bg-emerald-50 text-emerald-600 border border-emerald-100"
                            : ant.estado === "agotado"
                            ? "bg-slate-100 text-slate-500"
                            : "bg-red-50 text-red-600"
                        }`}
                      >
                        {ant.estado}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan="7"
                    className="px-6 py-16 text-center text-[10px] font-black text-slate-300 uppercase italic"
                  >
                    Este cliente no registra anticipos ni saldos a favor
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden flex flex-col">
        <div className="p-6 border-b flex items-center justify-between bg-slate-50/50">
          <h3 className="text-xs font-black text-slate-500 uppercase flex items-center gap-2">
            <FileText size={16} /> Historial de Movimientos de Cartera
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/30 border-b border-slate-50">
                <th className="px-5 py-4">Fecha / Hora</th>
                <th className="px-5 py-4">Tipo</th>
                <th className="px-5 py-4">Origen / Auditoría</th>
                <th className="px-5 py-4">Descripción</th>
                <th className="px-5 py-4">Registrado Por</th>
                <th className="px-5 py-4 text-right">Monto</th>
                <th className="px-5 py-4 text-right">Saldo Ant.</th>
                <th className="px-5 py-4 text-right">Nuevo Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {movimientos?.length > 0 ? (
                movimientos.map((mov) => {
                  const tipo = String(mov.tipo_movimiento || "").toLowerCase();
                  const reduceDeuda =
                    tipo === "abono" ||
                    tipo === "anulacion_prestamo" ||
                    tipo === "anulacion_venta" ||
                    Number(mov.saldo_nuevo) < Number(mov.saldo_anterior);

                  const badgeCls =
                    tipo === "abono"
                      ? "bg-emerald-50 text-emerald-700"
                      : tipo === "prestamo"
                      ? "bg-amber-100 text-amber-800"
                      : tipo.includes("anulacion")
                      ? "bg-slate-100 text-slate-700"
                      : tipo === "saldo_inicial"
                      ? "bg-blue-50 text-blue-700"
                      : "bg-red-50 text-red-600";

                  const fechaObj = mov.fecha_movimiento
                    ? new Date(mov.fecha_movimiento)
                    : null;

                  const aud = mov.auditoria || {};

                  return (
                    <tr
                      key={mov.id}
                      className="hover:bg-slate-50/50 transition-colors"
                    >
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-black text-slate-700">
                            {fechaObj
                              ? fechaObj.toLocaleDateString("es-CO")
                              : "N/A"}
                          </span>
                          <span className="text-[9px] font-bold text-slate-400">
                            {fechaObj
                              ? fechaObj.toLocaleTimeString("es-CO", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : ""}{" "}
                            · Mov #{mov.id}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase ${badgeCls}`}
                        >
                          {tipo.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-col gap-0.5 text-[10px]">
                          {aud.documento && (
                            <span className="font-black text-slate-800 uppercase">
                              {aud.documento}
                            </span>
                          )}
                          <div className="flex flex-wrap items-center gap-1 text-[9px] font-bold text-slate-500">
                            {aud.turno_islero_id && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                Turno #{aud.turno_islero_id}
                              </span>
                            )}
                            {aud.caja_nombre && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">
                                Caja: {aud.caja_nombre}
                              </span>
                            )}
                            {aud.placa && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 uppercase">
                                Placa: {aud.placa}
                              </span>
                            )}
                            {!aud.documento && !aud.turno_islero_id && !aud.caja_nombre && (
                              <span className="text-slate-400 uppercase">
                                {mov.origen_modulo || "CARTERA"}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 max-w-[260px]">
                        <p className="text-[10px] font-black text-slate-700 uppercase leading-snug break-words">
                          {mov.descripcion}
                        </p>
                        <span className="inline-block mt-0.5 text-[9px] font-bold text-slate-400 uppercase">
                          Medio: {mov.medio_pago || "CRÉDITO"}
                        </span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="text-[10px] font-black text-slate-700 uppercase">
                          {mov.usuario?.name || "Sistema"}
                        </span>
                      </td>
                      <td
                        className={`px-5 py-4 text-right font-black text-xs whitespace-nowrap ${
                          reduceDeuda ? "text-emerald-600" : "text-red-600"
                        }`}
                      >
                        {reduceDeuda ? "-" : "+"} $
                        {Number(mov.valor || 0).toLocaleString("es-CO")}
                      </td>
                      <td className="px-5 py-4 text-right text-[10px] font-bold text-slate-400 whitespace-nowrap">
                        ${Number(mov.saldo_anterior || 0).toLocaleString("es-CO")}
                      </td>
                      <td className="px-5 py-4 text-right text-[11px] font-black text-slate-800 whitespace-nowrap">
                        ${Number(mov.saldo_nuevo || 0).toLocaleString("es-CO")}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan="8"
                    className="px-6 py-20 text-center text-[10px] font-black text-slate-300 uppercase italic"
                  >
                    Este cliente no registra movimientos de cartera
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {cliente && (
        <PaymentRegistrationModal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          onSave={fetchStatement}
          client={cliente}
        />
      )}

      {/* MODAL: REGISTRAR DEUDA INICIAL */}
      {prestamos.length > 0 && (
        <div className="bg-white rounded-[2.5rem] border border-amber-100 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-amber-50 bg-amber-50/30 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-100 text-amber-700 rounded-xl">
                <HandCoins size={18} />
              </div>
              <h3 className="text-xs font-black text-slate-700 uppercase tracking-tight">
                Préstamos en Dinero
              </h3>
            </div>
            <span className="text-[10px] font-black text-amber-700 uppercase tracking-wider">
              {prestamos.length} {prestamos.length === 1 ? "Préstamo" : "Préstamos"}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/30 border-b border-slate-50">
                  <th className="px-6 py-3">Número</th>
                  <th className="px-6 py-3">Fecha</th>
                  <th className="px-6 py-3">Origen</th>
                  <th className="px-6 py-3 text-right">Valor</th>
                  <th className="px-6 py-3 text-right">Saldo Pend.</th>
                  <th className="px-6 py-3 text-center">Estado</th>
                  <th className="px-6 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {prestamos.map((p) => {
                  const canAnnul =
                    hasPermission("anular_prestamos_cliente") &&
                    p.estado === "pendiente" &&
                    Number(p.saldo_pendiente) === Number(p.valor_original);

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-3.5">
                        <p className="text-xs font-black text-slate-800">{p.numero}</p>
                        {p.observacion && (
                          <p className="text-[10px] font-bold text-slate-400 line-clamp-1">
                            {p.observacion}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-[10px] font-bold text-slate-500">
                        {p.fecha_prestamo ? new Date(p.fecha_prestamo).toLocaleString("es-CO") : "N/A"}
                      </td>
                      <td className="px-6 py-3.5 text-[10px] font-bold text-slate-600">
                        {p.turno_islero_id
                          ? `Turno #${p.turno_islero_id} (${p.usuario?.name || ""})`
                          : p.caja?.nombre
                          ? `Caja: ${p.caja.nombre} (${p.medio_pago})`
                          : p.medio_pago}
                      </td>
                      <td className="px-6 py-3.5 text-right text-xs font-black text-slate-800">
                        $ {Number(p.valor_original || 0).toLocaleString()}
                      </td>
                      <td className="px-6 py-3.5 text-right text-xs font-black text-amber-700">
                        $ {Number(p.saldo_pendiente || 0).toLocaleString()}
                      </td>
                      <td className="px-6 py-3.5 text-center">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase ${
                            p.estado === "pagado"
                              ? "bg-emerald-100 text-emerald-700"
                              : p.estado === "anulado"
                              ? "bg-red-100 text-red-700"
                              : p.estado === "parcial"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {p.estado}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              navigate("/cartera/prestamo-comprobante", {
                                state: {
                                  loan: p,
                                  isReprint: true,
                                  autoPrint: false,
                                },
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-black uppercase"
                          >
                            <Printer size={12} /> Ticket
                          </button>
                          {canAnnul && (
                            <button
                              type="button"
                              onClick={() => handleAnularLoan(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-[10px] font-black uppercase"
                            >
                              <Ban size={12} /> Anular
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <RegisterLoanModal
        isOpen={isLoanModalOpen}
        onClose={() => setIsLoanModalOpen(false)}
        mode="cash"
        preselectedClient={cliente}
        onSaved={fetchStatement}
      />

      <AnimatePresence>
        {isInitialDebtModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsInitialDebtModalOpen(false)}
              className="absolute inset-0 bg-zinc-950/80 backdrop-blur-sm"
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden p-6 md:p-8 space-y-6 z-10"
            >
              <div className="flex justify-between items-center border-b pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shadow-inner">
                    <PlusCircle size={20} />
                  </div>
                  <div>
                    <h3 className="font-black text-slate-800 text-sm uppercase">
                      Registrar deuda inicial
                    </h3>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      {cliente?.nombre} {cliente?.apellidos}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsInitialDebtModalOpen(false)}
                  className="p-2 text-slate-400 hover:bg-slate-50 rounded-full transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <form
                onSubmit={handleRegisterInitialDebt}
                id="form-initial-debt"
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                    Fecha de la deuda *
                  </label>
                  <input
                    type="date"
                    required
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold uppercase outline-none focus:border-zinc-900 transition-all"
                    value={initialDebtData.fecha_documento}
                    onChange={(e) =>
                      setInitialDebtData({
                        ...initialDebtData,
                        fecha_documento: e.target.value,
                      })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                    Valor *
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="0.00"
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-black outline-none focus:border-zinc-900 transition-all"
                    value={initialDebtData.valor}
                    onChange={(e) =>
                      setInitialDebtData({
                        ...initialDebtData,
                        valor: e.target.value,
                      })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-1">
                    Observación
                  </label>
                  <textarea
                    rows="3"
                    placeholder="Ej. Saldo pendiente al iniciar el sistema..."
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl text-xs outline-none focus:border-zinc-900 transition-all resize-none"
                    value={initialDebtData.observacion}
                    onChange={(e) =>
                      setInitialDebtData({
                        ...initialDebtData,
                        observacion: e.target.value,
                      })
                    }
                  />
                </div>
              </form>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsInitialDebtModalOpen(false)}
                  className="flex-1 py-3.5 rounded-2xl bg-slate-100 text-slate-600 font-black text-[10px] uppercase hover:bg-slate-200 transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  form="form-initial-debt"
                  disabled={submittingDebt}
                  className="flex-1 py-3.5 rounded-2xl bg-zinc-900 text-white font-black text-[10px] uppercase hover:bg-black transition-all shadow-lg shadow-zinc-200 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {submittingDebt ? (
                    <Loader2 className="animate-spin" size={16} />
                  ) : (
                    "Registrar deuda"
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
