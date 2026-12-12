"use client";

import Image from "next/image";
import { useCallback } from "react";
import { StageView } from "@/components/stage/StageView";
import { SERVICE_OBJECT } from "@/components/stage/objects-map";

/**
 * A service page's hero object: the service's chrome object, whole. When the
 * visitor came from a link to this service, the object they clicked flies in
 * and lands here.
 */
export function ServiceObject({ slug, name, rtl = false }: { slug: string; name: string; rtl?: boolean }) {
  const kind = SERVICE_OBJECT[slug] ?? "mark";

  const load = useCallback(
    () => import("@/components/stage/service-view").then((m) => m.serviceView(kind, { rtl })),
    [kind, rtl],
  );

  return (
    <figure className="service-object" aria-label={name}>
      <StageView
        className="service-object__stage"
        load={load}
        land={kind}
        landFill={0.54}
        poster={<Image src="/hero/chrome-mark.webp" alt="" width={360} height={360} loading="eager" sizes="(min-width: 1024px) 22rem, 60vw" />}
      />
      <span className="service-object__lock" aria-hidden />
    </figure>
  );
}
