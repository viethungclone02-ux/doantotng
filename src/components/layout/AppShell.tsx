import React, { useState, useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useApp } from '../../context/AppContext';
import { BudgetStatus } from '../../types';
import {
  LayoutDashboard,
  UtensilsCrossed,
  ShoppingBag,
  Refrigerator,
  Wallet,
  BookOpen
} from 'lucide-react';

interface AppShellProps {
  children: React.ReactNode;
  activeTab?: string;
  onSelectTab?: (tabId: string) => void;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  activeTab = 'dashboard',
  onSelectTab,
}) => {
  const [currentTab, setCurrentTab] = useState(activeTab);

  useEffect(() => {
    setCurrentTab(activeTab);
  }, [activeTab]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { userProfile, budget: appBudget } = useApp();

  // Chuẩn hóa BudgetStatus cho Header liên kết thời gian thực
  const headerBudget: BudgetStatus = {
    weeklyBudget: appBudget.weeklyBudget,
    weeklySpent: appBudget.spentWeek,
    remainingBudget: appBudget.remainingWeek,
    status: (appBudget.spentWeek / (appBudget.weeklyBudget || 1)) > 0.85 ? 'warning' : 'safe',
    spentMonth: appBudget.spentMonth,
    totalBudgetMonth: appBudget.totalBudgetMonth,
  };

  const handleTabChange = (tabId: string) => {
    setCurrentTab(tabId);
    onSelectTab?.(tabId);
    setIsMobileMenuOpen(false);
  };

  const mobileNavItems = [
    { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'menu-planner', label: 'Thực đơn', icon: UtensilsCrossed },
    { id: 'price-compare', label: 'Giá chợ', icon: ShoppingBag },
    { id: 'smart-fridge', label: 'Tủ lạnh', icon: Refrigerator },
    { id: 'admin-recipes', label: 'Kho món', icon: BookOpen },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 antialiased font-sans">
      {/* Sidebar - Cố định trên Desktop (>=1024px), Slide-over Drawer trên Mobile/Tablet */}
      <Sidebar
        activeTab={currentTab}
        onSelectTab={handleTabChange}
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      {/* Header cố định phía trên - Hiển thị số liệu Database thật */}
      <Header
        budget={headerBudget}
        activeAllergies={userProfile.allergies}
        onOpenAiAssistant={() => handleTabChange('ai-assistant')}
        onOpenBudgetModal={() => handleTabChange('budget-tracking')}
        onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
      />

      {/* Khu vực nội dung chính - Responsive cho tất cả kích thước màn hình */}
      <main className="pl-0 lg:pl-[280px] pt-16 pb-24 md:pb-8 min-h-screen transition-all duration-300">
        <div className="p-3 sm:p-5 lg:p-8 max-w-7xl mx-auto space-y-6">
          {children}
        </div>
      </main>

      {/* Thanh điều hướng dưới đáy (Bottom Navigation Bar) cho điện thoại thông minh (< 768px) */}
      <nav className="fixed bottom-0 left-0 right-0 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200/90 z-30 flex items-center justify-around px-2 md:hidden shadow-lg">
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleTabChange(item.id)}
              className={`flex flex-col items-center justify-center flex-1 py-1 transition-all ${isActive ? 'text-emerald-600 font-bold' : 'text-slate-500 hover:text-slate-800'
                }`}
            >
              <div className={`p-1 rounded-xl transition-all ${isActive ? 'bg-emerald-50 scale-110' : ''}`}>
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
              </div>
              <span className="text-[10px] mt-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
