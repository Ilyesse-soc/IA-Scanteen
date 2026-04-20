import { Topbar } from "@/components/topbar";
import { UnderConstruction } from "@/components/under-construction";

export default function ReservationsPage() {
  return (
    <>
      <Topbar title="Réservations" breadcrumb={[{ label: "Dashboard", href: "/" }]} />
      <UnderConstruction
        title="Réservations"
        description="Gestion des réservations repas, créneaux et régimes alimentaires."
      />
    </>
  );
}
