import { useEffect, useRef } from 'react';
import { queryClient } from '@/lib/queryClient';

interface UseWebSocketOptions {
  teamId?: string;
  onStaffUpdate?: () => void;
}

export function useWebSocket({ teamId, onStaffUpdate }: UseWebSocketOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();

  const connect = () => {
    if (!teamId) return;

    // Don't create multiple connections
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    try {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      
      console.log(`Attempting WebSocket connection to: ${wsUrl}`);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('WebSocket connected');
        // Join the team room for updates
        ws.send(JSON.stringify({
          type: 'join-team',
          teamId
        }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === 'staff-updated' && data.teamId === teamId) {
            console.log('Staff updated, refreshing data...');
            // Automatically refresh staff and invitation data
            queryClient.invalidateQueries({ queryKey: ["/api/teams", teamId, "staff"] });
            queryClient.invalidateQueries({ queryKey: ["/api/teams", teamId, "staff", "invitations"] });
            
            // Call custom handler if provided
            onStaffUpdate?.();
          }
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      ws.onclose = (event) => {
        console.log('WebSocket disconnected', { code: event.code, reason: event.reason, wasClean: event.wasClean });
        wsRef.current = null;
        
        // Only attempt to reconnect if it wasn't a normal closure
        if (event.code !== 1000) {
          console.log('Attempting to reconnect in 3 seconds...');
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, 3000);
        }
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
      };
    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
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
    connect();
    
    return () => {
      disconnect();
    };
  }, [teamId]);

  return {
    isConnected: wsRef.current?.readyState === WebSocket.OPEN,
    reconnect: connect
  };
}