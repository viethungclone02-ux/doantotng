import React, { useState } from 'react';
import { AdminSidebar } from './AdminSidebar';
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
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 antialiased font-sans">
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
        onSelectTab={handleTabChange}
        onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
        onSwitchToUserView={onSwitchToUserView}
      />

      {/* Khu vực nội dung chính Admin rộng rãi cho bảng dữ liệu */}
      <main className="pl-0 lg:pl-[280px] pt-16 pb-12 min-h-screen transition-all duration-300">
        <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6">
          {children}
        </div>
      </main>
    </div>
  );
};
