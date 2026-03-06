import { useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { Overview } from "./pages/Overview";
import { Sessions } from "./pages/Sessions";
import { Payments } from "./pages/Payments";
import { Whitelist } from "./pages/Whitelist";
import { Tickets } from "./pages/Tickets";
import { Hardware } from "./pages/Hardware";
import { Settings } from "./pages/Settings";

const pages: Record<string, React.FC> = {
  overview: Overview, sessions: Sessions, payments: Payments,
  whitelist: Whitelist, tickets: Tickets, hardware: Hardware, settings: Settings,
};

export default function App() {
  const [page, setPage] = useState("overview");
  const Page = pages[page] || Overview;
  return (
    <div className="min-h-screen" style={{ background: "var(--bg-deep)" }}>
      <Sidebar active={page} onNav={setPage} />
      <main className="ml-[240px] p-8">
        <Page />
      </main>
    </div>
  );
}
