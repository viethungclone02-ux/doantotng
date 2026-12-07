import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { RecipeManagementTable } from './components/admin/RecipeManagementTable';
import { BudgetHistoryTable } from './components/budget/BudgetHistoryTable';
import { VirtualPantry } from './components/fridge/VirtualPantry';
import { SmartGroceryCart } from './components/cart/SmartGroceryCart';
import { RecipeDetailView } from './components/recipe/RecipeDetailView';
import { MealPlanner } from './components/planner/MealPlanner';
import { BentoDashboard } from './components/dashboard/BentoDashboard';
import { OnboardingWizard, OnboardingData } from './components/onboarding/OnboardingWizard';
import { AiAssistantModal } from './components/ai/AiAssistantModal';
import { NutritionDietarySettings } from './components/settings/NutritionDietarySettings';
import { UserAccountProfilePage } from './components/settings/UserAccountProfilePage';
import { AuthPage } from './components/auth/AuthPage';
import { UserAccount } from './services/authService';
import { AdminShell } from './components/admin/layout/AdminShell';
import { AdminDashboardOverview } from './components/admin/AdminDashboardOverview';
import { AdminForbiddenPage } from './components/admin/AdminForbiddenPage';
import { IngredientManagementTable } from './components/admin/IngredientManagementTable';
import { StorePricingManagementTable } from './components/admin/StorePricingManagementTable';
import { UserManagementTable } from './components/admin/UserManagementTable';
import { AuditLogTable } from './components/admin/AuditLogTable';
import { SystemNotificationAndConfigManager } from './components/admin/SystemNotificationAndConfigManager';
import { AdminAccountProfilePage } from './components/admin/AdminAccountProfilePage';
import { LandingPage } from './components/landing/LandingPage';
import { ShoppingScheduler } from './components/grocery/ShoppingScheduler';
import { Sparkles, CheckCircle2, ChevronRight, Lock, ArrowLeft } from 'lucide-react';

export type AppTabType =
  | 'landing'
  | 'admin-dashboard'
  | 'admin-recipes'
  | 'admin-ingredients'
  | 'admin-pricing'
  | 'admin-users'
  | 'admin-notifications'
  | 'admin-audit'
  | 'admin-profile'
  | 'user-profile'
  | 'budget-history'
  | 'virtual-pantry'
  | 'smart-cart'
  | 'shopping-scheduler'
  | 'recipe-detail'
  | 'meal-planner'
  | 'bento-dashboard'
  | 'onboarding'
  | 'nutrition-settings'
  | 'login'
  | 'register';

const VALID_TABS: AppTabType[] = [
  'landing',
  'admin-dashboard',
  'admin-recipes',
  'admin-ingredients',
  'admin-pricing',
  'admin-users',
  'admin-notifications',
  'admin-audit',
  'admin-profile',
  'user-profile',
  'budget-history',
  'virtual-pantry',
  'smart-cart',
  'shopping-scheduler',
  'recipe-detail',
  'meal-planner',
  'bento-dashboard',
  'onboarding',
  'nutrition-settings',
  'login',
  'register',
];

function getInitialTabFromLocation(): AppTabType {
  if (typeof window === 'undefined') return 'landing';
  const path = window.location.pathname.replace(/\/+$/, '') || '/';

  if (path === '/') return 'landing';
  if (path === '/login') return 'login';
  if (path === '/register') return 'register';

  try {
    const savedTab = localStorage.getItem('smartmeal_active_tab') as AppTabType | null;
    if (savedTab && VALID_TABS.includes(savedTab) && savedTab !== 'landing' && savedTab !== 'login' && savedTab !== 'register') {
      if (path === '/admin' && !savedTab.startsWith('admin-')) return 'admin-dashboard';
      if (path === '/dashboard' && savedTab.startsWith('admin-')) return 'bento-dashboard';
      return savedTab;
    }
  } catch { }

  if (path === '/admin') return 'admin-dashboard';
  if (path === '/dashboard') return 'bento-dashboard';
  return 'landing';
}

function getPathForTab(tab: AppTabType): string {
  if (tab === 'landing') return '/';
  if (tab === 'login') return '/login';
  if (tab === 'register') return '/register';
  if (tab.startsWith('admin-')) return '/admin';
  return '/dashboard';
}

const AppContent: React.FC = () => {
  const { hasCompletedOnboarding, completeOnboarding, resetOnboarding, userProfile, currentUser, isAuthenticated, logoutUser, setAuthUser } = useApp();

  // Quản lý tab hiện tại - Đồng bộ URL (/, /login, /register, /dashboard, /admin) và LocalStorage
  const [activeTab, setActiveTab] = useState<AppTabType>(() => getInitialTabFromLocation());

  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [toastData, setToastData] = useState<{ title: string; subtitle?: string } | null>(null);

  // Helper chuyển tab, cập nhật URL History API và lưu LocalStorage
  const navigateToTab = (tab: AppTabType) => {
    setActiveTab(tab);
    if (tab !== 'landing' && tab !== 'login' && tab !== 'register') {
      try {
        localStorage.setItem('smartmeal_active_tab', tab);
      } catch { }
    }
    if (typeof window !== 'undefined') {
      const targetPath = getPathForTab(tab);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ tab }, '', targetPath);
      }
    }
  };

  // Đồng bộ khi người dùng bấm nút Back / Forward trên trình duyệt
  React.useEffect(() => {
    const handlePopState = () => {
      setActiveTab(getInitialTabFromLocation());
    };
    const handleNavigateEvent = (e: Event) => {
      const target = (e as CustomEvent<AppTabType>).detail;
      if (target && VALID_TABS.includes(target)) {
        navigateToTab(target);
      }
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('smartmeal_navigate_tab', handleNavigateEvent);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('smartmeal_navigate_tab', handleNavigateEvent);
    };
  }, []);

  // Lắng nghe phím tắt Ctrl+K (hoặc Cmd+K) để mở nhanh Trợ lý AI
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsAiModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Tự động chuyển hướng vào Onboarding nếu user chưa hoàn tất Onboarding lần đầu (trừ khi đang xem Landing Page hoặc Auth)
  React.useEffect(() => {
    if (
      isAuthenticated &&
      currentUser &&
      !hasCompletedOnboarding &&
      currentUser.role !== 'Admin' &&
      activeTab !== 'landing' &&
      activeTab !== 'login' &&
      activeTab !== 'register'
    ) {
      if (activeTab !== 'onboarding') {
        navigateToTab('onboarding');
      }
    }
  }, [isAuthenticated, currentUser?.userId, hasCompletedOnboarding, activeTab]);

  const handleSelectTab = (tabId: string) => {
    if (tabId === 'dashboard') {
      navigateToTab('bento-dashboard');
    } else if (tabId === 'menu-planner') {
      navigateToTab('meal-planner');
    } else if (tabId === 'price-compare') {
      navigateToTab('smart-cart');
    } else if (tabId === 'smart-fridge') {
      navigateToTab('virtual-pantry');
    } else if (tabId === 'budget-tracking') {
      navigateToTab('budget-history');
    } else if (tabId === 'recipe-detail') {
      navigateToTab('recipe-detail');
    } else if (tabId === 'admin-recipes') {
      navigateToTab('admin-recipes');
    } else if (tabId === 'admin-dashboard') {
      navigateToTab('admin-dashboard');
    } else if (tabId === 'admin-ingredients') {
      navigateToTab('admin-ingredients');
    } else if (tabId === 'admin-pricing') {
      navigateToTab('admin-pricing');
    } else if (tabId === 'admin-users') {
      navigateToTab('admin-users');
    } else if (tabId === 'admin-audit') {
      navigateToTab('admin-audit');
    } else if (tabId === 'admin-profile') {
      navigateToTab('admin-profile');
    } else if (tabId === 'user-profile') {
      navigateToTab('user-profile');
    } else if (tabId === 'settings' || tabId === 'nutrition-settings') {
      navigateToTab('nutrition-settings');
    } else if (tabId === 'ai-assistant') {
      setIsAiModalOpen(true);
    } else if (tabId === 'login' || tabId === 'register') {
      navigateToTab(tabId);
    } else if (tabId === 'logout') {
      logoutUser();
      navigateToTab('login');
    } else {
      navigateToTab(tabId as any);
    }
  };

  const handleAuthSuccess = (user: UserAccount, targetTab?: 'bento-dashboard' | 'onboarding' | 'admin-recipes' | 'admin-dashboard') => {
    // 1. Cập nhật state auth user trong AppContext để isAuthenticated = true
    setAuthUser(user);

    // 2. Chuyển hướng thẳng vào màn hình Admin Dashboard nếu là Admin, Onboarding nếu là lần đầu
    const isFirstTime = !user.hasCompletedOnboarding && user.role !== 'Admin';
    const destination = targetTab || (user.role === 'Admin' ? 'admin-dashboard' : isFirstTime ? 'onboarding' : 'bento-dashboard');
    navigateToTab(destination);

    // 3. Hiển thị Toast chào mừng
    setToastData({
      title: isFirstTime ? `👋 Chào mừng ${user.fullName} gia nhập SmartMeal!` : `🎉 Chào mừng ${user.fullName}!`,
      subtitle: user.role === 'Admin'
        ? 'Đăng nhập thành công với quyền Quản trị viên (Admin Portal - Phân quyền RBAC).'
        : isFirstTime
          ? 'Hãy hoàn tất 4 bước thiết lập hồ sơ dinh dưỡng & dị ứng ban đầu để tối ưu trải nghiệm.'
          : 'Đăng nhập thành công. Chào mừng bạn quay trở lại SmartMeal VN!',
    });
    setShowSuccessToast(true);
    setTimeout(() => {
      setShowSuccessToast(false);
    }, 4500);
  };

  const handleOnboardingComplete = async (data: OnboardingData) => {
    await completeOnboarding(data);
    setToastData({
      title: `🎉 Chào mừng ${data.fullName || userProfile.name}! Thiết lập thành công`,
      subtitle: `Đã tự động tính Calo ${data.weight}kg (${data.goal === 'bulking' ? 'Tăng cơ' : data.goal === 'cutting' ? 'Giảm mỡ' : 'Duy trì'}), Ngân sách ${new Intl.NumberFormat('vi-VN').format(data.weeklyBudget)}đ/tuần & Dị ứng vào toàn bộ hệ thống!`,
    });
    setShowSuccessToast(true);
    navigateToTab('bento-dashboard');
    setTimeout(() => {
      setShowSuccessToast(false);
    }, 4500);
  };

  // 0. TRANG GIỚI THIỆU CÔNG KHAI (PUBLIC LANDING PAGE - ROUTE `/`):
  // Luôn hiển thị độc lập không có Sidebar quản lý dù đã đăng nhập hay chưa
  if (activeTab === 'landing') {
    return (
      <LandingPage
        isAuthenticated={isAuthenticated}
        userRole={currentUser?.role}
        userName={currentUser?.fullName}
        onNavigateLogin={() => navigateToTab('login')}
        onNavigateRegister={() => navigateToTab('register')}
        onNavigateDashboard={() =>
          navigateToTab(currentUser?.role === 'Admin' ? 'admin-dashboard' : 'bento-dashboard')
        }
      />
    );
  }

  // 1. Trang Đăng nhập / Đăng ký: Khi chưa đăng nhập (isAuthenticated = false) hoặc đang ở tab login/register
  // CHỈ hiển thị duy nhất giao diện Đăng nhập / Đăng ký (Full-screen), ẩn hoàn toàn Sidebar, Header
  if (!isAuthenticated || activeTab === 'login' || activeTab === 'register') {
    return (
      <>
        <AuthPage
          initialMode={activeTab === 'register' ? 'register' : 'login'}
          onAuthSuccess={handleAuthSuccess}
          onNavigateHome={() => navigateToTab('landing')}
        />
        {/* Toast thông báo */}
        {showSuccessToast && toastData && (
          <div className="fixed bottom-6 right-6 z-50 max-w-md bg-white border border-emerald-300 rounded-2xl p-4 shadow-xl shadow-emerald-900/10 flex items-start gap-3 animate-in slide-in-from-bottom duration-300">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-800">{toastData.title}</h4>
              {toastData.subtitle && (
                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{toastData.subtitle}</p>
              )}
            </div>
          </div>
        )}
      </>
    );
  }

  const isAdminTab = activeTab.startsWith('admin-');
  const isAdminUser = currentUser?.role === 'Admin';

  // 2. XỬ LÝ PHÂN QUYỀN RBAC CHO CÁC TAB ADMIN:
  // Nếu tài khoản không phải Admin (role !== 'Admin') mà cố tình vào các tab 'admin-...':
  // CHẶN NGAY VÀ HIỂN THỊ MÀN HÌNH 403 FORBIDDEN
  if (isAdminTab && !isAdminUser) {
    return (
      <AppShell activeTab="dashboard" onSelectTab={handleSelectTab}>
        <AdminForbiddenPage onBackHome={() => navigateToTab('bento-dashboard')} />
      </AppShell>
    );
  }

  // 3. NẾU LÀ ADMIN VÀ ĐANG Ở TAB QUẢN TRỊ ('admin-...'):
  // HIỂN THỊ GIAO DIỆN KHUNG ADMIN PORTAL (AdminShell)
  if (isAdminTab && isAdminUser) {
    return (
      <AdminShell
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onSwitchToUserView={() => navigateToTab('bento-dashboard')}
      >
        {/* Toast thông báo */}
        {showSuccessToast && toastData && (
          <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white flex items-start gap-3 shadow-xl border border-emerald-400/30 animate-in slide-in-from-top duration-300">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-200 mt-0.5" />
            <div className="text-xs space-y-0.5">
              <span className="font-bold text-sm block">{toastData.title}</span>
              {toastData.subtitle && (
                <span className="text-emerald-100 text-[11px] block leading-relaxed">{toastData.subtitle}</span>
              )}
            </div>
          </div>
        )}

        {/* Phân hệ 1: Tổng Quan (Dashboard Overview) */}
        {activeTab === 'admin-dashboard' && (
          <AdminDashboardOverview
            onNavigateTab={navigateToTab}
            onSwitchToUserView={() => navigateToTab('bento-dashboard')}
          />
        )}

        {/* Phân hệ 2: Kho Món Ăn & Công Thức (Bảng chuẩn 4 tiêu chí) */}
        {activeTab === 'admin-recipes' && <RecipeManagementTable />}

        {/* Phân hệ 3: Nguyên Liệu & Dị Ứng (Chuẩn 4 tiêu chí) */}
        {activeTab === 'admin-ingredients' && <IngredientManagementTable />}

        {/* Phân hệ 4: Bảng Giá Siêu Thị & Duyệt Giá OCR (Ma trận & Hàng đợi) */}
        {activeTab === 'admin-pricing' && <StorePricingManagementTable />}

        {/* Phân hệ 5: Quản Trị Người Dùng & Phân Quyền RBAC */}
        {activeTab === 'admin-users' && <UserManagementTable />}

        {/* Phân hệ 5.2: Trung Tâm Thông Báo & Cấu Hình Hệ Thống */}
        {activeTab === 'admin-notifications' && <SystemNotificationAndConfigManager />}

        {/* Phân hệ 6: Nhật Ký Kiểm Toán Toàn Diện (Audit Logs) */}
        {activeTab === 'admin-audit' && <AuditLogTable />}

        {/* Hồ sơ tài khoản Quản trị viên */}
        {activeTab === 'admin-profile' && (
          <AdminAccountProfilePage portal="admin" onNavigateTab={navigateToTab} />
        )}
      </AdminShell>
    );
  }

  // 4. GIAO DIỆN KHÁCH / NGƯỜI DÙNG THÔNG THƯỜNG (AppShell)
  return (
    <>
      <AppShell
        activeTab={
          activeTab === 'budget-history'
            ? 'budget-tracking'
            : activeTab === 'virtual-pantry'
              ? 'smart-fridge'
              : activeTab === 'smart-cart'
                ? 'price-compare'
                : activeTab === 'recipe-detail'
                  ? 'recipe-detail'
                  : activeTab === 'meal-planner'
                    ? 'menu-planner'
                    : activeTab === 'bento-dashboard'
                      ? 'dashboard'
                      : activeTab
        }
        onSelectTab={handleSelectTab}
      >
        {/* Banner thông báo chế độ Admin đang xem giao diện User */}
        {isAdminUser && (
          <div className="p-3 rounded-2xl bg-slate-900 text-white flex items-center justify-between gap-3 shadow-md border border-slate-700">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping"></span>
              <p className="text-xs text-slate-300">
                Bạn đang đăng nhập với tư cách <span className="font-bold text-white">Quản Trị Viên</span> và đang xem trước giao diện Người Dùng.
              </p>
            </div>
            <button
              onClick={() => navigateToTab('admin-dashboard')}
              className="px-3 py-1 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all shrink-0 cursor-pointer shadow-sm"
            >
              Quay lại Trang Quản Trị →
            </button>
          </div>
        )}

        {/* Thông báo toast chào mừng & thành công */}
        {showSuccessToast && toastData && (
          <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white flex items-start gap-3 shadow-xl border border-emerald-400/30 animate-in slide-in-from-top duration-300">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-200 mt-0.5" />
            <div className="text-xs space-y-0.5">
              <span className="font-bold text-sm block">{toastData.title}</span>
              {toastData.subtitle && (
                <span className="text-emerald-100 text-[11px] block leading-relaxed">{toastData.subtitle}</span>
              )}
            </div>
          </div>
        )}

        {/* 0. Màn hình Hồ Sơ Cá Nhân Người Dùng */}
        {activeTab === 'user-profile' && (
          <UserAccountProfilePage onNavigateTab={navigateToTab} />
        )}

        {/* 0B. Màn hình Cài Đặt Dinh Dưỡng, Tỷ Lệ Macro (Gym), Dị Ứng & Lịch Ăn Chay */}
        {activeTab === 'nutrition-settings' && <NutritionDietarySettings />}

        {/* 1. Màn hình Bảng Chuẩn Lịch Sử Chi Tiêu (Đủ 4 cụm) */}
        {activeTab === 'budget-history' && <BudgetHistoryTable />}

        {/* 2. Giao diện 6: Tủ lạnh ảo */}
        {activeTab === 'virtual-pantry' && <VirtualPantry />}

        {/* 3. Giao diện 5: Giỏ hàng đi chợ */}
        {activeTab === 'smart-cart' && <SmartGroceryCart onNavigateToTab={(tab) => setActiveTab(tab as AppTabType)} />}

        {/* 3B. Phân hệ mới: Lên Lịch Đi Chợ Chủ Động (3 Bước + Xuất PDF + Lịch sử) */}
        {activeTab === 'shopping-scheduler' && (
          <ShoppingScheduler onNavigateToTab={(tab) => handleSelectTab(tab)} />
        )}

        {/* 4. Giao diện 4: Chi tiết công thức nấu ăn */}
        {activeTab === 'recipe-detail' && <RecipeDetailView />}

        {/* 5. Giao diện 3: Lịch Thực Đơn 7 Ngày */}
        {activeTab === 'meal-planner' && <MealPlanner />}

        {/* 6. Giao diện 2: Bento Dashboard */}
        {activeTab === 'bento-dashboard' && <BentoDashboard onNavigateTab={(tab) => handleSelectTab(tab)} />}

        {/* 7. Giao diện 1: Onboarding Wizard */}
        {activeTab === 'onboarding' && (
          <div className="space-y-4">
            {!hasCompletedOnboarding && (
              <div className="max-w-4xl mx-auto p-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white shadow-md flex items-center gap-4 animate-in fade-in duration-300">
                <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0 text-2xl">
                  👋
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <h3 className="font-bold text-sm sm:text-base">
                      Chào mừng bạn gia nhập SmartMealVN!
                    </h3>
                    <span className="text-[10px] bg-emerald-300 text-emerald-950 font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                      Người dùng mới
                    </span>
                  </div>
                  <p className="text-xs text-emerald-100 leading-relaxed">
                    Hãy hoàn thành 4 bước thiết lập ban đầu dưới đây để hệ thống tự động tính toán Calo BMR/TDEE chuẩn Y khoa, phân bổ tỷ lệ Đạm Gym, khóa danh mục dị ứng và cân đối ngân sách đi chợ tự động cho bạn.
                  </p>
                </div>
              </div>
            )}
            <OnboardingWizard
              onComplete={handleOnboardingComplete}
              onCancel={() => setActiveTab('bento-dashboard')}
            />
          </div>
        )}
      </AppShell>

      {/* Modal Trợ Lý AI */}
      <AiAssistantModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
      />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
};

export default App;
