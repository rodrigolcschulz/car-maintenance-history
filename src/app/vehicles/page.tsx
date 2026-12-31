import GarageShell from "@/components/garage-shell";
import VehicleManager from "@/components/vehicle-manager";

export default function VehiclesPage() {
  return (
    <GarageShell activePage="vehicles">
      <VehicleManager />
    </GarageShell>
  );
}
