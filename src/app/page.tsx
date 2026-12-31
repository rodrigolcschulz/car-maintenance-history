import GarageDashboard from "@/components/garage-dashboard";
import GarageShell from "@/components/garage-shell";

export default function Home() {
  return (
    <GarageShell activePage="overview">
      <GarageDashboard />
    </GarageShell>
  );
}
