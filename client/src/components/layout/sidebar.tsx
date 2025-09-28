import { Link, useLocation } from "wouter";
import { useState } from "react";
import { useOnboarding } from "@/hooks/useOnboarding";

// Baseball Icon Component  
function BaseballIcon({ className }: { className?: string }) {
  return (
    <svg 
      width="20" 
      height="20" 
      viewBox="0 0 24 24" 
      fill="currentColor" 
      className={className}
    >
      {/* Baseball circle */}
      <circle cx="12" cy="12" r="10" fill="white" stroke="#d1d5db" strokeWidth="0.5"/>
      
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

export default function Sidebar() {
  const [location] = useLocation();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { startOnboarding } = useOnboarding();

  const navigation = [
    { name: "Dugout", href: "/", icon: "fas fa-chart-line" },
    { name: "Schedule", href: "/games", icon: "fas fa-gamepad" },
    { name: "Bullpen Mode", href: "/practice", icon: "fas fa-dumbbell" },
    { name: "Clubhouse", href: "/clubhouse", icon: "fas fa-home" },
    { name: "Join Team", href: "/join-team", icon: "fas fa-user-plus" },
  ];

  const analytics = [
    { name: "Game Reports", href: "/reports", icon: "fas fa-chart-bar" },
    { name: "Bullpen Reports", href: "/bullpen-reports", icon: "fas fa-dumbbell" },
    { name: "Season Reports", href: "/season-reports", icon: "fas fa-trophy" },
  ];

  return (
    <aside className={`hidden lg:flex flex-col ${isCollapsed ? 'w-16' : 'w-64'} bg-white border-r border-gray-200 transition-all duration-300 relative min-h-screen`}>
      {/* Home Plate Toggle Button */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-3 top-6 z-10 bg-baseball-green-600 text-white p-2 rounded-full shadow-lg hover:bg-baseball-green-700 transition-colors"
        data-testid="button-toggle-sidebar"
        title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        <BaseballIcon className={`transform transition-transform ${isCollapsed ? 'rotate-0' : 'rotate-180'}`} />
      </button>

      <div className={`${isCollapsed ? 'p-3' : 'p-6'} transition-all duration-300 flex-1 overflow-y-auto`}>
        <div className="space-y-6">
          <div>
            {!isCollapsed && (
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                Team Management
              </h3>
            )}
            <nav className="space-y-1">
              {navigation.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center ${isCollapsed ? 'justify-center px-2 py-3' : 'px-3 py-2'} text-sm font-medium rounded-md transition-colors ${
                    location === item.href
                      ? "text-baseball-green-600 bg-baseball-green-50"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                  data-testid={`link-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
                  title={isCollapsed ? item.name : undefined}
                >
                  <i className={`${item.icon} w-5 h-5 ${isCollapsed ? '' : 'mr-3'}`}></i>
                  {!isCollapsed && item.name}
                </Link>
              ))}
            </nav>
          </div>
          <div>
            {!isCollapsed && (
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                Analytics
              </h3>
            )}
            <nav className="space-y-1">
              {analytics.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center ${isCollapsed ? 'justify-center px-2 py-3' : 'px-3 py-2'} text-sm font-medium rounded-md transition-colors ${
                    location === item.href
                      ? "text-baseball-green-600 bg-baseball-green-50"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                  data-testid={`link-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
                  title={isCollapsed ? item.name : undefined}
                >
                  <i className={`${item.icon} w-5 h-5 ${isCollapsed ? '' : 'mr-3'}`}></i>
                  {!isCollapsed && item.name}
                </Link>
              ))}
            </nav>
          </div>
          <div>
            {!isCollapsed && (
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                Account
              </h3>
            )}
            <nav className="space-y-1">
              <Link
                href="/account"
                className={`flex items-center ${isCollapsed ? 'justify-center px-2 py-3' : 'px-3 py-2'} text-sm font-medium rounded-md transition-colors ${
                  location === "/account"
                    ? "text-baseball-green-600 bg-baseball-green-50"
                    : "text-gray-700 hover:bg-gray-50"
                }`}
                data-testid="link-account"
                title={isCollapsed ? "Account" : undefined}
              >
                <i className={`fas fa-user w-5 h-5 ${isCollapsed ? '' : 'mr-3'}`}></i>
                {!isCollapsed && "Account"}
              </Link>
              <Link
                href="/help-tour"
                className={`flex items-center ${isCollapsed ? 'justify-center px-2 py-3' : 'px-3 py-2'} text-sm font-medium rounded-md transition-colors ${
                  location === "/help-tour"
                    ? "text-baseball-green-600 bg-baseball-green-50"
                    : "text-gray-700 hover:bg-gray-50"
                }`}
                data-testid="link-help-tour"
                title={isCollapsed ? "Help Tour" : undefined}
              >
                <i className={`fas fa-info-circle w-5 h-5 ${isCollapsed ? '' : 'mr-3'}`}></i>
                {!isCollapsed && "Help Tour"}
              </Link>
              <a
                href="https://x.com/pitchtrakr"
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center ${isCollapsed ? 'justify-center px-2 py-3' : 'px-3 py-2'} text-sm font-medium rounded-md transition-colors text-gray-700 hover:bg-gray-50 hover:text-blue-500`}
                data-testid="link-twitter"
                title={isCollapsed ? "@pitchtrakr" : undefined}
              >
                <i className={`fab fa-x-twitter w-5 h-5 ${isCollapsed ? '' : 'mr-3'}`}></i>
                {!isCollapsed && "@pitchtrakr"}
              </a>
            </nav>
          </div>
        </div>
      </div>
    </aside>
  );
}
