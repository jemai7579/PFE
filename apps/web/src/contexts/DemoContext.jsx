import { demoWorkspace } from "../lib/demoData";
import { DemoContext } from "./demo-context";

export function DemoProvider({ children }) {
  return <DemoContext.Provider value={{ isDemo: true, workspace: demoWorkspace }}>{children}</DemoContext.Provider>;
}
