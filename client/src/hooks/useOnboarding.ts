import { useState, useEffect, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';

export interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  page?: string; // Optional page to trigger on
  action?: string; // Optional action to highlight
  duration?: number; // Toast duration in milliseconds
}

const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 'welcome',
    title: '⚾ Welcome to PitchTrak!',
    description: 'Your complete baseball analytics platform. Let\'s get you started with a quick tour!',
    duration: 6000
  },
  {
    id: 'team-setup',
    title: '🏆 Set Up Your Team',
    description: 'Visit the Clubhouse to create your team and add players to your roster.',
    page: 'clubhouse',
    duration: 5000
  },
  {
    id: 'schedule-games',
    title: '📅 Schedule Games',
    description: 'Go to Schedule to create and manage your games throughout the season.',
    page: 'games',
    duration: 4000
  },
  {
    id: 'live-tracking',
    title: '🎯 Live Game Tracking',
    description: 'Start a live game to track pitches in real-time with our interactive strike zone!',
    duration: 5000
  },
  {
    id: 'analytics',
    title: '📊 View Analytics',
    description: 'Check Game Reports to see detailed statistics and player performance insights.',
    page: 'reports',
    duration: 4000
  },
  {
    id: 'practice-mode',
    title: '🥎 Practice Sessions',
    description: 'Use Bullpen Mode to track practice sessions and develop your players.',
    page: 'practice',
    duration: 4000
  }
];

const ONBOARDING_STORAGE_KEY = 'pitchtrak_onboarding_completed';
const ONBOARDING_STEP_KEY = 'pitchtrak_onboarding_step';

export function useOnboarding() {
  const { toast } = useToast();
  const [isOnboardingCompleted, setIsOnboardingCompleted] = useState<boolean>(false);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isOnboardingActive, setIsOnboardingActive] = useState<boolean>(false);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isShowingToastRef = useRef<boolean>(false);

  useEffect(() => {
    // Check if onboarding has been completed
    const completed = localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true';
    const savedStep = parseInt(localStorage.getItem(ONBOARDING_STEP_KEY) || '0');
    
    setIsOnboardingCompleted(completed);
    setCurrentStepIndex(savedStep);
    
    // If not completed, mark as active
    if (!completed) {
      setIsOnboardingActive(true);
    }
  }, []);

  // Auto-show steps when currentStepIndex changes (except during initial load)
  useEffect(() => {
    if (isOnboardingActive && !isOnboardingCompleted && currentStepIndex > 0) {
      setTimeout(() => {
        showCurrentStep();
      }, 200);
    }
  }, [currentStepIndex, isOnboardingActive, isOnboardingCompleted]);

  const nextStep = () => {
    const newIndex = currentStepIndex + 1;
    setCurrentStepIndex(newIndex);
    localStorage.setItem(ONBOARDING_STEP_KEY, newIndex.toString());
    
    if (newIndex >= ONBOARDING_STEPS.length) {
      completeOnboarding();
    }
    // Don't call showCurrentStep here - let the auto-progression handle it
  };

  const showCurrentStep = () => {
    // Prevent multiple simultaneous toast calls
    if (isShowingToastRef.current) return;
    
    if (currentStepIndex >= ONBOARDING_STEPS.length) {
      completeOnboarding();
      return;
    }

    const step = ONBOARDING_STEPS[currentStepIndex];
    if (!step) return;

    // Mark that we're showing a toast
    isShowingToastRef.current = true;
    
    // Clear any existing timeout
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }

    const isLastStep = currentStepIndex === ONBOARDING_STEPS.length - 1;
    
    toast({
      title: step.title,
      description: `${step.description} ${isLastStep ? '' : `(${currentStepIndex + 1}/${ONBOARDING_STEPS.length})`}`,
      duration: step.duration || 4000
    });

    // Auto-advance to next step after the toast duration
    toastTimeoutRef.current = setTimeout(() => {
      isShowingToastRef.current = false; // Reset the flag
      
      if (!isLastStep) {
        const newIndex = currentStepIndex + 1;
        setCurrentStepIndex(newIndex);
        localStorage.setItem(ONBOARDING_STEP_KEY, newIndex.toString());
      } else {
        // Complete onboarding after the last step
        completeOnboarding();
      }
    }, (step.duration || 4000) - 500);
  };

  const startOnboarding = () => {
    // Clean up any existing timeouts and flags
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    isShowingToastRef.current = false;
    
    setIsOnboardingCompleted(false);
    setCurrentStepIndex(0);
    setIsOnboardingActive(true);
    localStorage.removeItem(ONBOARDING_STORAGE_KEY);
    localStorage.setItem(ONBOARDING_STEP_KEY, '0');
    showCurrentStep();
  };

  const skipOnboarding = () => {
    completeOnboarding();
  };

  const completeOnboarding = () => {
    // Clean up any existing timeouts and flags
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    isShowingToastRef.current = false;
    
    setIsOnboardingCompleted(true);
    setIsOnboardingActive(false);
    localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    localStorage.removeItem(ONBOARDING_STEP_KEY);
    
    toast({
      title: '🎉 Welcome aboard!',
      description: 'You\'re all set! Start tracking your team\'s journey to success.',
      duration: 3000
    });
  };

  const triggerPageStep = (page: string) => {
    if (!isOnboardingActive || isOnboardingCompleted) return;
    
    const step = ONBOARDING_STEPS[currentStepIndex];
    if (step && step.page === page) {
      showCurrentStep();
    }
  };

  const resetOnboarding = () => {
    localStorage.removeItem(ONBOARDING_STORAGE_KEY);
    localStorage.removeItem(ONBOARDING_STEP_KEY);
    setIsOnboardingCompleted(false);
    setCurrentStepIndex(0);
    setIsOnboardingActive(false);
  };

  return {
    isOnboardingCompleted,
    isOnboardingActive,
    currentStepIndex,
    currentStep: ONBOARDING_STEPS[currentStepIndex],
    totalSteps: ONBOARDING_STEPS.length,
    startOnboarding,
    nextStep,
    skipOnboarding,
    completeOnboarding,
    triggerPageStep,
    resetOnboarding,
    showCurrentStep
  };
}