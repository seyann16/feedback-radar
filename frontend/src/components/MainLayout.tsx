import React from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import Topbar from "./TopBar";
import BottomNav from "./Navs/BottomNav";

const MainLayout: React.FC = () => {
  return (
    <div className="flex h-screen overflow-hidden bg-bg-primary" role="application">
      {/* Accessible skip link */}
      <a href="#main-content" className="sr-only focus:not-sr-only p-2">
        Skip to content
      </a>

      <Sidebar />

      <main
        id="main-content"
        role="main"
        aria-label="Main content"
        className="flex-1 flex flex-col h-full overflow-hidden relative"
      >
        <Topbar />

        <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <Outlet />

          {/* Bottom Space for Mobile Nav */}
          <div className="h-20 md:hidden" />
        </div>
      </main>

      {/* Mobile-only bottom nav */}
      <div className="md:hidden" aria-hidden="true">
        <BottomNav />
      </div>
    </div>
  );
};

export default MainLayout;
