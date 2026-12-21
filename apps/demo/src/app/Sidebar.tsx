import {
  Boxes,
  CodeXml,
  Ellipsis,
  GalleryHorizontalEnd,
  PanelLeft,
  Settings2,
  Search,
  SquarePen,
} from "lucide-react";
import { blank, builtins, type Navigation } from "./threads";
export function Sidebar({
  go,
  open,
  model,
  threads,
  sidebarItem,
  sourceEditor,
  toggle,
}: Navigation & { toggle: (show: boolean) => void }) {
  return (
    <>
      <div className="shade" onClick={() => toggle(false)} />
      <aside>
        <div className="sideHead">
          <button onClick={() => go(builtins[0])} aria-label="主页">
            <img src="/intelligent-ui.svg" alt="" width="28" />
          </button>
          <button
            title="收起边栏"
            aria-label="收起边栏"
            onClick={() => toggle(false)}
          >
            <PanelLeft />
          </button>
        </div>
        <nav>
          <button onClick={() => go(blank())}>
            <SquarePen />
            新聊天
          </button>
          <button onClick={() => open("search")}>
            <Search />
            搜索聊天
          </button>
          <button onClick={() => open("gallery")}>
            <GalleryHorizontalEnd />
            示例库
          </button>
          <button onClick={sourceEditor}>
            <CodeXml />
            源码编辑器
          </button>
          <button
            onClick={() => {
              sessionStorage.setItem("pg-return", location.hash);
              location.hash = "playground/rating";
            }}
          >
            <Boxes />
            组件 Playground
          </button>
          <h4>最近聊天</h4>
          {threads.map(sidebarItem)}
        </nav>
        <button className="profile" onClick={() => open("model")}>
          <span className="avatar">
            <Settings2 size={18} />
          </span>
          <div>
            模型与权限<small>{model || "本地演示"}</small>
          </div>
          <Ellipsis />
        </button>
      </aside>
    </>
  );
}
