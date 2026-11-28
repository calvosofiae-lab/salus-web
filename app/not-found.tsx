import Link from "next/link";

// Página para links que no existen o perfiles dados de baja. Se dibuja dentro del layout de la
// ruta (por ejemplo, con el encabezado de la web en /profesionales/[id]).
export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-20 text-center">
      <p className="text-xs font-bold uppercase tracking-[.18em] text-[#4D8172]">No encontrada</p>
      <h1 className="text-3xl font-bold text-primary">Esta página no existe</h1>
      <p className="text-muted-foreground">
        Puede que el perfil ya no esté disponible o que el link esté incompleto.
      </p>
      <Link
        href="/#profesionales"
        className="rounded-full bg-primary px-6 py-3 text-sm font-bold text-white hover:bg-[#13243a]"
      >
        Ver profesionales
      </Link>
    </div>
  );
}
