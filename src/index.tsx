import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import "@astryxdesign/theme-neutral/theme.css";
import "leaflet/dist/leaflet.css";
import "./theme/tokens.css";
import "./styles/app.css";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import { createRoot } from "react-dom/client";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { getInitializationError, initializationPromise } from "./domain/calculateMesh";
import { AppContainer } from "./pages";
import { useColorModeStore } from "./stores/useColorModeStore";
import { useMeshcodesInputStore } from "./stores/useMeshcodesInputStore";
import { parseMeshcodesFromUrl } from "./utils/meshcodeUrl";

function Root() {
  const colorMode = useColorModeStore((s) => s.colorMode);
  return (
    <Theme theme={neutralTheme} mode={colorMode}>
      <ErrorBoundary>
        <AppContainer />
      </ErrorBoundary>
    </Theme>
  );
}

async function initializeApp(): Promise<void> {
  const success = await initializationPromise;

  if (!success) {
    const error = getInitializationError();
    console.error("[App] Mesh calculator failed to initialize:", error);
  }

  const { meshcodes, separator } = parseMeshcodesFromUrl(window.location.pathname);
  if (meshcodes.length > 0) {
    useMeshcodesInputStore.getState().setMeshcodesFromUrl(meshcodes, separator);
  }

  const rootElement = document.getElementById("root");
  if (!rootElement) {
    throw new Error("Root element not found");
  }

  createRoot(rootElement).render(<Root />);
}

initializeApp();
