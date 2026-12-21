import { useLabelText } from "./host";
import { useEnglish } from "./host";
import {
  lazy,
  Suspense,
  createElement,
  type ComponentType,
  type CSSProperties,
} from "react";
import { str } from "../../renderer/props";
import { Prose } from "../../renderer/LazyProse";
import { iconFor } from "../../renderer/icons";
import { Card, CardHeader, CardTitle, CardDescription } from "./ui/card";
import { Badge } from "./ui/badge";
import { Separator } from "./ui/separator";
import { Label } from "./ui/label";
import { Alert, AlertTitle, AlertDescription } from "./ui/alert";
import { Progress } from "./ui/progress";
import { ActionButton, words, type StandardProps } from "./host";
import {
  Calendar,
  DatePicker,
  Form,
  FormControl,
  OptionGroup,
  OptionItem,
  Range,
  Select,
  TextInput,
} from "./forms";
import { Overlay, Pages, Panels, Panel } from "./navigation";
import { DataTable, Datum, Media } from "./data";
import type { StandardName } from "../../protocol/catalog/standard";
const Plot = lazy(() => import("./charts"));
function Chart(v: StandardProps) {
  const en = useEnglish();

  return (
    <Suspense
      fallback={
        <span className="iui-loading" role="status">
          {en ? "Loading chart…" : "图表加载中"}
        </span>
      }
    >
      <Plot {...v} />
    </Suspense>
  );
}
function Surface({ props: p, children }: StandardProps) {
  const style: CSSProperties = {
    flexDirection: p.direction === "row" ? "row" : "column",
    flexWrap: p.wrap ? "wrap" : undefined,
    gap:
      (
        { none: 0, xs: 4, s: 8, m: 16, l: 22, xl: 28, "2xl": 36 } as Record<
          string,
          number
        >
      )[str(p.gap)] ?? 14,
    alignItems: str(p.align) || undefined,
    justifyContent:
      (
        {
          between: "space-between",
          around: "space-around",
          evenly: "space-evenly",
        } as Record<string, string>
      )[str(p.justify)] ||
      str(p.justify) ||
      undefined,
  };
  return (
    <Card
      className="iui-card"
      data-direction={p.direction}
      data-variant={p.variant}
      style={style}
    >
      {children}
    </Card>
  );
}
function Header({ props: p, children }: StandardProps) {
  const labelText = useLabelText();
  return (
    <CardHeader className="iui-header">
      {p.title != null && <CardTitle>{labelText(p.title)}</CardTitle>}
      {p.subtitle != null && (
        <CardDescription>{labelText(p.subtitle)}</CardDescription>
      )}
      {children}
    </CardHeader>
  );
}
function Copy({ props: p, name }: StandardProps) {
  const labelText = useLabelText();
  switch (name) {
    case "Heading":
      return createElement(
        /^h[1-4]$/.test(str(p.level)) ? str(p.level) : "h2",
        { className: "iui-heading" },
        labelText(p.text),
      );
    case "TextContent":
      return (
        <div className="iui-copy" data-size={p.size}>
          <Prose>{str(p.text)}</Prose>
        </div>
      );
    case "MarkDownRenderer":
      return (
        <div data-variant={p.variant} className="iui-md">
          <Prose>{str(p.textMarkdown)}</Prose>
        </div>
      );
    case "Blockquote":
      return (
        <blockquote className="iui-quote">
          {labelText(p.text)}
          {p.cite != null && <cite>{labelText(p.cite)}</cite>}
        </blockquote>
      );
    case "InlineCode":
      return <code className="iui-code">{str(p.code)}</code>;
    case "CodeBlock":
      return (
        <figure className="iui-codeblock">
          <figcaption>{str(p.language)}</figcaption>
          <pre>
            <code>{str(p.codeString)}</code>
          </pre>
        </figure>
      );
    case "Label":
      return <Label>{labelText(p.text)}</Label>;
  }
}
function Status({ props: p, name }: StandardProps) {
  const labelText = useLabelText();
  const en = useEnglish();

  const tone = str(p.tone ?? p.variant);
  if (name === "Progress")
    return (
      <div className="iui-flow iui-tight">
        <div className="iui-between">
          {labelText(p.label)}
          <small>{str(p.value)}%</small>
        </div>
        <Progress
          value={Math.max(0, Math.min(100, Number(p.value)))}
          aria-label={labelText(p.label) || (en ? "Progress" : "进度")}
        />
      </div>
    );
  if (name === "TagBlock")
    return (
      <div className="iui-row">
        {words(p.tags).map((t, i) => (
          <Badge key={i} variant="secondary">
            {labelText(t)}
          </Badge>
        ))}
      </div>
    );
  if (name === "Tag" || name === "Badge") {
    const Icon = p.icon ? iconFor(str(p.icon)) : undefined;
    return (
      <Badge
        data-tone={tone}
        data-tag-size={p.size}
        variant={
          name === "Badge"
            ? (p.variant as "default" | "secondary" | "outline" | "destructive")
            : "secondary"
        }
      >
        {Icon && <Icon size={14} />}
        {labelText(p.text)}
      </Badge>
    );
  }
  return (
    <Alert
      data-tone={tone}
      role="note"
      className={name === "TextCallout" ? "iui-text-alert" : undefined}
    >
      <AlertTitle>{labelText(p.title)}</AlertTitle>
      <AlertDescription>{labelText(p.description)}</AlertDescription>
    </Alert>
  );
}
function Row(v: StandardProps) {
  return (
    <div className={v.props.direction === "column" ? "iui-flow" : "iui-row"}>
      {v.children}
    </div>
  );
}
function List(v: StandardProps) {
  return (
    <div
      role="list"
      className="iui-list"
      data-number={v.name === "Steps" || v.props.variant === "number"}
    >
      {v.children}
    </div>
  );
}
function Item(v: StandardProps) {
  const labelText = useLabelText();
  const p = v.props;
  return (
    <div role="listitem" className="iui-item">
      {Array.isArray(p.image) && p.image.length > 0 && (
        <Media
          {...v}
          name="Avatar"
          props={{
            src: p.image[0],
            alt: p.image[1] ?? p.title,
            fallback: labelText(p.title)
              .split(" ")
              .slice(0, 2)
              .map((x) => x[0])
              .join(""),
          }}
        />
      )}
      <div>
        <strong>{labelText(p.title)}</strong>
        <div>{labelText(p.subtitle ?? p.details)}</div>
      </div>
      {p.actionLabel != null && (
        <ActionButton
          {...v}
          props={{
            ...p,
            label: p.actionLabel,
            variant: "tertiary",
            action: p.title,
          }}
        />
      )}
    </div>
  );
}
export const views = {
  Card: Surface,
  CardHeader: Header,
  TextContent: Copy,
  MarkDownRenderer: Copy,
  Callout: Status,
  TextCallout: Status,
  CodeBlock: Copy,
  Image: Media,
  ImageBlock: Media,
  ImageGallery: Media,
  Separator: ({ props: p }) => (
    <Separator
      orientation={p.orientation === "vertical" ? "vertical" : "horizontal"}
      decorative={!!p.decorative}
    />
  ),
  HorizontalBarChart: Chart,
  Series: Datum,
  RadarChart: Chart,
  PieChart: Chart,
  RadialChart: Chart,
  SingleStackedBarChart: Chart,
  ScatterChart: Chart,
  ScatterSeries: Datum,
  Point: Datum,
  AreaChart: Chart,
  BarChart: Chart,
  LineChart: Chart,
  Table: DataTable,
  Col: Datum,
  TagBlock: Status,
  Form,
  Buttons: Row,
  Button: ActionButton,
  FormControl,
  Input: TextInput,
  TextArea: TextInput,
  Select,
  SelectItem: Datum,
  DatePicker,
  Slider: Range,
  CheckBoxGroup: OptionGroup,
  CheckBoxItem: OptionItem,
  RadioGroup: OptionGroup,
  RadioItem: OptionItem,
  Steps: List,
  StepsItem: Item,
  Tabs: Panels,
  TabItem: Panel,
  Carousel: Pages,
  Slice: Datum,
  Label: Copy,
  SwitchGroup: OptionGroup,
  SwitchItem: OptionItem,
  Accordion: Panels,
  AccordionItem: Panel,
  Tag: Status,
  FollowUpBlock: Row,
  FollowUpItem: ActionButton,
  ListBlock: List,
  ListItem: Item,
  SectionBlock: Panels,
  SectionItem: Panel,
  Alert: Status,
  Avatar: Media,
  Badge: Status,
  Progress: Status,
  PaginationBlock: Pages,
  CalendarBlock: Calendar,
  DialogBlock: Overlay,
  DrawerBlock: Overlay,
  AlertDialogBlock: Overlay,
  Heading: Copy,
  Blockquote: Copy,
  InlineCode: Copy,
} satisfies Record<StandardName, ComponentType<StandardProps>>;
