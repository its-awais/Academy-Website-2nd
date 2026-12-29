import { Link } from "react-router-dom";
import { useAccount } from "@/features/public-auth/api";

export default function AccountPage() {
  const account = useAccount().data!;
  return (
    <>
      <h1 className="text-2xl font-semibold">Welcome, {account.full_name}</h1>
      <p className="mt-2 text-slate-600">You’re logged in as {account.email}.</p>
      <p className="mt-4"><Link to="/courses" className="font-medium text-indigo-700 hover:underline">Browse our courses</Link></p>
    </>
  );
}
