"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useAuth } from "@/lib/auth";
import type { Role } from "@/lib/types";

import { Loading } from "./ui";

/** Саҳифаро танҳо ба корбари воридшуда (ва ихтиёрӣ — бо нақшҳои муайян) нишон медиҳад. */
export default function Protected({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { user, ready, hasRole } = useAuth();
  const pathname = usePathname();
  if (!ready) return <Loading />;
  if (!user) {
    return (
      <div className="card" style={{ maxWidth: 520, margin: "40px auto", textAlign: "center" }}>
        <h2>Барои дидани ин бахш ворид шавед</h2>
        <p className="muted">Маводи таълимӣ, китобхона ва имтиҳонҳо танҳо барои корбарони сабтшуда дастрас мебошанд.</p>
        <div className="row" style={{ justifyContent: "center" }}>
          <Link className="btn" href={`/login?next=${encodeURIComponent(pathname || "/dashboard")}`}>Воридшавӣ</Link>
          <Link className="btn secondary" href="/register">Сабти ном</Link>
        </div>
      </div>
    );
  }
  if (roles && !hasRole(...roles)) {
    return <div className="alert error">Барои ин бахш ҳуқуқи дастрасӣ надоред.</div>;
  }
  return <>{children}</>;
}
