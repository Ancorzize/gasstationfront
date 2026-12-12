import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  X,
  Wallet,
  MessageSquare,
  Loader2,
  CheckCircle,
  Printer,
  BadgeDollarSign,
} from "lucide-react";
import { employeePortfolioService } from "../services/employeePortfolioService";
import { cashService } from "../../cash/services/cashService";
import { useToast } from "../../../context/ToastContext";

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

export const RegisterEmployeePaymentModal = ({
  isOpen,
  onClose,
  onSaved,
  empleado,
}) => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [tipo, setTipo] = useState("abono_caja");
  const [valor, setValor] = useState("");
  const [valorDisplay, setValorDisplay] = useState("");
  const [cajaId, setCajaId] = useState("");
  const [medioPago, setMedioPago] = useState("efectivo");
  const [observacion, setObservacion] = useState("");
  const [cajas, setCajas] = useState([]);
  const [loadingCajas, setLoadingCajas] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    setTipo("abono_caja");
    setValor("");
    setValorDisplay("");
    setObservacion("");
    loadOpenCajas();
  }, [isOpen, empleado]);

  const loadOpenCajas = async () => {
    setLoadingCajas(true);
    try {
      const res = await cashService.getCurrentCash();
      if (res?.status && Array.isArray(res.data)) {
        const abiertas = res.data.filter((c) => c.estado === "abierta");
        setCajas(abiertas);
        if (abiertas.length > 0) {
          setCajaId(String(abiertas[0].id));
          setMedioPago(
            abiertas[0].tipo_caja === "efectivo" ? "efectivo" : "transferencia"
          );
        }
      }
    } catch {
      showToast("Error al cargar cajas abiertas.", "error");
    } finally {
      setLoadingCajas(false);
    }
  };

  const selectedCaja = useMemo(
    () => cajas.find((c) => String(c.id) === String(cajaId)) || null,
    [cajas, cajaId]
  );

  const handleCajaChange = (newId) => {
    setCajaId(newId);
    const found = cajas.find((c) => String(c.id) === String(newId));
    if (found) {
      setMedioPago(found.tipo_caja === "efectivo" ? "efectivo" : "transferencia");
    }
  };

  const handleValorChange = (e) => {
    const raw = e.target.value.replace(/[^\d]/g, "");
    setValor(raw);
    if (!raw) {
      setValorDisplay("");
      return;
    }
    setValorDisplay(new Intl.NumberFormat("es-CO").format(Number(raw)));
  };

  const handleSubmit = async (e, printAfter = false) => {
    e.preventDefault();
    if (!empleado?.user_id && !empleado?.id) return;

    const numericVal = Number(valor);
    if (!numericVal || numericVal <= 0) {
      showToast("Ingresa un monto válido mayor a cero.", "error");
      return;
    }

    if (tipo === "abono_caja" && !cajaId) {
      showToast("Selecciona una caja abierta para recibir el dinero.", "error");
      return;
    }

    if (
      (tipo === "ajuste_favor" || tipo === "ajuste_cargo") &&
      observacion.trim().length < 3
    ) {
      showToast("Ingresa una observación/motivo para el ajuste.", "error");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        user_id: Number(empleado.user_id || empleado.id),
        tipo,
        valor: numericVal,
        observacion: observacion.trim() || null,
      };

      if (tipo === "abono_caja") {
        payload.caja_id = Number(cajaId);
        payload.medio_pago =
          selectedCaja?.tipo_caja === "efectivo" ? "efectivo" : medioPago;
      }

      const res = await employeePortfolioService.registrarMovimiento(payload);
      if (res?.status) {
        showToast("Movimiento registrado correctamente.", "success");
        const created = res.data;
        if (onSaved) await onSaved(created);
        onClose();

        if (printAfter && created) {
          navigate("/cartera/empleados/comprobante", {
            state: {
              movimiento: created,
              empleadoNombre: empleado.nombre || empleado.name,
              autoPrint: true,
              isReprint: false,
            },
          });
        }
      } else {
        showToast(res?.message || "No se pudo registrar el movimiento.", "error");
      }
    } catch {
      showToast("Error de conexión al registrar el movimiento.", "error");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !empleado) return null;

  const saldoActual = Number(empleado.saldo_actual ?? 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 bg-zinc-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/15 rounded-xl">
              <BadgeDollarSign size={20} />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-tight">
                Pago / Ajuste de Empleado
              </h3>
              <p className="text-[10px] font-bold text-zinc-300 uppercase">
                {empleado.nombre || empleado.name} · Saldo:{" "}
                {formatCurrency(saldoActual)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/15 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={(e) => handleSubmit(e, false)} className="p-5 space-y-4">
          {/* Tipo de movimiento */}
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">
              Tipo de movimiento
            </label>
            <select
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
              className="w-full px-3 py-2.5 text-xs font-bold border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900"
            >
              <option value="abono_caja">
                Abono a Caja (ingresa dinero a caja y resta deuda)
              </option>
              <option value="descuento_nomina">
                Descuento por Nómina (resta deuda, no mueve caja)
              </option>
              <option value="ajuste_favor">
                Ajuste Administrativo a Favor (condona / resta deuda)
              </option>
              <option value="ajuste_cargo">
                Ajuste Administrativo Cargo (suma deuda)
              </option>
            </select>
          </div>

          {/* Caja (solo si es abono_caja) */}
          {tipo === "abono_caja" && (
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">
                  Caja abierta donde ingresa el dinero
                </label>
                <div className="relative">
                  <Wallet
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <select
                    value={cajaId}
                    onChange={(e) => handleCajaChange(e.target.value)}
                    required
                    disabled={loadingCajas}
                    className="w-full pl-9 pr-3 py-2.5 text-xs font-bold border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900"
                  >
                    <option value="">
                      {loadingCajas
                        ? "Cargando cajas..."
                        : cajas.length === 0
                        ? "No hay cajas abiertas"
                        : "Seleccione una caja..."}
                    </option>
                    {cajas.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre} (
                        {c.tipo_caja === "efectivo" ? "Efectivo" : "Digital"})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedCaja && selectedCaja.tipo_caja !== "efectivo" && (
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">
                    Medio de pago digital
                  </label>
                  <select
                    value={medioPago}
                    onChange={(e) => setMedioPago(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="transferencia">Transferencia</option>
                    <option value="qr">QR</option>
                    <option value="consignacion">Consignación</option>
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Monto */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                Valor (COP)
              </label>
              {saldoActual > 0 && tipo !== "ajuste_cargo" && (
                <button
                  type="button"
                  onClick={() => {
                    const rounded = String(Math.round(saldoActual));
                    setValor(rounded);
                    setValorDisplay(
                      new Intl.NumberFormat("es-CO").format(Number(rounded))
                    );
                  }}
                  className="text-[10px] font-black text-emerald-700 hover:underline uppercase"
                >
                  Saldar total ({formatCurrency(saldoActual)})
                </button>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-black text-zinc-700">
                $
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={valorDisplay}
                onChange={handleValorChange}
                placeholder="50.000"
                required
                className="w-full pl-8 pr-4 py-3 text-base font-black text-slate-900 border-2 border-slate-200 rounded-2xl focus:outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          {/* Observación */}
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">
              Observación{" "}
              {tipo === "ajuste_favor" || tipo === "ajuste_cargo"
                ? "(Obligatoria)"
                : "(Opcional)"}
            </label>
            <div className="relative">
              <MessageSquare
                size={14}
                className="absolute left-3 top-3 text-slate-400"
              />
              <textarea
                rows={2}
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                required={tipo === "ajuste_favor" || tipo === "ajuste_cargo"}
                placeholder={
                  tipo === "descuento_nomina"
                    ? "Ej. Descuento quincena 1-15 Dic..."
                    : "Ej. Abono en efectivo a faltantes..."
                }
                className="w-full pl-9 pr-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900 resize-none"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="sm:flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-slate-600 text-xs font-black uppercase hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || (tipo === "abono_caja" && cajas.length === 0)}
              className="sm:flex-[1.3] py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-black uppercase flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <CheckCircle size={15} />
              )}
              Guardar
            </button>
            <button
              type="button"
              disabled={loading || (tipo === "abono_caja" && cajas.length === 0)}
              onClick={(e) => handleSubmit(e, true)}
              className="sm:flex-[1.3] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Printer size={14} /> Guardar + POS
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
