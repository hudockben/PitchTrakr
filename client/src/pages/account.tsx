import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ObjectUploader } from "@/components/ObjectUploader";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { UploadResult } from "@uppy/core";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";

export default function Account() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });

  // Profile image upload mutation
  const profileImageMutation = useMutation({
    mutationFn: async (profileImageURL: string) => {
      const response = await fetch("/api/profile-image", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileImageURL }),
      });
      if (!response.ok) throw new Error("Failed to update profile image");
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Profile image updated successfully!",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update profile image. Please try again.",
        variant: "destructive",
      });
      console.error("Profile image update error:", error);
    },
  });

  const handleGetUploadParameters = async () => {
    const response = await fetch("/api/objects/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    if (!response.ok) throw new Error("Failed to get upload URL");
    const data = await response.json();
    return {
      method: "PUT" as const,
      url: data.uploadURL,
    };
  };

  const handleUploadComplete = (result: UploadResult<Record<string, unknown>, Record<string, unknown>>) => {
    if (result.successful && result.successful.length > 0) {
      const uploadedFile = result.successful[0];
      if (uploadedFile.uploadURL) {
        profileImageMutation.mutate(uploadedFile.uploadURL as string);
      }
    }
  };

  if (!user) {
    return (
      <>
        <Header />
        <div className="flex">
          <Sidebar />
          <div className="flex-1 p-6 bg-gray-50 min-h-screen">
            <div className="max-w-4xl mx-auto">
              <Card>
                <CardContent className="py-8">
                  <div className="text-center">
                    <p className="text-gray-600">Please log in to view your account information.</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </>
    );
  }

  const handlePasswordReset = async () => {
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast({
        title: "Password mismatch",
        description: "New password and confirmation don't match.",
        variant: "destructive",
      });
      return;
    }

    if (passwordData.newPassword.length < 6) {
      toast({
        title: "Password too short",
        description: "Password must be at least 6 characters long.",
        variant: "destructive",
      });
      return;
    }

    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword,
        }),
      });

      if (response.ok) {
        toast({
          title: "Password updated",
          description: "Your password has been successfully changed.",
        });
        setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
        setIsChangingPassword(false);
      } else {
        const error = await response.json();
        toast({
          title: "Password change failed",
          description: error.message || "Failed to change password.",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An error occurred while changing your password.",
        variant: "destructive",
      });
    }
  };

  const getAccountAge = () => {
    if (!user.createdAt) return "Unknown";
    
    const created = new Date(user.createdAt);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - created.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 1) return "Today";
    if (diffDays === 1) return "1 day";
    if (diffDays < 30) return `${diffDays} days`;
    
    const diffMonths = Math.floor(diffDays / 30);
    if (diffMonths === 1) return "1 month";
    if (diffMonths < 12) return `${diffMonths} months`;
    
    const diffYears = Math.floor(diffMonths / 12);
    if (diffYears === 1) return "1 year";
    return `${diffYears} years`;
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "admin":
        return "bg-red-100 text-red-800";
      case "coach":
        return "bg-blue-100 text-blue-800";
      case "player":
        return "bg-green-100 text-green-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getAuthMethodBadge = (method: string) => {
    switch (method) {
      case "replit":
        return { text: "Replit Auth", color: "bg-purple-100 text-purple-800" };
      case "local":
        return { text: "Local Account", color: "bg-orange-100 text-orange-800" };
      default:
        return { text: "Unknown", color: "bg-gray-100 text-gray-800" };
    }
  };

  const authBadge = getAuthMethodBadge(user.authMethod || "replit");

  return (
    <>
      <Header />
      <div className="flex">
        <Sidebar />
        <div className="flex-1 p-6 bg-gray-50 min-h-screen">
          <div className="max-w-4xl mx-auto">
            <div className="mb-6">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                <i className="fas fa-user mr-3 text-blue-600"></i>
                Account Settings
              </h1>
              <p className="text-gray-600">
                Manage your account information and security settings
              </p>
            </div>

            {/* Profile Information */}
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>
                  <i className="fas fa-id-card mr-2 text-green-600"></i>
                  Profile Information
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label className="text-sm font-medium text-gray-700">Email Address</Label>
                    <div className="mt-1 flex items-center">
                      <Input 
                        value={user.email || "Not provided"} 
                        disabled 
                        className="bg-gray-50"
                        data-testid="input-user-email"
                      />
                      {user.isEmailVerified && (
                        <Badge className="ml-2 bg-green-100 text-green-800">
                          <i className="fas fa-check mr-1"></i>
                          Verified
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div>
                    <Label className="text-sm font-medium text-gray-700">Full Name</Label>
                    <Input 
                      value={`${user.firstName || ""} ${user.lastName || ""}`.trim() || "Not provided"}
                      disabled 
                      className="bg-gray-50 mt-1"
                      data-testid="input-user-name"
                    />
                  </div>

                  <div>
                    <Label className="text-sm font-medium text-gray-700">User ID</Label>
                    <Input 
                      value={user.id} 
                      disabled 
                      className="bg-gray-50 mt-1 font-mono text-sm"
                      data-testid="input-user-id"
                    />
                  </div>

                  <div>
                    <Label className="text-sm font-medium text-gray-700">Role</Label>
                    <div className="mt-1">
                      <Badge className={getRoleBadgeColor(user.role)}>
                        <i className="fas fa-crown mr-1"></i>
                        {user.role?.charAt(0).toUpperCase() + user.role?.slice(1)}
                      </Badge>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Account Details */}
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>
                  <i className="fas fa-info-circle mr-2 text-blue-600"></i>
                  Account Details
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label className="text-sm font-medium text-gray-700">Account Age</Label>
                    <div className="mt-1 flex items-center">
                      <div className="text-2xl font-bold text-baseball-green-600">
                        {getAccountAge()}
                      </div>
                      <div className="ml-2 text-sm text-gray-500">
                        {user.createdAt && (
                          <span>since {new Date(user.createdAt).toLocaleDateString()}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <Label className="text-sm font-medium text-gray-700">Authentication Method</Label>
                    <div className="mt-1">
                      <Badge className={authBadge.color}>
                        <i className="fas fa-shield-alt mr-1"></i>
                        {authBadge.text}
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <Label className="text-sm font-medium text-gray-700">Last Updated</Label>
                    <div className="mt-1 text-sm text-gray-600">
                      {user.updatedAt ? new Date(user.updatedAt).toLocaleString() : "Not available"}
                    </div>
                  </div>

                  <div>
                    <Label className="text-sm font-medium text-gray-700">Profile Image</Label>
                    <div className="mt-1 flex items-center space-x-4">
                      {user.profileImageUrl ? (
                        <img 
                          src={user.profileImageUrl} 
                          alt="Profile" 
                          className="w-16 h-16 rounded-full object-cover"
                          data-testid="profile-image"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-full bg-gray-200 flex items-center justify-center">
                          <i className="fas fa-user text-gray-400 text-xl"></i>
                        </div>
                      )}
                      <ObjectUploader
                        maxNumberOfFiles={1}
                        maxFileSize={5242880} // 5MB
                        onGetUploadParameters={handleGetUploadParameters}
                        onComplete={handleUploadComplete}
                        buttonClassName="bg-baseball-green-600 hover:bg-baseball-green-700 text-white"
                      >
                        <div className="flex items-center space-x-2">
                          <i className="fas fa-camera"></i>
                          <span>Upload Image</span>
                        </div>
                      </ObjectUploader>
                      {profileImageMutation.isPending && (
                        <div className="text-sm text-gray-600">
                          <i className="fas fa-spinner animate-spin mr-2"></i>
                          Uploading...
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Security Settings */}
            {user.authMethod === "local" && (
              <Card className="mb-6">
                <CardHeader>
                  <CardTitle>
                    <i className="fas fa-lock mr-2 text-red-600"></i>
                    Security Settings
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!isChangingPassword ? (
                    <div>
                      <p className="text-gray-600 mb-4">
                        Manage your account password and security settings.
                      </p>
                      <Button
                        onClick={() => setIsChangingPassword(true)}
                        className="bg-blue-600 hover:bg-blue-700"
                        data-testid="button-change-password"
                      >
                        <i className="fas fa-key mr-2"></i>
                        Change Password
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="currentPassword">Current Password</Label>
                        <Input
                          id="currentPassword"
                          type="password"
                          value={passwordData.currentPassword}
                          onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                          className="mt-1"
                          data-testid="input-current-password"
                        />
                      </div>

                      <div>
                        <Label htmlFor="newPassword">New Password</Label>
                        <Input
                          id="newPassword"
                          type="password"
                          value={passwordData.newPassword}
                          onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                          className="mt-1"
                          data-testid="input-new-password"
                        />
                      </div>

                      <div>
                        <Label htmlFor="confirmPassword">Confirm New Password</Label>
                        <Input
                          id="confirmPassword"
                          type="password"
                          value={passwordData.confirmPassword}
                          onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                          className="mt-1"
                          data-testid="input-confirm-password"
                        />
                      </div>

                      <div className="flex space-x-3">
                        <Button
                          onClick={handlePasswordReset}
                          className="bg-green-600 hover:bg-green-700"
                          data-testid="button-save-password"
                        >
                          <i className="fas fa-save mr-2"></i>
                          Save Password
                        </Button>
                        <Button
                          onClick={() => {
                            setIsChangingPassword(false);
                            setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
                          }}
                          variant="outline"
                          data-testid="button-cancel-password"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Replit Auth Info */}
            {user.authMethod === "replit" && (
              <Card className="mb-6">
                <CardHeader>
                  <CardTitle>
                    <i className="fas fa-shield-alt mr-2 text-purple-600"></i>
                    Replit Authentication
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="bg-purple-50 p-4 rounded-lg">
                    <div className="flex items-center">
                      <i className="fas fa-info-circle text-purple-600 mr-2"></i>
                      <p className="text-purple-800">
                        Your account is secured with Replit authentication. Password management is handled through your Replit account settings.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </>
  );
}