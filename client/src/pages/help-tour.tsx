import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function HelpTour() {
  const tourSteps = [
    {
      id: 'welcome',
      title: '⚾ Welcome to PitchTrak!',
      description: 'Your complete baseball analytics platform for tracking games, analyzing performance, and managing your team.',
      features: [
        'Real-time pitch tracking with interactive strike zone',
        'Comprehensive player and team analytics',
        'Season-wide reporting and statistics',
        'Team management and roster control'
      ],
      icon: 'fas fa-baseball-ball',
      color: 'bg-blue-50 border-blue-200'
    },
    {
      id: 'team-setup',
      title: '🏆 Set Up Your Team - Clubhouse',
      description: 'Start by creating your team and adding players to your roster in the Clubhouse.',
      features: [
        'Create and manage multiple teams',
        'Add players with positions and jersey numbers',
        'Invite coaching staff with different permission levels',
        'Generate join codes for players to join your team',
        'View team statistics and current roster status'
      ],
      icon: 'fas fa-home',
      color: 'bg-green-50 border-green-200',
      location: '/clubhouse'
    },
    {
      id: 'joining-team',
      title: '🤝 Joining a Team with Code',
      description: 'New to a team? Join easily using the team join code provided by your coach.',
      features: [
        'Get your team join code from your coach or team manager',
        'Navigate to the team selector in the top navigation',
        'Click "Join Team" and enter the unique team code',
        'Instantly get access to team games, analytics, and roster',
        'View your role and permissions within the team',
        'Access team schedule and participate in live game tracking'
      ],
      icon: 'fas fa-users',
      color: 'bg-emerald-50 border-emerald-200',
      location: '/ (Team Selector)'
    },
    {
      id: 'schedule-games',
      title: '📅 Schedule Games',
      description: 'Create and manage your games throughout the season in the Schedule section.',
      features: [
        'Schedule games against opponents',
        'Set game dates and home/away status',
        'Configure batting lineups before games',
        'Start live game tracking when ready',
        'View upcoming and completed games'
      ],
      icon: 'fas fa-gamepad',
      color: 'bg-purple-50 border-purple-200',
      location: '/games'
    },
    {
      id: 'live-tracking',
      title: '🎯 Live Game Tracking',
      description: 'Track pitches in real-time during games with our interactive strike zone interface.',
      features: [
        'Interactive strike zone for precise pitch placement',
        'Select pitch types (fastball, curveball, etc.)',
        'Record at-bat outcomes (hits, walks, strikeouts)',
        'Real-time score tracking and inning management',
        'Automatic calculation of player statistics'
      ],
      icon: 'fas fa-crosshairs',
      color: 'bg-red-50 border-red-200',
      location: '/games'
    },
    {
      id: 'analytics',
      title: '📊 View Analytics - Game Reports',
      description: 'Analyze detailed statistics and player performance insights after games.',
      features: [
        'Strike zone heatmaps for pitchers and batters',
        'Pitch type effectiveness analysis',
        'Player batting averages and on-base percentages',
        'Team vs opponent performance comparisons',
        'Export game reports as CSV files'
      ],
      icon: 'fas fa-chart-bar',
      color: 'bg-yellow-50 border-yellow-200',
      location: '/reports'
    },
    {
      id: 'season-reports',
      title: '🏆 Season Reports',
      description: 'View comprehensive season-wide statistics and team performance trends.',
      features: [
        'Season overview with wins, losses, and win percentage',
        'Individual player seasonal statistics',
        'Game results history with scores and outcomes',
        'Season-wide pitching and batting analytics',
        'Download complete season reports'
      ],
      icon: 'fas fa-trophy',
      color: 'bg-orange-50 border-orange-200',
      location: '/season-reports'
    },
    {
      id: 'practice-mode',
      title: '🥎 Practice Sessions - Bullpen Mode',
      description: 'Track practice sessions and bullpen work to develop your players.',
      features: [
        'Practice-specific pitch tracking',
        'Bullpen session analytics',
        'Player development insights',
        'Practice vs game performance comparisons',
        'Training progress monitoring'
      ],
      icon: 'fas fa-dumbbell',
      color: 'bg-teal-50 border-teal-200',
      location: '/practice'
    },
    {
      id: 'account-management',
      title: '👤 Account Management',
      description: 'Manage your account settings, security, and profile information.',
      features: [
        'View account information and profile details',
        'Change password for local accounts',
        'See account age and authentication method',
        'Manage email verification status',
        'Access user role and permissions'
      ],
      icon: 'fas fa-user',
      color: 'bg-indigo-50 border-indigo-200',
      location: '/account'
    }
  ];

  const quickStartSteps = [
    { step: 1, action: 'Join or create your team', detail: 'Use team code to join, or create new team in Clubhouse' },
    { step: 2, action: 'Add players to your roster', detail: 'Include positions and jersey numbers' },
    { step: 3, action: 'Schedule your first game', detail: 'Set opponent, date, and location' },
    { step: 4, action: 'Configure batting lineup', detail: 'Set batting order before game starts' },
    { step: 5, action: 'Start live tracking', detail: 'Track pitches and record at-bats' },
    { step: 6, action: 'View game analytics', detail: 'Analyze performance after the game' }
  ];

  return (
    <>
      <Header />
      <div className="flex">
        <Sidebar />
        <div className="flex-1 p-6 bg-gray-50 min-h-screen">
          <div className="max-w-7xl mx-auto">
            <div className="mb-6">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                <span className="text-lg mr-3">❓</span>
                Help Tour
              </h1>
              <p className="text-gray-600">
                Learn how to use PitchTrak to track games, analyze performance, and manage your team
              </p>
            </div>

            {/* Quick Start Guide */}
            <Card className="mb-8">
              <CardHeader>
                <CardTitle>
                  <i className="fas fa-rocket mr-2 text-green-600"></i>
                  Quick Start Guide
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {quickStartSteps.map((item) => (
                    <div key={item.step} className="flex items-start space-x-3 p-3 bg-gray-50 rounded-lg">
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 bg-baseball-green-600 text-white rounded-full flex items-center justify-center text-sm font-bold">
                          {item.step}
                        </div>
                      </div>
                      <div>
                        <h3 className="font-medium text-gray-900">{item.action}</h3>
                        <p className="text-sm text-gray-600">{item.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Feature Tour */}
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">
                <i className="fas fa-map mr-2 text-blue-600"></i>
                Complete Feature Tour
              </h2>
              
              {tourSteps.map((step) => (
                <Card key={step.id} className={`${step.color} border-2`}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <div className="flex items-center">
                        <i className={`${step.icon} mr-3 text-xl`}></i>
                        {step.title}
                      </div>
                      {step.location && (
                        <Badge variant="outline" className="bg-white">
                          <i className="fas fa-link mr-1"></i>
                          {step.location}
                        </Badge>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-gray-700 mb-4">{step.description}</p>
                    <div className="space-y-2">
                      <h4 className="font-semibold text-gray-900">Key Features:</h4>
                      <ul className="space-y-1">
                        {step.features.map((feature, index) => (
                          <li key={index} className="flex items-start">
                            <i className="fas fa-check text-green-600 mr-2 mt-1 text-sm"></i>
                            <span className="text-gray-700">{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Tips and Best Practices */}
            <Card className="mt-8 bg-blue-50 border-blue-200 border-2">
              <CardHeader>
                <CardTitle>
                  <i className="fas fa-lightbulb mr-2 text-yellow-600"></i>
                  Tips & Best Practices
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">Before Games:</h4>
                    <ul className="space-y-1 text-gray-700">
                      <li>• Set up your batting lineup in advance</li>
                      <li>• Ensure all players are added to your roster</li>
                      <li>• Test your device's internet connection</li>
                      <li>• Have a backup device ready if possible</li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">During Games:</h4>
                    <ul className="space-y-1 text-gray-700">
                      <li>• Track every pitch for accurate statistics</li>
                      <li>• Record at-bat outcomes immediately</li>
                      <li>• Use the strike zone for precise pitch placement</li>
                      <li>• Keep the app active to prevent data loss</li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">After Games:</h4>
                    <ul className="space-y-1 text-gray-700">
                      <li>• Review game analytics immediately</li>
                      <li>• Export reports for record keeping</li>
                      <li>• Share insights with players and staff</li>
                      <li>• Plan training based on performance data</li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">Team Management:</h4>
                    <ul className="space-y-1 text-gray-700">
                      <li>• Regularly update player information</li>
                      <li>• Use staff roles for proper permissions</li>
                      <li>• Create join codes for easy team access</li>
                      <li>• Monitor season-wide progress regularly</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Support Information */}
            <Card className="mt-8 bg-gray-100 border-gray-300 border-2">
              <CardHeader>
                <CardTitle>
                  <i className="fas fa-question-circle mr-2 text-blue-600"></i>
                  Need More Help?
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">Getting Started:</h4>
                    <p className="text-gray-700 mb-2">
                      <strong>New Player:</strong> Ask your coach for the team join code and use the team selector to join.<br/>
                      <strong>Coach:</strong> Start with the Clubhouse to set up your team and generate join codes for players.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">Common Issues:</h4>
                    <p className="text-gray-700 mb-2">
                      If pages aren't loading correctly, try clearing your browser cache with 
                      Ctrl+Shift+R (PC) or Cmd+Shift+R (Mac).
                    </p>
                  </div>
                </div>
                <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <h4 className="font-semibold text-gray-900 mb-2 flex items-center">
                    <i className="fas fa-envelope mr-2 text-blue-600"></i>
                    Need Additional Support?
                  </h4>
                  <p className="text-gray-700">
                    For questions, feedback, or technical support, contact us at:{" "}
                    <a href="mailto:pitchtrakr@gmail.com" className="text-blue-600 hover:text-blue-800 underline font-medium">
                      pitchtrakr@gmail.com
                    </a>
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}