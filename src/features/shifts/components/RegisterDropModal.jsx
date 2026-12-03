import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { X, Banknote, Loader2, Clock, CheckCircle2, Pencil, Printer } from "lucide-react";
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

export const RegisterDropModal = ({
  isOpen,
  onClose,
  shiftId,
  estacionNombre = "",
  usuarioNombre = "",
  descargues = [],
  totalDescargues = 0,
  onSuccess,
}) => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [montoInput, setMontoInput] = useState("");
  const [observacion, setObservacion] = useState("");
  const [editingDropId, setEditingDropId] = useState(null);
  const [printOnSave, setPrintOnSave] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const openReceipt = (drop, { isReprint = false, autoPrint = false } = {}) => {
    if (!drop) return;
    onClose();
    navigate("/operacion/descargue-comprobante", {
      state: {
        drop,
        shiftId,
        estacionNombre,
        usuarioNombre,
        isReprint,
        autoPrint,
      },
    });
  };

  const parseMonto = (raw) => {
    const cleaned = String(raw || "")
      .replace(/\./g, "")
      .replace(",", ".");
    return parseFloat(cleaned);
  };

  const handleMontoChange = (e) => {
    const raw = e.target.value.replace(/[^\d]/g, "");
    if (!raw) {
      setMontoInput("");
      return;
    }
    const formatted = Number(raw).toLocaleString("es-CO");
    setMontoInput(formatted);
  };

  const handleStartEdit = (drop) => {
    setEditingDropId(drop.id);
    const montoEntero = Math.round(Number(drop.monto || 0));
    setMontoInput(montoEntero > 0 ? montoEntero.toLocaleString("es-CO") : "");
    setObservacion(drop.observacion || "");
  };

  const handleCancelEdit = () => {
    setEditingDropId(null);
    setMontoInput("");
    setObservacion("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const monto = parseMonto(montoInput);

    if (!monto || isNaN(monto) || monto <= 0) {
      showToast("Ingrese un monto válido mayor a cero.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        monto,
        observacion: observacion.trim() || null,
      };

      const res = editingDropId
        ? await shiftService.updateShiftDrop(shiftId, editingDropId, payload)
        : await shiftService.registerShiftDrop(shiftId, payload);

      if (res.status) {
        const wasEditing = Boolean(editingDropId);
        showToast(
          wasEditing
            ? "Descargue actualizado correctamente."
            : "Descargue registrado correctamente.",
          "success"
        );
        setEditingDropId(null);
        setMontoInput("");
        setObservacion("");
        if (onSuccess) onSuccess(res.data);

        if (!wasEditing && printOnSave) {
          const savedDrop =
            res.data?.descargue ||
            (Array.isArray(res.data?.descargues) && res.data.descargues.length > 0
              ? res.data.descargues[res.data.descargues.length - 1]
              : {
                  monto,
                  observacion: payload.observacion,
                  fecha_descargue: new Date().toISOString(),
                });
          openReceipt(savedDrop, { isReprint: false, autoPrint: true });
        }
      } else {
        showToast(res.message || "No se pudo guardar el descargue.", "error");
      }
    } catch {
      showToast("Error de conexión al guardar el descargue.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Banknote size={22} />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">
                {editingDropId
                  ? `Editar Descargue #${editingDropId}`
                  : "Registrar Descargue de Dinero"}
              </h3>
              <p className="text-[11px] text-slate-400 font-medium">
                Turno #{shiftId} · Entrega parcial de efectivo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              handleCancelEdit();
              onClose();
            }}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                Monto entregado (Efectivo)
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-black">
                  $
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={montoInput}
                  onChange={handleMontoChange}
                  placeholder="0"
                  disabled={submitting}
                  className="w-full pl-9 pr-4 py-3.5 rounded-2xl border border-slate-200 focus:border-slate-900 focus:ring-0 text-lg font-black text-slate-900 bg-slate-50"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                Observación (opcional)
              </label>
              <input
                type="text"
                maxLength={255}
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                placeholder="Ej. Entrega en caja principal / billetes de 50k"
                disabled={submitting}
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:border-slate-900 focus:ring-0 text-sm text-slate-700 bg-slate-50"
              />
            </div>

            {!editingDropId && (
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={printOnSave}
                  onChange={(e) => setPrintOnSave(e.target.checked)}
                  disabled={submitting}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <Printer size={14} className="text-slate-500" />
                Imprimir comprobante al guardar
              </label>
            )}

            <div className="flex items-center justify-end gap-3 pt-1">
              {editingDropId ? (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Cancelar edición
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Cerrar
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className={`px-5 py-2.5 rounded-xl text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-colors disabled:opacity-60 ${
                  editingDropId
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {submitting ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={15} />
                )}
                {editingDropId ? "Actualizar Descargue" : "Guardar Descargue"}
              </button>
            </div>
          </form>

          {/* Resumen y lista de descargues registrados */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-widest text-slate-500">
                Descargues registrados ({descargues.length})
              </span>
              <span className="text-sm font-black text-emerald-700">
                Total: {formatCurrency(totalDescargues)}
              </span>
            </div>

            {descargues.length === 0 ? (
              <p className="text-xs text-slate-400 italic text-center py-3 bg-slate-50 rounded-2xl">
                Aún no se han registrado descargues en este turno.
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {descargues.map((d, idx) => (
                  <div
                    key={d.id || idx}
                    className={`flex items-center justify-between p-3 rounded-2xl border transition-colors ${
                      editingDropId === d.id
                        ? "bg-amber-50 border-amber-300"
                        : "bg-slate-50 border-slate-100"
                    }`}
                  >
                    <div className="min-w-0 pr-3">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                        <Clock size={12} />
                        <span>{formatDateTime(d.fecha_descargue || d.created_at)}</span>
                      </div>
                      {d.observacion && (
                        <p className="text-xs text-slate-600 truncate mt-0.5">
                          {d.observacion}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-sm font-black text-slate-900 whitespace-nowrap mr-1">
                        {formatCurrency(d.monto)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openReceipt(d, { isReprint: true, autoPrint: false })}
                        disabled={submitting}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 transition-colors"
                        title="Reimprimir comprobante"
                      >
                        <Printer size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(d)}
                        disabled={submitting}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-100 transition-colors"
                        title="Editar descargue"
                      >
                        <Pencil size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
