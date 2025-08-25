import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import PitchEffectivenessAnalysis from "@/components/analytics/PitchEffectivenessAnalysis";

export default function Analytics() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6">
          <PitchEffectivenessAnalysis />
        </main>
      </div>
    </div>
  );
}