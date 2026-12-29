import { Loader2 } from "lucide-react";
import { Button } from "@/component/ui/button";

export default function AuthSubmitButton({ loading, disabled, children }: { loading: boolean; disabled?: boolean; children: string }) {
  return (
    <Button type="submit" className="h-11 gap-2" disabled={loading || disabled} aria-busy={loading}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </Button>
  );
}
