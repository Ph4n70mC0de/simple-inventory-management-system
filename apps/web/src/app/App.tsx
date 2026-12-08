import { Box } from "lucide-react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

export function HomeShell() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-12">
      <section className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-4 flex items-center gap-3 text-blue-700">
          <Box className="h-7 w-7" aria-hidden="true" />
          <span className="text-sm font-semibold tracking-wide uppercase">SIMS v1.0</span>
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Simple Inventory Management System</h1>
        <p className="mt-3 text-slate-600">
          Development environment initialized. Application authentication, dashboard, product
          records, stock movements, and reporting will be delivered in subsequent milestones.
        </p>
      </section>
    </main>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="*" element={<HomeShell />} />
      </Routes>
    </BrowserRouter>
  );
}
