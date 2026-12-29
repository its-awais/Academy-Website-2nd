import { Check, Circle } from "lucide-react";
import { passwordRules } from "../schemas";

export default function PasswordStrength({ value }: { value: string }) {
  return (
    <ul className="-mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Password requirements">
      {passwordRules.map((rule) => {
        const met = rule.test(value);
        const Icon = met ? Check : Circle;
        return (
          <li key={rule.label} className={met ? "flex items-center gap-1 text-emerald-700" : "flex items-center gap-1 text-slate-500"}>
            <Icon className="size-3" aria-hidden />{rule.label}<span className="sr-only">{met ? " (met)" : " (not met)"}</span>
          </li>
        );
      })}
    </ul>
  );
}
