import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

const COUNT_CODES = new Set([
  "clientes_totales",
  "clientes_nuevos",
  "productos_activos",
  "productos_bajo_stock",
  "cajas_abiertas",
  "turnos_abiertos",
]);

export const isCurrencyWidget = (codigo) => !COUNT_CODES.has(codigo);

export const formatKpiValue = (codigo, rawVal) => {
  if (rawVal === null || rawVal === undefined) return "0";
  if (typeof rawVal === "string" && isNaN(Number(rawVal))) return rawVal;
  const num = Number(rawVal);
  if (isNaN(num)) return String(rawVal);

  if (isCurrencyWidget(codigo)) {
    const prefix = num < 0 ? "-$" : "$";
    return `${prefix} ${Math.abs(num).toLocaleString("es-CO", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  }

  return num.toLocaleString("es-CO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
};

const extractChartRows = (data) => {
  if (!data) return [];
  if (Array.isArray(data.items) && data.items.length > 0) {
    return data.items;
  }
  if (Array.isArray(data.labels) && Array.isArray(data.values)) {
    return data.labels.map((label, i) => ({
      Concepto: label,
      Valor: Number(data.values[i] ?? 0),
    }));
  }
  if (Array.isArray(data.labels) && Array.isArray(data.series)) {
    return data.labels.map((label, i) => {
      const row = { Concepto: label };
      data.series.forEach((s) => {
        row[s.name || "Valor"] = Number(s.data?.[i] ?? 0);
      });
      return row;
    });
  }
  return [];
};

const formatCell = (val) => {
  if (val === null || val === undefined) return "";
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
};

const sanitizeSheetName = (name, usedNames) => {
  let clean = String(name || "Hoja")
    .replace(/[\\/?*[\]:]/g, "")
    .trim()
    .slice(0, 28);
  if (!clean) clean = "Indicador";
  let finalName = clean;
  let counter = 2;
  while (usedNames.has(finalName.toLowerCase())) {
    finalName = `${clean.slice(0, 25)} ${counter}`;
    counter++;
  }
  usedNames.add(finalName.toLowerCase());
  return finalName;
};

/**
 * Exporta a PDF los indicadores activos del usuario en su orden exacto.
 */
export const exportDashboardToPdf = ({
  widgets = [],
  fechaDesde,
  fechaHasta,
  usuarioNombre = "Usuario",
  empresaNombre = "ESTACIÓN DE SERVICIO",
}) => {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Encabezado corporativo
  doc.setFillColor(24, 24, 27);
  doc.rect(0, 0, pageWidth, 28, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(String(empresaNombre).toUpperCase(), 14, 12);

  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.text("INFORME DE INDICADORES DEL DASHBOARD", 14, 18.5);
  doc.text(`Periodo: ${fechaDesde} al ${fechaHasta}`, 14, 23.5);

  doc.setFontSize(8);
  doc.text(
    `Generado: ${new Date().toLocaleString("es-CO")} · Por: ${usuarioNombre}`,
    pageWidth - 14,
    23.5,
    { align: "right" }
  );

  let currentY = 35;

  // 1. Tabla consolidada de KPIs (tipo card)
  const kpiWidgets = widgets.filter((w) => w.tipo === "card");
  if (kpiWidgets.length > 0) {
    doc.setTextColor(24, 24, 27);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.text("RESUMEN DE INDICADORES CLAVE (KPIs)", 14, currentY);
    currentY += 3;

    autoTable(doc, {
      startY: currentY,
      head: [["#", "Indicador", "Categoría", "Valor", "Detalle"]],
      body: kpiWidgets.map((w, idx) => [
        idx + 1,
        w.nombre,
        String(w.categoria || "").toUpperCase(),
        formatKpiValue(w.codigo, w.data?.valor),
        w.data?.subtitulo || "",
      ]),
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      headStyles: { fillColor: [24, 24, 27], textColor: 255, fontStyle: "bold" },
      columnStyles: {
        0: { cellWidth: 10, halign: "center" },
        3: { halign: "right", fontStyle: "bold" },
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc.lastAutoTable?.finalY || currentY) + 8;
  }

  // 2. Tablas y gráficos activos
  const detailWidgets = widgets.filter((w) => w.tipo === "table" || w.tipo === "chart");
  detailWidgets.forEach((w) => {
    const rows =
      w.tipo === "table"
        ? Array.isArray(w.data?.items)
          ? w.data.items
          : []
        : extractChartRows(w.data);

    if (rows.length === 0) return;

    if (currentY > 235) {
      doc.addPage();
      currentY = 18;
    }

    doc.setTextColor(24, 24, 27);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(String(w.nombre || "").toUpperCase(), 14, currentY);
    currentY += 3;

    const cols = Object.keys(rows[0]);
    autoTable(doc, {
      startY: currentY,
      head: [cols.map((c) => c.replace(/_/g, " ").toUpperCase())],
      body: rows.map((r) => cols.map((c) => formatCell(r[c]))),
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [51, 65, 85], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc.lastAutoTable?.finalY || currentY) + 8;
  });

  const fileName = `Informe_Dashboard_${fechaDesde}_a_${fechaHasta}.pdf`;
  doc.save(fileName);
};

/**
 * Exporta a Excel (.xlsx) multi-hoja los indicadores activos del usuario en su orden exacto.
 */
export const exportDashboardToExcel = ({
  widgets = [],
  fechaDesde,
  fechaHasta,
  usuarioNombre = "Usuario",
}) => {
  const wb = XLSX.utils.book_new();
  const usedNames = new Set();

  // Hoja 1: Resumen KPIs
  const kpiWidgets = widgets.filter((w) => w.tipo === "card");
  const kpiRows = [
    ["INFORME DE INDICADORES DEL DASHBOARD"],
    [`Periodo: ${fechaDesde} al ${fechaHasta}`, `Generado por: ${usuarioNombre}`, `Fecha: ${new Date().toLocaleString("es-CO")}`],
    [],
    ["#", "Indicador", "Categoría", "Valor Numérico", "Valor Formateado", "Detalle"],
    ...kpiWidgets.map((w, idx) => [
      idx + 1,
      w.nombre,
      String(w.categoria || "").toUpperCase(),
      Number(w.data?.valor ?? 0),
      formatKpiValue(w.codigo, w.data?.valor),
      w.data?.subtitulo || "",
    ]),
  ];

  const wsResumen = XLSX.utils.aoa_to_sheet(kpiRows);
  wsResumen["!cols"] = [
    { wch: 6 },
    { wch: 36 },
    { wch: 16 },
    { wch: 18 },
    { wch: 20 },
    { wch: 36 },
  ];
  const resumenName = sanitizeSheetName("Resumen KPIs", usedNames);
  XLSX.utils.book_append_sheet(wb, wsResumen, resumenName);

  // Hojas adicionales para cada tabla o gráfico activo
  const detailWidgets = widgets.filter((w) => w.tipo === "table" || w.tipo === "chart");
  detailWidgets.forEach((w) => {
    const rows =
      w.tipo === "table"
        ? Array.isArray(w.data?.items)
          ? w.data.items
          : []
        : extractChartRows(w.data);

    if (rows.length === 0) return;

    const ws = XLSX.utils.json_to_sheet(rows);
    const sheetName = sanitizeSheetName(w.nombre, usedNames);
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  });

  const fileName = `Informe_Dashboard_${fechaDesde}_a_${fechaHasta}.xlsx`;
  XLSX.writeFile(wb, fileName);
};
