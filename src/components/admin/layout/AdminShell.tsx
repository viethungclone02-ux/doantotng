import React, { useState } from 'react';
import { AdminSidebar, AdminTabType } from './AdminSidebar';
import { AdminHeader } from './AdminHeader';

interface AdminShellProps {
  children: React.ReactNode;
  activeTab?: string;
  onSelectTab?: (tabId: string) => void;
  onSwitchToUserView?: () => void;
}

export const AdminShell: React.FC<AdminShellProps> = ({
  children,
  activeTab = 'admin-dashboard',
  onSelectTab,
  onSwitchToUserView,
}) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleTabChange = (tabId: string) => {
    onSelectTab?.(tabId);
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-800 antialiased font-sans">
      {/* Sidebar Admin Cố định */}
      <AdminSidebar
        activeTab={activeTab}
        onSelectTab={handleTabChange}
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        onSwitchToUserView={onSwitchToUserView}
      />

      {/* Header Admin */}
      <AdminHeader
        activeTab={activeTab}
        onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
        onSwitchToUserView={onSwitchToUserView}
      />

      {/* Nội dung chính Admin */}
      <main className="pl-0 lg:pl-[270px] pt-16 pb-12 min-h-screen transition-all duration-300">
        <div className="p-3 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
          {children}
        </div>
      </main>
    </div>
  );
};
