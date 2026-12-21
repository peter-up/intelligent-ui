import { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Display,
  UIProvider,
  type HostViews,
  type ButtonView,
  type DisplayActions,
} from "@intelligent-ui/react/display";
import "@intelligent-ui/react/styles.css";
import {
  Theme,
  Card,
  Flex,
  Badge,
  Button,
  Text,
  SegmentedControl,
} from "@radix-ui/themes";
import "@radix-ui/themes/styles.css";

const source = `<card title="本周订单">
 <badge color="success">已结算</badge>
 <grid columns={2}><stat label="完成订单" value={128} unit=" 单"/><stat label="收入" unit="¥" value={3620}/></grid>
 <button action="detail" value="week">查看订单</button>
</card>`;

const views: HostViews = {
  card: ({ props, children }) => (
    <Card size="3">
      <Flex direction="column" gap="4">
        <Text weight="bold">{String(props.title)}</Text>
        {children}
      </Flex>
    </Card>
  ),
  badge: ({ children }) => (
    <div>
      <Badge color="teal" size="2">
        {children}
      </Badge>
    </div>
  ),
  stat: ({ DefaultView, ...input }) => (
    <Card variant="surface">
      <DefaultView {...input} />
    </Card>
  ),
};
const HostButton: ButtonView = ({ className: _, color: _color, ...rest }) => (
  <Button {...rest} size="3" radius="full" />
);
function Demo() {
  const [style, setStyle] = useState("radix");
  const [open, show] = useState(false);
  const actions: DisplayActions = {
    detail: (value) => {
      if (value === "week") show((x) => !x);
    },
  };
  return (
    <Theme accentColor="indigo" hasBackground={false}>
      <Flex direction="column" gap="4">
        <SegmentedControl.Root
          aria-label="组件样式"
          value={style}
          onValueChange={setStyle}
        >
          <SegmentedControl.Item value="default">
            默认组件
          </SegmentedControl.Item>
          <SegmentedControl.Item value="radix">
            Radix Themes
          </SegmentedControl.Item>
        </SegmentedControl.Root>
        <UIProvider
          views={style === "radix" ? views : undefined}
          Button={style === "radix" ? HostButton : undefined}
        >
          <Display source={source} actions={actions} />
        </UIProvider>
        {open && <output>周一至周五分别完成 18、24、22、28、36 单。</output>}
        <details>
          <summary>查看相同的输入原文</summary>
          <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
            {source}
          </pre>
        </details>
      </Flex>
    </Theme>
  );
}
createRoot(document.getElementById("example")!).render(<Demo />);
