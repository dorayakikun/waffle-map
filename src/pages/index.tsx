import { Badge } from "@astryxdesign/core/Badge";
import { Collapsible, CollapsibleGroup } from "@astryxdesign/core/Collapsible";
import { IconButton } from "@astryxdesign/core/IconButton";
import {
  Check,
  Grid3x3,
  Hash,
  Layers,
  type LucideIcon,
  MapPin,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Share2,
  Sun,
} from "lucide-react";
import * as React from "react";

import { GeodeticInputContainer } from "../components/geodeticInput/";
import { MapContainer } from "../components/map/";
import { useUrlSync } from "../hooks";
import { useColorModeStore } from "../stores/useColorModeStore";
import { useGeodeticInputStore } from "../stores/useGeodeticInputStore";
import { useMarkerInputStore } from "../stores/useMarkerInputStore";
import { useMeshcodesInputStore } from "../stores/useMeshcodesInputStore";
import { useMeshToggleStore } from "../stores/useMeshToggleStore";
import { useTileToggleStore } from "../stores/useTileToggleStore";

const TileToggleContainer = React.lazy(() =>
  import("../components/tileToggle").then((m) => ({ default: m.TileToggleContainer })),
);
const MeshToggleContainer = React.lazy(() =>
  import("../components/meshtoggle/").then((m) => ({ default: m.MeshToggleContainer })),
);
const MarkerInputContainer = React.lazy(() =>
  import("../components/markerinput").then((m) => ({ default: m.MarkerInputContainer })),
);
const MeshcodesInputContainer = React.lazy(() =>
  import("../components/meshcodeinput/index").then((m) => ({
    default: m.MeshcodesInputContainer,
  })),
);
const MeshDetailsContainer = React.lazy(() =>
  import("../components/meshdetails").then((m) => ({ default: m.MeshDetailsContainer })),
);

type Tone = "brand" | "accent";

type SectionProps = {
  value: string;
  title: string;
  icon: LucideIcon;
  tone: Tone;
  isActive: boolean;
  badge: React.ReactNode;
  children: React.ReactNode;
};

function SidebarSection(props: SectionProps) {
  const Icon = props.icon;
  return (
    <Collapsible
      value={props.value}
      className="wm-section"
      data-tone={props.tone}
      trigger={
        <span className="wm-section-trigger">
          <span className="wm-section-icon" data-tone={props.tone} data-active={props.isActive}>
            <Icon size={14} aria-hidden="true" />
          </span>
          <span className="wm-section-title">{props.title}</span>
          {props.badge}
        </span>
      }
    >
      <div className="wm-section-content">
        <React.Suspense fallback={null}>{props.children}</React.Suspense>
      </div>
    </Collapsible>
  );
}

export function AppContainer() {
  useUrlSync();

  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const [urlCopied, setUrlCopied] = React.useState(false);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const colorMode = useColorModeStore((s) => s.colorMode);
  const toggleColorMode = useColorModeStore((s) => s.toggleColorMode);
  const datum = useGeodeticInputStore((s) => s.datum);
  const unit = useGeodeticInputStore((s) => s.unit);
  const enableTileGrid = useTileToggleStore((s) => s.enableTileGrid);
  const enableMeshGrid = useMeshToggleStore((s) => s.enableMeshGrid);
  const markerCount = useMarkerInputStore((s) => s.positions.length);
  const meshcodeCount = useMeshcodesInputStore((s) => s.meshcodes.length);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setUrlCopied(true);
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setUrlCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch (error) {
      console.error("Failed to copy share URL:", error);
    }
  };

  return (
    <div className="wm-app">
      {sidebarOpen && (
        <aside className="wm-sidebar">
          <header className="wm-sidebar-header">
            <div className="wm-brand">
              <span className="wm-logo">
                <img src="/images/logo.png" alt="wafflemap" width={22} height={22} />
              </span>
              <span className="wm-brand-text">
                <span className="wm-brand-name">wafflemap</span>
                <span className="wm-brand-tagline">Mesh Code Studio</span>
              </span>
            </div>

            <div className="wm-row-1">
              <IconButton
                label="Copy shareable URL"
                tooltip="Copy shareable URL"
                size="sm"
                variant="ghost"
                icon={urlCopied ? <Check size={15} className="wm-success" /> : <Share2 size={15} />}
                onClick={handleCopyShareUrl}
              />
              <IconButton
                label={colorMode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                tooltip={colorMode === "dark" ? "Light mode" : "Dark mode"}
                size="sm"
                variant="ghost"
                icon={colorMode === "dark" ? <Sun size={15} /> : <Moon size={15} />}
                onClick={toggleColorMode}
              />
              <IconButton
                label="Collapse sidebar"
                tooltip="Collapse sidebar"
                size="sm"
                variant="ghost"
                icon={<PanelLeftClose size={15} />}
                onClick={() => setSidebarOpen(false)}
              />
            </div>
          </header>

          <div className="wm-sidebar-body">
            <GeodeticInputContainer />

            <div className="wm-sections">
              <CollapsibleGroup type="single">
                <SidebarSection
                  value="tile-grid"
                  title="Tile Grid"
                  icon={Grid3x3}
                  tone="brand"
                  isActive={enableTileGrid}
                  badge={enableTileGrid && <Badge variant="blue" label="ON" />}
                >
                  <TileToggleContainer id="tileToggle" />
                </SidebarSection>

                <SidebarSection
                  value="mesh-grid"
                  title="Mesh Grid"
                  icon={Layers}
                  tone="accent"
                  isActive={enableMeshGrid}
                  badge={enableMeshGrid && <Badge variant="purple" label="ON" />}
                >
                  <MeshToggleContainer id="meshToggle" />
                </SidebarSection>

                <SidebarSection
                  value="marker"
                  title="Marker"
                  icon={MapPin}
                  tone="brand"
                  isActive={markerCount > 0}
                  badge={markerCount > 0 && <Badge variant="info" label={markerCount} />}
                >
                  <MarkerInputContainer id="markerInput" />
                </SidebarSection>

                <SidebarSection
                  value="mesh-code"
                  title="Mesh Code"
                  icon={Hash}
                  tone="brand"
                  isActive={meshcodeCount > 0}
                  badge={meshcodeCount > 0 && <Badge variant="info" label={meshcodeCount} />}
                >
                  <div className="wm-stack-3">
                    <MeshcodesInputContainer id="meshCodeInput" />
                    <MeshDetailsContainer />
                  </div>
                </SidebarSection>
              </CollapsibleGroup>
            </div>
          </div>
        </aside>
      )}

      <main className="wm-main">
        {!sidebarOpen && (
          <div className="wm-expand">
            <IconButton
              label="Expand sidebar"
              tooltip="Expand sidebar"
              elevation="med"
              icon={<PanelLeftOpen size={16} />}
              onClick={() => setSidebarOpen(true)}
            />
          </div>
        )}

        <MapContainer />

        <div className="wm-hud">
          <span className="wm-mono wm-hud-datum">{datum}</span>
          <span className="wm-hud-sep">·</span>
          <span className="wm-mono wm-hud-unit">{unit}</span>
          <span className="wm-hud-sep wm-md-only">·</span>
          <span className="wm-hud-hint wm-md-only">Right-click map to inspect mesh scales</span>
        </div>
      </main>
    </div>
  );
}
