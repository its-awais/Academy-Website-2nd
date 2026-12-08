import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ApiError } from "@/lib/api";
import { passwordRule } from "@/features/auth/schemas";
import { PAGE_SIZE, useCreateSubadmin, useResetPassword, useSetActive, useUsers } from "@/features/users/api";
import { useDebounce } from "@/hooks/useDebounce";
import { Button } from "@/component/ui/button";
import { Field } from "@/component/ui/field";
import { Modal } from "@/component/common/Modal";
import { Spinner } from "@/component/common/Spinner";
import type { User } from "@/types/api";

const createSchema = z.object({
  full_name: z.string().trim().min(2, "Enter a name (2+ characters)").max(120),
  email: z.string().min(1, "Enter an email").email("Enter a valid email address"),
  temporary_password: passwordRule,
});
const resetSchema = z.object({ temporary_password: passwordRule });
type CreateValues = z.infer<typeof createSchema>;

const message = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Try again.");

function CreateForm({ onDone }: { onDone: () => void }) {
  const create = useCreateSubadmin();
  const [err, setErr] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors } } = useForm<CreateValues>({ resolver: zodResolver(createSchema) });
  return (
    <form noValidate className="grid gap-4" onSubmit={handleSubmit(async (v) => {
      setErr(null);
      try { await create.mutateAsync(v); onDone(); } catch (e) { setErr(message(e)); }
    })}>
      <Field label="Full name" {...register("full_name")} error={errors.full_name?.message} />
      <Field label="Email" type="email" {...register("email")} error={errors.email?.message} />
      <Field label="Temporary password" type="text" autoComplete="off" {...register("temporary_password")} error={errors.temporary_password?.message} />
      <p className="text-xs text-slate-500">They must choose their own password the first time they log in.</p>
      {err && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={create.isPending}>{create.isPending ? "Creating…" : "Create Subadmin"}</Button>
      </div>
    </form>
  );
}

function ResetForm({ user, onDone }: { user: User; onDone: () => void }) {
  const reset = useResetPassword();
  const [err, setErr] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) });
  return (
    <form noValidate className="grid gap-4" onSubmit={handleSubmit(async (v) => {
      setErr(null);
      try { await reset.mutateAsync({ id: user.id, ...v }); onDone(); } catch (e) { setErr(message(e)); }
    })}>
      <p className="text-sm text-slate-600">Set a new temporary password for {user.full_name}. Their current sessions will end.</p>
      <Field label="New temporary password" type="text" autoComplete="off" {...register("temporary_password")} error={errors.temporary_password?.message} />
      {err && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={reset.isPending}>{reset.isPending ? "Saving…" : "Reset password"}</Button>
      </div>
    </form>
  );
}

export default function UsersPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [resetting, setResetting] = useState<User | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const q = useDebounce(search.trim());
  const users = useUsers({ page, q });
  const setActive = useSetActive();
  const totalPages = Math.max(1, Math.ceil((users.data?.total ?? 0) / PAGE_SIZE));

  const toggle = async (u: User) => {
    setActionError(null);
    try { await setActive.mutateAsync({ id: u.id, active: !u.is_active }); } catch (e) { setActionError(message(e)); }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Staff accounts</h1>
          <p className="text-sm text-slate-600">Only the Admin can create or deactivate Subadmin accounts.</p>
        </div>
        <Button onClick={() => setCreating(true)}>New Subadmin</Button>
      </div>

      <div className="mt-6">
        <label htmlFor="user-search" className="sr-only">Search staff</label>
        <input id="user-search" type="search" placeholder="Search by name or email" value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="w-full max-w-sm rounded-md border border-slate-300 bg-white px-3 py-2 text-sm" />
      </div>

      {actionError && <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{actionError}</p>}
      {users.isLoading && <Spinner label="Loading staff" />}
      {users.isError && <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">Could not load accounts. {message(users.error)}</p>}
      {users.data && (
        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr><th className="p-3 font-medium">Name</th><th className="p-3 font-medium">Email</th><th className="p-3 font-medium">Role</th><th className="p-3 font-medium">Status</th><th className="p-3 font-medium"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {users.data.items.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-slate-500">No accounts match your search.</td></tr>}
              {users.data.items.map((u) => (
                <tr key={u.id} className="border-t border-slate-100">
                  <td className="p-3 font-medium">{u.full_name}</td>
                  <td className="p-3 text-slate-600">{u.email}</td>
                  <td className="p-3 capitalize">{u.role}</td>
                  <td className="p-3">
                    <span className={u.is_active ? "rounded-full bg-green-100 px-2 py-0.5 text-green-800" : "rounded-full bg-slate-200 px-2 py-0.5 text-slate-700"}>
                      {u.is_active ? "Active" : "Deactivated"}
                    </span>
                    {u.must_change_password && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">Temporary password</span>}
                  </td>
                  <td className="p-3 text-right">
                    {u.role === "subadmin" && (
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={() => setResetting(u)}>Reset password</Button>
                        <Button variant={u.is_active ? "danger" : "outline"} disabled={setActive.isPending} onClick={() => toggle(u)}>
                          {u.is_active ? "Deactivate" : "Reactivate"}
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
        <span>{users.data ? `${users.data.total} account${users.data.total === 1 ? "" : "s"}` : ""}</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
          <span>Page {page} of {totalPages}</span>
          <Button variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      </div>

      <Modal open={creating} title="New Subadmin" onClose={() => setCreating(false)}>{creating && <CreateForm onDone={() => setCreating(false)} />}</Modal>
      <Modal open={!!resetting} title="Reset password" onClose={() => setResetting(null)}>{resetting && <ResetForm user={resetting} onDone={() => setResetting(null)} />}</Modal>
    </div>
  );
}
