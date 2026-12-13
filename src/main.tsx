import { createRoot } from "react-dom/client";
import MazeApp from "./game/MazeApp";
import "./styles.css";

const root = document.getElementById("app");
if (root) createRoot(root).render(<MazeApp />);
