import Markdown from "react-markdown";
import math from "remark-math";
import katex from "rehype-katex";
import { texDelimiters } from "./tex";
import gfm from "remark-gfm";
export function Prose({ children }: { children: string }) {
  return (
    <div className="prose">
      <Markdown
        remarkPlugins={[
          gfm,
          [math, { singleDollarTextMath: false }],
          texDelimiters,
        ]}
        rehypePlugins={[
          [
            katex,
            { output: "mathml", trust: false, maxExpand: 500, maxSize: 20 },
          ],
        ]}
        skipHtml
        components={{
          img: ({ alt }) => <span>{alt}</span>,
          a: ({ href, children }) => (
            <a
              href={href?.startsWith("https://") ? href : undefined}
              rel="noreferrer"
              target="_blank"
            >
              {children}
            </a>
          ),
        }}
      >
        {children}
      </Markdown>
    </div>
  );
}
