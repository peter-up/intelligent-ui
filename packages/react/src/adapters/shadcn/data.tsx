import { slot } from "./host";
import { useLabelText } from "./host";
import { useContext, useState } from "react";
import { str } from "../../renderer/props";
import {
  Table,
  TableBody,
  TableHeader,
  TableRow,
  TableCell,
  TableHead,
} from "./ui/table";
import { Avatar, AvatarImage, AvatarFallback } from "./ui/avatar";
import { Button } from "./ui/button";
import { array, Host, type StandardProps } from "./host";

function text(v: unknown): string {
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean")
    return String(v);
  if (Array.isArray(v)) return v.map(text).join(" · ");
  if (v && typeof v === "object") {
    const obj = v as Record<string, unknown>;
    return (
      str(obj.label ?? obj.text ?? obj.value ?? obj.title) ||
      Object.values(obj).map(text).join(" · ")
    );
  }
  return "";
}
export function DataTable(v: StandardProps) {
  const labelText = useLabelText();
  const { onAction } = useContext(Host);
  const columns = slot(v, "columns").map((c) => c.props);
  const size = Math.max(0, ...columns.map((c) => array(c.data).length));
  if (!size) return <span role="alert">Table has no data columns</span>;
  return (
    <Table className="iui-table">
      <TableHeader>
        <TableRow>
          {columns.map((c, i) => (
            <TableHead key={i}>{labelText(c.label)}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: size }, (_, i) => (
          <TableRow key={i}>
            {columns.map((c, j) => {
              const item = array(c.data)[i];
              const value = labelText(text(item));
              return (
                <TableCell key={j} data-numeric={c.type === "number"}>
                  {c.type === "action" && value && value !== "—" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        onAction?.({
                          component: "Col",
                          type: "click",
                          name: str(c.label),
                          value: { row: i, cell: item },
                        })
                      }
                    >
                      {value}
                    </Button>
                  ) : (
                    value || "—"
                  )}
                </TableCell>
              );
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
function useAsset(src: unknown) {
  const { resolveImage } = useContext(Host);
  const url = str(src);
  if (resolveImage) return url ? resolveImage(url) : undefined;
  // Allow bundled artwork; all other locations require an application resolver.
  if (["/ridge.webp", "/sky.webp", "/intelligent-ui.svg"].includes(url))
    return url;
  return undefined;
}
function Picture({ src, alt }: { src: unknown; alt: string }) {
  const url = useAsset(src);
  const [broken, fail] = useState("");
  return url && broken !== url ? (
    <img
      referrerPolicy="no-referrer"
      loading="lazy"
      src={url}
      alt={alt}
      onError={() => fail(url)}
    />
  ) : (
    <span data-image-placeholder="" role="img" aria-label={alt}>
      {alt || "Image"}
    </span>
  );
}
export function Media(v: StandardProps) {
  const labelText = useLabelText();
  const p = v.props;
  const src = useAsset(p.src);
  if (v.name === "Avatar")
    return (
      <Avatar>
        {src && <AvatarImage src={src} alt={labelText(p.alt)} />}
        <AvatarFallback>{labelText(p.fallback)}</AvatarFallback>
      </Avatar>
    );
  if (v.name === "ImageGallery")
    return (
      <div className="iui-gallery">
        {array(p.images).map((item, i) => {
          const image = item as Record<string, unknown> | null;
          return (
            <Picture
              key={i}
              src={typeof item === "string" ? item : (image?.src ?? image?.url)}
              alt={labelText(image?.alt ?? image?.title) || "Image " + (i + 1)}
            />
          );
        })}
      </div>
    );
  return (
    <figure className="iui-photo">
      <Picture src={p.src} alt={labelText(p.alt)} />
      {v.name === "ImageBlock" && src && (
        <figcaption>{labelText(p.alt)}</figcaption>
      )}
    </figure>
  );
}
export function Datum(v: StandardProps) {
  const labelText = useLabelText();
  const p = v.props;
  if (v.name === "Slice")
    return (
      <div className="iui-slice">
        <strong>{labelText(p.category)}</strong> <span>{str(p.value)}</span>
      </div>
    );
  return (
    <div className="iui-datum">
      <strong>{labelText(p.category ?? p.name ?? p.label)}</strong>{" "}
      {text(
        p.data ??
          p.values ??
          p.value ??
          [p.x, p.y, p.z].filter((x) => x != null),
      )}
      {v.children}
    </div>
  );
}
