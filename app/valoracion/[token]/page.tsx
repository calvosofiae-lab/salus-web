import "@/app/salus-site.css";
import { Suspense } from "react";
import { IconSprite } from "@/components/site/icons";
import { SiteFooter, SiteNav, UrgentBar } from "@/components/site/SiteChrome";
import { ReviewPageContent } from "./review-page-content";

export default function ReviewPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <div className="salus">
      <IconSprite />
      <UrgentBar />
      <SiteNav />
      <main style={{ padding: "24px 0 70px" }}>
        <Suspense fallback={<p className="p-6 text-sm text-muted-foreground">Cargando...</p>}>
          <ReviewPageContent params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
