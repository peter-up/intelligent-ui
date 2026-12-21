import { createRoot } from "react-dom/client";
import { useState } from "react";
import { Display, ShadcnProvider } from "@intelligent-ui/react/display";
import "@intelligent-ui/react/styles.css";
import source from "./standard.dil?raw";

function Report() {
  const [status, show] = useState("");
  return (
    <ShadcnProvider
      onAction={(e) => {
        if (e.type === "submit") show("已在本地保存订阅设置");
        if (e.component === "Col" && e.type === "click")
          show(
            "已选择第 " +
              (Number((e.value as { row: number }).row) + 1) +
              " 家门店",
          );
      }}
    >
      <Display source={source} />
      <output id="action" aria-live="polite">
        {status}
      </output>
    </ShadcnProvider>
  );
}
createRoot(document.getElementById("standard")!).render(<Report />);
