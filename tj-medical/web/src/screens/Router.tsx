"use client";
import React, { useEffect } from "react";
import { homeFor } from "../components/Layout";
import { Spinner, Toaster } from "../components/ui";
import { match, useNav } from "../lib/nav";
import { rememberNext, useSession } from "../lib/session";
import type { Role } from "../lib/types";
import { InstitutionApp, NationalApp, SuperApp } from "./AdminApps";
import { LoginPage, QrLanding, RegisterPage, ResetPage } from "./AuthScreens";
import { DoctorApp } from "./DoctorApp";
import { PatientApp } from "./PatientApp";
import {
  AboutPage, CitizensPage, ContactPage, DoctorsInfoPage, FaqPage, HomePage, LegalPage, NotFound, SecurityPage, ServicesPage,
} from "./PublicPages";

const PUBLIC: Record<string, () => React.ReactElement> = {
  "/": () => <HomePage />, "/about": () => <AboutPage />, "/services": () => <ServicesPage />, "/citizens": () => <CitizensPage />,
  "/doctors": () => <DoctorsInfoPage />, "/security": () => <SecurityPage />, "/faq": () => <FaqPage />, "/contact": () => <ContactPage />,
  "/privacy": () => <LegalPage kind="privacy" />, "/terms": () => <LegalPage kind="terms" />, "/login": () => <LoginPage />,
  "/register": () => <RegisterPage />, "/reset": () => <ResetPage />,
};

const APPS: [string, Role, () => React.ReactElement][] = [
  ["/patient", "citizen", () => <PatientApp />],
  ["/doctor", "doctor", () => <DoctorApp />],
  ["/institution", "institution_admin", () => <InstitutionApp />],
  ["/national", "national_admin", () => <NationalApp />],
  ["/super", "super_admin", () => <SuperApp />],
];

function Guard({ role, children }: { role: Role; children: React.ReactElement }) {
  const { user, ready } = useSession();
  const { go, path } = useNav();
  useEffect(() => {
    if (!ready) return;
    if (!user) { rememberNext(path); go("/login", { replace: true }); }
    else if (user.role !== role) go(homeFor(user.role), { replace: true });
  }, [ready, user, role]); // eslint-disable-line
  if (!ready || !user || user.role !== role) return <Spinner />;
  return children;
}

export function RouteView() {
  const { path } = useNav();
  const clean = path.split("?")[0].replace(/\/+$/, "") || "/";
  let el: React.ReactElement;
  const qr = match("/qr/:token", clean);
  if (PUBLIC[clean]) el = PUBLIC[clean]();
  else if (qr) el = <QrLanding token={qr.token} />;
  else {
    const app = APPS.find(([base]) => clean === base || clean.startsWith(base + "/"));
    el = app ? <Guard role={app[1]}>{app[2]()}</Guard> : <NotFound />;
  }
  return <>{el}<Toaster /></>;
}
