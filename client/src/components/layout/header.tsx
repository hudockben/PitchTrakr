import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "wouter";
import { useState } from "react";
import TeamSelector from "@/components/TeamSelector";
import pitchtrakrLogo from "@/assets/pitchtrakr-logo.png";

// Mobile Navigation Component
function MobileNavigation({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [location] = useLocation();
  
  const navigation = [
    { name: "Dugout", href: "/", icon: "fas fa-chart-line" },
    { name: "Schedule", href: "/games", icon: "fas fa-gamepad" },
    { name: "Practice Mode", href: "/practice", icon: "fas fa-dumbbell" },
    { name: "Clubhouse", href: "/clubhouse", icon: "fas fa-home" },
  ];

  const analytics = [
    { name: "Game Reports", href: "/reports", icon: "fas fa-chart-bar" },
  ];

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}
      
      {/* Mobile Navigation Drawer */}
      <div className={`fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-xl transform transition-transform duration-300 ease-in-out lg:hidden ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <img src={pitchtrakrLogo} alt="PitchTrakr" className="h-8" />
          <button
            onClick={onClose}
            className="p-2 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100"
            data-testid="button-close-mobile-nav"
          >
            <i className="fas fa-times w-5 h-5"></i>
          </button>
        </div>
        
        <div className="p-4">
          <div className="space-y-6">
            <div>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                Team Management
              </h3>
              <nav className="space-y-1">
                {navigation.map((item) => (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={onClose}
                    className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                      location === item.href
                        ? "text-baseball-green-600 bg-baseball-green-50"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                    data-testid={`mobile-link-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <i className={`${item.icon} w-5 h-5 mr-3`}></i>
                    {item.name}
                  </Link>
                ))}
              </nav>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                Analytics
              </h3>
              <nav className="space-y-1">
                {analytics.map((item) => (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={onClose}
                    className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                      location === item.href
                        ? "text-baseball-green-600 bg-baseball-green-50"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                    data-testid={`mobile-link-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <i className={`${item.icon} w-5 h-5 mr-3`}></i>
                    {item.name}
                  </Link>
                ))}
              </nav>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default function Header() {
  const { user } = useAuth();
  const [location] = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const getInitials = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`;
    }
    return user?.email?.charAt(0).toUpperCase() || "U";
  };

  const getDisplayName = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName} ${user.lastName}`;
    }
    return user?.email || "User";
  };

  return (
    <>
      <MobileNavigation 
        isOpen={isMobileMenuOpen} 
        onClose={() => setIsMobileMenuOpen(false)} 
      />
      
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              {/* Mobile Hamburger Button - Only visible on mobile/tablet */}
              <button
                onClick={() => setIsMobileMenuOpen(true)}
                className="flex lg:hidden p-2 rounded-md text-baseball-green-600 hover:text-baseball-green-700 hover:bg-baseball-green-50"
                data-testid="button-mobile-menu"
              >
                <i className="fas fa-bars w-6 h-6"></i>
              </button>
              
              <Link href="/" className="flex items-center" data-testid="link-home">
                <img src={pitchtrakrLogo} alt="PitchTrakr" className="h-10" />
              </Link>
              <nav className="hidden md:flex space-x-6 ml-8">
              <Link href="/" className={`pb-2 font-medium ${
                location === "/" 
                  ? "text-baseball-green-600 border-b-2 border-baseball-green-600" 
                  : "text-gray-500 hover:text-gray-700"
              }`} data-testid="link-dashboard">
                Dugout
              </Link>
              <Link href="/games" className={`pb-2 font-medium ${
                location === "/games" 
                  ? "text-baseball-green-600 border-b-2 border-baseball-green-600" 
                  : "text-gray-500 hover:text-gray-700"
              }`} data-testid="link-games">
                Games
              </Link>
              <Link href="/players" className={`pb-2 font-medium ${
                location === "/players" 
                  ? "text-baseball-green-600 border-b-2 border-baseball-green-600" 
                  : "text-gray-500 hover:text-gray-700"
              }`} data-testid="link-players">
                Players
              </Link>
            </nav>
          </div>
          <div className="flex items-center space-x-4">
            <TeamSelector />
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-baseball-green-100 rounded-full flex items-center justify-center">
                <span className="text-sm font-medium text-baseball-green-700" data-testid="text-user-initials">
                  {getInitials()}
                </span>
              </div>
              <span className="hidden md:block text-gray-700" data-testid="text-user-name">
                {getDisplayName()}
              </span>
            </div>
            <Button 
              variant="outline" 
              onClick={() => window.location.href = "/api/logout"}
              data-testid="button-logout"
            >
              Logout
            </Button>
          </div>
        </div>
      </div>
    </header>
    </>
  );
}
