import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "wouter";
import TeamSelector from "@/components/TeamSelector";

export default function Header() {
  const { user } = useAuth();
  const [location] = useLocation();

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
    <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-4">
            <Link href="/" className="flex items-center space-x-2" data-testid="link-home">
              <i className="fas fa-baseball-ball text-baseball-green-600 text-2xl"></i>
              <span className="text-xl font-bold text-gray-900">PitchTrak</span>
            </Link>
            <nav className="hidden md:flex space-x-6 ml-8">
              <Link href="/" className={`pb-2 font-medium ${
                location === "/" 
                  ? "text-baseball-green-600 border-b-2 border-baseball-green-600" 
                  : "text-gray-500 hover:text-gray-700"
              }`} data-testid="link-dashboard">
                Press Box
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
  );
}
