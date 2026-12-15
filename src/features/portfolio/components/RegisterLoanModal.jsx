import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  X,
  HandCoins,
  User,
  Wallet,
  MessageSquare,
  Loader2,
  CheckCircle,
  Search,
  Printer,
} from "lucide-react";
import { portfolioService } from "../services/portfolioService";
import { clientService } from "../../clients/services/clientService";
import { cashService } from "../../cash/services/cashService";
import { useToast } from "../../../context/ToastContext";

const formatCurrency = (val) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(val) || 0);

/**
 * Modal reutilizable para registrar préstamos a clientes:
 * - mode="shift": descuenta del recaudo físico del turno abierto del usuario.
 * - mode="cash": descuenta directamente de una caja abierta (efectivo o digital).
 */
export const RegisterLoanModal = ({
  isOpen,
  onClose,
  onSaved,
  mode = "shift", // "shift" | "cash"
  preselectedClient = null,
  estacionNombre = "ESTACIÓN DE SERVICIO",
}) => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(false);
  const [loadingClients, setLoadingClients] = useState(false);
  const [loadingCajas, setLoadingCajas] = useState(false);

  const [clients, setClients] = useState([]);
  const [clientSearch, setClientSearch] = useState("");
  const [cajas, setCajas] = useState([]);

  const [clienteId, setClienteId] = useState("");
  const [valor, setValor] = useState("");
  const [valorDisplay, setValorDisplay] = useState("");
  const [cajaId, setCajaId] = useState("");
  const [medioPago, setMedioPago] = useState("efectivo");
  const [observacion, setObservacion] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    setValor("");
    setValorDisplay("");
    setObservacion("");
    setClientSearch("");
    setClienteId(preselectedClient?.id ? String(preselectedClient.id) : "");

    if (!preselectedClient) {
      loadCreditClients();
    }
    if (mode === "cash") {
      loadOpenCajas();
    }
  }, [isOpen, mode, preselectedClient]);

  const loadCreditClients = async () => {
    setLoadingClients(true);
    try {
      const res = await clientService.getClients({
        is_active: 1,
        maneja_credito: 1,
        all: true,
      });
      const raw = res?.data?.items || res?.data || [];
      const list = Array.isArray(raw) ? raw : [];
      setClients(list.filter((c) => Boolean(c.maneja_credito)));
    } catch {
      showToast("Error al cargar clientes con crédito habilitado.", "error");
    } finally {
      setLoadingClients(false);
    }
  };

  const loadOpenCajas = async () => {
    setLoadingCajas(true);
    try {
      const res = await cashService.getCurrentCash();
      if (res?.status && Array.isArray(res.data)) {
        const abiertas = res.data.filter((c) => c.estado === "abierta");
        setCajas(abiertas);
        if (abiertas.length > 0) {
          const first = abiertas[0];
          setCajaId(String(first.id));
          setMedioPago(first.tipo_caja === "efectivo" ? "efectivo" : "transferencia");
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

  const filteredClients = useMemo(() => {
    if (!clientSearch.trim()) return clients;
    const q = clientSearch.toLowerCase();
    return clients.filter((c) => {
      const fullName = `${c.nombre || ""} ${c.apellidos || ""}`.toLowerCase();
      const doc = String(c.documento || "").toLowerCase();
      return fullName.includes(q) || doc.includes(q);
    });
  }, [clients, clientSearch]);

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

  const handleSubmit = async (e, printAfter = true) => {
    e.preventDefault();

    const targetClientId = preselectedClient?.id || clienteId;
    if (!targetClientId) {
      showToast("Selecciona un cliente con crédito habilitado.", "error");
      return;
    }

    const numericValue = Number(valor);
    if (!numericValue || numericValue <= 0) {
      showToast("Ingresa un monto válido mayor a cero.", "error");
      return;
    }

    if (mode === "cash" && !cajaId) {
      showToast("Selecciona una caja abierta.", "error");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        cliente_id: Number(targetClientId),
        valor: numericValue,
        observacion: observacion.trim() || null,
        desde_caja: mode === "cash",
      };

      if (mode === "cash") {
        payload.caja_id = Number(cajaId);
        payload.medio_pago =
          selectedCaja?.tipo_caja === "efectivo" ? "efectivo" : medioPago;
      }

      const res = await portfolioService.registerLoan(payload);
      if (res?.status) {
        showToast("Préstamo registrado correctamente en cartera.", "success");
        const createdLoan = res.data;
        if (onSaved) await onSaved(createdLoan);
        onClose();

        if (printAfter && createdLoan) {
          navigate("/cartera/prestamo-comprobante", {
            state: {
              loan: createdLoan,
              estacionNombre,
              autoPrint: true,
              isReprint: false,
            },
          });
        }
      } else {
        showToast(res?.message || "No se pudo registrar el préstamo.", "error");
      }
    } catch {
      showToast("Error de conexión al registrar el préstamo.", "error");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/20 rounded-xl">
              <HandCoins size={20} />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-tight">
                Registrar Préstamo a Cliente
              </h3>
              <p className="text-[10px] font-bold text-amber-50 uppercase tracking-wider">
                {mode === "cash"
                  ? "Descuento directo desde caja abierta"
                  : "Descuento del recaudo físico del turno"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/20 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={(e) => handleSubmit(e, true)} className="p-5 space-y-4">
          {/* Cliente */}
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">
              Cliente (con crédito habilitado)
            </label>
            {preselectedClient ? (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <User size={15} className="text-amber-600 shrink-0" />
                  <div className="truncate">
                    <p className="text-xs font-black text-slate-800 uppercase truncate">
                      {preselectedClient.nombre} {preselectedClient.apellidos || ""}
                    </p>
                    <p className="text-[10px] font-bold text-slate-500">
                      {preselectedClient.documento} • Deuda actual:{" "}
                      {formatCurrency(preselectedClient.saldo_credito)}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                    placeholder="Buscar cliente por nombre o documento..."
                    className="w-full pl-9 pr-3 py-2 text-xs font-bold border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>
                <select
                  value={clienteId}
                  onChange={(e) => setClienteId(e.target.value)}
                  required
                  disabled={loadingClients}
                  className="w-full px-3 py-2.5 text-xs font-bold border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  <option value="">
                    {loadingClients
                      ? "Cargando clientes con crédito..."
                      : "Seleccione un cliente..."}
                  </option>
                  {filteredClients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} {c.apellidos || ""} ({c.documento}) — Deuda:{" "}
                      {formatCurrency(c.saldo_credito)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Selector de Caja (solo modo caja) */}
          {mode === "cash" && (
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">
                  Caja de origen (abierta)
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
                    className="w-full pl-9 pr-3 py-2.5 text-xs font-bold border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                  >
                    <option value="">
                      {loadingCajas
                        ? "Cargando cajas abiertas..."
                        : cajas.length === 0
                        ? "No hay cajas abiertas"
                        : "Seleccione una caja..."}
                    </option>
                    {cajas.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre} ({c.tipo_caja === "efectivo" ? "Efectivo" : "Digital"})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedCaja && selectedCaja.tipo_caja !== "efectivo" && (
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">
                    Medio de entrega digital
                  </label>
                  <select
                    value={medioPago}
                    onChange={(e) => setMedioPago(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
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
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">
              Monto del préstamo (COP)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-black text-amber-600">
                $
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={valorDisplay}
                onChange={handleValorChange}
                placeholder="100.000"
                required
                className="w-full pl-8 pr-4 py-3 text-base font-black text-slate-900 border-2 border-slate-200 rounded-2xl focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Observación */}
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">
              Observación / Motivo (Opcional)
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
                placeholder="Ej. Préstamo autorizado en efectivo..."
                className="w-full pl-9 pr-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
              />
            </div>
          </div>

          {/* Acciones */}
          <div className="pt-2 flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="sm:flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-slate-600 text-xs font-black uppercase hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || (mode === "cash" && cajas.length === 0)}
              className="sm:flex-[1.6] py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black uppercase shadow-md shadow-amber-500/20 flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              {loading ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Printer size={15} />
              )}
              Guardar e Imprimir POS
            </button>
          </div>
          <button
            type="button"
            disabled={loading || (mode === "cash" && cajas.length === 0)}
            onClick={(e) => handleSubmit(e, false)}
            className="w-full py-2 text-[10px] font-black uppercase tracking-wider text-slate-500 hover:text-slate-800 flex items-center justify-center gap-1.5"
          >
            <CheckCircle size={12} /> Solo guardar sin imprimir
          </button>
        </form>
      </div>
    </div>
  );
};
