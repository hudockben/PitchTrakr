import { useState } from "react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import pitchtrakrLogo from "@/assets/pitchtrakr-logo.png";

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
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type LoginFormData = z.infer<typeof loginSchema>;
type RegisterFormData = z.infer<typeof registerSchema>;

export default function Login() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("login");
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [existingEmail, setExistingEmail] = useState("");
  
  // Extract invite token from URL
  const urlParams = new URLSearchParams(window.location.search);
  const inviteToken = urlParams.get('invite');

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

  const handleLogin = (data: LoginFormData) => {
    loginMutation.mutate(data);
  };

  const handleRegister = (data: RegisterFormData) => {
    registerMutation.mutate(data);
  };

  const handleAddPassword = (password: string) => {
    addPasswordMutation.mutate({ email: existingEmail, password });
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
            <div className="bg-white rounded-full p-4 shadow-lg">
              <img 
                src={pitchtrakrLogo} 
                alt="PitchTrakr" 
                className="h-16 w-auto"
              />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold text-gray-900 mb-2">
            {inviteToken ? "Join Your Team" : "Welcome to PitchTrakr"}
          </CardTitle>
          <p className="text-gray-600 text-sm leading-relaxed">
            {inviteToken 
              ? "Complete your registration to join the team and start tracking your games"
              : "The complete baseball analytics platform for coaches and teams"
            }
          </p>
        </CardHeader>
        <CardContent className="pt-0">

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-2 bg-baseball-green-100 p-1">
              <TabsTrigger 
                value="login" 
                data-testid="tab-login"
                className="data-[state=active]:bg-baseball-green-600 data-[state=active]:text-white"
              >
                Sign In
              </TabsTrigger>
              <TabsTrigger 
                value="register" 
                data-testid="tab-register"
                className="data-[state=active]:bg-baseball-green-600 data-[state=active]:text-white"
              >
                Sign Up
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
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}