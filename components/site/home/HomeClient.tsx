"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useToast } from "@/components/site/SiteChrome";
import { About, Faq, HowItWorks, JoinCta } from "@/components/site/HomeSections";
import { Approaches } from "@/components/site/home/Approaches";
import { Directory } from "@/components/site/home/Directory";
import { Hero } from "@/components/site/home/Hero";
import { Motives } from "@/components/site/home/Motives";
import { Vitrina } from "@/components/site/home/Vitrina";
import { EMPTY_FILTERS, matchesFilters, type SiteFilters } from "@/features/site/lib/filters";
import type { HomeData } from "@/features/site/types";
import { trackHomeView, trackSearch } from "@/features/site/lib/track";

export function HomeClient({ data }: { data: HomeData }) {
  const { pros, slots, days } = data;
  const [filters, setFilters] = useState<SiteFilters>(EMPTY_FILTERS);
  const { toast, toastNode } = useToast();

  const setFilter = useCallback(
    <K extends keyof SiteFilters>(key: K, value: SiteFilters[K]) =>
      setFilters((f) => ({ ...f, [key]: value })),
    [],
  );

  const list = useMemo(() => pros.filter((p) => matchesFilters(p, filters)), [pros, filters]);

  useEffect(() => {
    trackHomeView();
  }, []);

  // Búsqueda: se registra cuando la persona deja de tocar filtros por un momento.
  useEffect(() => {
    const t = setTimeout(() => {
      const { q, ...rest } = filters;
      trackSearch({ ...rest, q: q.trim() ? "texto" : "" });
    }, 1500);
    return () => clearTimeout(t);
  }, [filters]);

  const goToList = () =>
    document.getElementById("profesionales")?.scrollIntoView({ behavior: "smooth" });

  return (
    <>
      <Hero pros={pros} filters={filters} setFilter={setFilter} onSearch={goToList} />
      <Vitrina pros={pros} slots={slots} />
      <HowItWorks />
      <Directory list={list} slots={slots} days={days} filters={filters} setFilter={setFilter} />
      <Motives
        pros={pros}
        onPick={(reason) => {
          setFilter("reason", reason);
          goToList();
        }}
      />
      <Approaches pros={pros} />
      <About />
      <JoinCta onToast={toast} />
      <Faq />
      {toastNode}
    </>
  );
}
