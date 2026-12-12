import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Loader2,
  TrendingDown,
  TrendingUp,
  Scale,
  BadgeDollarSign,
  Search,
  ChevronRight,
  ArrowLeft,
  Printer,
  Calendar,
  Filter,
} from "lucide-react";
import { employeePortfolioService } from "../services/employeePortfolioService";
import { RegisterEmployeePaymentModal } from "./RegisterEmployeePaymentModal";
import { useToast } from "../../../context/ToastContext";
import { usePermissions } from "../../../hooks/usePermissions";

const formatCurrency = (val) => {
  const num = Number(val) || 0;
  const prefix = num < 0 ? "-" : "";
  return (
    prefix +
    new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Math.abs(num))
  );
};

const TIPO_BADGES = {
  faltante: {
    label: "Faltante Turno",
    cls: "bg-rose-100 text-rose-700",
  },
  sobrante: {
    label: "Sobrante Turno",
    cls: "bg-emerald-100 text-emerald-700",
  },
  abono_caja: {
    label: "Abono a Caja",
    cls: "bg-blue-100 text-blue-700",
  },
  descuento_nomina: {
    label: "Desc. Nómina",
    cls: "bg-violet-100 text-violet-700",
  },
  ajuste_favor: {
    label: "Ajuste a Favor",
    cls: "bg-teal-100 text-teal-700",
  },
  ajuste_cargo: {
    label: "Ajuste Cargo",
    cls: "bg-amber-100 text-amber-800",
  },
};

export const EmployeePortfolioTab = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("gestionar_sobrantes_faltantes");

  const [loading, setLoading] = useState(true);
  const [resumen, setResumen] = useState(null);
  const [search, setSearch] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");

  // Vista detalle / Kardex de un empleado
  const [selectedEmpleado, setSelectedEmpleado] = useState(null);
  const [historico, setHistorico] = useState(null);
  const [loadingHistorico, setLoadingHistorico] = useState(false);
  const [tipoFiltro, setTipoFiltro] = useState("");

  // Modal de abono / ajuste
  const [paymentEmpleado, setPaymentEmpleado] = useState(null);

  const fetchResumen = useCallback(async () => {
    setLoading(true);
    try {
      const res = await employeePortfolioService.getResumen({
        search: search.trim(),
        fecha_desde: fechaDesde,
        fecha_hasta: fechaHasta,
      });
      if (res?.status) {
        setResumen(res.data);
      } else {
        showToast(res?.message || "No se pudo cargar sobrantes y faltantes.", "error");
      }
    } catch {
      showToast("Error al consultar sobrantes y faltantes.", "error");
    } finally {
      setLoading(false);
    }
  }, [search, fechaDesde, fechaHasta, showToast]);

  useEffect(() => {
    fetchResumen();
  }, [fetchResumen]);

  const fetchHistorico = useCallback(
    async (emp, tipo = tipoFiltro) => {
      setLoadingHistorico(true);
      try {
        const res = await employeePortfolioService.getHistorico(emp.user_id, {
          tipo,
          fecha_desde: fechaDesde,
          fecha_hasta: fechaHasta,
        });
        if (res?.status) {
          setHistorico(res.data);
        } else {
          showToast(res?.message || "Error al cargar el histórico.", "error");
        }
      } catch {
        showToast("Error al consultar el histórico del empleado.", "error");
      } finally {
        setLoadingHistorico(false);
      }
    },
    [tipoFiltro, fechaDesde, fechaHasta, showToast]
  );

  const handleSelectEmpleado = (emp) => {
    setSelectedEmpleado(emp);
    setTipoFiltro("");
    fetchHistorico(emp, "");
  };

  const handlePaymentSaved = async () => {
    await fetchResumen();
    if (selectedEmpleado) {
      await fetchHistorico(selectedEmpleado, tipoFiltro);
    }
  };

  // Vista Detalle (Kardex del empleado seleccionado)
  if (selectedEmpleado) {
    const empResumen = historico?.resumen || {};
    const saldoActual = Number(empResumen.saldo_actual ?? selectedEmpleado.saldo_actual ?? 0);
    const movimientos = historico?.movimientos || [];

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedEmpleado(null);
                setHistorico(null);
              }}
              className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">
                {selectedEmpleado.nombre}
              </h3>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Histórico de Sobrantes y Faltantes (Kardex) · {selectedEmpleado.email}
              </p>
            </div>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={() =>
                setPaymentEmpleado({
                  user_id: selectedEmpleado.user_id,
                  nombre: selectedEmpleado.nombre,
                  saldo_actual: saldoActual,
                })
              }
              className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-zinc-900 hover:bg-black text-white rounded-2xl font-black text-[10px] uppercase shadow-md"
            >
              <BadgeDollarSign size={16} /> Registrar Pago / Ajuste
            </button>
          )}
        </div>

        {/* KPIs del empleado */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div
            className={`p-5 rounded-3xl border shadow-sm ${
              saldoActual > 0
                ? "bg-rose-600 text-white border-rose-600"
                : saldoActual < 0
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-zinc-900 text-white border-zinc-900"
            }`}
          >
            <p className="text-[9px] font-black uppercase tracking-widest opacity-75">
              {saldoActual > 0
                ? "Saldo Deuda Actual"
                : saldoActual < 0
                ? "Saldo a Favor"
                : "Saldo Al Día"}
            </p>
            <p className="text-2xl font-black mt-1 tracking-tight">
              {formatCurrency(saldoActual)}
            </p>
          </div>
          <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
              Total Faltantes
            </p>
            <p className="text-xl font-black text-rose-600 mt-1">
              {formatCurrency(empResumen.total_faltantes)}
            </p>
          </div>
          <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
              Total Sobrantes
            </p>
            <p className="text-xl font-black text-emerald-600 mt-1">
              {formatCurrency(empResumen.total_sobrantes)}
            </p>
          </div>
          <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
              Abonos / Descuentos
            </p>
            <p className="text-xl font-black text-blue-600 mt-1">
              {formatCurrency(empResumen.total_pagado_descontado)}
            </p>
          </div>
        </div>

        {/* Filtro por tipo */}
        <div className="flex flex-wrap items-center gap-2">
          <Filter size={14} className="text-slate-400" />
          {[
            { id: "", label: "Todos" },
            { id: "faltante", label: "Faltantes" },
            { id: "sobrante", label: "Sobrantes" },
            { id: "abono_caja", label: "Abonos Caja" },
            { id: "descuento_nomina", label: "Desc. Nómina" },
            { id: "ajuste_favor", label: "Ajustes Favor" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setTipoFiltro(f.id);
                fetchHistorico(selectedEmpleado, f.id);
              }}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase border transition-colors ${
                tipoFiltro === f.id
                  ? "bg-zinc-900 text-white border-zinc-900"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Tabla Kardex */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
          {loadingHistorico ? (
            <div className="p-14 text-center">
              <Loader2 className="animate-spin mx-auto text-zinc-800" />
            </div>
          ) : movimientos.length === 0 ? (
            <div className="p-12 text-center text-xs font-bold text-slate-400 uppercase">
              No hay movimientos registrados con los filtros seleccionados.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 border-b border-slate-100">
                    <th className="px-5 py-3.5">Fecha</th>
                    <th className="px-5 py-3.5">Tipo</th>
                    <th className="px-5 py-3.5">Origen / Detalle</th>
                    <th className="px-5 py-3.5 text-right">Movimiento</th>
                    <th className="px-5 py-3.5 text-right">Saldo Anterior</th>
                    <th className="px-5 py-3.5 text-right">Saldo Nuevo</th>
                    <th className="px-5 py-3.5 text-center">Soporte</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-bold text-slate-700">
                  {movimientos.map((m) => {
                    const badge = TIPO_BADGES[m.tipo] || {
                      label: m.tipo,
                      cls: "bg-slate-100 text-slate-600",
                    };
                    const sumaDeuda = Number(m.efecto_saldo) > 0;
                    const esManual = !m.turno_islero_id;

                    return (
                      <tr key={m.id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3.5 whitespace-nowrap text-[11px] text-slate-500">
                          {m.fecha_movimiento
                            ? new Date(m.fecha_movimiento).toLocaleString("es-CO")
                            : "N/A"}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="text-[11px] font-bold text-slate-800">
                            {m.turno_islero_id ? `Turno #${m.turno_islero_id}` : ""}
                            {m.caja_nombre ? `Caja: ${m.caja_nombre} (${m.medio_pago})` : ""}
                            {!m.turno_islero_id && !m.caja_nombre ? "Registro administrativo" : ""}
                          </p>
                          {m.observacion && (
                            <p className="text-[10px] font-medium text-slate-500">
                              {m.observacion}
                            </p>
                          )}
                          {m.registrado_por?.name && (
                            <p className="text-[9px] text-slate-400">
                              Por: {m.registrado_por.name}
                            </p>
                          )}
                        </td>
                        <td
                          className={`px-5 py-3.5 text-right font-black whitespace-nowrap ${
                            sumaDeuda ? "text-rose-600" : "text-emerald-600"
                          }`}
                        >
                          {sumaDeuda ? "+" : "-"}
                          {formatCurrency(m.valor)}
                        </td>
                        <td className="px-5 py-3.5 text-right text-slate-400 whitespace-nowrap">
                          {formatCurrency(m.saldo_anterior)}
                        </td>
                        <td
                          className={`px-5 py-3.5 text-right font-black whitespace-nowrap ${
                            Number(m.saldo_nuevo) > 0
                              ? "text-rose-700"
                              : Number(m.saldo_nuevo) < 0
                              ? "text-emerald-700"
                              : "text-slate-700"
                          }`}
                        >
                          {formatCurrency(m.saldo_nuevo)}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          {esManual ? (
                            <button
                              type="button"
                              onClick={() =>
                                navigate("/cartera/empleados/comprobante", {
                                  state: {
                                    movimiento: m,
                                    empleadoNombre: selectedEmpleado.nombre,
                                    isReprint: true,
                                    autoPrint: false,
                                  },
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-black uppercase"
                            >
                              <Printer size={12} /> POS
                            </button>
                          ) : (
                            <span className="text-[9px] font-bold text-slate-400 uppercase">
                              Cierre #{m.turno_islero_id}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <RegisterEmployeePaymentModal
          isOpen={Boolean(paymentEmpleado)}
          onClose={() => setPaymentEmpleado(null)}
          empleado={paymentEmpleado}
          onSaved={handlePaymentSaved}
        />
      </div>
    );
  }

  // Vista Consolidado General
  const kpis = resumen?.kpis || {};
  const empleados = resumen?.empleados || [];
  const saldoNetoTotal = Number(kpis.saldo_neto_total || 0);

  return (
    <div className="space-y-6">
      {/* KPIs Globales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div
          className={`rounded-[2rem] p-6 text-white shadow-xl relative overflow-hidden ${
            saldoNetoTotal > 0
              ? "bg-rose-600"
              : saldoNetoTotal < 0
              ? "bg-emerald-600"
              : "bg-zinc-900"
          }`}
        >
          <Scale className="absolute -right-3 -bottom-3 opacity-15" size={86} />
          <p className="text-[9px] font-black uppercase tracking-[0.2em] mb-3 opacity-80">
            Gran Total Neto (Deuda Empleados)
          </p>
          <p className="text-2xl md:text-3xl font-black tracking-tighter">
            {formatCurrency(saldoNetoTotal)}
          </p>
          <p className="text-[10px] font-bold opacity-80 mt-1">
            {kpis.empleados_con_deuda || 0} con deuda · {kpis.empleados_a_favor || 0} a favor
          </p>
        </div>

        <div className="bg-white rounded-[2rem] p-6 border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">
              Total Faltantes
            </p>
            <TrendingDown className="text-rose-500" size={18} />
          </div>
          <p className="text-2xl font-black text-rose-600 tracking-tighter">
            {formatCurrency(kpis.total_faltantes)}
          </p>
          <p className="text-[10px] font-bold text-slate-400 mt-1">
            Turnos con balance ≤ -$100
          </p>
        </div>

        <div className="bg-white rounded-[2rem] p-6 border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">
              Total Sobrantes
            </p>
            <TrendingUp className="text-emerald-500" size={18} />
          </div>
          <p className="text-2xl font-black text-emerald-600 tracking-tighter">
            {formatCurrency(kpis.total_sobrantes)}
          </p>
          <p className="text-[10px] font-bold text-slate-400 mt-1">
            Turnos con balance ≥ +$100
          </p>
        </div>

        <div className="bg-white rounded-[2rem] p-6 border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">
              Abonos y Descuentos
            </p>
            <BadgeDollarSign className="text-blue-500" size={18} />
          </div>
          <p className="text-2xl font-black text-blue-600 tracking-tighter">
            {formatCurrency(kpis.total_pagado_descontado)}
          </p>
          <p className="text-[10px] font-bold text-slate-400 mt-1">
            Caja: {formatCurrency(kpis.total_abonos_caja)} · Nómina:{" "}
            {formatCurrency(kpis.total_descuentos_nomina)}
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar empleado..."
            className="w-full pl-9 pr-3 py-2 text-xs font-bold border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
            <Calendar size={14} />
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs font-bold"
            />
            <span>a</span>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs font-bold"
            />
          </div>
          {(fechaDesde || fechaHasta || search) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setFechaDesde("");
                setFechaHasta("");
              }}
              className="px-3 py-1.5 text-[10px] font-black uppercase text-slate-500 hover:text-slate-900"
            >
              Limpiar
            </button>
          )}
        </div>
      </div>

      {/* Tabla Consolidada por Empleado */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-16 text-center">
            <Loader2 className="animate-spin mx-auto text-zinc-900" />
          </div>
        ) : empleados.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <p className="text-xs font-black text-slate-500 uppercase">
              No hay registros de sobrantes o faltantes aún.
            </p>
            <p className="text-[11px] font-medium text-slate-400">
              Se registran automáticamente al aprobar cierres de turno con diferencia ≥ $100 o al ejecutar la migración histórica.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 border-b border-slate-100">
                  <th className="px-5 py-3.5">Empleado</th>
                  <th className="px-5 py-3.5 text-right">Faltantes</th>
                  <th className="px-5 py-3.5 text-right">Sobrantes</th>
                  <th className="px-5 py-3.5 text-right">Abonos / Desc.</th>
                  <th className="px-5 py-3.5 text-right">Saldo Final</th>
                  <th className="px-5 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-bold text-slate-700">
                {empleados.map((emp) => {
                  const saldo = Number(emp.saldo_actual || 0);
                  return (
                    <tr
                      key={emp.user_id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <p className="text-xs font-black text-slate-800 uppercase">
                          {emp.nombre}
                        </p>
                        <p className="text-[10px] font-medium text-slate-400">
                          {emp.cantidad_faltantes} falt. · {emp.cantidad_sobrantes} sobr.
                        </p>
                      </td>
                      <td className="px-5 py-4 text-right text-rose-600 font-black whitespace-nowrap">
                        +{formatCurrency(emp.total_faltantes)}
                      </td>
                      <td className="px-5 py-4 text-right text-emerald-600 font-black whitespace-nowrap">
                        -{formatCurrency(emp.total_sobrantes)}
                      </td>
                      <td className="px-5 py-4 text-right text-blue-600 font-black whitespace-nowrap">
                        -{formatCurrency(emp.total_pagado_descontado)}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-black ${
                            saldo > 0
                              ? "bg-rose-50 text-rose-700"
                              : saldo < 0
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {formatCurrency(saldo)}
                        </span>
                        <p className="text-[9px] font-black uppercase text-slate-400 mt-0.5">
                          {saldo > 0
                            ? "Debe"
                            : saldo < 0
                            ? "Saldo a favor"
                            : "Al día"}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => setPaymentEmpleado(emp)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-black text-white text-[10px] font-black uppercase"
                            >
                              <BadgeDollarSign size={12} /> Abonar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleSelectEmpleado(emp)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-black uppercase"
                          >
                            Histórico <ChevronRight size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <RegisterEmployeePaymentModal
        isOpen={Boolean(paymentEmpleado)}
        onClose={() => setPaymentEmpleado(null)}
        empleado={paymentEmpleado}
        onSaved={handlePaymentSaved}
      />
    </div>
  );
};
