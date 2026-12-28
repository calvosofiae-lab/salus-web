"use client";

import { useState } from "react";
import { addLink, createTopic, uploadFile } from "@/repositories/teamRepository";
import { notifyTeam } from "@/services/teamNotificationService";
import { ACCEPTED_FILES, card, checkFiles, FileChips, input, label, main, mini } from "./ui";

export function NewTopicForm({
  onCreated,
  onCancel,
}: {
  onCreated: (id: string, warning: string | null) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [choose, setChoose] = useState(false);
  const [options, setOptions] = useState(["Opción A", "Opción B"]);
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanOptions = choose ? [...new Set(options.map((o) => o.trim()).filter(Boolean))] : [];
    if (choose && cleanOptions.length < 2) {
      setError("Para elegir hacen falta al menos dos opciones distintas.");
      return;
    }
    let url = link.trim();
    if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
    if (url && (!URL.canParse(url) || /\s/.test(url))) {
      setError("Revisá el link: no parece una dirección válida.");
      return;
    }

    setSaving(true);
    let id: string;
    try {
      id = await createTopic({ title: title.trim(), body: body.trim(), options: cleanOptions });
    } catch (err) {
      console.error(err);
      setError("No se pudo guardar. Probá de nuevo.");
      setSaving(false);
      return;
    }
    // El tema ya existe: si falla un adjunto se avisa, pero no se pierde lo escrito.
    const failed: string[] = [];
    if (url) await addLink(id, url).catch(() => failed.push("el link"));
    for (const f of files) await uploadFile(id, f).catch(() => failed.push(f.name));
    notifyTeam({ type: "topic", topicId: id }).catch((err) => console.error(err));
    onCreated(id, failed.length ? `El tema se creó, pero no se pudo subir: ${failed.join(", ")}.` : null);
  }

  return (
    <section className={card}>
      <h2 className="text-[17px] font-bold text-primary">Nuevo tema</h2>
      <form onSubmit={submit} className="mt-3 grid gap-4">
        <label className={label}>
          Título
          <input
            className={input}
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Por ejemplo: Cambiar el texto de la portada"
          />
        </label>
        <label className={label}>
          Explicación
          <textarea className={input} rows={6} maxLength={6000} value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        <label className={label}>
          Link (opcional)
          <input
            className={input}
            inputMode="url"
            maxLength={1900}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://"
          />
        </label>

        <div className="grid gap-2">
          <label className="w-fit">
            <span className={`${mini} inline-block cursor-pointer`}>Adjuntar imágenes o PDF</span>
            <input
              type="file"
              multiple
              accept={ACCEPTED_FILES}
              className="sr-only"
              onChange={(e) => {
                const { ok, problem } = checkFiles([...(e.target.files ?? [])]);
                setFiles((prev) => [...prev, ...ok]);
                setError(problem);
                e.target.value = "";
              }}
            />
          </label>
          <FileChips files={files} onRemove={(i) => setFiles(files.filter((_, n) => n !== i))} />
        </div>

        <div className="grid gap-2">
          <label className="flex items-center gap-2 text-[14px] font-semibold text-primary">
            <input
              type="checkbox"
              className="size-4 accent-[#4D8172]"
              checked={choose}
              onChange={(e) => setChoose(e.target.checked)}
            />
            Hay que elegir entre opciones
          </label>
          {choose ? (
            <div className="grid gap-2">
              {options.map((o, i) => (
                <input
                  key={i}
                  aria-label={`Opción ${i + 1}`}
                  className={input}
                  maxLength={80}
                  value={o}
                  onChange={(e) => setOptions(options.map((x, n) => (n === i ? e.target.value : x)))}
                />
              ))}
              {options.length < 5 && (
                <button type="button" className={`${mini} w-fit`} onClick={() => setOptions([...options, ""])}>
                  Agregar opción
                </button>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-muted-foreground">
              Se responde con “Me gusta”, “Cambiaría algo” o “No”.
            </p>
          )}
        </div>

        <p className="rounded-xl bg-[#F3EFE7] px-3 py-2 text-[13px] text-muted-foreground">
          No pongan nombres ni datos de pacientes, tampoco en las capturas.
        </p>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" className={main} disabled={saving || !title.trim()}>
            {saving ? "Subiendo…" : "Subir tema"}
          </button>
          <button type="button" className={mini} disabled={saving} onClick={onCancel}>
            Cancelar
          </button>
        </div>
      </form>
    </section>
  );
}
