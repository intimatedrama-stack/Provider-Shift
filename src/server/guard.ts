import { requireIdentity } from "../../cursor/identity";
import { forbidden, isWorkLineOperator } from "./limits";

export async function requireViewer(request: Request) {
  return requireIdentity(request);
}

/** Private-app owner (or team admin). Random signed-in visitors cannot use the work line. */
export async function requireOperator(request: Request) {
  const viewer = await requireIdentity(request);
  if (viewer instanceof Response) return viewer;
  if (!isWorkLineOperator(viewer)) return forbidden();
  return viewer;
}
