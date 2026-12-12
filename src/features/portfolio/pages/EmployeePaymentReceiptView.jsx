import React, { useEffect, useRef, useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Printer, AlertCircle } from "lucide-react";
import { printService } from "../../../shared/services/printService";

const formatCurrency = (val) => {
  const num = Number(val) || 0;
  const prefix = num < 0 ? "-" : "";
  return (
    prefix +
    new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(Math.abs(num))
  );
};

export const EmployeePaymentReceiptView = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state || {};
  const movimiento = state.movimiento || null;
  const isReprint = Boolean(state.isReprint);
  const autoPrint = Boolean(state.autoPrint);
  const hasAutoPrintedRef = useRef(false);

  const empleadoNombre =
    movimiento?.empleado?.name || state.empleadoNombre || "Empleado";
  const registradoPor =
    movimiento?.registrado_por?.name ||
    movimiento?.registradoPor?.name ||
    state.registradoPor ||
    "Administrador";

  const fechaObj = useMemo(() => {
    const raw = movimiento?.fecha_movimiento || movimiento?.created_at;
    return raw ? new Date(raw) : new Date();
  }, [movimiento]);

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

  const tipoLabel = useMemo(() => {
    switch (movimiento?.tipo) {
      case "abono_caja":
        return "ABONO A FALTANTES (CAJA)";
      case "descuento_nomina":
        return "DESCUENTO POR NÓMINA";
      case "ajuste_favor":
        return "AJUSTE A FAVOR";
      case "ajuste_cargo":
        return "AJUSTE (CARGO)";
      default:
        return "SOPORTE CARTERA EMPLEADO";
    }
  }, [movimiento?.tipo]);

  const handlePrint = useCallback(async () => {
    try {
      const jobName = `CarteraEmpleado_${movimiento?.id || "Soporte"}`;
      await printService.printInvoice(jobName);
    } catch (error) {
      console.error("Error al imprimir comprobante:", error);
      alert(error?.message || "No se pudo iniciar la impresión en el dispositivo.");
    }
  }, [movimiento]);

  useEffect(() => {
    if (autoPrint && movimiento && !hasAutoPrintedRef.current) {
      hasAutoPrintedRef.current = true;
      const timer = setTimeout(() => {
        handlePrint();
      }, 450);
      return () => clearTimeout(timer);
    }
  }, [autoPrint, movimiento, handlePrint]);

  if (!movimiento) {
    return (
      <div className="min-h-screen bg-slate-100 py-10 px-4 flex flex-col items-center justify-start">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full text-center space-y-4 shadow-sm">
          <AlertCircle className="mx-auto text-amber-500" size={32} />
          <p className="text-xs font-bold text-slate-700">
            No se encontraron datos del comprobante para imprimir.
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

      <div className="invoice-container bg-white w-full max-w-[58mm] mx-auto p-2 text-black font-sans text-[10px] font-bold shadow-md print:shadow-none print:w-full">
        <div className="text-center pb-2 border-b-2 border-dashed border-black space-y-0.5">
          <h1 className="text-[11px] font-black uppercase leading-tight">
            CARTERA DE EMPLEADOS
          </h1>
          <p className="text-[9.5px] font-black uppercase">{tipoLabel}</p>
          {isReprint && (
            <p className="text-[8.5px] font-black uppercase tracking-wider">
              *** COPIA / REIMPRESIÓN ***
            </p>
          )}
        </div>

        <div className="py-2 border-b-2 border-dashed border-black space-y-1 text-[10px] font-bold">
          <div className="flex justify-between gap-2">
            <span>MOVIMIENTO N°:</span>
            <span className="font-black">#{movimiento.id}</span>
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
            <span>EMPLEADO:</span>
            <span className="text-right uppercase">{empleadoNombre}</span>
          </div>
          {(movimiento.caja?.nombre || movimiento.caja_nombre) && (
            <div className="flex justify-between gap-2">
              <span>CAJA:</span>
              <span className="text-right uppercase">
                {movimiento.caja?.nombre || movimiento.caja_nombre}
              </span>
            </div>
          )}
          {movimiento.medio_pago && (
            <div className="flex justify-between gap-2">
              <span>MEDIO PAGO:</span>
              <span className="text-right uppercase">{movimiento.medio_pago}</span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span>REGISTRADO POR:</span>
            <span className="text-right uppercase">{registradoPor}</span>
          </div>
        </div>

        <div className="py-2 border-b-2 border-dashed border-black text-center space-y-1">
          <p className="text-[9px] font-black uppercase">VALOR REGISTRADO</p>
          <p className="text-[15px] font-black tracking-tight">
            {formatCurrency(movimiento.valor)}
          </p>
          <div className="pt-1 text-[9px] space-y-0.5 text-left">
            <div className="flex justify-between">
              <span>SALDO ANTERIOR:</span>
              <span>{formatCurrency(movimiento.saldo_anterior)}</span>
            </div>
            <div className="flex justify-between font-black">
              <span>NUEVO SALDO:</span>
              <span>{formatCurrency(movimiento.saldo_nuevo)}</span>
            </div>
          </div>
        </div>

        {movimiento.observacion && (
          <div className="py-2 border-b-2 border-dashed border-black text-[9.5px]">
            <p className="font-black uppercase mb-0.5">OBSERVACIÓN:</p>
            <p className="font-bold whitespace-pre-wrap break-words leading-snug">
              {movimiento.observacion}
            </p>
          </div>
        )}

        <div className="pt-3 pb-1 space-y-5 text-[9.5px]">
          <div>
            <div className="border-b border-black pt-4 mb-1" />
            <p className="font-black uppercase text-center">FIRMA EMPLEADO</p>
            <p className="text-[8.5px] text-center uppercase mt-0.5">{empleadoNombre}</p>
          </div>
          <div>
            <div className="border-b border-black pt-4 mb-1" />
            <p className="font-black uppercase text-center">RECIBIDO / AUTORIZADO</p>
            <p className="text-[8.5px] text-center uppercase mt-0.5">{registradoPor}</p>
          </div>
        </div>

        <div className="pt-2 text-center text-[8px] font-bold">
          --- FIN DEL COMPROBANTE ---
        </div>
      </div>
    </div>
  );
};
