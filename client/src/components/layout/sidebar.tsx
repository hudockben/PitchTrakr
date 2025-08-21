import { Link, useLocation } from "wouter";

export default function Sidebar() {
  const [location] = useLocation();

  const navigation = [
    { name: "Dashboard", href: "/", icon: "fas fa-chart-line" },
    { name: "Active Games", href: "/games", icon: "fas fa-gamepad" },
    { name: "Team Roster", href: "/players", icon: "fas fa-users" },
    { name: "Clubhouse", href: "/clubhouse", icon: "fas fa-home" },
  ];

  const analytics = [
    { name: "Heatmaps", href: "/analytics/heatmaps", icon: "fas fa-fire" },
    { name: "Player Stats", href: "/analytics/players", icon: "fas fa-chart-bar" },
    { name: "Pitch Analysis", href: "/analytics/pitches", icon: "fas fa-bullseye" },
  ];

  return (
    <aside className="hidden lg:flex flex-col w-64 bg-white border-r border-gray-200">
      <div className="p-6">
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
                  className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                    location === item.href
                      ? "text-baseball-green-600 bg-baseball-green-50"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                  data-testid={`link-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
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
                  className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                    location === item.href
                      ? "text-baseball-green-600 bg-baseball-green-50"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                  data-testid={`link-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <i className={`${item.icon} w-5 h-5 mr-3`}></i>
                  {item.name}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </div>
    </aside>
  );
}
