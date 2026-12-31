import GarageShell from "@/components/garage-shell";
import MaintenanceHistory from "@/components/maintenance-history";

export default function HistoryPage() {
  return (
    <GarageShell activePage="history">
      <MaintenanceHistory />
    </GarageShell>
  );
}
