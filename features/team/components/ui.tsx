import { Fragment } from "react";
import { cn } from "@/lib/utils";
import { FILE_EXTENSIONS, MAX_FILE_BYTES } from "@/repositories/teamRepository";
import { STATUS } from "@/features/team/constants";
import type { TeamTopicStatus } from "@/types/database";

export const card =
  "rounded-[22px] bg-white p-5 shadow-[0_1px_2px_rgba(27,47,72,.04),0_8px_28px_-10px_rgba(27,47,72,.16)]";
export const input =
  "w-full rounded-xl border-[1.5px] border-[#E6E1D8] bg-[#FAF7F2] px-3 py-2 text-base sm:text-[14.5px] font-normal text-foreground focus:border-[#4D8172] focus:outline-none";
export const mini =
  "rounded-full border-[1.5px] border-[#E6E1D8] bg-white px-3 py-1.5 text-[12.5px] font-bold text-primary hover:border-primary disabled:opacity-50";
export const main =
  "rounded-full bg-primary px-5 py-2 text-[14px] font-bold text-white hover:bg-[#13243a] disabled:opacity-50";
export const label = "grid gap-1 text-[13px] font-bold text-muted-foreground";

export const ACCEPTED_FILES = Object.keys(FILE_EXTENSIONS).join(",");

export function fmtDate(iso: string, withTime = false) {
  return new Date(iso).toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "numeric",
    month: "short",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  });
}

/** Separa los archivos que se pueden subir y arma el aviso de los que no. */
export function checkFiles(files: File[]): { ok: File[]; problem: string | null } {
  const ok = files.filter((f) => FILE_EXTENSIONS[f.type] && f.size <= MAX_FILE_BYTES);
  return {
    ok,
    problem: ok.length < files.length ? "Solo se pueden subir imágenes o PDF de hasta 15 MB." : null,
  };
}

export function StatusChip({ status }: { status: TeamTopicStatus }) {
  return (
    <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-[12px] font-bold", STATUS[status].className)}>
      {STATUS[status].label}
    </span>
  );
}

/** Texto con los links convertidos en enlaces. */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]])/g).map((part, i) =>
        i % 2 ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all font-semibold text-[#4D8172] underline"
          >
            {part}
          </a>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

export function FileChips({ files, onRemove }: { files: File[]; onRemove: (index: number) => void }) {
  if (!files.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {files.map((f, i) => (
        <li key={`${f.name}-${i}`} className="flex max-w-full items-center gap-2 rounded-xl bg-[#EEF4F1] px-3 py-1 text-[13px]">
          <span className="truncate">{f.name}</span>
          <button type="button" aria-label={`Quitar ${f.name}`} className="font-bold" onClick={() => onRemove(i)}>
            ×
          </button>
        </li>
      ))}
    </ul>
  );
}
