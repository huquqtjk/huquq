// Ивазкунандаи next/link: истинодҳои дохилӣ ба «#/…» табдил меёбанд.
import { forwardRef, type AnchorHTMLAttributes, type ReactNode } from "react";

import { toHref } from "./next-navigation";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string | { pathname?: string; query?: Record<string, string> };
  children?: ReactNode;
  prefetch?: boolean;
  replace?: boolean;
  scroll?: boolean;
};

const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, prefetch: _p, replace: _r, scroll: _s, ...rest }, ref) {
  let h = typeof href === "string" ? href : href.pathname || "/";
  if (typeof href !== "string" && href.query) h += `?${new URLSearchParams(href.query).toString()}`;
  return <a ref={ref} href={toHref(h)} {...rest} />;
});

export default Link;
