import { lazy, Suspense, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { LoginPage } from "./features/auth/LoginPage";
import { MainLayout } from "./layouts/MainLayout";
import { UserListPage } from "./features/users/UserListPage";
import { RolePage } from "./features/admin/RolePage";
import { ToastProvider } from "./context/ToastContext";
import { ClientListPage } from "./features/clients/pages/ClientListPage";
import { SupplierListPage } from "./features/suppliers/pages/SupplierListPage";
import { BrandListPage } from "./features/brands/pages/BrandListPage";
import { CategoryListPage } from "./features/categories/pages/CategoryListPage";
import { UnitListPage } from "./features/units/pages/UnitListPage";
import { ProductListPage } from "./features/products/pages/ProductListPage";
import { ServiceListPage } from "./features/services/pages/ServiceListPage";
import { CompanySettingsPage } from "./features/settings/pages/CompanySettingsPage";
import { ProfilePage } from "./features/profile/pages/ProfilePage";
import { WarehouseListPage } from "./features/warehouses/pages/WarehouseListPage";
import { InventoryMovementsPage } from "./features/inventory/pages/InventoryMovementsPage";
import { PurchaseListPage } from "./features/purchases/pages/PurchaseListPage";
import { PurchaseFormPage } from "./features/purchases/pages/PurchaseFormPage";
import { PurchaseDetailPage } from "./features/purchases/pages/PurchaseDetailPage";
import { CashSessionPage } from "./features/cash/pages/CashSessionPage";
import { ExpenseListPage } from "./features/expenses/pages/ExpenseListPage";
import { ExpenseCategoryPage } from "./features/expenses/pages/ExpenseCategoryPage";
import { PurchasePaymentListPage } from "./features/purchases/pages/PurchasePaymentListPage";
import { PurchasePaymentDetailPage } from "./features/purchases/pages/PurchasePaymentDetailPage";
import { CashHistoryPage } from "./features/cash/components/CashHistoryPage";
import { ExpenseDetailPage } from "./features/expenses/components/ExpenseDetailPage";
import { useInactivityTimeout } from "./hooks/useInactivityTimeout";
import { CashSessionDetailPage } from "./features/cash/pages/CashSessionDetailPage";
import { CustomerStatementPage } from "./features/clients/pages/CustomerStatementPage";
import { CustomerPortfolioPage } from "./features/portfolio/pages/CustomerPortfolioPage";
import { PortfolioMovementsPage } from "./features/portfolio/pages/PortfolioMovementsPage";
import { StationListPage } from "./features/stations/pages/StationListPage";
import { PumpListPage } from "./features/stations/pages/PumpListPage";
import { HoseListPage } from "./features/stations/pages/HoseListPage";
import { ShiftManagementPage } from "./features/shifts/pages/ShiftManagementPage";
import { IslandInventoryTicketView } from "./features/shifts/pages/IslandInventoryTicketView";
import { ShiftDropReceiptView } from "./features/shifts/pages/ShiftDropReceiptView";
import { LoanReceiptView } from "./features/portfolio/pages/LoanReceiptView";
import { EmployeePaymentReceiptView } from "./features/portfolio/pages/EmployeePaymentReceiptView";
import { ShiftSummaryTicketView } from "./features/shifts/pages/ShiftSummaryTicketView";
import { ShiftSummaryPage } from "./features/shifts/pages/ShiftSummaryPage";
import { ShiftClosingPage } from "./features/shifts/pages/ShiftClosingPage";
import { FuelSalesPage } from "./features/sales/pages/FuelSalesPage";
import { LubricantSalesPage } from "./features/sales/pages/LubricantSalesPage";
import { ShiftHistoryPage } from "./features/shifts/pages/ShiftHistoryPage";
import { FuelPriceListPage } from "./features/stations/pages/FuelPriceListPage";
import { DestinationListPage } from "./features/destinations/pages/DestinationListPage";
import { ShiftApprovalsPage } from "./features/shifts/pages/ShiftApprovalsPage"; 
import { ShiftEditClosingPage } from "./features/shifts/pages/ShiftEditClosingPage";
import { SaleInvoiceView } from "./features/sales/pages/SaleInvoiceView";
import { FuelInvoiceView } from "./features/sales/pages/FuelInvoiceView";
import { Capacitor } from "@capacitor/core";
import { NativeAppManager } from "./components/NativeAppManager";
import { AnimatedSplashScreen } from "./components/AnimatedSplashScreen";

// Code splitting (React.lazy) para rutas pesadas: Dashboard, Reportes, Nómina, Facturación e Inventario Excel
const lazyNamed = (loader, exportName) =>
  lazy(() => loader().then((m) => ({ default: m[exportName] })));

const DashboardPage = lazyNamed(() => import("./features/dashboard/DashboardPage"), "DashboardPage");
const DashboardConfigPage = lazyNamed(() => import("./features/dashboard/Pages/DashboardConfigPage"), "DashboardConfigPage");
const CapitalTrabajoPage = lazyNamed(() => import("./features/reports/pages/CapitalTrabajoPage"), "CapitalTrabajoPage");
const PayrollEmployeesPage = lazyNamed(() => import("./features/payroll/pages/PayrollEmployeesPage"), "PayrollEmployeesPage");
const PayrollPeriodsPage = lazyNamed(() => import("./features/payroll/pages/PayrollPeriodsPage"), "PayrollPeriodsPage");
const PayrollSettlementsPage = lazyNamed(() => import("./features/payroll/pages/PayrollSettlementsPage"), "PayrollSettlementsPage");
const ElectronicPayrollPage = lazyNamed(() => import("./features/payroll/pages/ElectronicPayrollPage"), "ElectronicPayrollPage");
const InvoicingSettingsPage = lazyNamed(() => import("./features/settings/pages/InvoicingSettingsPage"), "InvoicingSettingsPage");
const CatalogMappingsPage = lazyNamed(() => import("./features/settings/pages/CatalogMappingsPage"), "CatalogMappingsPage");
const ResolucionesFacturacionPage = lazyNamed(() => import("./features/settings/pages/ResolucionesFacturacionPage"), "ResolucionesFacturacionPage");
const StockStatusPage = lazyNamed(() => import("./features/inventory/pages/StockStatusPage"), "StockStatusPage");
const SalesListPage = lazyNamed(() => import("./features/sales/pages/SalesListPage"), "SalesListPage");
const SaleDetailPage = lazyNamed(() => import("./features/sales/pages/SaleDetailPage"), "SaleDetailPage");

const PageLoadingFallback = () => (
  <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 p-8">
    <div className="w-8 h-8 rounded-full border-4 border-slate-200 border-t-zinc-900 animate-spin" />
    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
      Cargando módulo...
    </span>
  </div>
);

function App() {
  useInactivityTimeout(300);
  const [showSplash, setShowSplash] = useState(() => Capacitor.isNativePlatform());

  return (
    <ToastProvider>
      <BrowserRouter>
        {showSplash && (
          <AnimatedSplashScreen onFinish={() => setShowSplash(false)} />
        )}
        <NativeAppManager isSplashActive={showSplash} />
        <Suspense fallback={<PageLoadingFallback />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/dashboard"
            element={
              <MainLayout>
                <DashboardPage />
              </MainLayout>
            }
          />

          <Route
            path="/nomina/empleados"
            element={
              <MainLayout>
                <PayrollEmployeesPage />
              </MainLayout>
            }
          />

          <Route
            path="/nomina/periodos"
            element={
              <MainLayout>
                <PayrollPeriodsPage />
              </MainLayout>
            }
          />

          <Route
            path="/nomina/liquidaciones"
            element={
              <MainLayout>
                <PayrollSettlementsPage />
              </MainLayout>
            }
          />

          <Route
            path="/nomina/electronica"
            element={
              <MainLayout>
                <ElectronicPayrollPage />
              </MainLayout>
            }
          />

          <Route
            path="/usuarios"
            element={
              <MainLayout>
                <UserListPage />
              </MainLayout>
            }
          />

          <Route
            path="/roles"
            element={
              <MainLayout>
                <RolePage />
              </MainLayout>
            }
          />

          <Route
            path="/clientes"
            element={
              <MainLayout>
                <ClientListPage />
              </MainLayout>
            }
          />

          <Route
            path="/proveedores"
            element={
              <MainLayout>
                <SupplierListPage />
              </MainLayout>
            }
          />

          <Route
            path="/marcas"
            element={
              <MainLayout>
                <BrandListPage />
              </MainLayout>
            }
          />

          <Route
            path="/categorias"
            element={
              <MainLayout>
                <CategoryListPage />
              </MainLayout>
            }
          />

          <Route
            path="/unidades-medida"
            element={
              <MainLayout>
                <UnitListPage />
              </MainLayout>
            }
          />

          <Route
            path="/productos"
            element={
              <MainLayout>
                <ProductListPage />
              </MainLayout>
            }
          />

          <Route
            path="/servicios"
            element={
              <MainLayout>
                <ServiceListPage />
              </MainLayout>
            }
          />

          <Route
            path="/configuracion"
            element={
              <MainLayout>
                <CompanySettingsPage />
              </MainLayout>
            }
          />

          <Route
            path="/facturacion"
            element={
              <MainLayout>
                <InvoicingSettingsPage />
              </MainLayout>
            }
          />

          <Route
            path="/facturacion/mapeos"
            element={
              <MainLayout>
                <InvoicingSettingsPage initialTab="catalogos" />
              </MainLayout>
            }
          />

          <Route
            path="/facturacion/resoluciones"
            element={
              <MainLayout>
                <InvoicingSettingsPage initialTab="resoluciones" />
              </MainLayout>
            }
          />

          <Route
            path="/perfil"
            element={
              <MainLayout>
                <ProfilePage />
              </MainLayout>
            }
          />

          <Route
            path="/bodegas"
            element={
              <MainLayout>
                <WarehouseListPage />
              </MainLayout>
            }
          />

          <Route
            path="/inventario/movimientos"
            element={
              <MainLayout>
                <InventoryMovementsPage />
              </MainLayout>
            }
          />

          <Route
            path="/inventario/existencias"
            element={
              <MainLayout>
                <StockStatusPage />
              </MainLayout>
            }
          />

          <Route
            path="/compras"
            element={
              <MainLayout>
                <PurchaseListPage />
              </MainLayout>
            }
          />
          <Route
            path="/compras/nueva"
            element={
              <MainLayout>
                <PurchaseFormPage />
              </MainLayout>
            }
          />
          <Route
            path="/compras/editar/:id"
            element={
              <MainLayout>
                <PurchaseFormPage />
              </MainLayout>
            }
          />
          <Route
            path="/compras/:id"
            element={
              <MainLayout>
                <PurchaseDetailPage />
              </MainLayout>
            }
          />

          <Route
            path="/caja"
            element={
              <MainLayout>
                <CashSessionPage />
              </MainLayout>
            }
          />
          <Route
            path="/gastos"
            element={
              <MainLayout>
                <ExpenseListPage />
              </MainLayout>
            }
          />
          <Route
            path="/gastos/categorias"
            element={
              <MainLayout>
                <ExpenseCategoryPage />
              </MainLayout>
            }
          />

          <Route
            path="/pagos-compra"
            element={
              <MainLayout>
                <PurchasePaymentListPage />
              </MainLayout>
            }
          />

          <Route
            path="/pagos-compra/:id"
            element={
              <MainLayout>
                <PurchasePaymentDetailPage />
              </MainLayout>
            }
          />

          <Route
            path="/caja/historico"
            element={
              <MainLayout>
                <CashHistoryPage />
              </MainLayout>
            }
          />

          <Route
            path="/gastos/:id"
            element={
              <MainLayout>
                <ExpenseDetailPage />
              </MainLayout>
            }
          />

          <Route
            path="/caja/historico/:id"
            element={
              <MainLayout>
                <CashSessionDetailPage />
              </MainLayout>
            }
          />

          <Route
            path="/clientes/:id/estado-cuenta"
            element={
              <MainLayout>
                <CustomerStatementPage />
              </MainLayout>
            }
          />

          <Route 
            path="/cartera" 
            element={
              <MainLayout>
                <CustomerPortfolioPage />
              </MainLayout>
            } 
          />

          <Route
            path="/cartera/movimientos"
            element={
              <MainLayout>
                <PortfolioMovementsPage />
              </MainLayout>
            }
          />

          <Route
            path="/estaciones"
            element={
              <MainLayout>
                <StationListPage />
              </MainLayout>
            }
          />

          <Route
            path="/bombas"
            element={
              <MainLayout>
                <PumpListPage />
              </MainLayout>
            }
          />

          <Route
            path="/mangueras"
            element={
              <MainLayout>
                <HoseListPage />
              </MainLayout>
            }
          />

          <Route
            path="/operacion/turnos"
            element={
              <MainLayout>
                <ShiftManagementPage />
              </MainLayout>
            }
          />

          <Route
            path="/turnos-islero/:id/resumen"
            element={
              <MainLayout>
                <ShiftSummaryPage />
              </MainLayout>
            }
          />

          <Route
            path="/turnos-islero/:id/cerrar"
            element={
              <MainLayout>
                <ShiftClosingPage />
              </MainLayout>
            }
          />

          <Route
            path="/ventas/nueva"
            element={
              <MainLayout>
                <FuelSalesPage />
              </MainLayout>
            }
          />

          <Route
            path="/ventas/lubricantes"
            element={
              <MainLayout>
                <LubricantSalesPage />
              </MainLayout>
            }
          />

          <Route
            path="/turnos/historico"
            element={
              <MainLayout>
                <ShiftHistoryPage />
              </MainLayout>
            }
          />

          <Route
            path="/precios-combustible"
            element={
              <MainLayout>
                <FuelPriceListPage />
              </MainLayout>
            }
          />

          <Route
            path="/destinos-recaudo"
            element={
              <MainLayout>
                <DestinationListPage />
              </MainLayout>
            }
          />

          <Route
            path="/dashboardconfiguracion"
            element={
              <MainLayout>
                <DashboardConfigPage />
              </MainLayout>
            }
          />

          <Route
            path="/ventas"
            element={
              <MainLayout>
                <SalesListPage />
              </MainLayout>
            }
          />

          <Route
            path="/ventas/:id"
            element={
              <MainLayout>
                <SaleDetailPage />
              </MainLayout>
            }
          />

          <Route 
            path="/reportes/capital-trabajo" 
            element={
              <MainLayout>
                <CapitalTrabajoPage />
              </MainLayout>
            } 
          />

          <Route
            path="/turnos/aprobaciones"
            element={
              <MainLayout>
                <ShiftApprovalsPage />
              </MainLayout>
            }
          />

          <Route 
            path="/turnos-islero/:id/editar-cierre" 
            element={
              <MainLayout>
                <ShiftEditClosingPage />
              </MainLayout>
            } 
          />
          
          <Route 
            path="/operacion/factura-venta" 
            element={
              <MainLayout>
                <SaleInvoiceView />
              </MainLayout>
            } 
          />

          <Route 
            path="/operacion/factura-combustible" 
            element={
              <MainLayout>
                <FuelInvoiceView />
              </MainLayout>
            } 
          />

          <Route
            path="/operacion/inventario-isla"
            element={
              <MainLayout>
                <IslandInventoryTicketView />
              </MainLayout>
            }
          />

          <Route
            path="/operacion/descargue-comprobante"
            element={
              <MainLayout>
                <ShiftDropReceiptView />
              </MainLayout>
            }
          />

          <Route
            path="/cartera/prestamo-comprobante"
            element={
              <MainLayout>
                <LoanReceiptView />
              </MainLayout>
            }
          />

          <Route
            path="/cartera/empleados/comprobante"
            element={
              <MainLayout>
                <EmployeePaymentReceiptView />
              </MainLayout>
            }
          />

          <Route
            path="/operacion/turno-comprobante/:id"
            element={
              <MainLayout>
                <ShiftSummaryTicketView />
              </MainLayout>
            }
          />

          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
