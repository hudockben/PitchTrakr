import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "wouter";
import { useState } from "react";
import TeamSelector from "@/components/TeamSelector";
import { useOnboarding } from "@/hooks/useOnboarding";
import pitchtrakrLogo from "@/assets/pitchtrakr-logo.png";

// Mobile Baseball Icon Component  
function MobileBaseballIcon({ className }: { className?: string }) {
  return (
    <svg 
      width="24" 
      height="24" 
      viewBox="0 0 24 24" 
      fill="currentColor" 
      className={className}
    >
      {/* Baseball circle */}
      <circle cx="12" cy="12" r="10" fill="white" stroke="currentColor" strokeWidth="0.5"/>
      
      {/* Baseball seams - left curved seam */}
      <path 
        d="M8.5 6.5 Q10.5 8.5, 8.5 10.5 Q10.5 12.5, 8.5 14.5 Q10.5 16.5, 8.5 18.5" 
        stroke="#ef4444" 
        strokeWidth="1.2" 
        fill="none" 
        strokeLinecap="round"
      />
      
      {/* Baseball seams - right curved seam */}
      <path 
        d="M15.5 6.5 Q13.5 8.5, 15.5 10.5 Q13.5 12.5, 15.5 14.5 Q13.5 16.5, 15.5 18.5" 
        stroke="#ef4444" 
        strokeWidth="1.2" 
        fill="none" 
        strokeLinecap="round"
      />
      
      {/* Individual stitch marks on left seam */}
      <path d="M8.2 7.5 L8.8 7.5" stroke="#ef4444" strokeWidth="1" strokeLinecap="round"/>
      <path d="M8.2 9.5 L8.8 9.5" stroke="#ef4444" strokeWidth="1" strokeLinecap="round"/>
      <path d="M8.2 11.5 L8.8 11.5" stroke="#ef4444" strokeWidth="1" strokeLinecap="round"/>
      <path d="M8.2 13.5 L8.8 13.5" stroke="#ef4444" strokeWidth="1" strokeLinecap="round"/>
      <path d="M8.2 15.5 L8.8 15.5" stroke="#ef4444" strokeWidth="1" strokeLinecap="round"/>
      <path d="M8.2 17.5 L8.8 17.5" stroke="#ef4444" strokeWidth="1" strokeLinecap="round"/>
      
      {/* Individual stitch marks on right seam */}
      <path d="M15.2 7.5 L15.8 7.5" stroke="#ef4444" strokeWidth="1" strokeLinecap="round"/>
      <path d="M15.2 9.5 L15.8 9.5" stroke="#ef4444" strokeWidth="1" strokeLinecap="round"/>
      <path d="M15.2 11.5 L15.8 11.5" stroke="#ef4444" strokeWidth="1" strokeLinecap="round"/>
      <path d="M15.2 13.5 L15.8 13.5" stroke="#ef4444" strokeWidth="1" strokeLinecap="round"/>
      <path d="M15.2 15.5 L15.8 15.5" stroke="#ef4444" strokeWidth="1" strokeLinecap="round"/>
      <path d="M15.2 17.5 L15.8 17.5" stroke="#ef4444" strokeWidth="1" strokeLinecap="round"/>
    </svg>
  );
}

// Mobile Navigation Component
function MobileNavigation({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [location] = useLocation();
  
  const navigation = [
    { name: "Dugout", href: "/", icon: "fas fa-chart-line" },
    { name: "Schedule", href: "/games", icon: "fas fa-gamepad" },
    { name: "Bullpen Mode", href: "/practice", icon: "fas fa-dumbbell" },
    { name: "Clubhouse", href: "/clubhouse", icon: "fas fa-home" },
  ];

  const analytics = [
    { name: "Game Reports", href: "/reports", icon: "fas fa-chart-bar" },
    { name: "Bullpen Reports", href: "/bullpen-reports", icon: "fas fa-dumbbell" },
    { name: "Season Reports", href: "/season-reports", icon: "fas fa-trophy" },
  ];

  const account = [
    { name: "Account", href: "/account", icon: "fas fa-user" },
    { name: "Help Tour", href: "/help-tour", icon: "fas fa-info-circle" },
  ];

  const social = [
    { name: "@pitchtrakr", href: "https://x.com/pitchtrakr", icon: "fab fa-x-twitter", external: true },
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
        
        <div className="p-4 overflow-y-auto flex-1">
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
            <div>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                Account
              </h3>
              <nav className="space-y-1">
                {account.map((item) => (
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
                {social.map((item) => (
                  <a
                    key={item.name}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onClose}
                    className="flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors text-gray-700 hover:bg-gray-50 hover:text-blue-500"
                    data-testid={`mobile-link-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <i className={`${item.icon} w-5 h-5 mr-3`}></i>
                    {item.name}
                  </a>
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
                className="flex lg:hidden p-2 rounded-md bg-baseball-green-600 text-white hover:bg-baseball-green-700 shadow-sm"
                data-testid="button-mobile-menu"
              >
                <MobileBaseballIcon className="w-6 h-6" />
              </button>
              
              <Link href="/" className="flex items-center" data-testid="link-home">
                <span className="text-2xl font-bold text-baseball-green-600">PitchTrakr</span>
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
            <Link href="/account" className="flex items-center space-x-2 hover:bg-gray-50 rounded-md p-1 transition-colors" data-testid="link-user-profile">
              <div className="w-8 h-8 bg-baseball-green-100 rounded-full flex items-center justify-center">
                <span className="text-sm font-medium text-baseball-green-700" data-testid="text-user-initials">
                  {getInitials()}
                </span>
              </div>
              <span className="hidden md:block text-gray-700" data-testid="text-user-name">
                {getDisplayName()}
              </span>
            </Link>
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
