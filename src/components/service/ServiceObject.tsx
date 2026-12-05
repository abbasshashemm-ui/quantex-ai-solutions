"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef } from "react";
import { StageView } from "@/components/stage/StageView";
import type { View } from "@/components/stage/stage";
import type { ServiceView } from "@/components/stage/service-view";
import { SERVICE_OBJECT } from "@/components/stage/objects-map";
import { isIncoming, whenLanded } from "@/components/stage/travel";

/**
 * A service page's hero object: the service's chrome object, whole. When the
 * visitor came from a link to this service, the object they clicked flies in
 * and lands here.
 */
export function ServiceObject({ slug, name, rtl = false }: { slug: string; name: string; rtl?: boolean }) {
  const kind = SERVICE_OBJECT[slug] ?? "mark";
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  const load = useCallback(
    () => import("@/components/stage/service-view").then((m) => m.serviceView(kind, { rtl })),
    [kind, rtl],
  );
  const onView = useCallback(
    (view: View | null) => {
      stop.current();
      if (!view) return;
      const object = view as ServiceView;
      if (!isIncoming(kind)) return;
      object.setHidden(true);
      stop.current = whenLanded(kind, () => object.setHidden(false));
    },
    [kind],
  );

  return (
    <figure className="service-object" aria-label={name}>
      <StageView
        className="service-object__stage"
        load={load}
        onView={onView}
        land={kind}
        poster={<Image src="/hero/chrome-mark.webp" alt="" width={360} height={360} loading="eager" sizes="(min-width: 1024px) 22rem, 60vw" />}
      />
      <span className="service-object__lock" aria-hidden />
    </figure>
  );
}
