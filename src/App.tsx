import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Clock,
  Layers,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import { ForecastChart } from './components/ForecastChart';
import { StreamlitDeployView } from './components/StreamlitDeployView';
import {
  forecastAllSkus,
  generateSampleFmcgData,
  parseFmcgCsv,
  recordsToCsv,
  replenishmentToCsv,
  type FmcgRecord,
  type ForecastModelType,
  type PlannerSettings,
  type SkuForecastResult,
  type StockStatus,
} from './lib/forecasting';

type ActiveView = 'planner' | 'replenishment' | 'streamlit';

const MODEL_OPTIONS: ForecastModelType[] = [
  'Linear Trend + Seasonality',
  'Exponential Smoothing',
  '7-Day Moving Average',
];

const SERVICE_LEVELS = [
  { label: '90%', z: 1.28 },
  { label: '95%', z: 1.65 },
  { label: '99%', z: 2.33 },
];

export default function App() {
  const defaultRecords = useMemo(() => generateSampleFmcgData(), []);

  const [activeView, setActiveView] = useState<ActiveView>('planner');
  const [records, setRecords] = useState<FmcgRecord[]>(defaultRecords);
  const [datasetLabel, setDatasetLabel] = useState<string>('Sample FMCG Dataset (8 SKUs · 120 Days)');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [settings, setSettings] = useState<PlannerSettings>({
    model: 'Linear Trend + Seasonality',
    horizonDays: 30,
    serviceLevelZ: 1.65,
    orderingCost: 45,
    holdingRate: 0.2,
  });

  const [selectedSku, setSelectedSku] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(
    () => forecastAllSkus(records, settings),
    [records, settings]
  );

  const activeSkuResult: SkuForecastResult | undefined = useMemo(() => {
    if (results.length === 0) return undefined;
    return results.find((r) => r.sku === selectedSku) ?? results[0];
  }, [results, selectedSku]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(results.map((r) => r.category)));
    return ['All', ...cats];
  }, [results]);

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return results.filter((item) => {
      const matchesQuery =
        !q ||
        item.sku.toLowerCase().includes(q) ||
        item.productName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      const matchesCat = categoryFilter === 'All' || item.category === categoryFilter;
      const matchesStatus = statusFilter === 'All' || item.status === statusFilter;
      return matchesQuery && matchesCat && matchesStatus;
    });
  }, [results, searchQuery, categoryFilter, statusFilter]);

  const kpis = useMemo(() => {
    const totalForecastUnits = results.reduce((sum, r) => sum + r.forecastTotal, 0);
    const reorderAlerts = results.filter(
      (r) => r.status === 'Reorder Now' || r.status === 'Low Stock'
    ).length;
    const totalOrderQty = results.reduce((sum, r) => sum + r.recommendedOrder, 0);
    const totalOrderCost = results.reduce((sum, r) => sum + r.recommendedOrderCost, 0);
    const avgMape =
      results.length > 0
        ? Math.round(
            (results.reduce((sum, r) => sum + r.mape, 0) / results.length) * 10
          ) / 10
        : 0;

    return {
      skuCount: results.length,
      totalForecastUnits,
      reorderAlerts,
      totalOrderQty,
      totalOrderCost,
      avgMape,
    };
  }, [results]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseFmcgCsv(text);
      if (parsed.error) {
        setUploadError(parsed.error);
      } else {
        setUploadError(null);
        setRecords(parsed.records);
        const skuCount = new Set(parsed.records.map((r) => r.sku)).size;
        setDatasetLabel(`${file.name} (${skuCount} SKUs)`);
        setSelectedSku('');
        setCategoryFilter('All');
        setStatusFilter('All');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetSample = () => {
    setRecords(defaultRecords);
    setDatasetLabel('Sample FMCG Dataset (8 SKUs · 120 Days)');
    setUploadError(null);
    setSelectedSku('');
    setCategoryFilter('All');
    setStatusFilter('All');
  };

  const downloadFile = (filename: string, content: string, mime = 'text/csv') => {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderStatusLabel = (status: StockStatus) => {
    if (status === 'Reorder Now') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          Reorder Now
        </span>
      );
    }
    if (status === 'Low Stock') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          Low Stock
        </span>
      );
    }
    if (status === 'Overstock') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
          <Layers className="w-3.5 h-3.5 shrink-0" />
          Overstock
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Optimal
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveView('planner');
          }}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          FMCG Inventory Planner
        </a>

        <nav className="flex items-center gap-7 text-sm font-medium">
          <button
            type="button"
            onClick={() => setActiveView('planner')}
            className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'planner'
                ? 'border-teal-700 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Forecasting
          </button>
          <button
            type="button"
            onClick={() => setActiveView('replenishment')}
            className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'replenishment'
                ? 'border-teal-700 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Replenishment Plan
          </button>
          <button
            type="button"
            onClick={() => setActiveView('streamlit')}
            className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'streamlit'
                ? 'border-teal-700 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Streamlit Cloud
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={() =>
              downloadFile(
                'fmcg_replenishment_plan.csv',
                replenishmentToCsv(results, settings.horizonDays)
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
            Export Plan CSV
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Left Sidebar: Data & Model Parameters */}
        {activeView !== 'streamlit' && (
          <aside className="w-full lg:w-[272px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-5 space-y-6">
            {/* Dataset Section */}
            <div>
              <h2 className="text-xs font-semibold text-slate-500 tracking-wide mb-2.5">
                01. FMCG Sales Data
              </h2>
              <p className="text-xs text-slate-700 font-medium mb-3 leading-relaxed">
                {datasetLabel}
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileUpload}
                className="hidden"
              />

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Sales CSV
                </button>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile('sample_fmcg_data.csv', recordsToCsv(defaultRecords))
                    }
                    className="text-xs text-teal-700 hover:text-teal-800 hover:underline cursor-pointer"
                  >
                    Sample CSV template
                  </button>
                  <button
                    type="button"
                    onClick={handleResetSample}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                </div>
              </div>

              {uploadError && (
                <p className="mt-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2">
                  {uploadError}
                </p>
              )}

              <p className="mt-2.5 text-[11px] text-slate-500 leading-relaxed">
                Columns: <span className="font-mono">date, sku, sales</span> (optional: <span className="font-mono">current_stock, lead_time_days, unit_cost</span>)
              </p>
            </div>

            <div className="border-t border-slate-200 pt-5 space-y-4">
              <h2 className="text-xs font-semibold text-slate-500 tracking-wide">
                02. Forecasting Model
              </h2>

              <div>
                <label
                  htmlFor="model-select"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Algorithm
                </label>
                <select
                  id="model-select"
                  value={settings.model}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      model: e.target.value as ForecastModelType,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                >
                  {MODEL_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="horizon-range" className="font-medium text-slate-700">
                    Forecast Horizon
                  </label>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {settings.horizonDays} days
                  </span>
                </div>
                <input
                  id="horizon-range"
                  type="range"
                  min={7}
                  max={60}
                  step={1}
                  value={settings.horizonDays}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      horizonDays: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-teal-700 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-slate-400 font-mono">
                  <span>7d</span>
                  <span>30d</span>
                  <span>60d</span>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-5 space-y-4">
              <h2 className="text-xs font-semibold text-slate-500 tracking-wide">
                03. Inventory Parameters
              </h2>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">
                  Target Service Level
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
                  {SERVICE_LEVELS.map((lvl) => (
                    <button
                      key={lvl.label}
                      type="button"
                      onClick={() =>
                        setSettings((s) => ({ ...s, serviceLevelZ: lvl.z }))
                      }
                      className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer tabular-nums ${
                        settings.serviceLevelZ === lvl.z
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="order-cost" className="font-medium text-slate-700">
                    Ordering Cost (PO)
                  </label>
                  <span className="font-mono text-slate-900 tabular-nums">
                    ${settings.orderingCost}
                  </span>
                </div>
                <input
                  id="order-cost"
                  type="number"
                  min={5}
                  max={500}
                  step={5}
                  value={settings.orderingCost}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      orderingCost: Math.max(5, Number(e.target.value) || 5),
                    }))
                  }
                  className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 tabular-nums"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="holding-rate" className="font-medium text-slate-700">
                    Annual Holding Cost
                  </label>
                  <span className="font-mono text-slate-900 tabular-nums">
                    {Math.round(settings.holdingRate * 100)}%
                  </span>
                </div>
                <input
                  id="holding-rate"
                  type="range"
                  min={10}
                  max={40}
                  step={5}
                  value={Math.round(settings.holdingRate * 100)}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      holdingRate: Number(e.target.value) / 100,
                    }))
                  }
                  className="w-full accent-teal-700 cursor-pointer"
                />
              </div>
            </div>
          </aside>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 p-6 lg:p-8 max-w-[1280px] mx-auto w-full space-y-6">
          {/* Page Title Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight text-balance">
                Machine Learning Based Demand Forecasting and Inventory Optimization
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                FMCG demand planning, safety stock calculation, and EOQ replenishment schedule.
              </p>
            </div>
            {activeView !== 'streamlit' && (
              <button
                type="button"
                onClick={() => setActiveView('streamlit')}
                className="text-xs font-medium text-teal-800 hover:text-teal-900 hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
              >
                Get Streamlit Cloud Python files →
              </button>
            )}
          </div>

          {activeView === 'streamlit' ? (
            <StreamlitDeployView />
          ) : (
            <>
              {/* 4-Column KPI Summary Strip */}
              <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
                <div className="p-4 sm:p-5">
                  <div className="text-xs text-slate-500 font-medium">SKUs Tracked</div>
                  <div className="mt-1.5 text-2xl font-semibold font-mono text-slate-900 tabular-nums">
                    {kpis.skuCount}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Avg validation MAPE {kpis.avgMape}%
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  <div className="text-xs text-slate-500 font-medium">
                    {settings.horizonDays}-Day Forecast Demand
                  </div>
                  <div className="mt-1.5 text-2xl font-semibold font-mono text-slate-900 tabular-nums">
                    {kpis.totalForecastUnits.toLocaleString()}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">Projected units sold</div>
                </div>

                <div className="p-4 sm:p-5">
                  <div className="text-xs text-slate-500 font-medium">Reorder Alerts</div>
                  <div className="mt-1.5 text-2xl font-semibold font-mono text-slate-900 tabular-nums">
                    {kpis.reorderAlerts}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    At or near reorder point
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  <div className="text-xs text-slate-500 font-medium">
                    Recommended Order Qty
                  </div>
                  <div className="mt-1.5 text-2xl font-semibold font-mono text-teal-800 tabular-nums">
                    {kpis.totalOrderQty.toLocaleString()}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                    Est. PO value ${kpis.totalOrderCost.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Forecasting Chart Section (shown in Planner view) */}
              {activeView === 'planner' && activeSkuResult && (
                <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                    <div className="flex items-center gap-3">
                      <label
                        htmlFor="sku-select"
                        className="text-xs font-medium text-slate-600 whitespace-nowrap"
                      >
                        Inspect SKU
                      </label>
                      <select
                        id="sku-select"
                        value={activeSkuResult.sku}
                        onChange={(e) => setSelectedSku(e.target.value)}
                        className="px-3 py-1.5 text-sm font-medium bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                      >
                        {results.map((r) => (
                          <option key={r.sku} value={r.sku}>
                            {r.sku} — {r.productName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-4 text-xs">
                      {renderStatusLabel(activeSkuResult.status)}
                      <span className="text-slate-300">|</span>
                      <span className="text-slate-600 font-mono tabular-nums">
                        Lead Time: {activeSkuResult.leadTimeDays}d
                      </span>
                      <span className="text-slate-300">|</span>
                      <span className="text-slate-600 font-mono tabular-nums">
                        MAPE: {activeSkuResult.mape}%
                      </span>
                    </div>
                  </div>

                  {/* Chart */}
                  <ForecastChart
                    skuResult={activeSkuResult}
                    modelName={settings.model}
                    horizonDays={settings.horizonDays}
                  />

                  {/* SKU Optimization Formulas Summary Row */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-4 border-t border-slate-200">
                    <div>
                      <div className="text-xs text-slate-500">Current Stock</div>
                      <div className="mt-1 text-base font-semibold font-mono text-slate-900 tabular-nums">
                        {activeSkuResult.currentStock.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Avg Daily Demand</div>
                      <div className="mt-1 text-base font-semibold font-mono text-slate-900 tabular-nums">
                        {activeSkuResult.avgDailyDemand}/day
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Safety Stock</div>
                      <div className="mt-1 text-base font-semibold font-mono text-slate-900 tabular-nums">
                        {activeSkuResult.safetyStock.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Reorder Point</div>
                      <div className="mt-1 text-base font-semibold font-mono text-slate-900 tabular-nums">
                        {activeSkuResult.reorderPoint.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Optimal Order (EOQ)</div>
                      <div className="mt-1 text-base font-semibold font-mono text-teal-800 tabular-nums">
                        {activeSkuResult.eoq.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Days of Cover</div>
                      <div className="mt-1 text-base font-semibold font-mono text-slate-900 tabular-nums">
                        {activeSkuResult.daysOfCover}d
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* Replenishment Schedule Table */}
              <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      FMCG Inventory Replenishment Plan
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Click any SKU row to inspect its demand forecast curve.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search SKU or product..."
                        className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 w-48"
                      />
                    </div>

                    <select
                      aria-label="Filter by category"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat === 'All' ? 'All Categories' : cat}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                      {(['All', 'Reorder Now', 'Low Stock', 'Optimal', 'Overstock'] as const).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setStatusFilter(st)}
                            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              statusFilter === st
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {st}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>

                {filteredResults.length === 0 ? (
                  <div className="p-10 text-center">
                    <p className="text-sm font-medium text-slate-900">
                      No matching FMCG SKUs found
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Adjust your search query or status filter to view replenishment recommendations.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setCategoryFilter('All');
                        setStatusFilter('All');
                      }}
                      className="mt-4 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 cursor-pointer"
                    >
                      Clear Filters
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                          <th className="py-2.5 px-4 whitespace-nowrap">SKU / Product</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Category</th>
                          <th className="py-2.5 px-3 text-right whitespace-nowrap">Stock</th>
                          <th className="py-2.5 px-3 text-right whitespace-nowrap">Avg/Day</th>
                          <th className="py-2.5 px-3 text-right whitespace-nowrap">
                            {settings.horizonDays}d Forecast
                          </th>
                          <th className="py-2.5 px-3 text-right whitespace-nowrap">Safety Stock</th>
                          <th className="py-2.5 px-3 text-right whitespace-nowrap">Reorder Pt</th>
                          <th className="py-2.5 px-3 text-right whitespace-nowrap">EOQ</th>
                          <th className="py-2.5 px-3 text-right whitespace-nowrap">Order Qty</th>
                          <th className="py-2.5 px-3 text-right whitespace-nowrap">Cover</th>
                          <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-xs">
                        {filteredResults.map((row) => {
                          const isSelected = activeSkuResult?.sku === row.sku;
                          return (
                            <tr
                              key={row.sku}
                              onClick={() => {
                                setSelectedSku(row.sku);
                                if (activeView !== 'planner') {
                                  setActiveView('planner');
                                }
                              }}
                              className={`transition-colors cursor-pointer ${
                                isSelected ? 'bg-teal-50/50' : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-2.5 px-4">
                                <div className="font-medium text-slate-900">{row.productName}</div>
                                <div className="text-[11px] font-mono text-slate-500">{row.sku}</div>
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                                {row.category}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                                {row.currentStock.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                {row.avgDailyDemand.toFixed(1)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                                {row.forecastTotal.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                                {row.safetyStock.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 font-medium">
                                {row.reorderPoint.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                                {row.eoq.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-teal-800">
                                {row.recommendedOrder > 0
                                  ? row.recommendedOrder.toLocaleString()
                                  : '—'}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                                {row.daysOfCover}d
                              </td>
                              <td className="py-2.5 px-4">{renderStatusLabel(row.status)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
