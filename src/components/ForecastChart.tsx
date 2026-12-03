import React, { useMemo, useState } from 'react';
import type { ForecastPoint, SkuForecastResult } from '../lib/forecasting';

interface ForecastChartProps {
  skuResult: SkuForecastResult;
  modelName: string;
  horizonDays: number;
}

export const ForecastChart: React.FC<ForecastChartProps> = ({
  skuResult,
  modelName,
  horizonDays,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 880;
  const height = 310;
  const padLeft = 52;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const series = skuResult.series;

  const { minY, maxY, yTicks, xTickIndices, splitIndex } = useMemo(() => {
    let maxVal = 0;
    let minVal = Infinity;
    let split = -1;

    series.forEach((pt, i) => {
      if (pt.actual !== undefined) {
        maxVal = Math.max(maxVal, pt.actual);
        minVal = Math.min(minVal, pt.actual);
        if (pt.forecast !== undefined) split = i;
      }
      if (pt.upper !== undefined) maxVal = Math.max(maxVal, pt.upper);
      if (pt.forecast !== undefined) maxVal = Math.max(maxVal, pt.forecast);
      if (pt.lower !== undefined) minVal = Math.min(minVal, pt.lower);
    });

    if (minVal === Infinity) minVal = 0;
    const rawMin = Math.max(0, Math.floor(minVal * 0.85));
    const rawMax = Math.max(rawMin + 10, Math.ceil(maxVal * 1.12));

    const ticks: number[] = [];
    const step = Math.ceil((rawMax - rawMin) / 4 / 5) * 5 || 5;
    const start = Math.floor(rawMin / step) * step;
    for (let v = start; v <= rawMax + step * 0.5; v += step) {
      ticks.push(v);
    }
    const finalMax = ticks[ticks.length - 1] || rawMax;
    const finalMin = ticks[0] ?? 0;

    const xTicks: number[] = [];
    const total = series.length;
    if (total > 1) {
      const count = 6;
      for (let i = 0; i < count; i++) {
        xTicks.push(Math.round((i * (total - 1)) / (count - 1)));
      }
    }

    return {
      minY: finalMin,
      maxY: finalMax,
      yTicks: ticks,
      xTickIndices: xTicks,
      splitIndex: split,
    };
  }, [series]);

  const xScale = (idx: number) => {
    if (series.length <= 1) return padLeft;
    return padLeft + (idx / (series.length - 1)) * plotW;
  };

  const yScale = (val: number) => {
    const range = Math.max(1, maxY - minY);
    return padTop + plotH - ((val - minY) / range) * plotH;
  };

  const actualPath = useMemo(() => {
    const pts = series
      .map((pt, i) => (pt.actual !== undefined ? `${i === 0 ? 'M' : 'L'} ${xScale(i).toFixed(1)} ${yScale(pt.actual).toFixed(1)}` : null))
      .filter(Boolean);
    return pts.join(' ');
  }, [series, minY, maxY]);

  const forecastPath = useMemo(() => {
    let started = false;
    const pts: string[] = [];
    series.forEach((pt, i) => {
      if (pt.forecast !== undefined) {
        pts.push(`${!started ? 'M' : 'L'} ${xScale(i).toFixed(1)} ${yScale(pt.forecast).toFixed(1)}`);
        started = true;
      }
    });
    return pts.join(' ');
  }, [series, minY, maxY]);

  const confidenceAreaPath = useMemo(() => {
    const upperPts: string[] = [];
    const lowerPts: string[] = [];
    series.forEach((pt, i) => {
      if (pt.upper !== undefined && pt.lower !== undefined) {
        upperPts.push(`${xScale(i).toFixed(1)} ${yScale(pt.upper).toFixed(1)}`);
        lowerPts.unshift(`${xScale(i).toFixed(1)} ${yScale(pt.lower).toFixed(1)}`);
      }
    });
    if (upperPts.length === 0) return '';
    return `M ${upperPts.join(' L ')} L ${lowerPts.join(' L ')} Z`;
  }, [series, minY, maxY]);

  const hoveredPoint: ForecastPoint | null =
    hoverIdx !== null && series[hoverIdx] ? series[hoverIdx] : null;

  const formatShortDate = (dateStr: string) => {
    const [, m, d] = dateStr.split('-');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[Number(m) - 1] ?? m} ${Number(d)}`;
  };

  const avgY = yScale(skuResult.avgDailyDemand);

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {skuResult.productName} ({skuResult.sku})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {skuResult.category} · Last 45 days actual sales + {horizonDays}-day {modelName} forecast
          </p>
        </div>
        <div className="flex items-center gap-5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-0.5 bg-slate-800 inline-block" />
            Historical Sales
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-0.5 border-t-2 border-dashed border-teal-700 inline-block" />
            ML Forecast
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2.5 bg-teal-600/15 border border-teal-600/30 inline-block rounded-xs" />
            Confidence Band
          </span>
        </div>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          role="img"
          aria-label={`Demand forecast chart for ${skuResult.productName}`}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Horizontal gridlines */}
          {yTicks.map((tick) => {
            const y = yScale(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[11px] font-mono tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Forecast horizon divider */}
          {splitIndex > 0 && (
            <g>
              <line
                x1={xScale(splitIndex)}
                y1={padTop}
                x2={xScale(splitIndex)}
                y2={height - padBottom}
                stroke="#CBD5E1"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={xScale(splitIndex) + 6}
                y={padTop + 12}
                className="fill-teal-700 text-[10px] font-medium"
              >
                Forecast Start
              </text>
            </g>
          )}

          {/* Average daily forecast reference line */}
          <line
            x1={padLeft}
            y1={avgY}
            x2={width - padRight}
            y2={avgY}
            stroke="#D97706"
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.7"
          />

          {/* Confidence area */}
          {confidenceAreaPath && (
            <path d={confidenceAreaPath} fill="#0F766E" fillOpacity="0.12" />
          )}

          {/* Actual sales line */}
          {actualPath && (
            <path
              d={actualPath}
              fill="none"
              stroke="#1E293B"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Forecast line */}
          {forecastPath && (
            <path
              d={forecastPath}
              fill="none"
              stroke="#0F766E"
              strokeWidth="2.25"
              strokeDasharray="5 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* X axis labels */}
          {xTickIndices.map((idx) => (
            <text
              key={idx}
              x={xScale(idx)}
              y={height - 12}
              textAnchor="middle"
              className="fill-slate-500 text-[11px] font-mono tabular-nums"
            >
              {formatShortDate(series[idx].date)}
            </text>
          ))}

          {/* Hover vertical guide and marker */}
          {hoverIdx !== null && hoveredPoint && (
            <g>
              <line
                x1={xScale(hoverIdx)}
                y1={padTop}
                x2={xScale(hoverIdx)}
                y2={height - padBottom}
                stroke="#94A3B8"
                strokeWidth="1"
              />
              {hoveredPoint.actual !== undefined && (
                <circle
                  cx={xScale(hoverIdx)}
                  cy={yScale(hoveredPoint.actual)}
                  r="4"
                  fill="#1E293B"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              )}
              {hoveredPoint.forecast !== undefined && (
                <circle
                  cx={xScale(hoverIdx)}
                  cy={yScale(hoveredPoint.forecast)}
                  r="4"
                  fill="#0F766E"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              )}
            </g>
          )}

          {/* Invisible hover columns for smooth pointer tracking */}
          {series.map((_, idx) => {
            const colW = plotW / Math.max(1, series.length - 1);
            return (
              <rect
                key={idx}
                x={Math.max(padLeft, xScale(idx) - colW / 2)}
                y={padTop}
                width={colW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(idx)}
              />
            );
          })}
        </svg>

        {/* Tooltip overlay */}
        {hoverIdx !== null && hoveredPoint && (
          <div
            className="pointer-events-none absolute top-2 right-3 bg-white border border-slate-200 rounded-md px-3 py-2 text-xs shadow-sm"
          >
            <div className="font-mono font-medium text-slate-900 mb-1">
              {hoveredPoint.date}
            </div>
            {hoveredPoint.actual !== undefined && (
              <div className="flex items-center justify-between gap-4 text-slate-700">
                <span>Actual Sales</span>
                <span className="font-mono font-semibold tabular-nums">
                  {hoveredPoint.actual} units
                </span>
              </div>
            )}
            {hoveredPoint.forecast !== undefined && (
              <div className="flex items-center justify-between gap-4 text-teal-800">
                <span>ML Forecast</span>
                <span className="font-mono font-semibold tabular-nums">
                  {hoveredPoint.forecast} units
                </span>
              </div>
            )}
            {hoveredPoint.lower !== undefined && hoveredPoint.upper !== undefined && (
              <div className="flex items-center justify-between gap-4 text-slate-500 mt-0.5">
                <span>Range</span>
                <span className="font-mono tabular-nums">
                  {Math.round(hoveredPoint.lower)}–{Math.round(hoveredPoint.upper)}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
