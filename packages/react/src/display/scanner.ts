// Keep only the unfinished token and delimiter state between writes. A complete
// tag is handed to the attribute reader once, even for single-character deltas.
type Sink = {
  text(value: string): void;
  tag(value: string, line: number, column: number): void;
  broken(): void;
  /** Decides whether a spaced component prefix can be scanned as a tag. */
  spaced?(name: string, closing: boolean): boolean;
};
export class Scanner {
  pending = "";
  // A possible spaced prefix stays literal until the complete name is known.
  private prefix = false;
  get literalPending() {
    return this.prefix || this.pending === "<" || this.pending === "</";
  }
  private line = 1;
  private column = 0;
  private startLine = 1;
  private startColumn = 1;
  private quote = "";
  private escape = false;
  private marker = "";
  private opening = false;
  private width = 0;
  private closing = 0;
  private tail = "";
  private url = false;
  private braces = 0;

  private clearTag() {
    this.pending = "";
    this.prefix = false;
    this.quote = "";
    this.braces = 0;
    this.escape = false;
  }
  write(chunk: string, sink: Sink) {
    let prose = "";
    const emit = () => {
      if (prose) sink.text(prose);
      prose = "";
    };
    for (let i = 0; i < chunk.length; i++) {
      const c = chunk[i];
      if (c === "\n") {
        this.line++;
        this.column = 0;
      } else this.column++;
      if (
        sink.spaced &&
        (this.pending === "<" || this.pending === "</") &&
        /[ \t]/.test(c)
      ) {
        this.prefix = true;
        this.pending += c;
        continue;
      }
      if (this.prefix) {
        const next = this.pending + c;
        // Bounded by the component name limit and 16 horizontal spaces.
        if (
          next.length <= 79 &&
          /^<\/?[ \t]{1,16}(?:[A-Za-z][\w-]{0,60})?$/.test(next)
        ) {
          this.pending = next;
          continue;
        }
        const candidate = /^<(\/?)[ \t]+([A-Za-z][\w-]*)$/.exec(this.pending);
        emit();
        if (
          candidate &&
          /[\s/>]/.test(c) &&
          sink.spaced?.(candidate[2], !!candidate[1])
        ) {
          this.prefix = false;
        } else {
          prose += this.pending;
          this.clearTag();
        }
      }
      if (this.pending) {
        if (
          (this.pending === "<" && !/[A-Za-z/]/.test(c)) ||
          (this.pending === "</" && !/[A-Za-z]/.test(c))
        ) {
          prose += this.pending;
          this.clearTag();
        } else if (c === ":" && /^<https?$/i.test(this.pending)) {
          prose += this.pending + c;
          this.clearTag();
          this.url = true;
          continue;
        } else {
          if (this.quote) {
            if (this.escape) this.escape = false;
            else if (c === "\\") this.escape = true;
            else if (c === this.quote) this.quote = "";
            else if (c === "\n") {
              emit();
              sink.broken();
              this.clearTag();
              continue;
            }
          } else if (c === "<") {
            emit();
            sink.broken();
            this.clearTag();
            this.pending = "<";
            this.startLine = this.line;
            this.startColumn = this.column;
            continue;
          } else if (c === "'" || c === '"') this.quote = c;
          else if (c === "{") this.braces++;
          else if (c === "}" && this.braces) this.braces--;
          else if (c === ">" && !this.braces) {
            emit();
            const tag = this.pending + c;
            this.clearTag();
            sink.tag(tag, this.startLine, this.startColumn);
            continue;
          }
          this.pending += c;
          continue;
        }
      }
      if (this.url) {
        prose += c;
        if (c === ">" || /\s/.test(c)) this.url = false;
        continue;
      }
      if (this.marker) {
        if (this.opening) {
          if (c === this.marker) {
            this.width++;
            prose += c;
            continue;
          }
          this.opening = false;
          if (this.marker === "~" && this.width < 3) this.marker = "";
        }
        if (this.marker) {
          prose += c;
          this.closing = c === this.marker ? this.closing + 1 : 0;
          if (this.closing === this.width) this.marker = "";
          continue;
        }
      }
      if (this.escape) {
        this.escape = false;
        prose += c;
        continue;
      }
      if (c === "\\") {
        this.escape = true;
        this.tail = "";
        prose += c;
        continue;
      }
      if (c === "`" || c === "~") {
        this.marker = c;
        this.opening = true;
        this.width = 1;
        this.closing = 0;
        this.tail = "";
        prose += c;
        continue;
      }
      if (c === "<") {
        this.pending = c;
        this.startLine = this.line;
        this.startColumn = this.column;
        this.tail = "";
        continue;
      }
      this.tail = (this.tail + c).slice(-10);
      if (/(?:%%js|\{(?:@body|#if|#each|:else|\/if|\/each))$/.test(this.tail))
        throw Error("Display mode does not support state or control flow");
      prose += c;
    }
    emit();
  }
}
