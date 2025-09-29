import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Handle Chrome WebSocket errors during development
if (import.meta.env.DEV) {
  window.addEventListener('error', (event) => {
    // Suppress Vite HMR WebSocket errors that cause blank screens in Chrome
    if (event.message && event.message.includes('WebSocket')) {
      event.preventDefault();
      console.warn('WebSocket error suppressed (Chrome compatibility):', event.message);
      return false;
    }
  });
}

// Register service worker for PWA functionality
if ('serviceWorker' in navigator && 'PushManager' in window) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' })
      .then((registration) => {
        console.log('SW registered successfully:', registration.scope);
        
        // Update service worker when available
        registration.addEventListener('updatefound', () => {
          console.log('SW update found');
        });
      })
      .catch((registrationError) => {
        console.error('SW registration failed:', registrationError);
      });
  });
}

createRoot(document.getElementById("root")!).render(<App />);
