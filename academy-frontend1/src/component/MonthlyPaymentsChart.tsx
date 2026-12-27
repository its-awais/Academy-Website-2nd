
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import type { MonthlyPayment } from "@/features/dashboard/api";

interface MonthlyPaymentsChartProps {
  data: MonthlyPayment[];
}

// Formats chart values as Pakistani Rupees.
function formatPKR(value: number): string {
  return `PKR ${value.toLocaleString("en-PK")}`;
}

// Displays actual monthly payment totals in a responsive line chart.
export default function MonthlyPaymentsChart({
  data,
}: MonthlyPaymentsChartProps) {
  const chartData = data.map((item) => ({
    month: item.month,
    amount: Number(item.amount),
  }));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-slate-900">
          Monthly Payments
        </h2>
        <p className="text-sm text-slate-500">
          Payment collection over the last six months
        </p>
      </div>

      {chartData.length === 0 ? (
        <div className="flex h-72 items-center justify-center text-sm text-slate-500">
          No payment data available.
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e2e8f0"
              />

              <XAxis
                dataKey="month"
                tickLine={false}
                axisLine={false}
                tick={{ fill: "#64748b", fontSize: 12 }}
              />

              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fill: "#64748b", fontSize: 12 }}
                tickFormatter={(value) => `${value / 1000}k`}
              />

              <Tooltip
                formatter={(value) => [
                  formatPKR(Number(value)),
                  "Collected",
                ]}
                contentStyle={{
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                }}
              />

              <Line
                type="monotone"
                dataKey="amount"
                stroke="#4f46e5"
                strokeWidth={3}
                dot={{ r: 4, fill: "#4f46e5" }}
                activeDot={{ r: 7 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
