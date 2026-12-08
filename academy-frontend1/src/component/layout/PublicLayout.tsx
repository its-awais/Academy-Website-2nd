import { Outlet } from "react-router-dom";
import Navbar from "@/component/Navbar";
import { useAcademyInfo } from "@/features/public/api";

export default function PublicLayout() {
  const info = useAcademyInfo().data;
  return (
    <div className="flex min-h-full flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4"><Outlet /></main>
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-sm text-slate-500">
        © {new Date().getFullYear()} {info?.academy_name ?? "Academy"}
      </footer>
    </div>
  );
}
