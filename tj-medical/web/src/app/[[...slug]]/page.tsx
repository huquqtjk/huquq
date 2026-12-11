import { RouteView } from "../../screens/Router";

// Every path is rendered by the shared client router (src/screens/Router.tsx), so the web app,
// the installable PWA and the single-file demo use exactly the same screens.
export default function Page() {
  return <RouteView />;
}
