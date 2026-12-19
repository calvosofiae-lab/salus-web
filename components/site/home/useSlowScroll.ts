import { useEffect, type RefObject } from "react";

const SPEED = 22; // píxeles por segundo
const EDGE_PAUSE = 1500; // quieta un momento antes de volver para el otro lado
const RESUME_AFTER = 2000; // después de sacar el mouse, soltar la pantalla o usar las flechas
const LONG_PRESS = 500; // más que esto es "la estoy frenando", no un toque para abrir el perfil

/**
 * Mueve una fila con scroll horizontal despacio, de un lado al otro. Queda quieta mientras el
 * mouse está sobre las tarjetas o el dedo apretado en la pantalla, y sigue sola 2 segundos
 * después. También se frena con el foco del teclado adentro y fuera de pantalla. Si la persona
 * pidió menos movimiento en su dispositivo va a la mitad de velocidad (igual que la órbita del
 * inicio, no se apaga: es muy lenta y muchas computadoras traen ese ajuste puesto).
 */
export function useSlowScroll(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const row = ref.current;
    if (!row || !enabled) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const area = row.closest("section") ?? row;

    let frame = 0;
    let last = 0;
    let position = row.scrollLeft;
    let direction = 1;
    let edgeUntil = 0;
    let heldUntil = 0;
    let visible = false;
    let hovering = false;
    let touching = false;
    let touchStart = 0;
    let longPress = false;

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      // Si la pestaña estuvo oculta, el primer cuadro trae un salto grande: se limita.
      const elapsed = Math.min(now - last, 100);
      last = now;
      if (touching || now < heldUntil) {
        // Después de deslizar sigue por inercia: espera a que termine para no pelearse.
        if (Math.abs(row.scrollLeft - position) > 0.5) heldUntil = Math.max(heldUntil, now + 300);
        position = row.scrollLeft;
        return;
      }
      // Solo con el teclado (focus-visible): un clic en las flechas no la deja quieta para siempre.
      if (hovering || now < edgeUntil || area.querySelector(":focus-visible")) {
        position = row.scrollLeft;
        return;
      }
      const max = row.scrollWidth - row.clientWidth;
      if (max <= 1) return;
      row.classList.add("auto");
      const speed = reduced.matches ? SPEED / 2 : SPEED;
      position += (direction * speed * elapsed) / 1000;
      if (position >= max || position <= 0) {
        position = Math.max(0, Math.min(max, position));
        direction = position <= 0 ? 1 : -1;
        edgeUntil = now + EDGE_PAUSE;
      }
      row.scrollLeft = position;
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === visible) return;
      visible = entry.isIntersecting;
      cancelAnimationFrame(frame);
      if (visible) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    });
    observer.observe(row);

    const hold = () => {
      heldUntil = performance.now() + RESUME_AFTER;
    };
    const enter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hovering = true;
    };
    const leave = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      hovering = false;
      hold();
    };
    // La mueve la persona: vuelve el imán, así la tarjeta queda alineada.
    const moved = () => {
      row.classList.remove("auto");
      hold();
    };
    const press = () => {
      touching = true;
      touchStart = performance.now();
    };
    const release = (e: TouchEvent) => {
      if (e.touches.length > 0) return;
      touching = false;
      longPress = performance.now() - touchStart > LONG_PRESS;
      hold();
    };
    // Soltar después de mantener apretado no abre el perfil.
    const click = (e: MouseEvent) => {
      if (longPress) e.stopPropagation();
      longPress = false;
    };
    // Mantener apretado no abre el menú del celular (cortaría el toque).
    const menu = (e: Event) => {
      if (touching) e.preventDefault();
    };

    const listeners = new AbortController();
    const { signal } = listeners;
    row.addEventListener("pointerenter", enter, { signal });
    row.addEventListener("pointerleave", leave, { signal });
    row.addEventListener("touchstart", press, { signal, passive: true });
    row.addEventListener("touchend", release, { signal, passive: true });
    row.addEventListener("touchcancel", release, { signal, passive: true });
    row.addEventListener("click", click, { signal, capture: true });
    row.addEventListener("contextmenu", menu, { signal });
    row.addEventListener("touchmove", moved, { signal, passive: true });
    row.addEventListener("wheel", moved, { signal, passive: true });
    area.querySelector(".vit-nav")?.addEventListener("click", moved, { signal });

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      listeners.abort();
      row.classList.remove("auto");
    };
  }, [ref, enabled]);
}
