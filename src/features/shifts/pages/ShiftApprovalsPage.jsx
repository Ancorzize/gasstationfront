import React, { useState, useEffect, useMemo } from "react";
import {
  Search,
  ShieldCheck,
  CheckCircle,
  Eye,
  MapPin,
  ArrowLeft,
  Loader2,
  Droplets,
  Banknote,
  Users,
  Save,
  FileText,
  CreditCard,
  RotateCcw,
  Calculator,
  Pencil,
  Check,
  X,
} from "lucide-react";
import { shiftService } from "../services/shiftService";
import { useToast } from "../../../context/ToastContext";
import { ShiftOperationsSection } from "../components/ShiftOperationsSection";
import { ShiftDropsSummaryCard } from "../components/ShiftDropsSummaryCard";
import { usePermissions } from "../../../hooks/usePermissions";

// Formato colombiano a 3 decimales para Mangueras y Lecturas (ej: 12.345,334)
const formatLectura = (value) => {
  if (value === "" || value === null || value === undefined) return "";
  const num = Number(value);
  if (isNaN(num)) return "";

  const parts = num.toFixed(3).split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${parts[0]},${parts[1]}`;
};

// Conversión segura de texto colombiano / numpad a número flotante estándar
const parseLectura = (str, lecturaInicial = 0) => {
  if (str === "" || str === null || str === undefined) return "";
  const clean = String(str)
    .replace(/[^\d,.-]/g, "")
    .trim();
  if (clean === "") return "";

  const hasComma = clean.includes(",");
  const dotCount = (clean.match(/\./g) || []).length;

  // Caso 1: Tiene coma decimal (Formato estándar colombiano: 12.346,334 o 12346,334)
  if (hasComma) {
    const parts = clean.split(",");
    const integerPart = parts[0].replace(/\./g, "");
    const decimalPart = parts.slice(1).join("").replace(/[^\d]/g, "");
    const num = parseFloat(`${integerPart}.${decimalPart}`);
    return isNaN(num) ? "" : num;
  }

  // Caso 2: No tiene coma, pero tiene múltiples puntos (ej: 1.234.567) -> Puntos de miles
  if (dotCount > 1) {
    const num = parseFloat(clean.replace(/\./g, ""));
    return isNaN(num) ? "" : num;
  }

  // Caso 3: No tiene coma y tiene exactamente 1 punto
  if (dotCount === 1) {
    const [before, after] = clean.split(".");

    // Si después del punto NO hay 3 dígitos (ej: 12.5, 12346.45)
    // o antes del punto hay más de 3 dígitos (ej: 12346.334),
    // se distingue inequívocamente como punto decimal del teclado numérico.
    if (after.length !== 3 || before.length > 3) {
      const num = parseFloat(clean);
      return isNaN(num) ? "" : num;
    }

    // Ambigüedad de 1-3 dígitos antes y 3 dígitos después (ej: 12.346)
    // Si la lectura inicial es >= 100, 12.346 como decimal sería 12 galones (< inicial),
    // mientras que como miles representa 12346 galones (>= inicial).
    const asThousands = parseFloat(clean.replace(/\./g, ""));
    const asDecimal = parseFloat(clean);
    const inicial = Number(lecturaInicial) || 0;

    if (inicial >= 100 && asDecimal < inicial && asThousands >= inicial) {
      return asThousands;
    }

    return asDecimal;
  }

  // Caso 4: Solo dígitos (ej: 12346) -> Entero directo
  const num = parseFloat(clean);
  return isNaN(num) ? "" : num;
};

// Funciones auxiliares de formateo en pesos colombianos (mantiene 2 decimales)
const formatPesos = (value) => {
  if (value === "" || value === null || value === undefined) return "";
  const num = Number(value);
  if (isNaN(num)) return "";

  const parts = num.toFixed(2).split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${parts[0]},${parts[1]}`;
};

const parsePesos = (str) => {
  if (!str) return "";
  const clean = str
    .toString()
    .replace(/[^\d,.-]/g, "")
    .replace(/\./g, "")
    .replace(",", ".");
  const num = parseFloat(clean);
  return isNaN(num) ? "" : num;
};

export const ShiftApprovalsPage = () => {
  const { showToast } = useToast();
  const { hasPermission } = usePermissions();
  const [loading, setLoading] = useState(false);
  const [pendientes, setPendientes] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");

  const [selectedTurno, setSelectedTurno] = useState(null);
  const [revisionData, setRevisionData] = useState(null);
  const [loadingRevision, setLoadingRevision] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Estados locales editables
  const [editLecturas, setEditLecturas] = useState([]);
  const [editDestinosRecaudo, setEditDestinosRecaudo] = useState([]);
  const [otrosMovimientos, setOtrosMovimientos] = useState(0);
  const [otrosMovimientosInput, setOtrosMovimientosInput] = useState("");
  const [otrosDetalle, setOtrosDetalle] = useState("");
  const [observacionCierre, setObservacionCierre] = useState("");

  const fetchPendientes = async () => {
    setLoading(true);
    try {
      const response = await shiftService.getPendingsClose();
      if (response && response.status) {
        setPendientes(response.data?.items || []);
      } else {
        showToast(
          response?.message || "Error al cargar los turnos pendientes",
          "error",
        );
      }
    } catch (error) {
      showToast(
        "Error de conexión al cargar los turnos pendientes de aprobación",
        "error",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPendientes();
  }, []);

  const handleSelectTurno = async (turno) => {
    setSelectedTurno(turno);
    setLoadingRevision(true);
    try {
      const response = await shiftService.getPendingsCloseRevision(turno.id);
      if (response && response.status) {
        const data = response.data;
        setRevisionData(data);

        setEditLecturas(
          (data.turno?.lecturas || []).map((l) => {
            const valFinal =
              l.lectura_final !== null ? parseFloat(l.lectura_final) : "";
            const valInicial = parseFloat(l.lectura_inicial || 0);
            return {
              manguera_id: l.manguera_id,
              lectura_final: valFinal,
              lecturaFinalInput: valFinal !== "" ? formatLectura(valFinal) : "",
              lectura_inicial: valInicial,
              lecturaInicialOriginal: valInicial,
              lecturaInicialInput: formatLectura(valInicial),
              editingInicial: false,
              precio_galon: parseFloat(l.precio_galon || 0),
              manguera: l.manguera,
            };
          }),
        );

        setEditDestinosRecaudo(
          (data.destinos_recaudo || []).map((d) => {
            const recaudoIslero = (data.turno?.recaudos || []).find(
              (r) => r.destino_recaudo_id === d.destino_recaudo_id,
            );

            // 1. Recaudo reportado originalmente por el islero (conservado para TODOS los destinos)
            const recaudoOriginal = recaudoIslero
              ? {
                  efectivo: parseFloat(recaudoIslero.efectivo || 0),
                  qr: parseFloat(recaudoIslero.qr || 0),
                  datafono: parseFloat(recaudoIslero.datafono || 0),
                  transferencia: parseFloat(recaudoIslero.transferencia || 0),
                  consignacion: parseFloat(recaudoIslero.consignacion || 0),
                }
              : {
                  efectivo: 0,
                  qr: 0,
                  datafono: 0,
                  transferencia: 0,
                  consignacion: 0,
                };

            // 2. Pagos registrados en el sistema POS (mantenidos estrictamente separados)
            const pagosSistema = {
              ...(d.pagos || {
                efectivo: 0,
                qr: 0,
                datafono: 0,
                transferencia: 0,
                consignacion: 0,
              }),
            };

            // 3. Pagos para aprobación:
            // - Combustible (COMB): inicializado con el recaudo físico reportado por el islero.
            // - Lubricantes (LUBR) / otros destinos automáticos de solo lectura: siempre sincronizado
            //   con pagosSistema para reflejar ediciones o anulaciones de facturas durante la revisión.
            const esCombustible =
              d.codigo === "COMB" ||
              (d.codigo !== "LUBR" && d.nombre !== "Lubricantes");

            const initialPagos = esCombustible
              ? { ...recaudoOriginal }
              : {
                  efectivo: parseFloat(pagosSistema.efectivo || 0),
                  qr: parseFloat(pagosSistema.qr || 0),
                  datafono: parseFloat(pagosSistema.datafono || 0),
                  transferencia: parseFloat(pagosSistema.transferencia || 0),
                  consignacion: parseFloat(pagosSistema.consignacion || 0),
                };

            const pagosInputs = {};
            Object.keys(initialPagos).forEach((medio) => {
              pagosInputs[medio] = initialPagos[medio]
                ? formatPesos(initialPagos[medio])
                : "";
            });

            return {
              destino_recaudo_id: d.destino_recaudo_id,
              codigo: d.codigo,
              nombre: d.nombre,
              pagos: initialPagos,
              pagosInputs: pagosInputs,
              recaudoOriginal: recaudoOriginal,
              pagosSistema: pagosSistema,
            };
          }),
        );

        const valOtros = parseFloat(data.resumen?.otros_movimientos || 0);
        setOtrosMovimientos(valOtros);
        setOtrosMovimientosInput(valOtros ? formatPesos(valOtros) : "");
        setOtrosDetalle(data.resumen?.otros_movimientos_detalle || "");
        setObservacionCierre(
          data.resumen?.observacion_cierre ||
            "Cierre revisado y corregido por administrador.",
        );
      } else {
        showToast(
          response?.message || "Error al obtener la información de revisión",
          "error",
        );
      }
    } catch (error) {
      showToast(
        "Error de conexión al obtener la información de revisión",
        "error",
      );
    } finally {
      setLoadingRevision(false);
    }
  };

  const handleReadingChange = (mangueraId, rawValue) => {
    // Permitir dígitos, comas, puntos y guiones sin alterar destructivamente el texto mientras se escribe
    const filtered = rawValue.replace(/[^0-9,.-]/g, "");

    setEditLecturas((prev) =>
      prev.map((l) => {
        if (l.manguera_id !== mangueraId) return l;
        const parsedNum = parseLectura(filtered, l.lectura_inicial);
        return {
          ...l,
          lectura_final: parsedNum,
          lecturaFinalInput: filtered,
        };
      }),
    );
  };

  const handleReadingBlur = (mangueraId) => {
    setEditLecturas((prev) =>
      prev.map((l) => {
        if (l.manguera_id !== mangueraId) return l;
        const num = l.lectura_final;
        return {
          ...l,
          lecturaFinalInput:
            num !== "" && !isNaN(num) ? formatLectura(num) : "",
        };
      }),
    );
  };

  const handleClearReading = (mangueraId) => {
    setEditLecturas((prev) =>
      prev.map((l) => {
        if (l.manguera_id !== mangueraId) return l;
        return {
          ...l,
          lectura_final: "",
          lecturaFinalInput: "",
        };
      }),
    );
  };

  const handleStartEditInicial = (mangueraId) => {
    setEditLecturas((prev) =>
      prev.map((l) => {
        if (l.manguera_id !== mangueraId) return l;
        return {
          ...l,
          editingInicial: true,
          lecturaInicialInput:
            l.lectura_inicial !== "" && !isNaN(Number(l.lectura_inicial))
              ? formatLectura(l.lectura_inicial)
              : "",
        };
      }),
    );
  };

  const handleInitialReadingChange = (mangueraId, rawValue) => {
    const filtered = rawValue.replace(/[^0-9,.-]/g, "");
    setEditLecturas((prev) =>
      prev.map((l) => {
        if (l.manguera_id !== mangueraId) return l;
        const parsedNum = parseLectura(filtered, l.lecturaInicialOriginal);
        return {
          ...l,
          lectura_inicial: parsedNum === "" ? "" : parsedNum,
          lecturaInicialInput: filtered,
        };
      }),
    );
  };

  const handleConfirmEditInicial = (mangueraId) => {
    setEditLecturas((prev) =>
      prev.map((l) => {
        if (l.manguera_id !== mangueraId) return l;
        const num = Number(l.lectura_inicial);
        if (l.lectura_inicial === "" || isNaN(num) || num < 0) {
          return {
            ...l,
            lectura_inicial: l.lecturaInicialOriginal,
            lecturaInicialInput: formatLectura(l.lecturaInicialOriginal),
            editingInicial: false,
          };
        }
        return {
          ...l,
          lectura_inicial: num,
          lecturaInicialInput: formatLectura(num),
          editingInicial: false,
        };
      }),
    );
  };

  const handleCancelEditInicial = (mangueraId) => {
    setEditLecturas((prev) =>
      prev.map((l) => {
        if (l.manguera_id !== mangueraId) return l;
        return {
          ...l,
          lectura_inicial: l.lecturaInicialOriginal,
          lecturaInicialInput: formatLectura(l.lecturaInicialOriginal),
          editingInicial: false,
        };
      }),
    );
  };

  const handlePaymentChange = (destinoId, medio, rawValue) => {
    setEditDestinosRecaudo((prev) =>
      prev.map((d) => {
        if (d.destino_recaudo_id !== destinoId) return d;

        const parsedNum = parsePesos(rawValue);
        return {
          ...d,
          pagos: { ...d.pagos, [medio]: parsedNum === "" ? 0 : parsedNum },
          pagosInputs: { ...d.pagosInputs, [medio]: rawValue },
        };
      }),
    );
  };

  const handlePaymentBlur = (destinoId, medio) => {
    setEditDestinosRecaudo((prev) =>
      prev.map((d) => {
        if (d.destino_recaudo_id !== destinoId) return d;
        const num = d.pagos[medio];
        return {
          ...d,
          pagosInputs: {
            ...d.pagosInputs,
            [medio]: num ? formatPesos(num) : "",
          },
        };
      }),
    );
  };

  const handleOtrosMovimientosChange = (rawValue) => {
    setOtrosMovimientosInput(rawValue);
    const parsedNum = parsePesos(rawValue);
    setOtrosMovimientos(parsedNum === "" ? 0 : parsedNum);
  };

  const handleOtrosMovimientosBlur = () => {
    setOtrosMovimientosInput(
      otrosMovimientos ? formatPesos(otrosMovimientos) : "",
    );
  };

  const handleAprobar = async (e) => {
    e.preventDefault();
    if (!selectedTurno) return;

    // Validación de lecturas obligatorias antes de guardar y aprobar
    if (editLecturas.length > 0) {
      for (const l of editLecturas) {
        if (
          l.lectura_final === "" ||
          l.lectura_final === null ||
          l.lectura_final === undefined ||
          isNaN(Number(l.lectura_final))
        ) {
          showToast(
            "Debe ingresar la lectura final para todas las mangueras asignadas.",
            "error",
          );
          return;
        }

        const numFinal = Number(l.lectura_final);
        if (
          l.lectura_inicial === "" ||
          l.lectura_inicial === null ||
          l.lectura_inicial === undefined ||
          isNaN(Number(l.lectura_inicial)) ||
          Number(l.lectura_inicial) < 0
        ) {
          showToast(
            "La lectura inicial ingresada no es válida.",
            "error",
          );
          return;
        }
        const numInicial = Number(l.lectura_inicial);

        if (numFinal < numInicial) {
          showToast(
            `La lectura final (${formatLectura(numFinal)}) no puede ser menor a la lectura inicial (${formatLectura(numInicial)}).`,
            "error",
          );
          return;
        }
      }
    }

    setActionLoading(true);
    try {
      const payload = {
        lecturas_finales: editLecturas.map(
          ({ manguera_id, lectura_final, lectura_inicial, lecturaInicialOriginal }) => {
            const item = {
              manguera_id,
              lectura_final: Number(lectura_final),
            };
            if (Number(lectura_inicial) !== Number(lecturaInicialOriginal)) {
              item.lectura_inicial = Number(lectura_inicial);
            }
            return item;
          },
        ),
        destinos_recaudo: editDestinosRecaudo.map((d) => ({
          destino_recaudo_id: d.destino_recaudo_id,
          pagos: d.pagos,
        })),
        otros_movimientos: Number(otrosMovimientos) || 0,
        otros_movimientos_detalle: otrosDetalle ? otrosDetalle : null,
        observacion_cierre: observacionCierre,
      };

      const response = await shiftService.closeShift(selectedTurno.id, payload);

      if (response && response.status) {
        showToast("Turno modificado y aprobado exitosamente", "success");
        setSelectedTurno(null);
        setRevisionData(null);
        fetchPendientes();
      } else {
        showToast(
          response?.message || "Error al procesar el cierre del turno",
          "error",
        );
      }
    } catch (error) {
      showToast("Error de conexión al guardar y aprobar el turno", "error");
    } finally {
      setActionLoading(false);
    }
  };

  const calculatedValues = useMemo(() => {
    if (!revisionData)
      return {
        totalEsperado: 0,
        totalReportado: 0,
        totalReportadoIslero: 0,
        balance: 0,
        balanceIslero: 0,
        totalCreditos: 0,
        totalCombustible: 0,
        ventasLubricantes: 0,
        anticipos: 0,
        totalPrestamos: 0,
        abonos: 0,
        otrosMovimientos: 0,
      };

    const round2 = (num) => Math.round((Number(num) || 0) * 100) / 100;

    const totalCombustible = round2(
      editLecturas.reduce((acc, l) => {
        const inicial = Number(l.lectura_inicial) || 0;
        const final =
          l.lectura_final !== "" && !isNaN(Number(l.lectura_final))
            ? Number(l.lectura_final)
            : inicial;
        const galonesVendidos = Math.max(0, final - inicial);
        const galonesRedondeados = Math.round(galonesVendidos * 1000) / 1000;
        return acc + round2(galonesRedondeados * Number(l.precio_galon || 0));
      }, 0),
    );

    const abonos = round2(
      (revisionData.abonos || []).reduce(
        (acc, a) => acc + Number(a.monto || 0),
        0,
      ),
    );

    const ventasLubricantes = round2(
      revisionData.resumen?.total_ventas_lubricantes || 0,
    );

    const totalCreditos = round2(
      revisionData.resumen?.total_creditos || 0,
    );

    const anticipos = round2(
      revisionData.resumen?.anticipos_aplicados ||
        revisionData.resumen?.total_anticipos ||
        0,
    );

    const totalPrestamos = round2(
      revisionData.resumen?.total_prestamos || 0,
    );

    const totalEsperado = round2(
      totalCombustible + ventasLubricantes - totalCreditos - anticipos - totalPrestamos + abonos,
    );

    // Total reportado originalmente por el islero
    const totalReportadoIslero = round2(
      editDestinosRecaudo.reduce((acc, d) => {
        return (
          acc +
          Object.values(d.recaudoOriginal || {}).reduce(
            (sum, val) => sum + Number(val || 0),
            0,
          )
        );
      }, 0) +
        Number(revisionData.resumen?.otros_movimientos || 0) +
        abonos,
    );

    // Total aprobado (valores actualmente en los inputs de aprobación)
    const totalAprobado = round2(
      editDestinosRecaudo.reduce((acc, d) => {
        return (
          acc +
          Object.values(d.pagos || {}).reduce(
            (sum, val) => sum + Number(val || 0),
            0,
          )
        );
      }, 0) +
        Number(otrosMovimientos || 0) +
        abonos,
    );

    const balance = round2(totalAprobado - totalEsperado);
    const balanceIslero = round2(totalReportadoIslero - totalEsperado);

    return {
      totalEsperado,
      totalReportado: totalAprobado,
      totalReportadoIslero,
      balance,
      balanceIslero,
      totalCreditos,
      totalPrestamos,
      totalCombustible,
      ventasLubricantes,
      anticipos,
      abonos,
      otrosMovimientos: round2(otrosMovimientos || 0),
    };
  }, [revisionData, editLecturas, editDestinosRecaudo, otrosMovimientos]);

  const efectivoTotalCierre = useMemo(() => {
    return (
      Math.round(
        editDestinosRecaudo.reduce(
          (acc, d) => acc + (Number(d.pagos?.efectivo) || 0),
          0,
        ) * 100,
      ) / 100
    );
  }, [editDestinosRecaudo]);

  const filteredPendientes = pendientes.filter((t) => {
    const term = searchTerm.toLowerCase();
    const estacion = t.estacion?.nombre?.toLowerCase() || "";
    const islero = t.usuario?.name?.toLowerCase() || "";
    const idStr = String(t.id);
    return (
      estacion.includes(term) || islero.includes(term) || idStr.includes(term)
    );
  });

  return (
    <div className="p-0 md:p-8 space-y-3 md:space-y-6 max-w-6xl mx-auto pb-16 md:pb-20 text-left">
      {selectedTurno ? (
        <div className="space-y-3 md:space-y-6">
          <div className="md:sticky md:top-0 md:z-40 bg-slate-50/90 md:backdrop-blur-md pt-1 pb-2 md:pt-2 md:pb-4 space-y-2.5 md:space-y-4">
            <header className="flex items-center justify-between gap-2">
              <button
                onClick={() => {
                  setSelectedTurno(null);
                  setRevisionData(null);
                }}
                className="p-2 md:p-3 bg-white border border-slate-100 rounded-xl md:rounded-2xl text-slate-400 hover:text-zinc-900 shadow-sm transition-all shrink-0"
              >
                <ArrowLeft size={18} className="md:w-5 md:h-5" />
              </button>
              <div className="text-right min-w-0">
                <h2 className="text-base md:text-2xl font-black text-slate-800 uppercase tracking-tight leading-tight">
                  Modificación y Aprobación
                </h2>
                <p className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
                  {revisionData?.turno?.estacion?.nombre} · {revisionData?.turno?.usuario?.name}
                </p>
              </div>
            </header>

            {loadingRevision ? null : (
              <div
                className={`p-3.5 md:p-6 rounded-2xl md:rounded-[2rem] shadow-sm md:shadow-md border flex flex-col md:flex-row md:items-center justify-between gap-2 md:gap-4 transition-colors ${
                  calculatedValues.balance === 0
                    ? "bg-emerald-50 border-emerald-100 text-emerald-950"
                    : calculatedValues.balance < 0
                      ? "bg-rose-50 border-rose-100 text-rose-950"
                      : "bg-blue-50 border-blue-100 text-blue-950"
                }`}
              >
                <div className="space-y-0.5 md:space-y-1">
                  <div className="flex items-center gap-1.5 md:gap-2">
                    <Calculator size={15} className="md:w-[18px] md:h-[18px]" />
                    <h4 className="text-[10px] md:text-xs font-black uppercase tracking-wider">
                      Balance del Turno (Control de Saldo)
                    </h4>
                  </div>
                  <p className="text-[11px] md:text-xs font-bold opacity-85 leading-snug">
                    Esp: ${calculatedValues.totalEsperado.toLocaleString("es-CO")} ·{" "}
                    Islero: ${calculatedValues.totalReportadoIslero.toLocaleString("es-CO")} ·{" "}
                    Aprob: ${calculatedValues.totalReportado.toLocaleString("es-CO")}
                  </p>
                  <p className="text-[8.5px] md:text-[9px] font-semibold opacity-70 uppercase tracking-tight leading-snug">
                    Comb: ${calculatedValues.totalCombustible.toLocaleString("es-CO")} ·{" "}
                    Lub: ${calculatedValues.ventasLubricantes.toLocaleString("es-CO")} ·{" "}
                    Créd: -${calculatedValues.totalCreditos.toLocaleString("es-CO")} ·{" "}
                    {calculatedValues.totalPrestamos > 0 && (
                      <>
                        Prést: -${calculatedValues.totalPrestamos.toLocaleString("es-CO")} ·{" "}
                      </>
                    )}
                    Ant: -${calculatedValues.anticipos.toLocaleString("es-CO")} ·{" "}
                    Ab: +${calculatedValues.abonos.toLocaleString("es-CO")}
                    {calculatedValues.otrosMovimientos !== 0 && (
                      <>
                        {" "}
                        · Otros:{" "}
                        {calculatedValues.otrosMovimientos >= 0 ? "+" : ""}$
                        {calculatedValues.otrosMovimientos.toLocaleString("es-CO")}
                      </>
                    )}
                  </p>
                </div>
                <div className="flex md:block items-baseline justify-between border-t md:border-t-0 border-current/10 pt-1.5 md:pt-0 text-left md:text-right">
                  <p className="text-[9px] md:text-[10px] font-black uppercase tracking-widest opacity-60">
                    Diferencia
                  </p>
                  <div>
                    <p className="text-base md:text-2xl font-black">
                      {calculatedValues.balance >= 0 ? "Sobrante" : "Faltante"}: ${" "}
                      {Math.abs(calculatedValues.balance).toLocaleString("es-CO")}
                    </p>
                    {calculatedValues.balance < 0 && (
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[8px] font-black bg-rose-200 text-rose-800 uppercase tracking-wider">
                        Alerta: Saldo negativo
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {loadingRevision ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <Loader2 className="animate-spin text-zinc-900 mb-2" size={32} />
              <p className="text-[10px] font-bold uppercase tracking-widest">
                Cargando información de revisión...
              </p>
            </div>
          ) : revisionData ? (
            <>
              <form
                id="approvals-form"
                onSubmit={hasPermission("aprobar_cierres_turnos_islero") ? handleAprobar : (e) => e.preventDefault()}
                className="space-y-4 md:space-y-8"
              >
                <div
                  className={
                    editLecturas.length > 0
                      ? "grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-8"
                      : "space-y-4 md:space-y-6 max-w-2xl mx-auto"
                  }
                >
                  {/* Mangueras (solo si existen mangueras asignadas) */}
                  {editLecturas.length > 0 && (
                    <div className="bg-white rounded-2xl md:rounded-[2.5rem] border border-slate-100 p-3.5 md:p-8 shadow-sm space-y-3 md:space-y-4">
                      <h3 className="text-[11px] md:text-xs font-black text-slate-800 uppercase mb-3 md:mb-6 flex items-center gap-2">
                        <Droplets size={15} /> Mangueras y Lecturas
                        (Modificables)
                      </h3>
                      {editLecturas.map((l) => {
                        const inicial = Number(l.lectura_inicial) || 0;
                        const final =
                          l.lectura_final !== "" &&
                          !isNaN(Number(l.lectura_final))
                            ? Number(l.lectura_final)
                            : inicial;
                        const galones = Math.max(0, final - inicial);
                        const galonesRedondeados =
                          Math.round(galones * 1000) / 1000;
                        const subtotalManguera =
                          galonesRedondeados * Number(l.precio_galon || 0);

                        return (
                          <div
                            key={l.manguera_id}
                            className="mb-4 p-4 bg-slate-50 rounded-2xl space-y-3 border border-slate-100"
                          >
                            <div className="flex justify-between items-start">
                              <div>
                                <p className="text-[10px] font-black uppercase text-slate-800">
                                  {l.manguera?.nombre ||
                                    `Manguera #${l.manguera_id}`}
                                </p>
                                <p className="text-[10px] font-black text-slate-700 mt-0.5">
                                  $
                                  {Number(l.precio_galon).toLocaleString(
                                    "es-CO",
                                  )}{" "}
                                  /gal
                                </p>
                              </div>
                              {l.editingInicial ? (
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="0,000"
                                    autoFocus
                                    className="w-32 px-2.5 py-1 rounded-xl border border-yellow-400 bg-white text-right text-[11px] font-black text-slate-800 outline-none focus:border-zinc-900"
                                    value={l.lecturaInicialInput ?? ""}
                                    onChange={(e) =>
                                      handleInitialReadingChange(
                                        l.manguera_id,
                                        e.target.value,
                                      )
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleConfirmEditInicial(l.manguera_id);
                                      } else if (e.key === "Escape") {
                                        handleCancelEditInicial(l.manguera_id);
                                      }
                                    }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleConfirmEditInicial(l.manguera_id)
                                    }
                                    className="p-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                                    title="Confirmar lectura inicial"
                                  >
                                    <Check size={12} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCancelEditInicial(l.manguera_id)
                                    }
                                    className="p-1 rounded-lg bg-slate-200 text-slate-600 hover:bg-slate-300 transition-colors"
                                    title="Cancelar y restaurar lectura inicial"
                                  >
                                    <X size={12} />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={`text-[9px] font-black px-2.5 py-1 rounded-full border ${
                                      Number(l.lectura_inicial) !==
                                      Number(l.lecturaInicialOriginal)
                                        ? "text-amber-800 bg-amber-100 border-amber-300"
                                        : "text-yellow-700 bg-yellow-50 border-yellow-200"
                                    }`}
                                  >
                                    Inicial: {formatLectura(l.lectura_inicial)}
                                    {Number(l.lectura_inicial) !==
                                      Number(l.lecturaInicialOriginal) && " (Editada)"}
                                  </span>
                                  {hasPermission("aprobar_cierres_turnos_islero") && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleStartEditInicial(l.manguera_id)
                                      }
                                      className="p-1.5 rounded-full text-slate-500 hover:text-zinc-900 hover:bg-yellow-100 border border-transparent hover:border-yellow-300 transition-all"
                                      title="Editar lectura inicial"
                                    >
                                      <Pencil size={12} />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                              <div>
                                <div className="flex items-center justify-between mb-1">
                                  <label className="text-[8px] font-bold text-slate-400 uppercase">
                                    Lectura Final
                                  </label>
                                  {l.lecturaFinalInput !== "" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleClearReading(l.manguera_id)
                                      }
                                      className="text-[9px] font-bold text-rose-500 hover:text-rose-700 flex items-center gap-1 transition-colors"
                                      title="Limpiar lectura final de esta manguera"
                                    >
                                      <RotateCcw size={10} /> Limpiar
                                    </button>
                                  )}
                                </div>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  placeholder="0,000"
                                  className="w-full p-3 rounded-xl border border-slate-200 bg-white text-right text-xs font-black outline-none focus:border-zinc-900 transition-all text-slate-800"
                                  value={l.lecturaFinalInput ?? ""}
                                  onChange={(e) =>
                                    handleReadingChange(
                                      l.manguera_id,
                                      e.target.value,
                                    )
                                  }
                                  onBlur={() =>
                                    handleReadingBlur(l.manguera_id)
                                  }
                                />
                              </div>

                              <div className="bg-white p-3 rounded-xl border border-slate-100 text-right flex flex-col justify-center">
                                <p className="text-[8px] font-bold text-slate-400 uppercase">
                                  Despacho Estimado
                                </p>
                                <p className="text-[11px] font-black text-slate-800">
                                  {galonesRedondeados.toLocaleString("es-CO", {
                                    minimumFractionDigits: 3,
                                    maximumFractionDigits: 3,
                                  })}{" "}
                                  gal
                                </p>
                                <p className="text-[9px] font-bold text-slate-500">
                                  $
                                  {Math.round(subtotalManguera).toLocaleString(
                                    "es-CO",
                                  )}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="space-y-6">
                    {/* Destinos de Recaudo */}
                    {editDestinosRecaudo
                      .filter(
                        (destino) =>
                          destino.codigo !== "LUBR" &&
                          destino.nombre !== "Lubricantes",
                      )
                      .map((destino) => {
                        const totalReportadoDestino = Object.values(
                          destino.recaudoOriginal || {},
                        ).reduce((acc, v) => acc + Number(v || 0), 0);

                        return (
                          <div
                            key={destino.destino_recaudo_id}
                            className="bg-white rounded-[2.5rem] border border-slate-100 p-6 md:p-8 shadow-sm space-y-4"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-50 pb-3">
                              <h3 className="text-xs font-black uppercase flex items-center gap-2 text-slate-800">
                                <Banknote size={16} /> Recaudo de {destino.nombre}
                              </h3>
                              <div className="flex flex-wrap items-center gap-2 text-[9px] font-bold">
                                <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full">
                                  Reportado Islero: $ {totalReportadoDestino.toLocaleString("es-CO")}
                                </span>
                              </div>
                            </div>

                          <div className="grid grid-cols-2 gap-4">
                            {Object.keys(destino.pagos).map((medio) => {
                              const valorOriginal = Number(destino.recaudoOriginal?.[medio] || 0);

                              return (
                                <div key={medio} className="space-y-1">
                                  <div className="flex items-center justify-between">
                                    <label className="text-[9px] font-bold text-slate-400 uppercase">
                                      {medio}
                                    </label>
                                    <span className="text-[8px] text-slate-400 font-semibold">
                                      Islero: ${valorOriginal.toLocaleString("es-CO")}
                                    </span>
                                  </div>
                                  <input
                                    type="text"
                                    className="w-full p-3 rounded-xl text-xs font-black text-right outline-none transition-all bg-slate-50 border border-slate-200 focus:border-zinc-900 text-slate-800"
                                    value={destino.pagosInputs?.[medio] ?? ""}
                                    placeholder="0,00"
                                    onChange={(e) =>
                                      handlePaymentChange(
                                        destino.destino_recaudo_id,
                                        medio,
                                        e.target.value,
                                      )
                                    }
                                    onBlur={() =>
                                      handlePaymentBlur(
                                        destino.destino_recaudo_id,
                                        medio,
                                      )
                                    }
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                    {/* Sección de Anticipos Aplicados */}
                    <div className="bg-white rounded-2xl md:rounded-[2.5rem] border border-slate-100 p-3.5 md:p-8 shadow-sm space-y-2.5 md:space-y-3">
                      <h3 className="text-[11px] md:text-xs font-black uppercase flex items-center gap-2 text-slate-800">
                        <CreditCard size={15} /> Total Anticipos Aplicados
                      </h3>
                      <input
                        type="text"
                        readOnly
                        disabled
                        className="w-full p-2.5 md:p-4 bg-slate-100 border border-slate-200 rounded-xl md:rounded-2xl text-xs md:text-sm font-black text-slate-700 text-right outline-none cursor-not-allowed"
                        value={formatPesos(calculatedValues.anticipos)}
                      />
                      <p className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase tracking-wider text-right">
                        Anticipos cruzados en ventas del turno
                      </p>
                    </div>

                    {/* Otros Movimientos y Observaciones */}
                    <div className="bg-white rounded-2xl md:rounded-[2.5rem] border border-slate-100 p-3.5 md:p-8 shadow-sm space-y-3 md:space-y-4">
                      <h3 className="text-[11px] md:text-xs font-black uppercase flex items-center gap-2 text-slate-800">
                        <FileText size={15} /> Ajustes y Observaciones
                      </h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase">
                            Otros Movimientos
                          </label>
                          <input
                            type="text"
                            placeholder="0,00"
                            className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs font-black text-right text-slate-800 outline-none focus:border-zinc-900 transition-all"
                            value={otrosMovimientosInput}
                            onChange={(e) =>
                              handleOtrosMovimientosChange(e.target.value)
                            }
                            onBlur={handleOtrosMovimientosBlur}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase">
                            Detalle Movimientos
                          </label>
                          <input
                            type="text"
                            placeholder="Ej. Ajuste de caja"
                            className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-zinc-900 transition-all"
                            value={otrosDetalle}
                            onChange={(e) => setOtrosDetalle(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="space-y-1 pt-2">
                        <label className="text-[9px] font-bold text-slate-400 uppercase">
                          Observación de Cierre
                        </label>
                        <textarea
                          rows="2"
                          className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-zinc-900 transition-all resize-none"
                          value={observacionCierre}
                          onChange={(e) => setObservacionCierre(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </form>

              <ShiftDropsSummaryCard
                mode="admin"
                descargues={revisionData?.descargues || []}
                totalDescargues={revisionData?.total_descargues || 0}
                efectivoTotal={efectivoTotalCierre}
                canEdit={hasPermission("aprobar_cierres_turnos_islero")}
                turnoId={selectedTurno?.id}
                onDropUpdated={(data) => {
                  setRevisionData((prev) =>
                    prev
                      ? {
                          ...prev,
                          descargues: data?.descargues || prev.descargues,
                          total_descargues:
                            data?.total_descargues ?? prev.total_descargues,
                        }
                      : prev
                  );
                }}
              />

              <ShiftOperationsSection
                turnoId={selectedTurno.id}
                turnoEstado={selectedTurno.estado}
                onOperationsChanged={() => handleSelectTurno(selectedTurno)}
              />

              {hasPermission("aprobar_cierres_turnos_islero") && (
                <button
                  type="submit"
                  form="approvals-form"
                  onClick={handleAprobar}
                  disabled={actionLoading}
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white py-3.5 md:py-5 rounded-2xl md:rounded-[2rem] font-black uppercase text-xs hover:bg-emerald-500 transition-all shadow-xl disabled:opacity-50"
                >
                  {actionLoading ? (
                    <Loader2 className="animate-spin" size={18} />
                  ) : (
                    <Save size={18} />
                  )}
                  Guardar Cambios y Aprobar Turno
                </button>
              )}
            </>
          ) : null}
        </div>
      ) : (
        <div className="space-y-6">
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight italic">
                Aprobación de Turnos
              </h2>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                Gestión y revisión de cierres pendientes de isleros
              </p>
            </div>

            <div className="flex items-center gap-3 self-start md:self-auto w-full md:w-auto">
              <div className="relative group flex-1 md:w-72">
                <Search
                  className="absolute left-3.5 top-3 text-slate-300 group-focus-within:text-zinc-900 transition-colors"
                  size={16}
                />
                <input
                  type="text"
                  placeholder="Buscar turno, islero..."
                  className="w-full pl-10 pr-4 py-3 bg-white border border-slate-100 rounded-2xl text-[10px] font-bold outline-none focus:border-zinc-900 shadow-sm uppercase text-slate-800 placeholder-slate-300"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <button
                onClick={fetchPendientes}
                className="px-5 py-3 bg-white border border-slate-100 rounded-2xl text-[10px] font-black uppercase text-slate-700 hover:border-zinc-900 transition-all shadow-sm whitespace-nowrap"
              >
                Actualizar
              </button>
            </div>
          </header>

          <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden p-2">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <Loader2
                  className="animate-spin text-zinc-900 mb-2"
                  size={32}
                />
                <p className="text-[10px] font-bold uppercase tracking-widest">
                  Cargando turnos pendientes...
                </p>
              </div>
            ) : filteredPendientes.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400 space-y-2">
                <CheckCircle
                  size={40}
                  className="text-emerald-500 opacity-40 mb-1"
                />
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-700">
                  No hay turnos pendientes por aprobar
                </p>
                <p className="text-[9px] font-bold text-slate-400 uppercase italic">
                  Todos los cierres de turno han sido procesados correctamente.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[10px]">
                  <thead className="bg-slate-50 text-slate-400 font-bold uppercase">
                    <tr>
                      <th className="p-4 rounded-l-2xl">ID Turno</th>
                      <th className="p-4">Estación</th>
                      <th className="p-4">Islero</th>
                      <th className="p-4">Fecha Apertura</th>
                      <th className="p-4">Estado</th>
                      <th className="p-4 text-right rounded-r-2xl">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-bold text-slate-700">
                    {filteredPendientes.map((turno) => (
                      <tr
                        key={turno.id}
                        onClick={() => handleSelectTurno(turno)}
                        className="hover:bg-slate-50/85 cursor-pointer transition-colors group"
                      >
                        <td className="p-4 font-black text-slate-900">
                          #{turno.id}
                        </td>
                        <td className="p-4 flex items-center gap-2">
                          <MapPin size={14} className="text-yellow-500" />
                          <span className="uppercase">
                            {turno.estacion?.nombre}
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="text-slate-900 uppercase font-black">
                            {turno.usuario?.name}
                          </div>
                          <div className="text-[9px] text-slate-400 font-normal lowercase">
                            {turno.usuario?.email}
                          </div>
                        </td>
                        <td className="p-4 text-slate-500">
                          {new Date(turno.fecha_apertura).toLocaleString()}
                        </td>
                        <td className="p-4">
                          <span className="px-3 py-1 rounded-full text-[9px] font-black uppercase bg-yellow-50 text-yellow-600 border border-yellow-200">
                            {turno.estado}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <button className="px-4 py-2 bg-slate-100 group-hover:bg-zinc-900 group-hover:text-white rounded-xl text-slate-700 transition-all inline-flex items-center gap-1.5 text-[9px] font-black uppercase">
                            <Eye size={14} /> Modificar y Revisar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
