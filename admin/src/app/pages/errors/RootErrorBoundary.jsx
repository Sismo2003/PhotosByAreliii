// Import Dependencies
import { isRouteErrorResponse, useRouteError } from "react-router";

// Local Imports
import ErrorPage from "./ErrorPage";
import { reloadOnce } from "utils/reloadOnce";

// ----------------------------------------------------------------------

// A page is a lazy chunk; see utils/reloadOnce.js for why it can fail to load and why we reload.
const CHUNK_ERROR = /dynamically imported module|Importing a module script failed|Outdated Optimize Dep|error loading dynamically/i;
function RootErrorBoundary() {
  const error = useRouteError();
  const status = isRouteErrorResponse(error) ? error.status : 500;
  if (status === 500) console.error(error);
  if (status === 500 && CHUNK_ERROR.test(String(error?.message ?? error)) && reloadOnce()) return null;
  return <ErrorPage status={status} />;
}

export default RootErrorBoundary;
