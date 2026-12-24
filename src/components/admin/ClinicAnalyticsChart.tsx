"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface DayMetricPoint {
  day: string;
  bookings: number;
  revenue: number;
}

export function ClinicAnalyticsChart({
  data,
  currencySymbol,
}: {
  data: DayMetricPoint[];
  currencySymbol: string;
}) {
  return (
    <div className="h-64 w-full" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 12, left: -8, bottom: 0 }}
        >
          <defs>
            <linearGradient id="shifaRevGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0D9488" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#0D9488" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#E2E8F0"
          />
          <XAxis
            dataKey="day"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 12, fill: "#64748B" }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 12, fill: "#64748B" }}
            tickFormatter={(v) => `${v}`}
          />
          <Tooltip
            formatter={(value, name) =>
              name === "revenue"
                ? [`${value} ${currencySymbol}`, "Revenue"]
                : [value, "Bookings"]
            }
            contentStyle={{
              borderRadius: 12,
              border: "1px solid #E2E8F0",
              boxShadow: "0 10px 25px rgba(15,23,42,0.08)",
              fontSize: 12,
            }}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="#0D9488"
            strokeWidth={2.5}
            fillOpacity={1}
            fill="url(#shifaRevGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
