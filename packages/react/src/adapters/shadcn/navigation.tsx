import { slot } from "./host";
import { useLabelText } from "./host";
import { useEnglish } from "./host";
import {
  createContext,
  useContext,
  useState,
  type ComponentProps,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { str } from "../../renderer/props";
import { Button } from "./ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import {
  Accordion,
  AccordionItem,
  AccordionContent,
  AccordionTrigger,
} from "./ui/accordion";
import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
  DialogFooter,
} from "./ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "./ui/sheet";
import { useAction, parts, type StandardProps } from "./host";

export function Panels(v: StandardProps) {
  const labelText = useLabelText();
  const entries = slot(v, "items");
  const first = str(entries[0]?.props.value);
  const action = useAction(v);
  if (v.name === "Tabs")
    return (
      <Tabs
        defaultValue={first}
        onValueChange={(value) => action("change", value)}
      >
        <TabsList className="iui-tablist">
          {entries.map((n, i) => (
            <TabsTrigger key={i} value={str(n.props.value)}>
              {labelText(n.props.trigger)}
            </TabsTrigger>
          ))}
        </TabsList>
        {v.children}
      </Tabs>
    );
  const flat = v.name === "SectionBlock" && !v.props.isFoldable;
  if (flat) return <div className="iui-flow">{v.children}</div>;
  return (
    <Fold.Provider value={true}>
      <Accordion
        type="multiple"
        defaultValue={first ? [first] : []}
        onValueChange={(value) => action("change", value)}
      >
        {v.children}
      </Accordion>
    </Fold.Provider>
  );
}
const Fold = createContext(false);
export function Panel(v: StandardProps) {
  const labelText = useLabelText();
  const fold = useContext(Fold);
  const p = v.props;
  if (v.name === "TabItem")
    return (
      <TabsContent value={str(p.value)}>
        <div className="iui-flow">{v.children}</div>
      </TabsContent>
    );
  if (!fold)
    return (
      <section className="iui-flow">
        <strong>{labelText(p.trigger)}</strong>
        {v.children}
      </section>
    );
  return (
    <AccordionItem value={str(p.value)}>
      <AccordionTrigger>{labelText(p.trigger)}</AccordionTrigger>
      <AccordionContent>
        <div className="iui-flow">{v.children}</div>
      </AccordionContent>
    </AccordionItem>
  );
}
export function Pages(v: StandardProps) {
  const en = useEnglish();

  const carousel = v.name === "Carousel";
  const total = carousel
    ? parts(v.parts).length
    : Math.max(1, Math.floor(Number(v.props.totalPages)));
  const [page, set] = useState(Math.max(1, Number(v.props.currentPage) || 1));
  const action = useAction(v);
  const current = Math.min(total, page);
  const move = (i: number) => {
    set(i);
    action("change", i);
  };
  return (
    <div className="iui-flow">
      {carousel && (
        <div className="iui-deck" data-variant={v.props.variant}>
          <div
            style={{ transform: "translateX(-" + (current - 1) * 100 + "%)" }}
          >
            {v.children}
          </div>
        </div>
      )}
      <nav
        className="iui-pages"
        aria-label={
          carousel ? (en ? "Carousel" : "轮播") : en ? "Pagination" : "分页"
        }
      >
        <Button
          aria-label={en ? "Previous" : "上一页"}
          variant="outline"
          size="icon-sm"
          type="button"
          disabled={current <= 1}
          onClick={() => move(current - 1)}
        >
          <ChevronLeft />
        </Button>
        <output aria-live="polite">
          {current} / {total}
        </output>
        <Button
          aria-label={en ? "Next" : "下一页"}
          variant="outline"
          size="icon-sm"
          type="button"
          disabled={current >= total}
          onClick={() => move(current + 1)}
        >
          <ChevronRight />
        </Button>
      </nav>
    </div>
  );
}
export function Overlay(v: StandardProps) {
  const labelText = useLabelText();
  const en = useEnglish();

  const { props: p } = v;
  const confirm = v.name === "AlertDialogBlock";
  const act = useAction(v);
  const trigger = (
    <Button
      type="button"
      variant={
        (str(p.triggerVariant) as ComponentProps<typeof Button>["variant"]) ||
        "outline"
      }
    >
      {labelText(p.triggerLabel)}
    </Button>
  );
  const body = <div className="iui-flow">{v.children}</div>;
  if (v.name === "DrawerBlock")
    return (
      <Sheet>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent className="iui-surface iui-drawer">
          <SheetHeader>
            <SheetTitle>{labelText(p.title)}</SheetTitle>
            <SheetDescription>{labelText(p.description)}</SheetDescription>
          </SheetHeader>
          {body}
        </SheetContent>
      </Sheet>
    );
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        className="iui-surface iui-dialog"
        role={confirm ? "alertdialog" : "dialog"}
      >
        <DialogHeader>
          <DialogTitle>{labelText(p.title)}</DialogTitle>
          <DialogDescription>{labelText(p.description)}</DialogDescription>
        </DialogHeader>
        {body}
        {confirm && (
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                {labelText(p.cancelLabel) || (en ? "Cancel" : "取消")}
              </Button>
            </DialogClose>
            <DialogClose asChild>
              <Button
                type="button"
                onClick={() => act("click", p.confirmLabel ?? p.title)}
              >
                {labelText(p.confirmLabel) || (en ? "Confirm" : "确认")}
              </Button>
            </DialogClose>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
