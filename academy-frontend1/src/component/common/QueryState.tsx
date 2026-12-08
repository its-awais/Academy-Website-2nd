import { Spinner } from "@/component/common/Spinner";
import { Button } from "@/component/ui/button";

/** Consistent loading / error UI for any query. Renders nothing when the data is ready. */
export function QueryState({ isLoading, isError, onRetry, label }: { isLoading: boolean; isError: boolean; onRetry: () => void; label: string }) {
  if (isLoading) return <Spinner label={label} />;
  if (isError)
    return (
      <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-6 text-center text-red-800">
        <p className="font-medium">We couldn’t load this right now.</p>
        <p className="mt-1 text-sm">Check your connection and try again.</p>
        <Button className="mt-4" onClick={onRetry}>Try again</Button>
      </div>
    );
  return null;
}
