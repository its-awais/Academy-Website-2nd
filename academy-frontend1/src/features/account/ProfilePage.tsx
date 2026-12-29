import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/component/ui/button";
import { Field } from "@/component/ui/field";
import { errorMessage, useAccount, useAuthConfig, useSocialRedirect, useUpdateProfile } from "@/features/public-auth/api";

const LINK_ERRORS: Record<string, string> = {
  cancelled: "Connecting was cancelled.",
  provider_failed: "The provider couldn’t connect. Please try again.",
  identity_in_use: "That provider account is already connected to a different academy account.",
  provider_already_linked: "You’ve already connected an account from that provider.",
};

export default function ProfilePage() {
  const account = useAccount().data!;
  const config = useAuthConfig().data;
  const update = useUpdateProfile();
  const link = useSocialRedirect(true);
  const [params] = useSearchParams();
  const [name, setName] = useState(account.full_name);
  const linkError = LINK_ERRORS[params.get("error") ?? ""] ?? (link.error ? errorMessage(link.error) : null);

  const onSubmit = (e: FormEvent) => { e.preventDefault(); update.mutate(name.trim()); };

  return (
    <div className="grid gap-8">
      <form onSubmit={onSubmit} className="grid max-w-sm gap-4">
        <h1 className="text-2xl font-semibold">Profile</h1>
        <Field label="Full name" name="full_name" value={name} minLength={2} maxLength={120} required onChange={(e) => setName(e.target.value)} />
        <Field label="Email" name="email" value={account.email} readOnly />
        {update.isError && <p role="alert" className="text-sm text-red-700">{errorMessage(update.error)}</p>}
        {update.isSuccess && <p role="status" className="text-sm text-emerald-700">Saved.</p>}
        <Button type="submit" disabled={update.isPending || name.trim().length < 2}>Save changes</Button>
      </form>
      <section>
        <h2 className="text-lg font-semibold">Connected sign-in</h2>
        {linkError && <p role="alert" className="mt-2 text-sm text-red-700">{linkError}</p>}
        <ul className="mt-3 grid max-w-sm gap-2">
          {(["google", "facebook"] as const).map((p) => {
            const name = p === "google" ? "Google" : "Facebook";
            const connected = account.providers.includes(p);
            return (
              <li key={p} className="flex items-center justify-between gap-3">
                <span>{name}</span>
                {connected ? <span className="text-sm text-emerald-700">Connected</span> : (
                  <Button variant="outline" disabled={!config?.[p] || link.isPending} onClick={() => link.mutate({ provider: p })}>
                    {config && !config[p] ? "Not available yet" : `Connect ${name}`}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
