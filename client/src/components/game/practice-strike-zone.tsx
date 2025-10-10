import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface PracticeStrikeZoneProps {
  practiceId: string;
  currentBatter: string;
  currentPitcher: string;
  batterName?: string;
  pitcherName?: string;
}

const PITCH_TYPES = [
  { id: "fastball", label: "FB", color: "bg-red-500" },
  { id: "slider", label: "SL", color: "bg-blue-500" },
  { id: "changeup", label: "CH", color: "bg-green-500" },
  { id: "curveball", label: "CB", color: "bg-purple-500" },
  { id: "cutter", label: "CT", color: "bg-orange-500" },
  { id: "knuckleball", label: "KN", color: "bg-pink-500" },
];

const UMPIRE_CALLS = [
  { id: "strike", label: "Strike", color: "bg-red-500" },
  { id: "ball", label: "Ball", color: "bg-blue-500" },
  { id: "foul", label: "Foul", color: "bg-yellow-500" },
  { id: "in_play", label: "In Play", color: "bg-green-500" },
];

export default function PracticeStrikeZone({
  practiceId,
  currentBatter,
  currentPitcher,
  batterName,
  pitcherName,
}: PracticeStrikeZoneProps) {
  const { toast } = useToast();
  
  const [selectedZone, setSelectedZone] = useState<string>("");
  const [selectedPitchType, setSelectedPitchType] = useState<string>("");
  const [selectedCall, setSelectedCall] = useState<string>("");
  const [velocity, setVelocity] = useState<string>("");
  const [showPitchModal, setShowPitchModal] = useState(false);

  const createPracticeAtBatMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', `/api/practice-sessions/${practiceId}/at-bats`, data);
      return response.json();
    },
  });

  const createPracticePitchMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', `/api/practice-at-bats/${data.practiceAtBatId}/pitches`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/practice-sessions/${practiceId}/at-bats`] });
      queryClient.invalidateQueries({ queryKey: [`/api/practice-sessions/${practiceId}/pitches`] });
      queryClient.invalidateQueries({ queryKey: [`/api/practice-sessions/${practiceId}/stats`] });
      
      toast({
        title: "Pitch Recorded!",
        description: `${selectedPitchType} - ${selectedCall}${velocity ? ` (${velocity} MPH)` : ''}`,
        duration: 2000,
      });

      // Reset form
      setSelectedZone("");
      setSelectedPitchType("");
      setSelectedCall("");
      setVelocity("");
      setShowPitchModal(false);
    },
  });

  const handlePitchSubmit = async () => {
    if (!selectedPitchType || !selectedCall) {
      toast({
        title: "Missing Information",
        description: "Please select pitch type and call",
        variant: "destructive",
      });
      return;
    }

    // Determine if batter/pitcher are real players or guests
    const hasBatter = currentBatter && currentBatter !== '';
    const isBatterGuest = hasBatter && currentBatter.startsWith('guest-');
    const isPitcherGuest = currentPitcher.startsWith('guest-');

    const atBatData = {
      batterId: !hasBatter ? null : (isBatterGuest ? null : currentBatter),
      batterName: !hasBatter ? null : (isBatterGuest ? currentBatter.replace('guest-', '') : batterName),
      pitcherId: isPitcherGuest ? null : currentPitcher,
      pitcherName: isPitcherGuest ? currentPitcher.replace('guest-', '') : pitcherName,
      scenario: 'practice',
    };

    try {
      const atBatResponse = await createPracticeAtBatMutation.mutateAsync(atBatData);

      const pitchData = {
        practiceAtBatId: atBatResponse.id,
        pitchNumber: 1,
        pitchType: selectedPitchType,
        velocity: velocity ? parseFloat(velocity) : null,
        location: selectedZone,
        umpireCall: selectedCall,
      };

      await createPracticePitchMutation.mutateAsync(pitchData);
    } catch (error) {
      console.error('Error creating practice pitch:', error);
      toast({
        title: "Error",
        description: "Failed to record pitch. Please try again.",
        variant: "destructive",
      });
    }
  };

  const zones = Array.from({ length: 9 }, (_, i) => i + 1);

  return (
    <div className="space-y-4">
      <div>
        <h4 className="font-semibold text-gray-900 mb-4">Tap Zone to Log Pitch</h4>
        <div className="bg-gradient-to-br from-blue-50 to-green-50 rounded-lg p-4">
          <div className="grid grid-cols-3 gap-2 w-48 mx-auto">
            {zones.map((zone) => (
              <button
                key={`zone-${zone}`}
                onClick={() => {
                  setSelectedZone(zone.toString());
                  setShowPitchModal(true);
                }}
                className="w-14 h-14 rounded border-2 border-gray-400 bg-white hover:bg-blue-50 hover:border-blue-500 flex items-center justify-center text-lg font-bold transition-all duration-200 active:scale-95"
                data-testid={`zone-${zone}`}
              >
                {zone}
              </button>
            ))}
          </div>
          <p className="text-center text-xs text-gray-600 mt-3">
            Click a zone to log a pitch
          </p>
        </div>
      </div>

      {/* Pitch Logging Modal */}
      <Dialog open={showPitchModal} onOpenChange={setShowPitchModal}>
        <DialogContent className="w-[95vw] max-w-md mx-auto">
          <DialogHeader>
            <DialogTitle className="text-center">
              Zone {selectedZone} Pitch Details
            </DialogTitle>
            <DialogDescription className="text-center text-sm text-gray-600">
              Log pitch details for the selected strike zone location
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* Pitch Type */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-2">Pitch Type</h4>
              <div className="grid grid-cols-3 gap-2">
                {PITCH_TYPES.map((pitch) => (
                  <button
                    key={pitch.id}
                    onClick={() => setSelectedPitchType(pitch.id)}
                    className={`
                      py-3 px-2 rounded-lg border-2 font-semibold transition-all text-sm
                      ${selectedPitchType === pitch.id
                        ? `${pitch.color} text-white border-gray-800`
                        : 'bg-gray-100 text-gray-700 border-gray-300 hover:bg-gray-200'
                      }
                    `}
                    data-testid={`pitch-type-${pitch.id}`}
                  >
                    {pitch.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Umpire Call */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-2">Call</h4>
              <div className="grid grid-cols-2 gap-2">
                {UMPIRE_CALLS.map((call) => (
                  <button
                    key={call.id}
                    onClick={() => setSelectedCall(call.id)}
                    className={`
                      py-3 px-4 rounded-lg border-2 font-semibold transition-all
                      ${selectedCall === call.id
                        ? `${call.color} text-white border-gray-800`
                        : 'bg-gray-100 text-gray-700 border-gray-300 hover:bg-gray-200'
                      }
                    `}
                    data-testid={`call-${call.id}`}
                  >
                    {call.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Velocity */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-2">Velocity (Optional)</h4>
              <Input
                type="number"
                placeholder="MPH (e.g. 85)"
                value={velocity}
                onChange={(e) => setVelocity(e.target.value)}
                className="w-full"
                min="40"
                max="110"
                data-testid="input-velocity"
              />
            </div>

            {/* Submit Button */}
            <button
              onClick={handlePitchSubmit}
              disabled={!selectedPitchType || !selectedCall || createPracticePitchMutation.isPending}
              className="w-full py-3 bg-orange-600 hover:bg-orange-700 disabled:bg-gray-300 text-white font-semibold rounded-lg transition-colors"
              data-testid="button-submit-pitch"
            >
              {createPracticePitchMutation.isPending ? 'Recording...' : 'Record Pitch'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
