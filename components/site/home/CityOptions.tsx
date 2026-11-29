import type { CityGroup } from "@/features/site/lib/format";

// Opciones de un <select> de ciudades, agrupadas por provincia. Si la provincia es una sola
// ciudad (CABA), va suelta para no repetir el nombre.
export function CityOptions({ groups, showCount }: { groups: CityGroup[]; showCount?: boolean }) {
  const label = (c: CityGroup["cities"][number]) => (showCount ? `${c.name} (${c.count})` : c.name);
  return groups.map((g) =>
    g.cities.length === 1 && g.cities[0].name === g.province ? (
      <option key={g.province} value={g.cities[0].key}>
        {label(g.cities[0])}
      </option>
    ) : (
      <optgroup key={g.province} label={g.province}>
        {g.cities.map((c) => (
          <option key={c.key} value={c.key}>
            {label(c)}
          </option>
        ))}
      </optgroup>
    ),
  );
}
