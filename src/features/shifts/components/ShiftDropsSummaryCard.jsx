import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Banknote, Clock, AlertTriangle, Pencil, Check, X, Loader2, Printer } from "lucide-react";
import { shiftService } from "../services/shiftService";
import { useToast } from "../../../context/ToastContext";

const formatCurrency = (val) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(val) || 0);

const formatDateTime = (dateStr) => {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleString("es-CO", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

/**
 * Bloque informativo de descargues de dinero realizados durante el turno.
 * No altera cálculos de cierre, total_reportado ni movimientos_caja.
 */
export const ShiftDropsSummaryCard = ({
  descargues = [],
  totalDescargues = 0,
  efectivoTotal = 0,
  mode = "islero", // 'islero' | 'admin' | 'detalle'
  canEdit = false,
  turnoId = null,
  estacionNombre = "",
  usuarioNombre = "",
  onDropUpdated = null,
}) => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [editingId, setEditingId] = useState(null);
  const [editMontoInput, setEditMontoInput] = useState("");
  const [editObservacion, setEditObservacion] = useState("");
  const [savingId, setSavingId] = useState(null);

  const handleReprintDrop = (drop) => {
    navigate("/operacion/descargue-comprobante", {
      state: {
        drop,
        shiftId: turnoId || drop?.turno_islero_id || null,
        estacionNombre,
        usuarioNombre,
        isReprint: true,
        autoPrint: false,
      },
    });
  };

  const totalDesc = Math.round((Number(totalDescargues) || 0) * 100) / 100;
  const totalEfec = Math.round((Number(efectivoTotal) || 0) * 100) / 100;
  const efectivoRestante = Math.round((totalEfec - totalDesc) * 100) / 100;
  const excedeEfectivo = totalDesc > 0 && totalEfec < totalDesc;
  const allowInlineEdit = Boolean(canEdit && turnoId);

  const startEdit = (drop) => {
    setEditingId(drop.id);
    const montoEntero = Math.round(Number(drop.monto || 0));
    setEditMontoInput(montoEntero > 0 ? montoEntero.toLocaleString("es-CO") : "");
    setEditObservacion(drop.observacion || "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditMontoInput("");
    setEditObservacion("");
  };

  const handleSaveEdit = async (dropId) => {
    const cleaned = String(editMontoInput || "")
      .replace(/\./g, "")
      .replace(",", ".");
    const monto = parseFloat(cleaned);

    if (!monto || isNaN(monto) || monto <= 0) {
      showToast("Ingrese un monto válido mayor a cero.", "error");
      return;
    }

    setSavingId(dropId);
    try {
      const res = await shiftService.updateShiftDrop(turnoId, dropId, {
        monto,
        observacion: editObservacion.trim() || null,
      });

      if (res && res.status) {
        showToast("Descargue actualizado correctamente.", "success");
        cancelEdit();
        if (onDropUpdated) onDropUpdated(res.data);
      } else {
        showToast((res && res.message) || "No se pudo actualizar el descargue.", "error");
      }
    } catch {
      showToast("Error de conexión al actualizar el descargue.", "error");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl md:rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-3.5 py-3 md:px-5 md:py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2 md:gap-2.5 min-w-0">
          <div className="w-7 h-7 md:w-8 md:h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <Banknote size={15} className="md:w-[17px] md:h-[17px]" />
          </div>
          <div className="min-w-0">
            <h3 className="text-[11px] md:text-xs font-black uppercase tracking-wider text-slate-800 leading-tight">
              {mode === "admin"
                ? "Desglose de Efectivo y Descargues"
                : "Descargues de Dinero"}
            </h3>
            <p className="hidden md:block text-[11px] text-slate-500 font-medium">
              {mode === "islero"
                ? "El campo Efectivo representa el efectivo total de la jornada; los descargues ya entregados se descuentan aquí como referencia."
                : "Control informativo de entregas parciales de efectivo durante la jornada."}
            </p>
          </div>
        </div>
        <span className="px-2 py-0.5 md:px-2.5 md:py-1 rounded-full bg-slate-200/70 text-slate-700 text-[9px] md:text-[10px] font-black uppercase tracking-wider">
          {descargues.length} {descargues.length === 1 ? "descargue" : "descargues"}
        </span>
      </div>

      {/* KPI Cards */}
      <div className="p-3.5 md:p-5 space-y-3 md:space-y-4">
        <div
          className={`grid grid-cols-2 ${
            mode === "islero" ? "sm:grid-cols-2" : "sm:grid-cols-3"
          } gap-2 md:gap-3`}
        >
          <div className="p-2.5 md:p-3.5 rounded-xl md:rounded-2xl bg-emerald-50 border border-emerald-100">
            <p className="text-[8.5px] md:text-[10px] font-black uppercase tracking-wider text-emerald-700">
              Total Descargado
            </p>
            <p className="text-sm md:text-lg font-black text-emerald-900 mt-0.5 md:mt-1">
              {formatCurrency(totalDesc)}
            </p>
          </div>

          <div
            className={`p-2.5 md:p-3.5 rounded-xl md:rounded-2xl border ${
              excedeEfectivo
                ? "bg-amber-50 border-amber-200"
                : "bg-slate-50 border-slate-200"
            }`}
          >
            <p className="text-[8.5px] md:text-[10px] font-black uppercase tracking-wider text-slate-600">
              {mode === "admin"
                ? "Restante al Cierre"
                : "Restante por Entregar"}
            </p>
            <p
              className={`text-sm md:text-lg font-black mt-0.5 md:mt-1 ${
                excedeEfectivo ? "text-amber-700" : "text-slate-900"
              }`}
            >
              {formatCurrency(efectivoRestante)}
            </p>
          </div>

          {mode !== "islero" && (
            <div className="col-span-2 sm:col-span-1 p-2.5 md:p-3.5 rounded-xl md:rounded-2xl bg-blue-50 border border-blue-100">
              <p className="text-[8.5px] md:text-[10px] font-black uppercase tracking-wider text-blue-700">
                Efectivo Total Jornada
              </p>
              <p className="text-sm md:text-lg font-black text-blue-900 mt-0.5 md:mt-1">
                {formatCurrency(totalEfec)}
              </p>
            </div>
          )}
        </div>

        {excedeEfectivo && (
          <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
            <span>
              El efectivo total reportado ({formatCurrency(totalEfec)}) es menor al
              total de descargues registrados ({formatCurrency(totalDesc)}). Verifique
              que el campo Efectivo incluya el efectivo total de toda la jornada.
            </span>
          </div>
        )}

        {/* Detail Table */}
        {descargues.length === 0 ? (
          <p className="text-xs text-slate-400 italic text-center py-3 bg-slate-50 rounded-2xl">
            No se registraron descargues de dinero en este turno.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-100">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-100">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Fecha y Hora</th>
                  <th className="py-2.5 px-3">Observación</th>
                  <th className="py-2.5 px-3 text-right">Monto</th>
                  <th className="py-2.5 px-3 text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {descargues.map((d, index) => {
                  const isRowEditing = allowInlineEdit && editingId === d.id;
                  const isRowSaving = savingId === d.id;

                  return (
                    <tr
                      key={d.id || index}
                      className={isRowEditing ? "bg-amber-50/60" : "hover:bg-slate-50/70"}
                    >
                      <td className="py-2.5 px-3 font-bold text-slate-400">
                        {index + 1}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-700 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={12} className="text-slate-400" />
                          {formatDateTime(d.fecha_descargue || d.created_at)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {isRowEditing ? (
                          <input
                            type="text"
                            maxLength={255}
                            value={editObservacion}
                            onChange={(e) => setEditObservacion(e.target.value)}
                            disabled={isRowSaving}
                            placeholder="Observación opcional..."
                            className="w-full px-2.5 py-1.5 rounded-xl border border-amber-300 bg-white text-xs text-slate-800 outline-none focus:border-zinc-900"
                          />
                        ) : (
                          d.observacion || (
                            <span className="text-slate-400 italic">Sin observación</span>
                          )
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-black text-slate-900 whitespace-nowrap">
                        {isRowEditing ? (
                          <input
                            type="text"
                            inputMode="numeric"
                            value={editMontoInput}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/[^\d]/g, "");
                              setEditMontoInput(raw ? Number(raw).toLocaleString("es-CO") : "");
                            }}
                            disabled={isRowSaving}
                            className="w-32 px-2.5 py-1.5 rounded-xl border border-amber-300 bg-white text-right text-xs font-black text-slate-900 outline-none focus:border-zinc-900"
                          />
                        ) : (
                          formatCurrency(d.monto)
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        {isRowEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isRowSaving}
                              onClick={() => handleSaveEdit(d.id)}
                              className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                              title="Guardar cambio"
                            >
                              {isRowSaving ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <Check size={12} />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isRowSaving}
                              onClick={cancelEdit}
                              className="p-1.5 rounded-lg bg-slate-200 text-slate-600 hover:bg-slate-300 disabled:opacity-50 transition-colors"
                              title="Cancelar edición"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleReprintDrop(d)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 transition-colors"
                              title="Reimprimir comprobante"
                            >
                              <Printer size={13} />
                            </button>
                            {allowInlineEdit && (
                              <button
                                type="button"
                                onClick={() => startEdit(d)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-100 transition-colors"
                                title="Editar descargue"
                              >
                                <Pencil size={13} />
                              </button>
                            )}
                          </div>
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
    </div>
  );
};
