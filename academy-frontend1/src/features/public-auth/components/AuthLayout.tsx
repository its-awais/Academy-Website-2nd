import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Spinner } from "@/component/common/Spinner";
import AuthBrandPanel from "./AuthBrandPanel";

export default function AuthLayout() {
  const { pathname } = useLocation();
  return (
    <div className="grid min-h-screen content-start bg-white lg:grid-cols-[5fr_6fr]">
      <AuthBrandPanel />
      <main className="flex items-center justify-center overflow-x-hidden px-5 py-10">
        <div key={pathname} className="w-full max-w-sm">
          <Suspense fallback={<Spinner />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
