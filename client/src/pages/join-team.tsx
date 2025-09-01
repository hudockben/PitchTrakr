import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function JoinTeam() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  
  const [joinCode, setJoinCode] = useState("");
  const [role, setRole] = useState("staff");

  const joinTeamMutation = useMutation({
    mutationFn: async (data: { joinCode: string; role: string }) => {
      return apiRequest("/api/join-team", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    onSuccess: (data) => {
      toast({
        title: "Success!",
        description: data.message,
      });
      // Invalidate teams cache to show the new team
      queryClient.invalidateQueries({ queryKey: ["/api/teams"] });
      // Redirect to dashboard
      setLocation("/");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to join team",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) {
      toast({
        title: "Error",
        description: "Please enter a team join code",
        variant: "destructive",
      });
      return;
    }
    joinTeamMutation.mutate({ joinCode: joinCode.trim().toUpperCase(), role });
  };

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  if (!isAuthenticated) {
    setLocation("/login");
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <Sidebar />
      <div className="flex-1">
        <Header />
        <main className="p-6">
          <div className="max-w-2xl mx-auto">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <i className="fas fa-user-plus text-baseball-green-600"></i>
                  Join a Team
                </CardTitle>
                <CardDescription>
                  Enter a team join code to join an existing team. Ask your coach or team manager for the team join code.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6" data-testid="form-join-team">
                  <div className="space-y-2">
                    <Label htmlFor="joinCode">Team Join Code</Label>
                    <Input
                      id="joinCode"
                      type="text"
                      placeholder="e.g. HAWKS24, TIGERS01"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      className="font-mono text-lg text-center tracking-wider"
                      maxLength={12}
                      data-testid="input-join-code"
                      required
                    />
                    <p className="text-sm text-gray-600">
                      Join codes are usually 6-8 characters (letters and numbers)
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="role">Your Role</Label>
                    <Select value={role} onValueChange={setRole}>
                      <SelectTrigger data-testid="select-role">
                        <SelectValue placeholder="Select your role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="coach">Coach</SelectItem>
                        <SelectItem value="assistant_coach">Assistant Coach</SelectItem>
                        <SelectItem value="manager">Team Manager</SelectItem>
                        <SelectItem value="staff">Staff Member</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-sm text-gray-600">
                      Choose the role that best describes your position on the team
                    </p>
                  </div>

                  <Button
                    type="submit"
                    className="w-full bg-baseball-green-600 hover:bg-baseball-green-700"
                    disabled={joinTeamMutation.isPending}
                    data-testid="button-join-team"
                  >
                    {joinTeamMutation.isPending ? (
                      <>
                        <i className="fas fa-spinner fa-spin mr-2"></i>
                        Joining Team...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-user-plus mr-2"></i>
                        Join Team
                      </>
                    )}
                  </Button>
                </form>

                <div className="mt-8 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <div className="flex items-start gap-3">
                    <i className="fas fa-info-circle text-blue-500 mt-1"></i>
                    <div>
                      <h4 className="font-medium text-blue-900 mb-1">How to get a team join code:</h4>
                      <ul className="text-sm text-blue-800 space-y-1">
                        <li>• Ask your coach or team manager for the team join code</li>
                        <li>• Team managers can generate join codes in the Clubhouse</li>
                        <li>• Join codes are unique for each team and can be deactivated</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}