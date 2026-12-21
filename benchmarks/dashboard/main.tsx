import { createRoot } from "react-dom/client";
import { Benchmarks } from "./benchmarks";
import "./report.css";
createRoot(document.getElementById("results")!).render(<Benchmarks />);
