import React, { useState, useEffect, useCallback, useMemo } from "react";
import { dashboardService } from "../dashboard/services/dashboardService";
import {
  Loader2,
  ArrowLeft,
  ArrowRight,
  Grid,
  Calendar,
  SlidersHorizontal,
  FileDown,
  FileSpreadsheet,
  Fuel,
  Droplets,
  DollarSign,
  ShoppingBag,
  Receipt,
  Users,
  Package,
  AlertTriangle,
  Wallet,
  Clock,
  CreditCard,
  HandCoins,
  Scale,
  Truck,
  BarChart3,
  Table2,
  X,
  ArrowUp,
  ArrowDown,
  Check,
  Save,
  RefreshCw,
} from "lucide-react";
import { useToast } from "../../context/ToastContext";
import { DashboardCharts } from "./components/DashboardCharts";
import {
  exportDashboardToPdf,
  exportDashboardToExcel,
  formatKpiValue,
} from "./utils/dashboardExport";

const formatLocalDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getCurrentMonthRange = () => {
  const hoy = new Date();
  const primero = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  return {
    desde: formatLocalDate(primero),
    hasta: formatLocalDate(hoy),
  };
};

const getWidgetTheme = (widget) => {
  const codigo = widget?.codigo || "";
  const categoria = (widget?.categoria || "").toLowerCase();

  if (codigo === "ventas_combustible" || codigo === "galones_combustible") {
    return {
      accent: "from-amber-500 to-orange-500",
      softBg: "bg-amber-50",
      iconText: "text-amber-600",
      border: "border-amber-200/70",
      Icon: Fuel,
    };
  }
  if (codigo === "ventas_lubricantes") {
    return {
      accent: "from-blue-500 to-indigo-500",
      softBg: "bg-blue-50",
      iconText: "text-blue-600",
      border: "border-blue-200/70",
      Icon: Droplets,
    };
  }
  if (codigo === "deuda_compras_proveedores" || codigo === "compras") {
    return {
      accent: "from-rose-500 to-red-500",
      softBg: "bg-rose-50",
      iconText: "text-rose-600",
      border: "border-rose-200/70",
      Icon: codigo === "deuda_compras_proveedores" ? Truck : ShoppingBag,
    };
  }
  if (codigo === "prestamos_clientes") {
    return {
      accent: "from-orange-500 to-amber-600",
      softBg: "bg-orange-50",
      iconText: "text-orange-600",
      border: "border-orange-200/70",
      Icon: HandCoins,
    };
  }
  if (codigo === "sobrantes_faltantes_empleados") {
    return {
      accent: "from-violet-500 to-purple-600",
      softBg: "bg-violet-50",
      iconText: "text-violet-600",
      border: "border-violet-200/70",
      Icon: Scale,
    };
  }
  if (codigo === "gastos") {
    return {
      accent: "from-red-500 to-rose-600",
      softBg: "bg-red-50",
      iconText: "text-red-600",
      border: "border-red-200/70",
      Icon: Receipt,
    };
  }
  if (
    codigo === "ventas_credito" ||
    codigo === "saldo_cartera" ||
    codigo === "cartera_vencida"
  ) {
    return {
      accent: "from-fuchsia-500 to-rose-500",
      softBg: "bg-fuchsia-50",
      iconText: "text-fuchsia-600",
      border: "border-fuchsia-200/70",
      Icon: CreditCard,
    };
  }
  if (codigo === "abonos" || codigo === "ventas" || categoria === "ventas") {
    return {
      accent: "from-emerald-500 to-teal-500",
      softBg: "bg-emerald-50",
      iconText: "text-emerald-600",
      border: "border-emerald-200/70",
      Icon: DollarSign,
    };
  }
  if (codigo.includes("caja")) {
    return {
      accent: "from-teal-500 to-cyan-600",
      softBg: "bg-teal-50",
      iconText: "text-teal-600",
      border: "border-teal-200/70",
      Icon: Wallet,
    };
  }
  if (codigo.includes("cliente")) {
    return {
      accent: "from-sky-500 to-blue-600",
      softBg: "bg-sky-50",
      iconText: "text-sky-600",
      border: "border-sky-200/70",
      Icon: Users,
    };
  }
  if (codigo.includes("producto")) {
    return {
      accent: "from-indigo-500 to-violet-500",
      softBg: "bg-indigo-50",
      iconText: "text-indigo-600",
      border: "border-indigo-200/70",
      Icon: codigo.includes("bajo") || codigo.includes("critico")
        ? AlertTriangle
        : Package,
    };
  }
  if (codigo.includes("turno")) {
    return {
      accent: "from-slate-700 to-zinc-900",
      softBg: "bg-slate-100",
      iconText: "text-slate-700",
      border: "border-slate-200",
      Icon: Clock,
    };
  }
  return {
    accent: "from-zinc-700 to-slate-900",
    softBg: "bg-slate-100",
    iconText: "text-slate-700",
    border: "border-slate-200/80",
    Icon: DollarSign,
  };
};

export const DashboardPage = () => {
  const { showToast } = useToast();
  const [data, setData] = useState([]);
  const [catalogoUsuario, setCatalogoUsuario] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Por defecto: 1° del mes calendario actual hasta hoy
  const [fechas, setFechas] = useState(getCurrentMonthRange);

  // Panel de personalización por usuario (persistido en BD)
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [draftCatalog, setDraftCatalog] = useState([]);

  const localUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  }, []);

  const fetchData = useCallback(async () => {
    if (!fechas.desde || !fechas.hasta) return;

    setLoading(true);
    try {
      const res = await dashboardService.getDashboardData(
        fechas.desde,
        fechas.hasta
      );
      if (res?.status && res?.data) {
        setData(Array.isArray(res.data.widgets) ? res.data.widgets : []);
        if (Array.isArray(res.data.catalogo_usuario)) {
          setCatalogoUsuario(res.data.catalogo_usuario);
        }
      } else {
        setData([]);
      }
    } catch (e) {
      console.error(e);
      showToast("Error al cargar indicadores del dashboard", "error");
    } finally {
      setLoading(false);
    }
  }, [fechas.desde, fechas.hasta, showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Guardar preferencias del usuario en BD (persiste en cualquier PC)
  const persistPreferencesToServer = async (updatedCatalog, showFeedback = false) => {
    setSavingPrefs(true);
    try {
      const payload = updatedCatalog.map((item, idx) => ({
        dashboard_widget_id: item.dashboard_widget_id,
        visible: Boolean(item.visible),
        orden: idx + 1,
        ancho: [4, 6, 12].includes(Number(item.ancho)) ? Number(item.ancho) : 4,
      }));

      const res = await dashboardService.saveUserPreferences(payload);
      if (res?.status) {
        if (showFeedback) {
          showToast("Configuración guardada para tu usuario.", "success");
        }
      } else {
        showToast(res?.message || "No se pudieron guardar las preferencias.", "error");
      }
    } catch {
      showToast("Error de conexión al guardar preferencias.", "error");
    } finally {
      setSavingPrefs(false);
    }
  };

  // Mover tarjeta directamente en el tablero y persistir en BD
  const handleMove = (index, direction) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= data.length) return;

    const newVisible = [...data];
    const [moved] = newVisible.splice(index, 1);
    newVisible.splice(newIndex, 0, moved);
    setData(newVisible);

    // Sincronizar orden con catálogo completo (visibles primero en su nuevo orden + ocultos)
    const visibleIds = new Set(newVisible.map((w) => w.dashboard_widget_id));
    const hiddenItems = catalogoUsuario.filter(
      (c) => !visibleIds.has(c.dashboard_widget_id)
    );
    const merged = [
      ...newVisible.map((w, idx) => ({
        ...catalogoUsuario.find((c) => c.dashboard_widget_id === w.dashboard_widget_id),
        dashboard_widget_id: w.dashboard_widget_id,
        visible: true,
        orden: idx + 1,
        ancho: w.ancho,
      })),
      ...hiddenItems.map((h, idx) => ({
        ...h,
        visible: false,
        orden: newVisible.length + idx + 1,
      })),
    ];

    setCatalogoUsuario(merged);
    persistPreferencesToServer(merged, false);
  };

  // Cambiar ancho: 4 (3x) -> 6 (2x) -> 12 (1x) -> 4
  const handleCycleWidth = (index) => {
    const newVisible = [...data];
    const current = Number(newVisible[index].ancho || 6);
    const nextWidth = current === 4 ? 6 : current === 6 ? 12 : 4;
    newVisible[index] = { ...newVisible[index], ancho: nextWidth };
    setData(newVisible);

    const updatedCatalog = catalogoUsuario.map((c) =>
      c.dashboard_widget_id === newVisible[index].dashboard_widget_id
        ? { ...c, ancho: nextWidth }
        : c
    );
    setCatalogoUsuario(updatedCatalog);
    persistPreferencesToServer(updatedCatalog, false);
  };

  // Abrir modal Personalizar
  const openCustomizeModal = () => {
    setDraftCatalog(catalogoUsuario.map((item) => ({ ...item })));
    setIsCustomizeOpen(true);
  };

  const handleToggleDraftVisible = (widgetId) => {
    setDraftCatalog((prev) =>
      prev.map((item) =>
        item.dashboard_widget_id === widgetId
          ? { ...item, visible: !item.visible }
          : item
      )
    );
  };

  const handleMoveDraft = (idx, direction) => {
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= draftCatalog.length) return;
    setDraftCatalog((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const handleChangeDraftWidth = (widgetId, ancho) => {
    setDraftCatalog((prev) =>
      prev.map((item) =>
        item.dashboard_widget_id === widgetId ? { ...item, ancho } : item
      )
    );
  };

  const handleSaveCustomizeModal = async () => {
    await persistPreferencesToServer(draftCatalog, true);
    setIsCustomizeOpen(false);
    await fetchData();
  };

  // Accesos rápidos de fecha
  const setQuickRange = (preset) => {
    const hoy = new Date();
    if (preset === "hoy") {
      const f = formatLocalDate(hoy);
      setFechas({ desde: f, hasta: f });
    } else if (preset === "mes_actual") {
      setFechas(getCurrentMonthRange());
    } else if (preset === "mes_anterior") {
      const inicioPrev = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
      const finPrev = new Date(hoy.getFullYear(), hoy.getMonth(), 0);
      setFechas({
        desde: formatLocalDate(inicioPrev),
        hasta: formatLocalDate(finPrev),
      });
    }
  };

  // Exportar indicadores activos del usuario
  const handleExportPdf = () => {
    if (data.length === 0) {
      showToast("No hay indicadores activos para exportar.", "error");
      return;
    }
    try {
      exportDashboardToPdf({
        widgets: data,
        fechaDesde: fechas.desde,
        fechaHasta: fechas.hasta,
        usuarioNombre: localUser?.name || "Usuario",
        empresaNombre: localUser?.estacion?.nombre || "ESTACIÓN DE SERVICIO",
      });
      showToast("Informe PDF descargado correctamente.", "success");
    } catch (err) {
      console.error(err);
      showToast("Error al generar el PDF.", "error");
    }
  };

  const handleExportExcel = () => {
    if (data.length === 0) {
      showToast("No hay indicadores activos para exportar.", "error");
      return;
    }
    try {
      exportDashboardToExcel({
        widgets: data,
        fechaDesde: fechas.desde,
        fechaHasta: fechas.hasta,
        usuarioNombre: localUser?.name || "Usuario",
      });
      showToast("Informe Excel descargado correctamente.", "success");
    } catch (err) {
      console.error(err);
      showToast("Error al generar el archivo Excel.", "error");
    }
  };

  const KpiWidget = ({ widget }) => {
    const theme = getWidgetTheme(widget);
    const Icon = theme.Icon;
    const formattedValue = formatKpiValue(widget.codigo, widget.data?.valor);
    const subtitulo = widget.data?.subtitulo || null;

    return (
      <div
        className={`relative overflow-hidden bg-white rounded-3xl border ${theme.border} shadow-sm hover:shadow-md transition-all h-full flex flex-col justify-between p-5`}
      >
        <div
          className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${theme.accent}`}
        />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-block text-[9px] font-black uppercase tracking-widest text-slate-400">
              {widget.categoria || "Indicador"}
            </span>
            <p className="text-xs font-black text-slate-700 uppercase tracking-tight leading-snug mt-0.5">
              {widget.nombre}
            </p>
          </div>
          <div
            className={`w-10 h-10 rounded-2xl ${theme.softBg} ${theme.iconText} flex items-center justify-center shrink-0`}
          >
            <Icon size={20} />
          </div>
        </div>

        <div className="mt-4">
          <h4 className="text-2xl md:text-[26px] font-black text-zinc-900 tracking-tight leading-none">
            {formattedValue}
          </h4>
          {subtitulo && (
            <p className="text-[11px] font-bold text-slate-500 mt-2 truncate">
              {subtitulo}
            </p>
          )}
        </div>
      </div>
    );
  };

  const TableWidget = ({ widget }) => {
    const items = widget.data?.items || [];
    const hasItems = items.length > 0;
    const columns = hasItems ? Object.keys(items[0]) : [];

    return (
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col h-full">
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-600">
              <Table2 size={15} />
            </div>
            <span className="font-black text-xs text-slate-800 uppercase tracking-tight truncate">
              {widget.nombre}
            </span>
          </div>
          <span className="text-[10px] font-black text-slate-400 uppercase shrink-0">
            {items.length} reg.
          </span>
        </div>
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left text-xs whitespace-nowrap">
            {hasItems && (
              <thead className="bg-slate-50 text-slate-400 font-black uppercase text-[9.5px] tracking-wider border-b border-slate-100">
                <tr>
                  {columns.map((col, index) => (
                    <th key={index} className="px-4 py-2.5">
                      {col.replace(/_/g, " ")}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody className="divide-y divide-slate-100">
              {hasItems ? (
                items.map((item, i) => (
                  <tr
                    key={i}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    {Object.values(item).map((val, j) => (
                      <td
                        key={j}
                        className="px-4 py-3 text-slate-700 font-semibold"
                      >
                        {typeof val === "object" && val !== null
                          ? JSON.stringify(val)
                          : val}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan="100%"
                    className="px-4 py-8 text-center text-slate-400 text-xs font-bold"
                  >
                    Sin datos para el periodo seleccionado
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderWidget = (widget) => {
    const { tipo, data: widgetData, nombre } = widget;

    switch (tipo) {
      case "card":
        return <KpiWidget widget={widget} />;
      case "table":
        return <TableWidget widget={widget} />;
      case "chart":
        return (
          <div className="p-5 bg-white rounded-3xl border border-slate-200/80 shadow-sm h-full flex flex-col">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-1.5 rounded-xl bg-slate-100 text-slate-700">
                <BarChart3 size={15} />
              </div>
              <p className="text-xs font-black text-slate-800 uppercase tracking-tight">
                {nombre}
              </p>
            </div>
            <div className="flex-1 min-h-[220px]">
              <DashboardCharts
                tipo={widget.codigo.includes("flujo") ? "line" : "bar"}
                data={widgetData}
              />
            </div>
          </div>
        );
      default:
        return (
          <div className="p-4 bg-red-50 text-red-500 rounded-xl text-xs">
            Tipo desconocido: {tipo}
          </div>
        );
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Barra superior ejecutiva: Fechas + Accesos rápidos + Personalizar + Exportar */}
      <div className="bg-white p-4 md:p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Fechas siempre visibles */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
              <Calendar size={14} className="text-slate-400 shrink-0" />
              <span className="text-[10px] font-black text-slate-500 uppercase">
                Desde:
              </span>
              <input
                type="date"
                value={fechas.desde}
                onChange={(e) =>
                  setFechas((prev) => ({ ...prev, desde: e.target.value }))
                }
                className="bg-transparent text-xs font-black text-slate-800 outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
              <Calendar size={14} className="text-slate-400 shrink-0" />
              <span className="text-[10px] font-black text-slate-500 uppercase">
                Hasta:
              </span>
              <input
                type="date"
                value={fechas.hasta}
                onChange={(e) =>
                  setFechas((prev) => ({ ...prev, hasta: e.target.value }))
                }
                className="bg-transparent text-xs font-black text-slate-800 outline-none"
              />
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setQuickRange("hoy")}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10px] font-black uppercase text-slate-600 transition-colors"
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => setQuickRange("mes_actual")}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10px] font-black uppercase text-slate-600 transition-colors"
              >
                Mes Actual
              </button>
              <button
                type="button"
                onClick={() => setQuickRange("mes_anterior")}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10px] font-black uppercase text-slate-600 transition-colors"
              >
                Mes Anterior
              </button>
              <button
                type="button"
                onClick={fetchData}
                title="Actualizar indicadores"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              </button>
            </div>
          </div>

          {/* Botones de acción: Personalizar + Exportar PDF / Excel */}
          <div className="flex flex-wrap items-center gap-2">
            {catalogoUsuario.length > 0 && (
              <button
                type="button"
                onClick={openCustomizeModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-black uppercase tracking-wider transition-colors"
              >
                <SlidersHorizontal size={14} /> Personalizar
              </button>
            )}
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={loading || data.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-black text-white text-[10px] font-black uppercase tracking-wider shadow-sm transition-colors disabled:opacity-40"
            >
              <FileDown size={14} /> Exportar PDF
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={loading || data.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase tracking-wider shadow-sm transition-colors disabled:opacity-40"
            >
              <FileSpreadsheet size={14} /> Exportar Excel
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
          <span>
            Mostrando {data.length} indicadores activos · Tu orden y selección se
            guardan automáticamente para tu usuario en cualquier PC.
          </span>
          {savingPrefs && (
            <span className="inline-flex items-center gap-1 text-emerald-600 font-black">
              <Loader2 size={11} className="animate-spin" /> Guardando orden...
            </span>
          )}
        </div>
      </div>

      {/* Grilla de Indicadores */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 gap-3">
          <Loader2 className="animate-spin text-zinc-900" size={36} />
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
            Calculando indicadores del periodo...
          </p>
        </div>
      ) : data.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
          <p className="text-sm font-black text-slate-700 uppercase">
            No tienes indicadores activos en tu Dashboard
          </p>
          <p className="text-xs text-slate-400">
            Haz clic en &ldquo;Personalizar&rdquo; para activar los indicadores que deseas visualizar.
          </p>
          {catalogoUsuario.length > 0 && (
            <button
              type="button"
              onClick={openCustomizeModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-900 text-white text-xs font-black uppercase"
            >
              <SlidersHorizontal size={14} /> Personalizar Indicadores
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {data.map((widget, idx) => {
            let spanClass = "md:col-span-6";
            if (Number(widget.ancho) === 4)
              spanClass = "lg:col-span-4 md:col-span-6";
            if (Number(widget.ancho) === 12) spanClass = "md:col-span-12";

            return (
              <div
                key={widget.codigo || idx}
                className={`${spanClass} relative group transition-all duration-200`}
              >
                {/* Controles rápidos de orden y tamaño (guardan en BD) */}
                <div className="absolute top-2.5 right-2.5 z-10 opacity-0 group-hover:opacity-100 transition-opacity bg-white/95 backdrop-blur-sm border border-slate-200 shadow-md rounded-xl p-1 flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0}
                    title="Mover antes"
                    className="p-1 hover:bg-slate-100 rounded-lg text-slate-600 disabled:opacity-30"
                  >
                    <ArrowLeft size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === data.length - 1}
                    title="Mover después"
                    className="p-1 hover:bg-slate-100 rounded-lg text-slate-600 disabled:opacity-30"
                  >
                    <ArrowRight size={13} />
                  </button>
                  <span className="w-[1px] h-3.5 bg-slate-200 mx-0.5" />
                  <button
                    type="button"
                    onClick={() => handleCycleWidth(idx)}
                    title="Cambiar tamaño (3 por fila / 2 por fila / Ancho completo)"
                    className="p-1 hover:bg-slate-100 rounded-lg text-slate-700 flex items-center gap-0.5 text-[10px] font-black px-1.5"
                  >
                    <Grid size={12} />
                    <span>
                      {Number(widget.ancho) === 4
                        ? "3x"
                        : Number(widget.ancho) === 6
                        ? "2x"
                        : "1x"}
                    </span>
                  </button>
                </div>

                {renderWidget(widget)}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Personalizar Indicadores del Usuario */}
      {isCustomizeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-zinc-900 text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm font-black uppercase tracking-tight">
                  Personalizar mi Dashboard
                </h3>
                <p className="text-[10px] font-bold text-zinc-300 uppercase">
                  Activa los indicadores que te interesan y ordénalos según tu prioridad
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCustomizeOpen(false)}
                className="p-1.5 rounded-xl hover:bg-white/15"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-2">
              {draftCatalog.map((item, idx) => (
                <div
                  key={item.dashboard_widget_id}
                  className={`flex items-center justify-between gap-3 p-3 rounded-2xl border transition-colors ${
                    item.visible
                      ? "bg-white border-slate-200 shadow-2xs"
                      : "bg-slate-50 border-slate-100 opacity-65"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleDraftVisible(item.dashboard_widget_id)
                      }
                      className={`w-6 h-6 rounded-lg flex items-center justify-center border shrink-0 transition-colors ${
                        item.visible
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "bg-white border-slate-300 text-transparent"
                      }`}
                    >
                      <Check size={14} />
                    </button>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-800 uppercase truncate">
                        {item.nombre}
                      </p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase">
                        {item.categoria} ·{" "}
                        {item.tipo === "card"
                          ? "Tarjeta KPI"
                          : item.tipo === "table"
                          ? "Tabla"
                          : "Gráfico"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <select
                      value={Number(item.ancho || 4)}
                      onChange={(e) =>
                        handleChangeDraftWidth(
                          item.dashboard_widget_id,
                          Number(e.target.value)
                        )
                      }
                      className="px-2 py-1 rounded-lg border border-slate-200 text-[10px] font-black text-slate-700 bg-slate-50"
                    >
                      <option value={4}>3 por fila</option>
                      <option value={6}>2 por fila</option>
                      <option value={12}>Completo</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleMoveDraft(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-30"
                      title="Subir prioridad"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveDraft(idx, 1)}
                      disabled={idx === draftCatalog.length - 1}
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-30"
                      title="Bajar prioridad"
                    >
                      <ArrowDown size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsCustomizeOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-black uppercase hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveCustomizeModal}
                disabled={savingPrefs}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-black uppercase shadow-md disabled:opacity-50"
              >
                {savingPrefs ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Save size={14} />
                )}
                Guardar Mi Configuración
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
