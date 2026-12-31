import ExtractionReview from "@/components/extraction-review";
import GarageShell from "@/components/garage-shell";

export default async function ExtractionReviewPage({
  params,
}: {
  params: Promise<{ draftId: string }>;
}) {
  const { draftId } = await params;
  return (
    <GarageShell activePage="overview">
      <ExtractionReview draftId={draftId} />
    </GarageShell>
  );
}
