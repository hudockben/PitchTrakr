import { Link, useLocation } from "wouter";
import { useState } from "react";

// Home Plate Icon Component
function HomePlateIcon({ className }: { className?: string }) {
  return (
    <svg 
      width="20" 
      height="20" 
      viewBox="0 0 24 24" 
      fill="currentColor" 
      className={className}
    >
      <path d="M12 2L20 8v6l-8 6-8-6V8l8-6z" />
      <path d="M12 8L16 12H8L12 8z" fill="white" />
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
        <HomePlateIcon className={`transform transition-transform ${isCollapsed ? 'rotate-0' : 'rotate-180'}`} />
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
