import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import pitchtrakrLogo from "@/assets/pitchtrakr-logo.png";

// US States and Territories
const US_STATES_AND_TERRITORIES = [
  { value: "AL", label: "Alabama" },
  { value: "AK", label: "Alaska" },
  { value: "AZ", label: "Arizona" },
  { value: "AR", label: "Arkansas" },
  { value: "CA", label: "California" },
  { value: "CO", label: "Colorado" },
  { value: "CT", label: "Connecticut" },
  { value: "DE", label: "Delaware" },
  { value: "FL", label: "Florida" },
  { value: "GA", label: "Georgia" },
  { value: "HI", label: "Hawaii" },
  { value: "ID", label: "Idaho" },
  { value: "IL", label: "Illinois" },
  { value: "IN", label: "Indiana" },
  { value: "IA", label: "Iowa" },
  { value: "KS", label: "Kansas" },
  { value: "KY", label: "Kentucky" },
  { value: "LA", label: "Louisiana" },
  { value: "ME", label: "Maine" },
  { value: "MD", label: "Maryland" },
  { value: "MA", label: "Massachusetts" },
  { value: "MI", label: "Michigan" },
  { value: "MN", label: "Minnesota" },
  { value: "MS", label: "Mississippi" },
  { value: "MO", label: "Missouri" },
  { value: "MT", label: "Montana" },
  { value: "NE", label: "Nebraska" },
  { value: "NV", label: "Nevada" },
  { value: "NH", label: "New Hampshire" },
  { value: "NJ", label: "New Jersey" },
  { value: "NM", label: "New Mexico" },
  { value: "NY", label: "New York" },
  { value: "NC", label: "North Carolina" },
  { value: "ND", label: "North Dakota" },
  { value: "OH", label: "Ohio" },
  { value: "OK", label: "Oklahoma" },
  { value: "OR", label: "Oregon" },
  { value: "PA", label: "Pennsylvania" },
  { value: "RI", label: "Rhode Island" },
  { value: "SC", label: "South Carolina" },
  { value: "SD", label: "South Dakota" },
  { value: "TN", label: "Tennessee" },
  { value: "TX", label: "Texas" },
  { value: "UT", label: "Utah" },
  { value: "VT", label: "Vermont" },
  { value: "VA", label: "Virginia" },
  { value: "WA", label: "Washington" },
  { value: "WV", label: "West Virginia" },
  { value: "WI", label: "Wisconsin" },
  { value: "WY", label: "Wyoming" },
  // US Territories
  { value: "AS", label: "American Samoa" },
  { value: "DC", label: "District of Columbia" },
  { value: "GU", label: "Guam" },
  { value: "MP", label: "Northern Mariana Islands" },
  { value: "PR", label: "Puerto Rico" },
  { value: "VI", label: "U.S. Virgin Islands" }
];

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const registerSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  confirmPassword: z.string(),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  state: z.string().min(1, "State is required"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

const forgotPasswordSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

const resetPasswordSchema = z.object({
  password: z.string().min(6, "Password must be at least 6 characters"),
  confirmPassword: z.string(),
  token: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type LoginFormData = z.infer<typeof loginSchema>;
type RegisterFormData = z.infer<typeof registerSchema>;
type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;
type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

export default function Login() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("login");
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [existingEmail, setExistingEmail] = useState("");
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetToken, setResetToken] = useState("");
  
  // Extract invite token and reset token from URL
  const urlParams = new URLSearchParams(window.location.search);
  const inviteToken = urlParams.get('invite');
  const urlResetToken = urlParams.get('reset');
  
  // Check if we have a reset token in URL
  useEffect(() => {
    if (urlResetToken) {
      setResetToken(urlResetToken);
      setShowResetPassword(true);
    }
  }, [urlResetToken]);

  // Automatically switch to register tab if invite token is present
  useEffect(() => {
    if (inviteToken) {
      setActiveTab("register");
    }
  }, [inviteToken]);

  const loginForm = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const registerForm = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
      firstName: "",
      lastName: "",
      state: "",
    },
  });

  const forgotPasswordForm = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const resetPasswordForm = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
      token: resetToken,
    },
  });

  const loginMutation = useMutation({
    mutationFn: async (data: LoginFormData) => {
      await apiRequest("POST", "/api/auth/login", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({
        title: "Success",
        description: "Logged in successfully",
      });
      window.location.href = "/";
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Invalid email or password",
        variant: "destructive",
      });
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (data: RegisterFormData) => {
      const { confirmPassword, ...registerData } = data;
      // Include invite token if present
      const payload = inviteToken 
        ? { ...registerData, inviteToken }
        : registerData;
      await apiRequest("POST", "/api/auth/register", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({
        title: "Success",
        description: "Account created successfully",
      });
      window.location.href = "/";
    },
    onError: (error: any) => {
      const errorMessage = error.message;
      if (errorMessage.includes("canAddPassword")) {
        // Extract email and show add password option
        const email = registerForm.getValues("email");
        setExistingEmail(email);
        setShowAddPassword(true);
        toast({
          title: "Account Exists",
          description: "This email has a Replit account. Would you like to add password login?",
          variant: "default",
        });
      } else {
        toast({
          title: "Error",
          description: "Failed to create account. Email may already be in use.",
          variant: "destructive",
        });
      }
    },
  });

  const addPasswordMutation = useMutation({
    mutationFn: async (data: { email: string; password: string }) => {
      await apiRequest("POST", "/api/auth/add-password", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({
        title: "Success",
        description: "Password added to your account! You can now login with email and password.",
      });
      window.location.href = "/";
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to add password to your account",
        variant: "destructive",
      });
    },
  });

  const forgotPasswordMutation = useMutation({
    mutationFn: async (data: ForgotPasswordFormData) => {
      await apiRequest("POST", "/api/auth/forgot-password", data);
    },
    onSuccess: () => {
      toast({
        title: "Reset Email Sent",
        description: "Check your email for password reset instructions.",
      });
      setShowForgotPassword(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to send reset email. Please try again.",
        variant: "destructive",
      });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async (data: ResetPasswordFormData) => {
      await apiRequest("POST", "/api/auth/reset-password", data);
    },
    onSuccess: () => {
      toast({
        title: "Password Reset",
        description: "Your password has been reset successfully. You can now sign in.",
      });
      setShowResetPassword(false);
      setActiveTab("login");
      // Clear URL params
      window.history.replaceState({}, document.title, window.location.pathname);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to reset password. The link may be expired.",
        variant: "destructive",
      });
    },
  });

  const handleLogin = (data: LoginFormData) => {
    loginMutation.mutate(data);
  };

  const handleRegister = (data: RegisterFormData) => {
    registerMutation.mutate(data);
  };

  const handleAddPassword = (password: string) => {
    addPasswordMutation.mutate({ email: existingEmail, password });
  };

  const handleForgotPassword = (data: ForgotPasswordFormData) => {
    forgotPasswordMutation.mutate(data);
  };

  const handleResetPassword = (data: ResetPasswordFormData) => {
    resetPasswordMutation.mutate({ ...data, token: resetToken });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-baseball-green-600 via-baseball-green-500 to-baseball-green-700 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-10">
        {/* Baseball circles */}
        <div className="absolute top-10 left-10 w-32 h-32 border-2 border-white rounded-full"></div>
        <div className="absolute top-32 right-20 w-24 h-24 border border-white rounded-full"></div>
        <div className="absolute bottom-20 left-32 w-40 h-40 border border-white rounded-full"></div>
        <div className="absolute bottom-32 right-16 w-16 h-16 border-2 border-white rounded-full"></div>
        
        {/* Baseball Bases */}
        <div className="absolute top-20 right-32 w-8 h-8 border-2 border-white transform rotate-45"></div>
        <div className="absolute top-60 left-20 w-6 h-6 border border-white transform rotate-45"></div>
        <div className="absolute bottom-40 right-24 w-10 h-10 border-2 border-white transform rotate-45"></div>
        
        
        {/* Baseball Field Diamond Outline */}
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
          <div className="w-96 h-96 border border-white transform rotate-45 opacity-30"></div>
        </div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
          <div className="w-64 h-64 border border-white transform rotate-45 opacity-20"></div>
        </div>
        
        {/* Stadium Scoreboards */}
        <div className="absolute top-8 right-8 border-2 border-white opacity-40">
          <div className="w-32 h-20 border-2 border-white bg-white/5">
            <div className="flex h-full">
              <div className="w-1/2 border-r-2 border-white flex items-center justify-center">
                <div className="text-white text-xs opacity-70">HOME</div>
              </div>
              <div className="w-1/2 flex items-center justify-center">
                <div className="text-white text-xs opacity-70">AWAY</div>
              </div>
            </div>
            <div className="absolute top-1 left-1 w-2 h-2 bg-white rounded-full opacity-80"></div>
            <div className="absolute top-1 right-1 w-2 h-2 bg-white rounded-full opacity-80"></div>
            <div className="absolute bottom-1 left-1/2 transform -translate-x-1/2 w-4 h-1 bg-white opacity-60"></div>
          </div>
        </div>
        <div className="absolute bottom-12 left-8 border-2 border-white opacity-35">
          <div className="w-28 h-16 border-2 border-white bg-white/5">
            <div className="grid grid-cols-3 h-full">
              <div className="border-r-2 border-white flex items-center justify-center">
                <div className="text-white text-xs opacity-70">1</div>
              </div>
              <div className="border-r-2 border-white flex items-center justify-center">
                <div className="text-white text-xs opacity-70">2</div>
              </div>
              <div className="flex items-center justify-center">
                <div className="text-white text-xs opacity-70">3</div>
              </div>
            </div>
            <div className="absolute top-1 left-1 w-1 h-1 bg-white rounded-full opacity-80"></div>
            <div className="absolute top-1 right-1 w-1 h-1 bg-white rounded-full opacity-80"></div>
          </div>
        </div>
        
        {/* Additional Baseball circles with seams */}
        <div className="absolute top-1/3 left-8 w-20 h-20 border border-white rounded-full">
          <div className="absolute inset-2 border-l border-white rounded-full transform rotate-45"></div>
          <div className="absolute inset-2 border-r border-white rounded-full transform -rotate-45"></div>
        </div>
        <div className="absolute bottom-1/4 right-8 w-16 h-16 border border-white rounded-full">
          <div className="absolute inset-2 border-l border-white rounded-full transform rotate-45"></div>
          <div className="absolute inset-2 border-r border-white rounded-full transform -rotate-45"></div>
        </div>
      </div>
      
      <Card className="w-full max-w-md shadow-2xl border-0 bg-white/95 backdrop-blur-sm">
        <CardHeader className="text-center pb-4">
          {/* Modern Logo Display */}
          <div className="flex justify-center mb-6">
            <div className="bg-white rounded-full p-2 shadow-lg">
              <img 
                src={pitchtrakrLogo} 
                alt="PitchTrakr" 
                className="h-16 w-16 rounded-full object-cover"
              />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold text-gray-900 mb-2">
            {showResetPassword ? "Reset Your Password" :
             showForgotPassword ? "Forgot Password" :
             inviteToken ? "Join Your Team" : "Welcome to PitchTrakr"}
          </CardTitle>
          <p className="text-gray-600 text-sm leading-relaxed">
            {showResetPassword ? "Enter your new password below" :
             showForgotPassword ? "Enter your email to receive reset instructions" :
             inviteToken 
               ? "Complete your registration to join the team and start tracking your games"
               : "The complete baseball analytics platform for coaches and teams"
            }
          </p>
        </CardHeader>
        <CardContent className="pt-0">

          {showResetPassword ? (
            <Form {...resetPasswordForm}>
              <form onSubmit={resetPasswordForm.handleSubmit(handleResetPassword)} className="space-y-4">
                <FormField
                  control={resetPasswordForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-gray-700 font-medium">New Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="Enter new password"
                          data-testid="input-reset-password"
                          className="h-11 border-gray-200 focus:border-baseball-green-500 focus:ring-baseball-green-500"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={resetPasswordForm.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-gray-700 font-medium">Confirm New Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="Confirm new password"
                          data-testid="input-reset-confirm-password"
                          className="h-11 border-gray-200 focus:border-baseball-green-500 focus:ring-baseball-green-500"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full h-11 bg-baseball-green-600 hover:bg-baseball-green-700 text-white font-medium shadow-lg hover:shadow-xl transition-all duration-200"
                  disabled={resetPasswordMutation.isPending}
                  data-testid="button-reset-password-submit"
                >
                  {resetPasswordMutation.isPending ? (
                    <div className="flex items-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                      Resetting Password...
                    </div>
                  ) : (
                    "Reset Password"
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setShowResetPassword(false);
                    setResetToken("");
                    window.history.replaceState({}, document.title, window.location.pathname);
                  }}
                  data-testid="button-cancel-reset"
                >
                  Back to Login
                </Button>
              </form>
            </Form>
          ) : showForgotPassword ? (
            <Form {...forgotPasswordForm}>
              <form onSubmit={forgotPasswordForm.handleSubmit(handleForgotPassword)} className="space-y-4">
                <FormField
                  control={forgotPasswordForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-gray-700 font-medium">Email Address</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="Enter your email"
                          data-testid="input-forgot-email"
                          className="h-11 border-gray-200 focus:border-baseball-green-500 focus:ring-baseball-green-500"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full h-11 bg-baseball-green-600 hover:bg-baseball-green-700 text-white font-medium shadow-lg hover:shadow-xl transition-all duration-200"
                  disabled={forgotPasswordMutation.isPending}
                  data-testid="button-forgot-password-submit"
                >
                  {forgotPasswordMutation.isPending ? (
                    <div className="flex items-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                      Sending Reset Email...
                    </div>
                  ) : (
                    "Send Reset Email"
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => setShowForgotPassword(false)}
                  data-testid="button-cancel-forgot"
                >
                  Back to Login
                </Button>
              </form>
            </Form>
          ) : (
            <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-3 bg-baseball-green-100 p-1">
              <TabsTrigger 
                value="login" 
                data-testid="tab-login"
                className="data-[state=active]:bg-baseball-green-600 data-[state=active]:text-white text-xs sm:text-sm"
              >
                Sign In
              </TabsTrigger>
              <TabsTrigger 
                value="register" 
                data-testid="tab-register"
                className="data-[state=active]:bg-baseball-green-600 data-[state=active]:text-white text-xs sm:text-sm"
              >
                Sign Up
              </TabsTrigger>
              <TabsTrigger 
                value="how-it-works" 
                data-testid="tab-how-it-works"
                className="data-[state=active]:bg-baseball-green-600 data-[state=active]:text-white text-xs sm:text-sm"
              >
                How It Works
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="login" className="mt-6">
              <Form {...loginForm}>
                <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4">
                  <FormField
                    control={loginForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-gray-700 font-medium">Email Address</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="Enter your email"
                            data-testid="input-login-email"
                            className="h-11 border-gray-200 focus:border-baseball-green-500 focus:ring-baseball-green-500"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={loginForm.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-gray-700 font-medium">Password</FormLabel>
                        <FormControl>
                          <Input
                            type="password"
                            placeholder="Enter your password"
                            data-testid="input-login-password"
                            className="h-11 border-gray-200 focus:border-baseball-green-500 focus:ring-baseball-green-500"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button
                    type="submit"
                    className="w-full h-11 bg-baseball-green-600 hover:bg-baseball-green-700 text-white font-medium shadow-lg hover:shadow-xl transition-all duration-200"
                    disabled={loginMutation.isPending}
                    data-testid="button-login-submit"
                  >
                    {loginMutation.isPending ? (
                      <div className="flex items-center">
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                        Signing In...
                      </div>
                    ) : (
                      "Sign In to Your Account"
                    )}
                  </Button>
                </form>
              </Form>
              
              {/* Forgot Password Link */}
              <div className="text-center mt-4">
                <button
                  type="button"
                  onClick={() => setShowForgotPassword(true)}
                  className="text-sm text-baseball-green-600 hover:text-baseball-green-700 underline"
                  data-testid="link-forgot-password"
                >
                  Forgot your password?
                </button>
              </div>
            </TabsContent>
            
            <TabsContent value="register">
              {showAddPassword ? (
                <div className="space-y-4">
                  <div className="text-center p-4 bg-blue-50 rounded-lg">
                    <i className="fas fa-info-circle text-blue-600 mb-2"></i>
                    <h3 className="font-semibold text-blue-800">Account Found</h3>
                    <p className="text-sm text-blue-600">
                      Your email <strong>{existingEmail}</strong> is linked to a Replit account.
                      Add a password to enable email/password login.
                    </p>
                  </div>
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    const formData = new FormData(e.target as HTMLFormElement);
                    const password = formData.get('password') as string;
                    const confirmPassword = formData.get('confirmPassword') as string;
                    if (password !== confirmPassword) {
                      toast({
                        title: "Error",
                        description: "Passwords don't match",
                        variant: "destructive",
                      });
                      return;
                    }
                    handleAddPassword(password);
                  }} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Create Password</label>
                      <Input
                        type="password"
                        name="password"
                        placeholder="Create a password (6+ characters)"
                        required
                        minLength={6}
                        data-testid="input-add-password"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">Confirm Password</label>
                      <Input
                        type="password"
                        name="confirmPassword"
                        placeholder="Confirm your password"
                        required
                        minLength={6}
                        data-testid="input-add-password-confirm"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setShowAddPassword(false);
                          setExistingEmail("");
                        }}
                        data-testid="button-cancel-add-password"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        className="flex-1 bg-baseball-green-600 hover:bg-baseball-green-700 text-white font-medium"
                        disabled={addPasswordMutation.isPending}
                        data-testid="button-confirm-add-password"
                      >
                        {addPasswordMutation.isPending ? (
                          <div className="flex items-center">
                            <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                            Adding Password...
                          </div>
                        ) : (
                          "Add Password & Login"
                        )}
                      </Button>
                    </div>
                  </form>
                </div>
              ) : (
                <Form {...registerForm}>
                  <form onSubmit={registerForm.handleSubmit(handleRegister)} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={registerForm.control}
                        name="firstName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-gray-700 font-medium">First Name</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="First name"
                                data-testid="input-register-firstname"
                                className="h-11 border-gray-200 focus:border-baseball-green-500 focus:ring-baseball-green-500"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={registerForm.control}
                        name="lastName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-gray-700 font-medium">Last Name</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Last name"
                                data-testid="input-register-lastname"
                                className="h-11 border-gray-200 focus:border-baseball-green-500 focus:ring-baseball-green-500"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <FormField
                      control={registerForm.control}
                      name="state"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-700 font-medium">State *</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger 
                                data-testid="select-register-state"
                                className="h-11 border-gray-200 focus:border-baseball-green-500 focus:ring-baseball-green-500"
                              >
                                <SelectValue placeholder="Select your state" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {US_STATES_AND_TERRITORIES.map((state) => (
                                <SelectItem key={state.value} value={state.value}>
                                  {state.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={registerForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-700 font-medium">Email Address</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              placeholder="Enter your email"
                              data-testid="input-register-email"
                              className="h-11 border-gray-200 focus:border-baseball-green-500 focus:ring-baseball-green-500"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={registerForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-700 font-medium">Password</FormLabel>
                          <FormControl>
                            <Input
                              type="password"
                              placeholder="Create a password"
                              data-testid="input-register-password"
                              className="h-11 border-gray-200 focus:border-baseball-green-500 focus:ring-baseball-green-500"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={registerForm.control}
                      name="confirmPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-700 font-medium">Confirm Password</FormLabel>
                          <FormControl>
                            <Input
                              type="password"
                              placeholder="Confirm your password"
                              data-testid="input-register-confirm-password"
                              className="h-11 border-gray-200 focus:border-baseball-green-500 focus:ring-baseball-green-500"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button
                      type="submit"
                      className="w-full h-11 bg-baseball-green-600 hover:bg-baseball-green-700 text-white font-medium shadow-lg hover:shadow-xl transition-all duration-200"
                      disabled={registerMutation.isPending}
                      data-testid="button-register-submit"
                    >
                      {registerMutation.isPending ? (
                        <div className="flex items-center">
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                          Creating Account...
                        </div>
                      ) : (
                        "Create Your Account"
                      )}
                    </Button>
                  </form>
                </Form>
              )}
            </TabsContent>

            <TabsContent value="how-it-works" className="mt-6">
              <div className="space-y-6">
                {/* Header */}
                <div className="text-center">
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    ⚾ Complete Baseball Analytics Platform
                  </h3>
                  <p className="text-gray-600 text-sm">
                    Track games, analyze performance, and manage your team with PitchTrak
                  </p>
                </div>

                {/* Key Features */}
                <div className="space-y-4">
                  <div className="flex items-start space-x-3 p-3 bg-blue-50 rounded-lg">
                    <div className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center">
                      <i className="fas fa-crosshairs text-sm"></i>
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900">Live Game Tracking</h4>
                      <p className="text-sm text-gray-600">Interactive strike zone, pitch-by-pitch tracking, real-time statistics</p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3 p-3 bg-green-50 rounded-lg">
                    <div className="flex-shrink-0 w-8 h-8 bg-green-600 text-white rounded-full flex items-center justify-center">
                      <i className="fas fa-chart-bar text-sm"></i>
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900">Advanced Analytics</h4>
                      <p className="text-sm text-gray-600">Strike zone heatmaps, player stats, team performance insights</p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3 p-3 bg-purple-50 rounded-lg">
                    <div className="flex-shrink-0 w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center">
                      <i className="fas fa-users text-sm"></i>
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900">Team Management</h4>
                      <p className="text-sm text-gray-600">Roster management, staff permissions, player development tracking</p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3 p-3 bg-orange-50 rounded-lg">
                    <div className="flex-shrink-0 w-8 h-8 bg-orange-600 text-white rounded-full flex items-center justify-center">
                      <i className="fas fa-trophy text-sm"></i>
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900">Season Reports</h4>
                      <p className="text-sm text-gray-600">Comprehensive season statistics, game history, exportable reports</p>
                    </div>
                  </div>
                </div>

                {/* How It Works Steps */}
                <div className="border-t pt-4">
                  <h4 className="font-medium text-gray-900 mb-3 text-center">
                    🚀 Getting Started is Easy
                  </h4>
                  <div className="space-y-2">
                    <div className="flex items-center space-x-3">
                      <div className="flex-shrink-0 w-6 h-6 bg-baseball-green-600 text-white rounded-full flex items-center justify-center text-xs font-bold">1</div>
                      <p className="text-sm text-gray-700">Create your team and add players</p>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className="flex-shrink-0 w-6 h-6 bg-baseball-green-600 text-white rounded-full flex items-center justify-center text-xs font-bold">2</div>
                      <p className="text-sm text-gray-700">Schedule games and set lineups</p>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className="flex-shrink-0 w-6 h-6 bg-baseball-green-600 text-white rounded-full flex items-center justify-center text-xs font-bold">3</div>
                      <p className="text-sm text-gray-700">Track pitches live during games</p>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className="flex-shrink-0 w-6 h-6 bg-baseball-green-600 text-white rounded-full flex items-center justify-center text-xs font-bold">4</div>
                      <p className="text-sm text-gray-700">Analyze performance and improve</p>
                    </div>
                  </div>
                </div>

                {/* Benefits */}
                <div className="bg-gray-50 p-4 rounded-lg border-t">
                  <h4 className="font-medium text-gray-900 mb-2 text-center">
                    ✨ Perfect for Coaches Who Want To
                  </h4>
                  <div className="text-sm text-gray-700 space-y-1">
                    <div className="flex items-center">
                      <i className="fas fa-check text-green-600 mr-2"></i>
                      Make data-driven decisions about player development
                    </div>
                    <div className="flex items-center">
                      <i className="fas fa-check text-green-600 mr-2"></i>
                      Track progress across entire seasons
                    </div>
                    <div className="flex items-center">
                      <i className="fas fa-check text-green-600 mr-2"></i>
                      Share insights with players and parents
                    </div>
                    <div className="flex items-center">
                      <i className="fas fa-check text-green-600 mr-2"></i>
                      Improve team strategy and performance
                    </div>
                  </div>
                </div>

                {/* CTA */}
                <div className="text-center pt-2">
                  <p className="text-sm text-gray-600 mb-3">Ready to transform your team's performance?</p>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => setActiveTab("register")}
                      className="flex-1 bg-baseball-green-600 hover:bg-baseball-green-700 text-white font-medium"
                      data-testid="button-get-started"
                    >
                      Get Started Free
                    </Button>
                    <Button
                      onClick={() => setActiveTab("login")}
                      variant="outline"
                      className="flex-1 border-baseball-green-600 text-baseball-green-600 hover:bg-baseball-green-50"
                      data-testid="button-sign-in"
                    >
                      Sign In
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
          )}
        </CardContent>
      </Card>
    </div>
  );
}