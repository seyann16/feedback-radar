import React from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import Topbar from "./TopBar";
import BottomNav from "./Navs/BottomNav";

const MainLayout: React.FC = () => {
  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-900 overflow-hidden">
      <Sidebar />

      <main className="flex-1 flex flex-col h-full overflow-hidden relative transition-all duration-300">
        <Topbar />

        <div className="flex-1 overflow-y-auto p-4 md:p-8 scroll-smooth">
          <Outlet />

          {/* Bottom Space for Mobile Nav */}
          <div className="h-20 md:hidden"></div>
        </div>
      </main>

      <BottomNav />
    </div>
  );
};

export default MainLayout;
