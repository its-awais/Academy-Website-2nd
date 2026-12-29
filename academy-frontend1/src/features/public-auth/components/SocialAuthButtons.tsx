import { FaFacebook } from "react-icons/fa6";
import { FcGoogle } from "react-icons/fc";
import { Loader2 } from "lucide-react";
import { Button } from "@/component/ui/button";
import { errorMessage, useAuthConfig, useSocialRedirect } from "../api";
import type { Provider } from "../types";
import FormError from "./FormError";

const PROVIDERS: { id: Provider; name: string; icon: React.ReactNode }[] = [
  { id: "google", name: "Google", icon: <FcGoogle className="size-5" aria-hidden /> },
  { id: "facebook", name: "Facebook", icon: <FaFacebook className="size-5 text-[#1877F2]" aria-hidden /> },
];

export default function SocialAuthButtons({ next }: { next: string }) {
  const config = useAuthConfig().data;
  const redirect = useSocialRedirect();
  const busy = redirect.isPending || redirect.isSuccess;
  return (
    <div data-enter className="grid gap-2">
      {PROVIDERS.map((p) => {
        const available = !!config?.[p.id];
        return (
          <Button key={p.id} type="button" variant="outline" className="h-11 gap-2" disabled={!available || busy}
            onClick={() => redirect.mutate({ provider: p.id, next })}>
            {busy && redirect.variables?.provider === p.id ? <Loader2 className="size-5 animate-spin" aria-hidden /> : p.icon}
            Continue with {p.name}
            {config && !available && <span className="text-xs font-normal">(not available yet)</span>}
          </Button>
        );
      })}
      <FormError message={redirect.error ? errorMessage(redirect.error) : null} />
      <p className="flex items-center gap-3 pt-2 text-xs text-slate-500 before:h-px before:flex-1 before:bg-slate-200 after:h-px after:flex-1 after:bg-slate-200">
        or use email
      </p>
    </div>
  );
}
