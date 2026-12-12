import React, { useEffect, useRef, useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Printer, AlertCircle } from "lucide-react";
import { printService } from "../../../shared/services/printService";

const formatCurrency = (val) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(val) || 0);

export const LoanReceiptView = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state || {};
  const loan = state.loan || null;
  const estacionNombre =
    state.estacionNombre ||
    loan?.turno_islero?.estacion?.nombre ||
    "ESTACIÓN DE SERVICIO";
  const isReprint = Boolean(state.isReprint);
  const autoPrint = Boolean(state.autoPrint);
  const hasAutoPrintedRef = useRef(false);

  const localUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  }, []);

  const entregadoPor =
    loan?.usuario?.name ||
    state.usuarioNombre ||
    localUser?.name ||
    "Usuario";

  const clienteNombre = useMemo(() => {
    if (!loan?.cliente) return state.clienteNombre || "Cliente";
    return `${loan.cliente.nombre || ""} ${loan.cliente.apellidos || ""}`.trim();
  }, [loan, state.clienteNombre]);

  const clienteDocumento = loan?.cliente?.documento || state.clienteDocumento || "";

  const fechaObj = useMemo(() => {
    const raw = loan?.fecha_prestamo || loan?.created_at;
    return raw ? new Date(raw) : new Date();
  }, [loan]);

  const fechaTexto = fechaObj.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  const horaTexto = fechaObj.toLocaleTimeString("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const origenTexto = useMemo(() => {
    if (loan?.turno_islero_id) {
      return `Efectivo (Turno #${loan.turno_islero_id})`;
    }
    if (loan?.caja?.nombre) {
      return `Caja: ${loan.caja.nombre} (${(loan.medio_pago || "efectivo").toUpperCase()})`;
    }
    return (loan?.medio_pago || "efectivo").toUpperCase();
  }, [loan]);

  const handlePrint = useCallback(async () => {
    try {
      const jobName = `Prestamo_${loan?.numero || loan?.id || "Cliente"}`;
      await printService.printInvoice(jobName);
    } catch (error) {
      console.error("Error al imprimir comprobante de préstamo:", error);
      alert(error?.message || "No se pudo iniciar la impresión en el dispositivo.");
    }
  }, [loan]);

  useEffect(() => {
    if (autoPrint && loan && !hasAutoPrintedRef.current) {
      hasAutoPrintedRef.current = true;
      const timer = setTimeout(() => {
        handlePrint();
      }, 450);
      return () => clearTimeout(timer);
    }
  }, [autoPrint, loan, handlePrint]);

  if (!loan) {
    return (
      <div className="min-h-screen bg-slate-100 py-10 px-4 flex flex-col items-center justify-start">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full text-center space-y-4 shadow-sm">
          <AlertCircle className="mx-auto text-amber-500" size={32} />
          <p className="text-xs font-bold text-slate-700">
            No se encontraron datos del préstamo para imprimir.
          </p>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 bg-zinc-900 text-white px-4 py-2 rounded-xl text-xs font-bold uppercase"
          >
            <ArrowLeft size={14} /> Volver
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-4 flex flex-col items-center justify-start text-left print:bg-white print:p-0 print:min-h-0 print:block">
      {/* Barra superior (oculta al imprimir) */}
      <div className="w-full max-w-xl flex justify-between items-center mb-6 print:hidden">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 bg-white border border-slate-300 text-slate-700 px-4 py-2 rounded-xl text-xs font-bold uppercase shadow-sm hover:bg-slate-50 transition-colors"
        >
          <ArrowLeft size={15} /> Volver
        </button>

        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-2 bg-zinc-900 text-white px-5 py-2 rounded-xl text-xs font-black uppercase shadow-md hover:bg-black transition-colors"
        >
          <Printer size={15} /> Imprimir Comprobante
        </button>
      </div>

      {/* Comprobante térmico 58mm */}
      <div className="invoice-container bg-white w-full max-w-[58mm] mx-auto p-2 text-black font-sans text-[10px] font-bold shadow-md print:shadow-none print:w-full">
        {/* Cabecera */}
        <div className="text-center pb-2 border-b-2 border-dashed border-black space-y-0.5">
          <h1 className="text-[11px] font-black uppercase text-black leading-tight">
            {estacionNombre}
          </h1>
          <p className="text-[10px] font-black uppercase text-black">
            COMPROBANTE DE PRÉSTAMO
          </p>
          {loan.estado === "anulado" && (
            <p className="text-[9px] font-black uppercase tracking-wider text-black">
              *** ANULADO ***
            </p>
          )}
          {isReprint && loan.estado !== "anulado" && (
            <p className="text-[9px] font-black uppercase tracking-wider text-black">
              *** COPIA / REIMPRESIÓN ***
            </p>
          )}
        </div>

        {/* Datos del préstamo */}
        <div className="py-2 border-b-2 border-dashed border-black space-y-1 text-[10px] font-bold">
          <div className="flex justify-between gap-2">
            <span>PRÉSTAMO N°:</span>
            <span className="font-black">{loan.numero || `#${loan.id}`}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>FECHA:</span>
            <span>{fechaTexto}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>HORA:</span>
            <span>{horaTexto}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>CLIENTE:</span>
            <span className="text-right uppercase">{clienteNombre}</span>
          </div>
          {clienteDocumento && (
            <div className="flex justify-between gap-2">
              <span>DOC / NIT:</span>
              <span className="text-right">{clienteDocumento}</span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span>ORIGEN:</span>
            <span className="text-right">{origenTexto}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>ENTREGADO POR:</span>
            <span className="text-right uppercase">{entregadoPor}</span>
          </div>
        </div>

        {/* Monto destacado */}
        <div className="py-2 border-b-2 border-dashed border-black text-center">
          <p className="text-[9px] font-black uppercase">VALOR DEL PRÉSTAMO</p>
          <p className="text-[15px] font-black tracking-tight mt-0.5">
            {formatCurrency(loan.valor_original)}
          </p>
          <p className="text-[8.5px] font-bold mt-0.5">
            Cargado a cartera del cliente
          </p>
        </div>

        {/* Observación */}
        {loan.observacion && (
          <div className="py-2 border-b-2 border-dashed border-black text-[9.5px]">
            <p className="font-black uppercase mb-0.5">OBSERVACIÓN:</p>
            <p className="font-bold whitespace-pre-wrap break-words leading-snug">
              {loan.observacion}
            </p>
          </div>
        )}

        {/* Declaración y Firmas */}
        <div className="pt-3 pb-1 space-y-5 text-[9.5px]">
          <p className="text-[8.5px] font-bold leading-tight text-center">
            Declaro recibir a satisfacción el valor arriba indicado, el cual se
            carga a mi cuenta de cartera.
          </p>
          <div>
            <div className="border-b border-black pt-4 mb-1" />
            <p className="font-black uppercase text-center">
              RECIBÍ CONFORME (CLIENTE)
            </p>
            <p className="text-[8.5px] text-center uppercase mt-0.5">
              {clienteNombre} {clienteDocumento ? `• ${clienteDocumento}` : ""}
            </p>
          </div>
          <div>
            <div className="border-b border-black pt-4 mb-1" />
            <p className="font-black uppercase text-center">ENTREGADO POR</p>
            <p className="text-[8.5px] text-center uppercase mt-0.5">
              {entregadoPor}
            </p>
          </div>
        </div>

        <div className="pt-2 text-center text-[8px] font-bold">
          --- FIN DEL COMPROBANTE ---
        </div>
      </div>
    </div>
  );
};
