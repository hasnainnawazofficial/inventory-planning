export type ForecastModelType =
  | 'Linear Trend + Seasonality'
  | 'Exponential Smoothing'
  | '7-Day Moving Average';

export type StockStatus = 'Reorder Now' | 'Low Stock' | 'Optimal' | 'Overstock';

export interface FmcgRecord {
  date: string; // YYYY-MM-DD
  sku: string;
  productName: string;
  category: string;
  sales: number;
  unitCost: number;
  currentStock: number;
  leadTimeDays: number;
}

export interface ForecastPoint {
  date: string;
  actual?: number;
  forecast?: number;
  lower?: number;
  upper?: number;
}

export interface PlannerSettings {
  model: ForecastModelType;
  horizonDays: number;
  serviceLevelZ: number;
  orderingCost: number;
  holdingRate: number;
}

export interface SkuForecastResult {
  sku: string;
  productName: string;
  category: string;
  unitCost: number;
  currentStock: number;
  leadTimeDays: number;
  avgDailyDemand: number;
  demandStd: number;
  forecastTotal: number;
  safetyStock: number;
  reorderPoint: number;
  eoq: number;
  daysOfCover: number;
  recommendedOrder: number;
  recommendedOrderCost: number;
  status: StockStatus;
  mae: number;
  mape: number;
  series: ForecastPoint[];
}

// Deterministic pseudo-random generator for consistent sample data
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalRandom(rand: () => number): number {
  const u1 = Math.max(1e-7, rand());
  const u2 = rand();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function getDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sun ... 6 = Sat
}

export function generateSampleFmcgData(): FmcgRecord[] {
  const rand = mulberry32(42);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const totalDays = 120;

  const skus = [
    {
      sku: 'MILK-1L-UHT',
      productName: 'Fresh UHT Milk 1L',
      category: 'Dairy',
      baseDemand: 145,
      trend: 0.24,
      weekendBoost: 1.18,
      unitCost: 1.4,
      currentStock: 620,
      leadTimeDays: 4,
    },
    {
      sku: 'COLA-500ML',
      productName: 'Sparkling Cola 500ml',
      category: 'Beverages',
      baseDemand: 210,
      trend: 0.35,
      weekendBoost: 1.32,
      unitCost: 0.65,
      currentStock: 2150,
      leadTimeDays: 5,
    },
    {
      sku: 'CHIPS-150G',
      productName: 'Classic Salted Chips 150g',
      category: 'Snacks',
      baseDemand: 120,
      trend: 0.16,
      weekendBoost: 1.28,
      unitCost: 0.9,
      currentStock: 920,
      leadTimeDays: 6,
    },
    {
      sku: 'SOAP-3PACK',
      productName: 'Herbal Bath Soap 3-Pack',
      category: 'Personal Care',
      baseDemand: 78,
      trend: 0.08,
      weekendBoost: 1.1,
      unitCost: 1.85,
      currentStock: 6800,
      leadTimeDays: 7,
    },
    {
      sku: 'DETERGENT-2KG',
      productName: 'Laundry Detergent 2kg',
      category: 'Household',
      baseDemand: 68,
      trend: 0.14,
      weekendBoost: 1.15,
      unitCost: 3.2,
      currentStock: 310,
      leadTimeDays: 7,
    },
    {
      sku: 'YOGURT-400G',
      productName: 'Natural Greek Yogurt 400g',
      category: 'Dairy',
      baseDemand: 95,
      trend: 0.2,
      weekendBoost: 1.22,
      unitCost: 1.65,
      currentStock: 340,
      leadTimeDays: 3,
    },
    {
      sku: 'JUICE-1L-MANGO',
      productName: 'Tropical Mango Nectar 1L',
      category: 'Beverages',
      baseDemand: 112,
      trend: 0.18,
      weekendBoost: 1.24,
      unitCost: 1.25,
      currentStock: 1450,
      leadTimeDays: 5,
    },
    {
      sku: 'BISCUIT-200G',
      productName: 'Wholewheat Biscuits 200g',
      category: 'Snacks',
      baseDemand: 135,
      trend: 0.11,
      weekendBoost: 1.16,
      unitCost: 0.85,
      currentStock: 1080,
      leadTimeDays: 6,
    },
  ];

  const records: FmcgRecord[] = [];
  for (const item of skus) {
    for (let i = 0; i < totalDays; i++) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - (totalDays - 1 - i));
      const dateStr = formatDate(dt);
      const dow = dt.getDay();
      const isWeekend = dow === 0 || dow === 5 || dow === 6;
      const seasonal = 1 + 0.08 * Math.sin((2 * Math.PI * i) / 30);
      const noise = normalRandom(rand) * item.baseDemand * 0.085;
      const rawSales =
        (item.baseDemand + item.trend * i) *
          seasonal *
          (isWeekend ? item.weekendBoost : 1) +
        noise;

      records.push({
        date: dateStr,
        sku: item.sku,
        productName: item.productName,
        category: item.category,
        sales: Math.max(5, Math.round(rawSales)),
        unitCost: item.unitCost,
        currentStock: item.currentStock,
        leadTimeDays: item.leadTimeDays,
      });
    }
  }
  return records;
}

// Solve linear system A * x = b using Gaussian elimination with partial pivoting
function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, idx) => [...row, b[idx]]);

  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(M[k][i]) > Math.abs(M[maxRow][i])) {
        maxRow = k;
      }
    }
    [M[i], M[maxRow]] = [M[maxRow], M[i]];

    const pivot = M[i][i];
    if (Math.abs(pivot) < 1e-10) continue;

    for (let k = i + 1; k < n; k++) {
      const factor = M[k][i] / pivot;
      for (let j = i; j <= n; j++) {
        M[k][j] -= factor * M[i][j];
      }
    }
  }

  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = M[i][n];
    for (let j = i + 1; j < n; j++) {
      sum -= M[i][j] * x[j];
    }
    x[i] = Math.abs(M[i][i]) > 1e-10 ? sum / M[i][i] : 0;
  }
  return x;
}

function buildFeatureVector(dayIdx: number, dateStr: string): number[] {
  const dow = getDayOfWeek(dateStr);
  const isWeekend = dow === 0 || dow === 5 || dow === 6 ? 1 : 0;
  return [
    1,
    dayIdx / 100,
    isWeekend,
    Math.sin((2 * Math.PI * dayIdx) / 30),
    Math.cos((2 * Math.PI * dayIdx) / 30),
    Math.sin((2 * Math.PI * dow) / 7),
    Math.cos((2 * Math.PI * dow) / 7),
  ];
}

function fitRidgeRegression(
  dates: string[],
  y: number[],
  startIdx = 0,
  lambda = 0.2
): number[] {
  const p = 7;
  const XTX: number[][] = Array.from({ length: p }, () => new Array(p).fill(0));
  const XTy: number[] = new Array(p).fill(0);

  for (let i = 0; i < y.length; i++) {
    const x = buildFeatureVector(startIdx + i, dates[i]);
    for (let r = 0; r < p; r++) {
      XTy[r] += x[r] * y[i];
      for (let c = 0; c < p; c++) {
        XTX[r][c] += x[r] * x[c];
      }
    }
  }
  for (let r = 1; r < p; r++) {
    XTX[r][r] += lambda;
  }

  return solveLinearSystem(XTX, XTy);
}

function predictRidge(weights: number[], dayIdx: number, dateStr: string): number {
  const x = buildFeatureVector(dayIdx, dateStr);
  let pred = 0;
  for (let i = 0; i < weights.length; i++) {
    pred += weights[i] * x[i];
  }
  return Math.max(0, pred);
}

function fitAndPredictExponentialSmoothing(
  y: number[],
  steps: number,
  alpha = 0.35,
  beta = 0.08
): number[] {
  if (y.length === 0) return new Array(steps).fill(0);
  if (y.length === 1) return new Array(steps).fill(y[0]);

  let level = y[0];
  let trend = (y[Math.min(y.length - 1, 6)] - y[0]) / Math.max(1, Math.min(y.length - 1, 6));

  for (let i = 1; i < y.length; i++) {
    const prevLevel = level;
    level = alpha * y[i] + (1 - alpha) * (level + trend);
    trend = beta * (level - prevLevel) + (1 - beta) * trend;
  }

  const preds: number[] = [];
  for (let h = 1; h <= steps; h++) {
    preds.push(Math.max(0, level + h * trend * 0.6));
  }
  return preds;
}

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function stdDev(arr: number[]): number {
  if (arr.length <= 1) return 0;
  const m = mean(arr);
  const variance = arr.reduce((acc, v) => acc + (v - m) ** 2, 0) / arr.length;
  return Math.sqrt(variance);
}

export function forecastAllSkus(
  records: FmcgRecord[],
  settings: PlannerSettings
): SkuForecastResult[] {
  const grouped = new Map<string, FmcgRecord[]>();
  for (const r of records) {
    const list = grouped.get(r.sku) ?? [];
    list.push(r);
    grouped.set(r.sku, list);
  }

  const results: SkuForecastResult[] = [];

  for (const [sku, rows] of grouped.entries()) {
    const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
    const latest = sorted[sorted.length - 1];
    const dates = sorted.map((r) => r.date);
    const sales = sorted.map((r) => r.sales);
    const n = sorted.length;

    const valWindow = Math.min(14, Math.max(3, Math.floor(n * 0.2)));
    const trainEnd = Math.max(3, n - valWindow);
    const trainDates = dates.slice(0, trainEnd);
    const trainSales = sales.slice(0, trainEnd);
    const valDates = dates.slice(trainEnd);
    const valSales = sales.slice(trainEnd);

    let valPreds: number[] = [];
    let futurePreds: number[] = [];
    const futureDates: string[] = [];
    for (let h = 1; h <= settings.horizonDays; h++) {
      futureDates.push(addDays(latest.date, h));
    }

    if (settings.model === 'Linear Trend + Seasonality') {
      const valWeights = fitRidgeRegression(trainDates, trainSales, 0);
      valPreds = valDates.map((d, idx) => predictRidge(valWeights, trainEnd + idx, d));

      const fullWeights = fitRidgeRegression(dates, sales, 0);
      futurePreds = futureDates.map((d, idx) => predictRidge(fullWeights, n + idx, d));
    } else if (settings.model === 'Exponential Smoothing') {
      valPreds = fitAndPredictExponentialSmoothing(trainSales, valDates.length);
      futurePreds = fitAndPredictExponentialSmoothing(sales, settings.horizonDays);
    } else {
      const trainMa = mean(trainSales.slice(-7));
      valPreds = new Array(valDates.length).fill(trainMa);
      const fullMa = mean(sales.slice(-7));
      futurePreds = new Array(settings.horizonDays).fill(fullMa);
    }

    const errors = valSales.map((actual, i) => Math.abs(actual - (valPreds[i] ?? actual)));
    const sqErrors = valSales.map((actual, i) => (actual - (valPreds[i] ?? actual)) ** 2);
    const pctErrors = valSales.map((actual, i) =>
      actual > 0 ? Math.abs(actual - (valPreds[i] ?? actual)) / actual : 0
    );

    const mae = valSales.length > 0 ? mean(errors) : 0;
    const rmse = valSales.length > 0 ? Math.sqrt(mean(sqErrors)) : stdDev(sales);
    const mape = valSales.length > 0 ? mean(pctErrors) * 100 : 0;

    const avgDailyDemand = mean(futurePreds);
    const demandStd = stdDev(sales.slice(-30));
    const leadTime = Math.max(1, latest.leadTimeDays);
    const safetyStock = Math.round(
      settings.serviceLevelZ * demandStd * Math.sqrt(leadTime)
    );
    const reorderPoint = Math.round(avgDailyDemand * leadTime + safetyStock);

    const annualDemand = avgDailyDemand * 365;
    const holdingCostPerUnit = Math.max(0.05, latest.unitCost * settings.holdingRate);
    const eoq = Math.max(
      1,
      Math.round(Math.sqrt((2 * annualDemand * settings.orderingCost) / holdingCostPerUnit))
    );

    const forecastTotal = Math.round(futurePreds.reduce((a, b) => a + b, 0));
    const daysOfCover = latest.currentStock / Math.max(0.1, avgDailyDemand);

    let status: StockStatus = 'Optimal';
    if (latest.currentStock <= reorderPoint) {
      status = 'Reorder Now';
    } else if (latest.currentStock <= reorderPoint * 1.25) {
      status = 'Low Stock';
    } else if (daysOfCover > settings.horizonDays * 2.2) {
      status = 'Overstock';
    }

    const recommendedOrder =
      status === 'Reorder Now' || status === 'Low Stock' ? eoq : 0;

    // Build combined timeline (last 45 days actual + forecast horizon)
    const historyWindow = sorted.slice(-45);
    const series: ForecastPoint[] = historyWindow.map((pt) => ({
      date: pt.date,
      actual: pt.sales,
    }));

    // Bridge last actual point into forecast line for visual continuity
    const bridgeMargin = Math.max(4, rmse * 1.45);
    if (series.length > 0) {
      const lastPt = series[series.length - 1];
      lastPt.forecast = lastPt.actual;
      lastPt.lower = lastPt.actual;
      lastPt.upper = lastPt.actual;
    }

    futureDates.forEach((d, idx) => {
      const f = Math.round(futurePreds[idx] * 10) / 10;
      const spread = bridgeMargin * (1 + idx * 0.012);
      series.push({
        date: d,
        forecast: f,
        lower: Math.max(0, Math.round((f - spread) * 10) / 10),
        upper: Math.round((f + spread) * 10) / 10,
      });
    });

    results.push({
      sku,
      productName: latest.productName,
      category: latest.category,
      unitCost: latest.unitCost,
      currentStock: latest.currentStock,
      leadTimeDays: latest.leadTimeDays,
      avgDailyDemand: Math.round(avgDailyDemand * 10) / 10,
      demandStd: Math.round(demandStd * 10) / 10,
      forecastTotal,
      safetyStock,
      reorderPoint,
      eoq,
      daysOfCover: Math.round(daysOfCover * 10) / 10,
      recommendedOrder,
      recommendedOrderCost: Math.round(recommendedOrder * latest.unitCost),
      status,
      mae: Math.round(mae * 10) / 10,
      mape: Math.round(mape * 10) / 10,
      series,
    });
  }

  // Sort urgent items first
  const priority: Record<StockStatus, number> = {
    'Reorder Now': 0,
    'Low Stock': 1,
    Optimal: 2,
    Overstock: 3,
  };
  return results.sort((a, b) => priority[a.status] - priority[b.status]);
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

export function parseFmcgCsv(csvText: string): {
  records: FmcgRecord[];
  error?: string;
} {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    return { records: [], error: 'CSV file appears empty or missing data rows.' };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
  const findCol = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));

  const dateIdx = findCol(['date', 'order_date', 'day', 'ds']);
  const skuIdx = findCol(['sku', 'sku_id', 'item', 'item_id', 'product_id']);
  const salesIdx = findCol(['sales', 'units_sold', 'demand', 'quantity', 'qty', 'y']);

  if (dateIdx === -1 || skuIdx === -1 || salesIdx === -1) {
    return {
      records: [],
      error: 'CSV must include columns: date, sku, and sales.',
    };
  }

  const nameIdx = findCol(['product_name', 'product', 'name', 'description']);
  const catIdx = findCol(['category', 'dept', 'department', 'group']);
  const costIdx = findCol(['unit_cost', 'cost', 'price']);
  const stockIdx = findCol(['current_stock', 'stock', 'inventory', 'on_hand']);
  const leadIdx = findCol(['lead_time_days', 'lead_time', 'leadtime']);

  const records: FmcgRecord[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < 3) continue;

    const rawDate = cols[dateIdx]?.slice(0, 10);
    const sku = cols[skuIdx];
    const sales = Number(cols[salesIdx]);

    if (!rawDate || !sku || Number.isNaN(sales)) continue;

    records.push({
      date: rawDate,
      sku,
      productName: nameIdx !== -1 && cols[nameIdx] ? cols[nameIdx] : sku,
      category: catIdx !== -1 && cols[catIdx] ? cols[catIdx] : 'FMCG',
      sales: Math.max(0, sales),
      unitCost: costIdx !== -1 && !Number.isNaN(Number(cols[costIdx])) ? Number(cols[costIdx]) : 1.5,
      currentStock:
        stockIdx !== -1 && !Number.isNaN(Number(cols[stockIdx])) ? Number(cols[stockIdx]) : 350,
      leadTimeDays:
        leadIdx !== -1 && !Number.isNaN(Number(cols[leadIdx])) ? Number(cols[leadIdx]) : 5,
    });
  }

  if (records.length === 0) {
    return { records: [], error: 'No valid rows could be parsed from the CSV.' };
  }

  return { records };
}

export function recordsToCsv(records: FmcgRecord[]): string {
  const header = 'date,sku,product_name,category,sales,unit_cost,current_stock,lead_time_days';
  const rows = records.map(
    (r) =>
      `${r.date},${r.sku},"${r.productName.replace(/"/g, '""')}",${r.category},${r.sales},${r.unitCost},${r.currentStock},${r.leadTimeDays}`
  );
  return [header, ...rows].join('\n');
}

export function replenishmentToCsv(
  results: SkuForecastResult[],
  horizonDays: number
): string {
  const header = [
    'sku',
    'product_name',
    'category',
    'current_stock',
    'avg_daily_demand',
    `forecast_${horizonDays}d_units`,
    'safety_stock',
    'reorder_point',
    'eoq_units',
    'recommended_order_qty',
    'estimated_order_cost_usd',
    'days_of_cover',
    'status',
    'validation_mape_pct',
  ].join(',');

  const rows = results.map((r) =>
    [
      r.sku,
      `"${r.productName.replace(/"/g, '""')}"`,
      r.category,
      r.currentStock,
      r.avgDailyDemand,
      r.forecastTotal,
      r.safetyStock,
      r.reorderPoint,
      r.eoq,
      r.recommendedOrder,
      r.recommendedOrderCost,
      r.daysOfCover,
      r.status,
      r.mape,
    ].join(',')
  );

  return [header, ...rows].join('\n');
}
