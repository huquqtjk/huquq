// Ҷадвали масирҳо: ҳамон саҳифаҳои frontend/src/app бе тағйир.
import { Component, useEffect, type ComponentType, type ReactNode } from "react";

import AiPage from "@/app/ai/page";
import AssignmentPage from "@/app/assignments/[id]/page";
import AssignmentsPage from "@/app/assignments/page";
import AudioPage from "@/app/audio/page";
import CareerPage from "@/app/career/page";
import CoursePage from "@/app/courses/[number]/page";
import CoursesPage from "@/app/courses/page";
import DashboardPage from "@/app/dashboard/page";
import DocumentsPage from "@/app/documents/page";
import AttemptPage from "@/app/exams/attempt/[id]/page";
import ExamsPage from "@/app/exams/page";
import DepartmentPage from "@/app/faculty/departments/[slug]/page";
import FacultyPage from "@/app/faculty/page";
import TeacherPage from "@/app/faculty/teachers/[id]/page";
import TeachersPage from "@/app/faculty/teachers/page";
import ForgotPage from "@/app/forgot-password/page";
import LangCoursePage from "@/app/languages/[code]/page";
import LangLessonPage from "@/app/languages/lesson/[id]/page";
import LanguagesPage from "@/app/languages/page";
import ActPage from "@/app/legislation/[id]/page";
import LegislationPage from "@/app/legislation/page";
import BookPage from "@/app/library/[id]/page";
import LibraryPage from "@/app/library/page";
import LoginPage from "@/app/login/page";
import NotFound from "@/app/not-found";
import NotificationsPage from "@/app/notifications/page";
import HomePage from "@/app/page";
import CasePage from "@/app/practice/[id]/page";
import PracticePage from "@/app/practice/page";
import ProfilePage from "@/app/profile/page";
import RegisterPage from "@/app/register/page";
import ResearchPage from "@/app/research/page";
import ResetPage from "@/app/reset-password/page";
import SchedulePage from "@/app/schedule/page";
import ScenarioPage from "@/app/simulator/[id]/page";
import SimulatorPage from "@/app/simulator/page";
import SubjectPage from "@/app/subjects/[slug]/page";
import SubjectsPage from "@/app/subjects/page";
import { PageHeader } from "@/components/ui";

import { ParamsContext, useLoc } from "./next-navigation";

function ServerOnly() {
  return (
    <>
      <PageHeader eyebrow="Панели идоракунӣ" title="Танҳо дар версияи серверӣ" />
      <div className="alert info">
        Идоракунии корбарон, кафедраҳо, ҷадвал, китобҳо ва қонунҳо дар сервери факултет анҷом дода мешавад
        (Docker, дастур дар ADMIN_GUIDE.md). Версияи мустақил барои донишҷӯён ва меҳмонон аст.
      </div>
    </>
  );
}

const ROUTES: [string, ComponentType][] = [
  ["/", HomePage], ["/login", LoginPage], ["/register", RegisterPage], ["/forgot-password", ForgotPage],
  ["/reset-password", ResetPage], ["/dashboard", DashboardPage], ["/faculty", FacultyPage],
  ["/faculty/departments/:slug", DepartmentPage], ["/faculty/teachers", TeachersPage], ["/faculty/teachers/:id", TeacherPage],
  ["/courses", CoursesPage], ["/courses/:number", CoursePage], ["/subjects", SubjectsPage], ["/subjects/:slug", SubjectPage],
  ["/schedule", SchedulePage], ["/library", LibraryPage], ["/library/:id", BookPage], ["/audio", AudioPage],
  ["/legislation", LegislationPage], ["/legislation/:id", ActPage], ["/practice", PracticePage], ["/practice/:id", CasePage],
  ["/simulator", SimulatorPage], ["/simulator/:id", ScenarioPage], ["/languages", LanguagesPage],
  ["/languages/lesson/:id", LangLessonPage], ["/languages/:code", LangCoursePage], ["/ai", AiPage], ["/exams", ExamsPage],
  ["/exams/attempt/:id", AttemptPage], ["/documents", DocumentsPage], ["/research", ResearchPage], ["/career", CareerPage],
  ["/profile", ProfilePage], ["/notifications", NotificationsPage], ["/assignments", AssignmentsPage],
  ["/assignments/:id", AssignmentPage], ["/admin", ServerOnly], ["/admin/:resource", ServerOnly],
];

export function match(path: string): { Page: ComponentType; params: Record<string, string> } {
  const parts = path.replace(/\/+$/, "").split("/").filter(Boolean);
  for (const [pattern, Page] of ROUTES) {
    const pp = pattern.split("/").filter(Boolean);
    if (pp.length !== parts.length) continue;
    const params: Record<string, string> = {};
    if (pp.every((seg, i) => {
      if (seg.startsWith(":")) { params[seg.slice(1)] = decodeURIComponent(parts[i]); return true; }
      return seg === parts[i];
    })) return { Page, params };
  }
  return { Page: NotFound, params: {} };
}

class Boundary extends Component<{ children: ReactNode; resetKey: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (this.state.error) {
      return (
        <div className="alert error">
          Хатои барнома: {this.state.error.message}. <a href="#/">Ба саҳифаи асосӣ</a>
        </div>
      );
    }
    return this.props.children;
  }
}

export function Router() {
  const { path } = useLoc();
  const { Page, params } = match(path);
  useEffect(() => { window.scrollTo(0, 0); }, [path]);
  return (
    <ParamsContext.Provider value={params}>
      <Boundary resetKey={path}>
        <Page key={path} />
      </Boundary>
    </ParamsContext.Provider>
  );
}
