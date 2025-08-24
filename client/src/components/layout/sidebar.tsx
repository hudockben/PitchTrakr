import { Link, useLocation } from "wouter";
import { useState } from "react";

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
      <circle cx="12" cy="12" r="10" fill="white" stroke="currentColor" strokeWidth="1"/>
      
      {/* Baseball stitches */}
      <path 
        d="M8 7.5 Q12 9, 16 7.5 M8 16.5 Q12 15, 16 16.5" 
        stroke="currentColor" 
        strokeWidth="1.5" 
        fill="none" 
        strokeLinecap="round"
      />
      <path 
        d="M7.5 8 L8.5 7 M15.5 7 L16.5 8 M7.5 16 L8.5 17 M15.5 17 L16.5 16" 
        stroke="currentColor" 
        strokeWidth="1.5" 
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Sidebar() {
  const [location] = useLocation();
  const [isCollapsed, setIsCollapsed] = useState(false);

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
    <aside className={`hidden lg:flex flex-col ${isCollapsed ? 'w-16' : 'w-64'} bg-white border-r border-gray-200 transition-all duration-300 relative`}>
      {/* Home Plate Toggle Button */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-3 top-6 z-10 bg-baseball-green-600 text-white p-2 rounded-full shadow-lg hover:bg-baseball-green-700 transition-colors"
        data-testid="button-toggle-sidebar"
        title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        <BaseballIcon className={`transform transition-transform ${isCollapsed ? 'rotate-0' : 'rotate-180'}`} />
      </button>

      <div className={`${isCollapsed ? 'p-3' : 'p-6'} transition-all duration-300`}>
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
        </div>
      </div>
    </aside>
  );
}
