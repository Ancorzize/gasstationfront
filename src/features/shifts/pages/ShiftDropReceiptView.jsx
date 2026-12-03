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

export const ShiftDropReceiptView = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state || {};
  const drop = state.drop || null;
  const shiftId = state.shiftId || drop?.turno_islero_id || null;
  const estacionNombre = state.estacionNombre || "ESTACIÓN DE SERVICIO";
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

  const registradoPor =
    drop?.usuario?.name ||
    drop?.user?.name ||
    state.usuarioNombre ||
    localUser?.name ||
    "Islero";

  const fechaObj = useMemo(() => {
    const raw = drop?.fecha_descargue || drop?.created_at;
    return raw ? new Date(raw) : new Date();
  }, [drop]);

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

  const handlePrint = useCallback(async () => {
    try {
      const jobName = `Descargue_${drop?.id || "Turno"}_${shiftId || ""}`;
      await printService.printInvoice(jobName);
    } catch (error) {
      console.error("Error al imprimir comprobante de descargue:", error);
      alert(error?.message || "No se pudo iniciar la impresión en el dispositivo.");
    }
  }, [drop, shiftId]);

  useEffect(() => {
    if (autoPrint && drop && !hasAutoPrintedRef.current) {
      hasAutoPrintedRef.current = true;
      const timer = setTimeout(() => {
        handlePrint();
      }, 450);
      return () => clearTimeout(timer);
    }
  }, [autoPrint, drop, handlePrint]);

  if (!drop) {
    return (
      <div className="min-h-screen bg-slate-100 py-10 px-4 flex flex-col items-center justify-start">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full text-center space-y-4 shadow-sm">
          <AlertCircle className="mx-auto text-amber-500" size={32} />
          <p className="text-xs font-bold text-slate-700">
            No se encontraron datos del descargue para imprimir.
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
            COMPROBANTE DE DESCARGUE
          </p>
          {isReprint && (
            <p className="text-[9px] font-black uppercase tracking-wider text-black">
              *** COPIA / REIMPRESIÓN ***
            </p>
          )}
        </div>

        {/* Datos del descargue */}
        <div className="py-2 border-b-2 border-dashed border-black space-y-1 text-[10px] font-bold">
          {drop.id && (
            <div className="flex justify-between gap-2">
              <span>DESCARGUE N°:</span>
              <span className="font-black">#{drop.id}</span>
            </div>
          )}
          {shiftId && (
            <div className="flex justify-between gap-2">
              <span>TURNO N°:</span>
              <span className="font-black">#{shiftId}</span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span>FECHA:</span>
            <span>{fechaTexto}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>HORA:</span>
            <span>{horaTexto}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>REGISTRADO POR:</span>
            <span className="text-right uppercase">{registradoPor}</span>
          </div>
        </div>

        {/* Monto entregado */}
        <div className="py-2.5 border-b-2 border-dashed border-black text-center space-y-0.5">
          <p className="text-[9px] font-black uppercase">MONTO ENTREGADO (EFECTIVO)</p>
          <p className="text-base font-black text-black tracking-tight">
            {formatCurrency(drop.monto)}
          </p>
        </div>

        {/* Observación */}
        <div className="py-2 border-b-2 border-dashed border-black space-y-0.5 text-[9.5px]">
          <p className="font-black uppercase">OBSERVACIÓN:</p>
          <p className="font-bold break-words">
            {drop.observacion && String(drop.observacion).trim() !== ""
              ? drop.observacion
              : "Sin observación"}
          </p>
        </div>

        {/* Espacios de firma */}
        <div className="pt-4 pb-2 space-y-5 text-[9.5px] font-black">
          <div>
            <p className="mb-4">ENTREGA ({registradoPor.toUpperCase()}):</p>
            <div className="border-b border-black w-full" />
            <p className="text-[8px] font-bold mt-0.5">Firma</p>
          </div>

          <div>
            <p className="mb-4">RECIBE (NOMBRE Y FIRMA):</p>
            <div className="border-b border-black w-full mb-3" />
            <div className="border-b border-black w-full" />
            <p className="text-[8px] font-bold mt-0.5">Nombre / Cédula / Firma</p>
          </div>
        </div>
      </div>

      {/* Estilos estrictos para impresión térmica continua 58mm */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
        @media print {
          html, body, #root {
            height: auto !important;
            overflow: visible !important;
            background: #fff !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .invoice-container {
            position: static !important;
            width: 58mm !important;
            max-width: 58mm !important;
            height: auto !important;
            overflow: visible !important;
            margin: 0 !important;
            padding: 1mm 2mm !important;
            box-sizing: border-box !important;
            box-shadow: none !important;
            font-weight: 900 !important;
            color: #000 !important;
          }
          @page {
            size: 58mm auto;
            margin: 0;
          }
        }
      `,
        }}
      />
    </div>
  );
};
