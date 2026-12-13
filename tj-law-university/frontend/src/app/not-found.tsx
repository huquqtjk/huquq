import Link from "next/link";

import { asset } from "@/lib/api";

export default function NotFound() {
  return (
    <div className="card" style={{ maxWidth: 520, margin: "40px auto", textAlign: "center" }}>
      <img src={asset("/logo.png")} alt="" width={96} height={96} />
      <h1>Саҳифа ёфт нашуд</h1>
      <p className="muted">Суроғаи дархостшуда вуҷуд надорад ё интиқол дода шудааст.</p>
      <Link className="btn" href="/">Ба саҳифаи асосӣ</Link>
    </div>
  );
}
