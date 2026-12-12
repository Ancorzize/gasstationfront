import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft, Printer, Loader2, AlertCircle } from "lucide-react";
import { shiftService } from "../services/shiftService";
import { printService } from "../../../shared/services/printService";

const ALL_SECTIONS = {
  combustible: true,
  lubricantes: true,
  creditos: true,
  abonos: true,
  totales: true,
};

const formatMoney = (val) =>
  `$${Math.round(Number(val) || 0).toLocaleString("es-CO")}`;

const formatQty = (val) => {
  const num = Number(val || 0);
  if (Number.isInteger(num)) return String(num);
  return num.toLocaleString("es-CO", { maximumFractionDigits: 2 });
};

const formatDateTime = (dateStr) => {
  if (!dateStr) return "---";
  return new Date(dateStr).toLocaleString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getClienteNombre = (cliente) => {
  if (!cliente) return "Cliente";
  const full = `${cliente.nombre || ""} ${cliente.apellidos || ""}`.trim();
  return full || cliente.razon_social || cliente.documento || "Cliente";
};

export const ShiftSummaryTicketView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [sections, setSections] = useState(() => {
    const initial = location.state?.sections;
    if (initial && typeof initial === "object") {
      return {
        combustible: Boolean(initial.combustible),
        lubricantes: Boolean(initial.lubricantes),
        creditos: Boolean(initial.creditos),
        abonos: Boolean(initial.abonos),
        totales: Boolean(initial.totales),
      };
    }
    return { ...ALL_SECTIONS };
  });

  const toggleSection = (key) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const applyPreset = (preset) => {
    setSections(preset);
  };

  const hasAnySection = Object.values(sections).some(Boolean);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [turno, setTurno] = useState(null);
  const [lubricantesOps, setLubricantesOps] = useState([]);
  const [combustibleOps, setCombustibleOps] = useState([]);
  const [creditosOps, setCreditosOps] = useState([]);
  const [abonosOps, setAbonosOps] = useState([]);
  const [descarguesData, setDescarguesData] = useState({
    descargues: [],
    total_descargues: 0,
  });

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [resTurno, resLub, resComb, resCred, resAbonos, resDrops] =
          await Promise.allSettled([
            shiftService.getShiftDetail(id),
            shiftService.getShiftOperationsByType(id, "lubricantes"),
            shiftService.getShiftOperationsByType(id, "combustible"),
            shiftService.getShiftOperationsByType(id, "creditos"),
            shiftService.getShiftOperationsByType(id, "abonos"),
            shiftService.getShiftDrops(id),
          ]);

        if (!active) return;

        if (resTurno.status === "fulfilled" && resTurno.value?.status && resTurno.value?.data) {
          setTurno(resTurno.value.data);
        } else {
          setError(resTurno.value?.message || "No se pudo cargar el detalle del turno.");
        }

        if (resLub.status === "fulfilled" && resLub.value?.status) {
          setLubricantesOps(resLub.value.data?.items || []);
        }
        if (resComb.status === "fulfilled" && resComb.value?.status) {
          setCombustibleOps(resComb.value.data?.items || []);
        }
        if (resCred.status === "fulfilled" && resCred.value?.status) {
          setCreditosOps(resCred.value.data?.items || []);
        }
        if (resAbonos.status === "fulfilled" && resAbonos.value?.status) {
          setAbonosOps(resAbonos.value.data?.items || []);
        }
        if (resDrops.status === "fulfilled" && resDrops.value?.status) {
          setDescarguesData({
            descargues: resDrops.value.data?.descargues || [],
            total_descargues: Number(resDrops.value.data?.total_descargues || 0),
          });
        }
      } catch {
        if (active) setError("Error de conexión al cargar el resumen del turno.");
      } finally {
        if (active) setLoading(false);
      }
    };

    if (id) loadData();
    return () => {
      active = false;
    };
  }, [id]);

  // Agrupar productos/lubricantes vendidos (solo ventas confirmadas)
  const productosVendidos = useMemo(() => {
    const map = new Map();
    lubricantesOps
      .filter((v) => (v.estado || "confirmada") === "confirmada")
      .forEach((venta) => {
        const detalles = venta.detalles || [];
        detalles.forEach((det) => {
          const prodId = det.producto_id || det.producto?.id || det.id;
          const nombre = det.producto?.nombre || `Producto #${prodId}`;
          const prev = map.get(prodId) || { id: prodId, nombre, cantidad: 0, total: 0 };
          prev.cantidad += Number(det.cantidad || 0);
          prev.total += Number(det.total || 0);
          map.set(prodId, prev);
        });
      });

    return Array.from(map.values()).sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es")
    );
  }, [lubricantesOps]);

  const totalLubricantesUnidades = useMemo(
    () => productosVendidos.reduce((acc, p) => acc + p.cantidad, 0),
    [productosVendidos]
  );

  const totalLubricantesMonto = useMemo(() => {
    const calc = productosVendidos.reduce((acc, p) => acc + p.total, 0);
    return calc > 0 ? calc : Number(turno?.total_ventas_lubricantes || 0);
  }, [productosVendidos, turno]);

  // Combustible vendido: prioridad a lecturas con galones/lectura final; si está abierto sin lectura final, usar ventas confirmadas
  const combustibleResumen = useMemo(() => {
    const lecturas = Array.isArray(turno?.lecturas) ? turno.lecturas : [];
    const tieneLecturasFinales = lecturas.some(
      (l) => l.lectura_final !== null && l.lectura_final !== undefined
    );

    if (lecturas.length > 0 && tieneLecturasFinales) {
      const lineas = lecturas.map((l) => ({
        key: `lec-${l.id || l.manguera_id}`,
        titulo: `${l.manguera?.nombre || "Manguera"} · ${l.manguera?.producto?.nombre || "Comb."}`,
        lecturaInicial: l.lectura_inicial,
        lecturaFinal: l.lectura_final,
        galones: Number(l.galones_vendidos || 0),
        total: Number(l.total_venta || 0),
      }));
      return {
        fuente: "lecturas",
        lineas,
        totalGalones: lineas.reduce((acc, x) => acc + x.galones, 0),
        totalMonto:
          lineas.reduce((acc, x) => acc + x.total, 0) ||
          Number(turno?.total_ventas_combustible || 0),
      };
    }

    // Fallback para turnos abiertos o sin lectura final: agrupar ventas confirmadas de combustible
    const map = new Map();
    combustibleOps
      .filter((v) => (v.estado || "confirmada") === "confirmada")
      .forEach((venta) => {
        (venta.detalles || []).forEach((det) => {
          const key = det.producto_id || det.producto?.id || "comb";
          const nombre = det.producto?.nombre || "Combustible";
          const prev = map.get(key) || {
            key: `comb-${key}`,
            titulo: nombre,
            lecturaInicial: null,
            lecturaFinal: null,
            galones: 0,
            total: 0,
          };
          prev.galones += Number(det.cantidad || 0);
          prev.total += Number(det.total || 0);
          map.set(key, prev);
        });
      });

    const lineas = Array.from(map.values());
    return {
      fuente: "ventas",
      lineas,
      totalGalones: lineas.reduce((acc, x) => acc + x.galones, 0),
      totalMonto:
        lineas.reduce((acc, x) => acc + x.total, 0) ||
        Number(turno?.total_ventas_combustible || 0),
    };
  }, [turno, combustibleOps]);

  const totalCreditosMonto = useMemo(() => {
    const calc = creditosOps.reduce(
      (acc, v) => acc + Number(v.saldo_pendiente ?? v.total ?? 0),
      0
    );
    return calc > 0 ? calc : Number(turno?.total_creditos || 0);
  }, [creditosOps, turno]);

  const totalAbonosMonto = useMemo(() => {
    const calc = abonosOps.reduce((acc, a) => acc + Number(a.valor ?? a.monto ?? 0), 0);
    return calc > 0 ? calc : Number(turno?.total_abonos || 0);
  }, [abonosOps, turno]);

  const handlePrint = useCallback(async () => {
    try {
      await printService.printInvoice(`Resumen_Turno_${id}`);
    } catch (err) {
      console.error("Error al imprimir resumen de turno:", err);
      alert(err?.message || "No se pudo iniciar la impresión en el dispositivo.");
    }
  }, [id]);

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-4 flex flex-col items-center justify-start text-left print:bg-white print:p-0 print:min-h-0 print:block">
      {/* Barra superior (oculta al imprimir) */}
      <div className="w-full max-w-xl space-y-3 mb-5 print:hidden">
        <div className="flex justify-between items-center gap-2">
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
            disabled={loading || Boolean(error) || !turno || !hasAnySection}
            className="inline-flex items-center gap-2 bg-zinc-900 text-white px-5 py-2 rounded-xl text-xs font-black uppercase shadow-md hover:bg-black transition-colors disabled:opacity-40"
          >
            <Printer size={15} /> Imprimir Selección
          </button>
        </div>

        {/* Selector de qué secciones incluir en el ticket */}
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
              ¿Qué deseas imprimir?
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset({ ...ALL_SECTIONS })}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-zinc-900 hover:text-white text-[10px] font-black uppercase text-slate-700 transition-colors"
              >
                Todo
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset({
                    combustible: true,
                    lubricantes: false,
                    creditos: false,
                    abonos: false,
                    totales: false,
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-600 hover:text-white text-[10px] font-black uppercase text-slate-700 transition-colors"
              >
                Solo Combustible
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset({
                    combustible: false,
                    lubricantes: true,
                    creditos: false,
                    abonos: false,
                    totales: false,
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-zinc-900 hover:text-white text-[10px] font-black uppercase text-slate-700 transition-colors"
              >
                Solo Lubricantes
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset({
                    combustible: false,
                    lubricantes: false,
                    creditos: true,
                    abonos: true,
                    totales: false,
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-600 hover:text-white text-[10px] font-black uppercase text-slate-700 transition-colors"
              >
                Solo Créditos/Abonos
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { key: "combustible", label: "Combustible" },
              { key: "lubricantes", label: "Lubricantes / Productos" },
              { key: "creditos", label: "Créditos" },
              { key: "abonos", label: "Abonos Cartera" },
              { key: "totales", label: "Descargues y Totales" },
            ].map((opt) => (
              <label
                key={opt.key}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer select-none transition-colors ${
                  sections[opt.key]
                    ? "bg-zinc-900 text-white border-zinc-900"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300"
                }`}
              >
                <input
                  type="checkbox"
                  checked={sections[opt.key]}
                  onChange={() => toggleSection(opt.key)}
                  className="sr-only"
                />
                <span>{sections[opt.key] ? "✓" : "+"}</span>
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 flex flex-col items-center gap-3 text-slate-500 shadow-sm">
          <Loader2 className="animate-spin text-zinc-900" size={30} />
          <p className="text-xs font-bold uppercase tracking-wider">
            Cargando resumen del turno #{id}...
          </p>
        </div>
      ) : error || !turno ? (
        <div className="bg-white rounded-2xl border border-red-200 p-6 max-w-md w-full text-center space-y-2 shadow-sm">
          <AlertCircle className="mx-auto text-red-500" size={28} />
          <p className="text-xs font-bold text-red-600">
            {error || "No se encontró el turno."}
          </p>
        </div>
      ) : (
        /* Ticket térmico 58mm compacto */
        <div className="invoice-container bg-white w-full max-w-[58mm] mx-auto p-1.5 text-black font-sans text-[9px] font-bold leading-tight shadow-md print:shadow-none print:w-full">
          {/* Cabecera */}
          <div className="text-center pb-1.5 border-b border-dashed border-black leading-tight">
            <h1 className="text-[10px] font-black uppercase">
              {turno.estacion?.nombre || "ESTACIÓN DE SERVICIO"}
            </h1>
            <p className="text-[9.5px] font-black uppercase">
              RESUMEN DE TURNO #{turno.id}
            </p>
            <p className="text-[8.5px] font-black uppercase">
              ESTADO: {String(turno.estado || "").replace("_", " ")}
            </p>
          </div>

          {/* Datos generales */}
          <div className="py-1 border-b border-dashed border-black text-[8.5px] space-y-0.5">
            <div className="flex justify-between gap-1">
              <span>ISLERO:</span>
              <span className="text-right uppercase truncate">
                {turno.usuario?.name || turno.user?.name || "Usuario"}
              </span>
            </div>
            <div className="flex justify-between gap-1">
              <span>APERTURA:</span>
              <span className="text-right">{formatDateTime(turno.fecha_apertura)}</span>
            </div>
            {turno.fecha_cierre && (
              <div className="flex justify-between gap-1">
                <span>CIERRE:</span>
                <span className="text-right">{formatDateTime(turno.fecha_cierre)}</span>
              </div>
            )}
          </div>

          {/* 1. Combustible vendido */}
          {sections.combustible && (combustibleResumen.lineas.length > 0 || combustibleResumen.totalMonto > 0) && (
            <div className="py-1 border-b border-dashed border-black">
              <p className="text-[8.5px] font-black uppercase pb-0.5 border-b border-black">
                COMBUSTIBLE VENDIDO
              </p>
              <div className="divide-y divide-dotted divide-black/30">
                {combustibleResumen.lineas.map((line) => (
                  <div key={line.key} className="py-0.5 text-[8.5px]">
                    <div className="flex justify-between gap-1">
                      <span className="truncate uppercase font-black flex-1">
                        {line.titulo}
                      </span>
                      <span className="shrink-0 font-black">
                        {formatMoney(line.total)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[8px]">
                      <span>
                        {line.lecturaInicial !== null && line.lecturaFinal !== null
                          ? `${Number(line.lecturaInicial).toLocaleString("es-CO")} -> ${Number(line.lecturaFinal).toLocaleString("es-CO")}`
                          : "Despachos"}
                      </span>
                      <span className="font-black">
                        {Number(line.galones).toFixed(3)} gal
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="pt-1 mt-0.5 border-t border-black/50 flex justify-between text-[8.5px] font-black">
                <span>TOT GAL: {combustibleResumen.totalGalones.toFixed(3)}</span>
                <span>{formatMoney(combustibleResumen.totalMonto)}</span>
              </div>
            </div>
          )}

          {/* 2. Productos / Lubricantes vendidos */}
          {sections.lubricantes && (
            <div className="py-1 border-b border-dashed border-black">
            <div className="flex justify-between text-[8px] font-black uppercase pb-0.5 border-b border-black">
              <span className="flex-1 pr-1">PRODUCTOS VENDIDOS</span>
              <span className="w-6 text-right">C</span>
              <span className="w-12 text-right">TOTAL</span>
            </div>

            {productosVendidos.length === 0 ? (
              <p className="py-1 text-center text-[8px]">
                Sin ventas de productos/lubricantes
              </p>
            ) : (
              <div>
                {productosVendidos.map((prod) => (
                  <div
                    key={prod.id}
                    className="py-[2px] flex items-start justify-between gap-1 border-b border-dotted border-black/30 last:border-b-0"
                  >
                    <span className="flex-1 min-w-0 break-words whitespace-normal text-[7.5px] leading-[1.15] uppercase">
                      {prod.nombre}
                    </span>
                    <span className="w-6 text-right shrink-0 text-[8px] leading-[1.15] font-black">
                      {formatQty(prod.cantidad)}
                    </span>
                    <span className="w-12 text-right shrink-0 text-[8px] leading-[1.15] font-black">
                      {formatMoney(prod.total)}
                    </span>
                  </div>
                ))}
                <div className="pt-1 mt-0.5 border-t border-black/50 flex justify-between text-[8.5px] font-black">
                  <span>TOT PROD ({formatQty(totalLubricantesUnidades)} und)</span>
                  <span>{formatMoney(totalLubricantesMonto)}</span>
                </div>
              </div>
            )}
            </div>
          )}

          {/* 3. Créditos y Abonos de Cartera */}
          {(sections.creditos || sections.abonos) && (
            <div className="py-1 border-b border-dashed border-black text-[8.5px] space-y-1">
              {sections.creditos && (
                <div>
                  <div className="flex justify-between font-black uppercase">
                    <span>CRÉDITOS ({creditosOps.length}):</span>
                    <span>{formatMoney(totalCreditosMonto)}</span>
                  </div>
                  {creditosOps.map((c) => (
                    <div
                      key={c.id}
                      className="flex justify-between gap-1 text-[8px] pl-1"
                    >
                      <span className="truncate uppercase flex-1">
                        · {getClienteNombre(c.cliente)}
                      </span>
                      <span className="shrink-0">
                        {formatMoney(c.saldo_pendiente ?? c.total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {sections.abonos && (
                <div className={sections.creditos ? "pt-0.5 border-t border-dotted border-black/40" : ""}>
                  <div className="flex justify-between font-black uppercase">
                    <span>ABONOS CRÉDITO ({abonosOps.length}):</span>
                    <span>{formatMoney(totalAbonosMonto)}</span>
                  </div>
                  {abonosOps.map((a) => (
                    <div
                      key={a.id}
                      className="flex justify-between gap-1 text-[8px] pl-1"
                    >
                      <span className="truncate uppercase flex-1">
                        · {getClienteNombre(a.cliente)}
                      </span>
                      <span className="shrink-0">
                        {formatMoney(a.valor ?? a.monto)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 4. Descargues y Totales del Turno */}
          {sections.totales && (
            <div className="py-1 border-b border-dashed border-black text-[8.5px] space-y-0.5">
            <div className="flex justify-between font-black">
              <span>DESCARGUES ({descarguesData.descargues.length}):</span>
              <span>{formatMoney(descarguesData.total_descargues)}</span>
            </div>

            {Number(turno.pagos_efectivo || 0) > 0 && (
              <div className="flex justify-between">
                <span>EFECTIVO REPORTADO:</span>
                <span>{formatMoney(turno.pagos_efectivo)}</span>
              </div>
            )}
            {Number(turno.pagos_qr || 0) > 0 && (
              <div className="flex justify-between">
                <span>QR:</span>
                <span>{formatMoney(turno.pagos_qr)}</span>
              </div>
            )}
            {Number(turno.pagos_datafono || 0) > 0 && (
              <div className="flex justify-between">
                <span>DATÁFONO:</span>
                <span>{formatMoney(turno.pagos_datafono)}</span>
              </div>
            )}
            {Number(turno.pagos_transferencia || 0) > 0 && (
              <div className="flex justify-between">
                <span>TRANSFERENCIA:</span>
                <span>{formatMoney(turno.pagos_transferencia)}</span>
              </div>
            )}
            {Number(turno.pagos_consignacion || 0) > 0 && (
              <div className="flex justify-between">
                <span>CONSIGNACIÓN:</span>
                <span>{formatMoney(turno.pagos_consignacion)}</span>
              </div>
            )}

            {Number(turno.total_prestamos || 0) > 0 && (
              <div className="flex justify-between">
                <span>(-) PRÉSTAMOS:</span>
                <span>-{formatMoney(turno.total_prestamos)}</span>
              </div>
            )}

            <div className="pt-1 mt-0.5 border-t border-black flex justify-between font-black">
              <span>ESPERADO SISTEMA:</span>
              <span>{formatMoney(turno.total_sistema ?? turno.total_recaudo_esperado ?? 0)}</span>
            </div>
            <div className="flex justify-between font-black">
              <span>TOTAL REPORTADO:</span>
              <span>{formatMoney(turno.total_reportado || 0)}</span>
            </div>
            <div className="flex justify-between font-black text-[9px]">
              <span>
                {Number(turno.balance_final || 0) >= 0 ? "BALANCE / SOBR:" : "BALANCE / FALT:"}
              </span>
              <span>{formatMoney(turno.balance_final || 0)}</span>
            </div>
            </div>
          )}

          {/* Firmas compactas */}
          <div className="pt-2.5 pb-1 space-y-3 text-[8.5px] font-black">
            <div className="flex items-end gap-1">
              <span className="shrink-0">ISLERO:</span>
              <div className="border-b border-black flex-1" />
            </div>
            <div className="flex items-end gap-1">
              <span className="shrink-0">ADMIN:</span>
              <div className="border-b border-black flex-1" />
            </div>
          </div>
        </div>
      )}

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
