import "./salus-site.css";
import { Suspense } from "react";
import { IconSprite } from "@/components/site/icons";
import { SiteFooter, SiteNav, UrgentBar } from "@/components/site/SiteChrome";
import { HomeClient } from "@/components/site/home/HomeClient";
import { getHomeData } from "@/features/site/server/getHomeData";

async function HomeContent() {
  const data = await getHomeData();
  return <HomeClient data={data} />;
}

function HomeLoading() {
  return (
    <section className="hero" aria-busy="true">
      <div className="wrap hero-grid">
        <div>
          <span className="eyebrow">Red de profesionales de la salud mental</span>
          <h1>
            <span className="line">
              <span>Impulsamos</span>
            </span>
            <span className="line">
              <span>
                el <span className="serif">encuentro</span>
              </span>
            </span>
            <span className="line">
              <span>más importante.</span>
            </span>
          </h1>
          <p className="lead">Cargando profesionales…</p>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="salus">
      <IconSprite />
      <UrgentBar />
      <SiteNav onHome />
      <main>
        <Suspense fallback={<HomeLoading />}>
          <HomeContent />
        </Suspense>
      </main>
      <SiteFooter onHome />
    </div>
  );
}
