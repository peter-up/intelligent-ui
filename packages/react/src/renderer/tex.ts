import type {} from "micromark-extension-math";
import type {} from "remark-parse";
import type { Construct, State } from "micromark-util-types";
import type { Processor } from "unified";
import type { Root, RootContent } from "mdast";

// Feed TeX delimiters to remark-math before CommonMark treats them as
// punctuation escapes. Inline code and fenced examples keep their own syntax.
const delimiters: Construct = {
  tokenize(effects, ok, nok) {
    let end: number,
      length = 0;
    const open: State = (code) => {
      if (code !== 40 && code !== 91) return nok(code);
      end = code === 40 ? 41 : 93;
      effects.consume(code);
      effects.exit("mathTextSequence");
      return body;
    };
    const body: State = (code) => {
      if (code === null || ++length > 8192) return nok(code);
      if (code === 92) {
        effects.enter("mathTextSequence");
        effects.consume(code);
        return escape;
      }
      effects.enter("mathTextData");
      return data(code);
    };
    const data: State = (code) => {
      if (code === 92 || code === null) {
        effects.exit("mathTextData");
        return body(code);
      }
      if (++length > 8192) return nok(code);
      effects.consume(code);
      return data;
    };
    const escape: State = (code) => {
      if (code === end) {
        effects.consume(code);
        effects.exit("mathTextSequence");
        effects.exit("mathText");
        return ok;
      }
      if (code === null || code === 40 || code === 91) return nok(code);
      effects.consume(code);
      const token = effects.exit("mathTextSequence");
      token.type = "mathTextData";
      return body;
    };
    return (code) => {
      effects.enter("mathText");
      effects.enter("mathTextSequence");
      effects.consume(code);
      return open;
    };
  },
};
export function texDelimiters(this: Processor) {
  const options = this.data();
  (options.micromarkExtensions ??= []).push({ text: { 92: delimiters } });
  return (root: Root, file: { value: unknown }) => {
    const raw = String(file.value);
    function mark(n: Root | RootContent) {
      if (
        n.type === "inlineMath" &&
        n.data?.hProperties &&
        raw.startsWith("\\[", n.position?.start.offset)
      ) {
        n.data.hProperties.className = ["language-math", "math-display"];
      }
      if ("children" in n) n.children.forEach(mark);
    }
    mark(root);
  };
}
