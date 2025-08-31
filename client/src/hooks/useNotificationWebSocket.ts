import { useEffect, useRef } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { queryClient } from '@/lib/queryClient';

interface UseNotificationWebSocketOptions {
  onTeamInvitation?: (invitation: any) => void;
}

export function useNotificationWebSocket({ onTeamInvitation }: UseNotificationWebSocketOptions = {}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();

  const connect = () => {
    if (!user?.id) return;

    // Don't create multiple connections
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    try {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      
      console.log(`Attempting WebSocket connection for notifications: ${wsUrl}`);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('Notification WebSocket connected');
        
        // Join the user channel for direct notifications
        ws.send(JSON.stringify({
          type: 'join-user',
          userId: user.id
        }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === 'team-invitation') {
            console.log('Received team invitation:', data.data);
            
            // Show toast notification
            toast({
              title: "Team Invitation Received!",
              description: `${data.data.inviterName} invited you to join ${data.data.teamName} as ${data.data.role}`,
              duration: 10000,
              action: {
                altText: "View Invitations",
                onClick: () => {
                  // Refresh invitations query
                  queryClient.invalidateQueries({ queryKey: ["/api/user/invitations"] });
                  onTeamInvitation?.(data.data);
                }
              }
            });
            
            // Refresh invitations data
            queryClient.invalidateQueries({ queryKey: ["/api/user/invitations"] });
          }
        } catch (error) {
          console.error('Error parsing notification WebSocket message:', error);
        }
      };

      ws.onclose = (event) => {
        console.log('Notification WebSocket disconnected', { code: event.code, reason: event.reason, wasClean: event.wasClean });
        wsRef.current = null;
        
        // Only attempt to reconnect if it wasn't a normal closure
        if (event.code !== 1000) {
          console.log('Attempting to reconnect notification WebSocket in 3 seconds...');
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, 3000);
        }
      };

      ws.onerror = (error) => {
        console.error('Notification WebSocket error:', error);
      };
    } catch (error) {
      console.error('Failed to create notification WebSocket connection:', error);
    }
  };

  const disconnect = () => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  };

  useEffect(() => {
    if (user?.id) {
      connect();
    }
    
    return () => {
      disconnect();
    };
  }, [user?.id]);

  return {
    isConnected: wsRef.current?.readyState === WebSocket.OPEN,
    disconnect
  };
}