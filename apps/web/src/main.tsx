import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { CodeXml, Download, MessagesSquare } from "lucide-react";
import "@intelligent-ui/react/styles.css";
import { logo, sdk } from "./shared";
import Playground, { type EditorInput } from "./playground";
import Chat from "./chat";
import "./styles.css";

const readRoute = () => location.hash.slice(1).split("/").slice(1);
function App() {
  const [[page, example], setRoute] = useState(readRoute);
  const [answer, setAnswer] = useState<EditorInput>();
  const chat = page === "chat";

  const [started, start] = useState(chat);
  useEffect(() => {
    function change() {
      setRoute(readRoute());
    }
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    if (chat) start(true);
    document.title = (chat ? "Chat demo" : "Playground") + " · Intelligent UI";
    window.scrollTo(0, 0);
  }, [page, example, chat]);
  const code = example === "response" ? answer : undefined;
  return (
    <>
      <header className="topbar">
        <div className="wrap nav">
          {logo}
          <span className="version">v0.1.0</span>
          <nav className="links" aria-label="Demos">
            <a href="#/playground" aria-current={!chat ? "page" : undefined}>
              <CodeXml />
              Playground
            </a>
            <a href="#/chat" aria-current={chat ? "page" : undefined}>
              <MessagesSquare />
              Chat demo
            </a>
          </nav>
          <a href={sdk} download className="btn dark">
            <Download />
            Download SDK
          </a>
        </div>
      </header>
      <main>
        <div hidden={chat}>
          <Playground key={example} initial={example} answer={code} />
        </div>
        {(chat || started) && (
          <div hidden={!chat}>
            <Chat
              onEdit={(item) => {
                setAnswer(item);
                location.hash = "/playground/response";
              }}
            />
          </div>
        )}
      </main>
      <footer className="wrap footer">
        <div>
          <a href="./LICENSE.txt">MIT license</a>
          {import.meta.env.PROD && (
            <a href="./third-party-licenses.md">Notices</a>
          )}
          <a href="./SHA256SUMS.txt">Checksums</a>
        </div>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
