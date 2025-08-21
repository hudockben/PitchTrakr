import { Button } from "@/components/ui/button";

export default function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-baseball-green-50 to-white flex items-center justify-center">
      <div className="max-w-4xl mx-auto px-4 text-center">
        <div className="mb-8">
          <div className="flex items-center justify-center mb-6">
            <i className="fas fa-baseball-ball text-baseball-green-600 text-6xl mr-4"></i>
            <h1 className="text-6xl font-bold text-gray-900">PitchTrak</h1>
          </div>
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            The complete pitch-by-pitch tracking and insights platform for baseball and softball teams. 
            Log every pitch, analyze performance, and develop your players.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
          <div className="text-center p-6">
            <div className="w-16 h-16 bg-baseball-green-100 rounded-lg flex items-center justify-center mx-auto mb-4">
              <i className="fas fa-gamepad text-baseball-green-600 text-2xl"></i>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Real-Time Logging</h3>
            <p className="text-gray-600">Track every pitch in real-time during games with our intuitive logging interface.</p>
          </div>

          <div className="text-center p-6">
            <div className="w-16 h-16 bg-blue-100 rounded-lg flex items-center justify-center mx-auto mb-4">
              <i className="fas fa-chart-line text-blue-600 text-2xl"></i>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Advanced Analytics</h3>
            <p className="text-gray-600">Generate insights with heatmaps, performance tracking, and detailed statistics.</p>
          </div>

          <div className="text-center p-6">
            <div className="w-16 h-16 bg-purple-100 rounded-lg flex items-center justify-center mx-auto mb-4">
              <i className="fas fa-users text-purple-600 text-2xl"></i>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Team Management</h3>
            <p className="text-gray-600">Manage your roster, track player development, and share insights with your team.</p>
          </div>
        </div>

        <div className="text-center">
          <Button 
            size="lg" 
            className="bg-baseball-green-600 hover:bg-baseball-green-700 text-white px-8 py-4 text-lg"
            onClick={() => window.location.href = "/api/login"}
            data-testid="button-login"
          >
            Get Started
          </Button>
          <p className="text-sm text-gray-500 mt-4">
            Sign in to access your team's dashboard
          </p>
        </div>
      </div>
    </div>
  );
}
