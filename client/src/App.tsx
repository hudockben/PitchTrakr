import { Switch, Route, useLocation } from "wouter";
import { useEffect, Component, ReactNode } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TeamProvider } from "@/contexts/TeamContext";
import { useAuth } from "@/hooks/useAuth";
import NotFound from "@/pages/not-found";
// import Landing from "@/pages/landing";
import Login from "@/pages/login";
import TeamSetup from "@/pages/team-setup";
import Dashboard from "@/pages/dashboard";
import Games from "@/pages/games";
import Players from "@/pages/players";
import Clubhouse from "@/pages/clubhouse";
import Reports from "@/pages/reports";
import BullpenReports from "@/pages/bullpen-reports";
import SeasonReports from "@/pages/season-reports";
import Account from "@/pages/account";
import HelpTour from "@/pages/help-tour";
import Practice from "@/pages/practice";
import PracticeTracker from "@/pages/practice-tracker";
import JoinTeam from "@/pages/join-team";
import InstallPrompt from "@/components/pwa/install-prompt";

// Error Boundary Component
class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.error('App Error Boundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-center max-w-md mx-auto p-6">
            <i className="fas fa-exclamation-triangle text-4xl text-red-500 mb-4"></i>
            <h1 className="text-xl font-semibold text-gray-900 mb-2">Something went wrong</h1>
            <p className="text-gray-600 mb-4">
              The application encountered an error. Please refresh the page to continue.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="bg-baseball-green-600 hover:bg-baseball-green-700 text-white px-4 py-2 rounded-md"
              data-testid="button-reload"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function Router() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const [location, navigate] = useLocation();
  
  // Handle trailing slash redirects - normalize paths by removing trailing slashes
  useEffect(() => {
    if (location.length > 1 && location.endsWith('/')) {
      const normalizedPath = location.slice(0, -1);
      navigate(normalizedPath, { replace: true });
    }
  }, [location, navigate]);
  
  // Check if authenticated user needs team setup
  const { data: teams, isLoading: teamsLoading } = useQuery<any[]>({
    queryKey: ["/api/teams"],
    enabled: isAuthenticated,
    retry: false,
  });
  
  const needsTeamSetup = isAuthenticated && teams !== undefined && teams.length === 0;

  // Loading state - show for initial auth check or teams loading
  if (isLoading || (isAuthenticated && teamsLoading)) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-baseball-ball animate-spin text-4xl text-baseball-green-600 mb-4"></i>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Not authenticated - show login
  if (!isAuthenticated) {
    console.log("User not authenticated, showing Login component");
    return (
      <Switch>
        <Route path="/" component={Login} />
        <Route path="/login" component={Login} />
        <Route component={Login} />
      </Switch>
    );
  }

  // Authenticated but needs team setup
  if (needsTeamSetup) {
    return (
      <Switch>
        <Route component={TeamSetup} />
      </Switch>
    );
  }

  // Authenticated with team - show main app
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/games" component={Games} />
      <Route path="/players" component={Players} />
      <Route path="/practice" component={Practice} />
      <Route path="/practice/:practiceId/track" component={PracticeTracker} />
      <Route path="/clubhouse" component={Clubhouse} />
      <Route path="/join-team" component={JoinTeam} />
      <Route path="/reports" component={Reports} />
      <Route path="/bullpen-reports" component={BullpenReports} />
      <Route path="/season-reports" component={SeasonReports} />
      <Route path="/account" component={Account} />
      <Route path="/help-tour" component={HelpTour} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <TeamProvider>
            <Toaster />
            <Router />
            <InstallPrompt />
          </TeamProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
