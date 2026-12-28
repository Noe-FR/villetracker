'use client';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatEuro } from "../../utils/format";

interface AgregatsData {
  name: string;
  eph: number;
  montant: number;
  /** Valeur €/hab de comparaison facultative (ex. France) */
  ref_eph?: number | null;
}

interface Props {
  data: AgregatsData[];
  mode: "eph" | "montant";
  /** Nom de la valeur de comparaison (barre grise), en €/hab seulement */
  referenceLabel?: string;
}

const CustomTooltip = ({
  active,
  payload,
  label,
  mode,
}: {
  active?: boolean;
  payload?: Array<{ value: number; name?: string; dataKey?: string }>;
  label?: string;
  mode: "eph" | "montant";
}) => {
  if (!active || !payload?.length) return null;
  const ref = payload.find((p) => p.dataKey === "ref_eph");
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-xl p-3 shadow-xl text-xs">
      <p className="font-bold text-white mb-1">{label}</p>
      <p className="text-slate-300">
        {mode === "eph" ? "€/habitant" : "Total"} :{" "}
        <span className="text-blue-300 font-semibold">
          {formatEuro(payload[0].value, mode === "montant")}
        </span>
      </p>
      {ref && ref.value != null && (
        <p className="text-slate-400">
          {ref.name} : <span className="text-slate-200 font-semibold">{formatEuro(ref.value)}</span>
        </p>
      )}
    </div>
  );
};

export function AgregatsChart({ data, mode, referenceLabel = "Référence" }: Props) {
  const avecRef = mode === "eph" && data.some((d) => d.ref_eph != null);
  return (
    <ResponsiveContainer width="100%" height={avecRef ? 420 : 320}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 0, right: 20, left: 8, bottom: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
        <XAxis
          type="number"
          tick={{ fill: "#94a3b8", fontSize: 11 }}
          axisLine={{ stroke: "#475569" }}
          tickFormatter={(v) => formatEuro(v, true)}
        />
        <YAxis
          type="category"
          dataKey="name"
          tick={{ fill: "#cbd5e1", fontSize: 11 }}
          axisLine={false}
          width={200}
        />
        <Tooltip content={<CustomTooltip mode={mode} />} />
        <Bar dataKey={mode} name="Valeur" fill="#3b82f6" fillOpacity={0.8} radius={[0, 4, 4, 0]} />
        {avecRef && (
          <Bar dataKey="ref_eph" name={referenceLabel} fill="#94a3b8" fillOpacity={0.45} radius={[0, 4, 4, 0]} />
        )}
      </BarChart>
    </ResponsiveContainer>
  );
}
