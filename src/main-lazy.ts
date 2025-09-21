import * as OBC from "@thatopen/components";
import * as BUI from "@thatopen/ui";
import { Scene3D } from "./components/Scene3D";
import { UIComponents } from "./components/UIComponents";
import { IFCLoader } from "./components/IFCLoader";

// Initialize BUI Manager
BUI.Manager.init();

// Main application class with lazy loading
class BIMApplication {
  private components: OBC.Components;
  private world: OBC.SimpleWorld<
    OBC.SimpleScene,
    OBC.OrthoPerspectiveCamera,
    any
  > | null = null;
  private uiComponents: UIComponents | null = null;
  private ifcLoader: IFCLoader | null = null;

  constructor() {
    this.components = new OBC.Components();
  }

  async initialize(): Promise<void> {
    console.log("Initializing BIM Application...");

    try {
      // Initialize 3D scene (lazy loaded)
      await this.initializeScene();

      // Initialize UI components (lazy loaded)
      await this.initializeUI();

      // Initialize IFC loader (lazy loaded)
      await this.initializeIFCLoader();

      // Load IFC file automatically
      await this.loadIFCFile();

      console.log("BIM Application initialized successfully");
    } catch (error) {
      console.error("Failed to initialize BIM Application:", error);
      throw error;
    }
  }

  private async initializeScene(): Promise<void> {
    console.log("Loading 3D scene...");
    const scene3D = new Scene3D({ components: this.components });
    this.world = await scene3D.createWorld();
    console.log("3D scene loaded");
  }

  private async initializeUI(): Promise<void> {
    console.log("Loading UI components...");
    this.uiComponents = new UIComponents({
      components: this.components,
      world: this.world!,
    });

    // Create viewport settings
    const viewportSettings = await this.uiComponents.createViewportSettings();

    // Create viewport grid
    const viewportGrid = await this.uiComponents.createViewportGrid();

    // Create content grid
    const contentGrid = await this.uiComponents.createContentGrid();

    // Setup app layout
    await this.setupAppLayout(viewportSettings, viewportGrid, contentGrid);

    console.log("UI components loaded");
  }

  private async initializeIFCLoader(): Promise<void> {
    console.log("Loading IFC loader...");
    this.ifcLoader = new IFCLoader({
      components: this.components,
      world: this.world!,
    });

    await this.ifcLoader.initialize();
    console.log("IFC loader ready");
  }

  private async setupAppLayout(
    viewportSettings: HTMLElement,
    viewportGrid: HTMLElement,
    contentGrid: HTMLElement
  ): Promise<void> {
    // Get viewport element
    const viewport = document.querySelector("bim-viewport") as BUI.Viewport;
    if (viewport) {
      viewport.append(viewportSettings);
      viewport.append(viewportGrid);
    }

    // Setup app grid
    const { appIcons } = await import("./globals");

    const setInitialLayout = () => {
      if (window.location.hash) {
        const hash = window.location.hash.slice(1);
        if (hash === "Viewer") {
          (contentGrid as any).layout = "Viewer";
        } else {
          (contentGrid as any).layout = "Viewer";
          window.location.hash = "Viewer";
        }
      } else {
        window.location.hash = "Viewer";
        (contentGrid as any).layout = "Viewer";
      }
    };

    setInitialLayout();

    (contentGrid as any).addEventListener("layoutchange", () => {
      window.location.hash = (contentGrid as any).layout as string;
    });

    const contentGridIcons: Record<string, string> = {
      Viewer: appIcons.MODEL,
    };

    // App Grid Setup
    const app = document.getElementById("app") as BUI.Grid<any, any>;

    app.elements = {
      Topview: {
        template: await this.uiComponents!.createGridSidebar(),
        initialState: {
          grid: contentGrid,
          compact: true,
          layoutIcons: contentGridIcons,
        },
      },
      contentGrid: contentGrid as any,
    };

    app.layouts = {
      App: {
        template: `
          "Topview contentGrid" 1fr
          /auto 1fr
        `,
      },
    };

    app.layout = "App";
  }

  private async loadIFCFile(): Promise<void> {
    if (!this.ifcLoader) {
      throw new Error("IFC Loader not initialized");
    }

    // Use different paths for development vs production
    const isDev = import.meta.env.DEV;
    const ifcPath = isDev
      ? "./src/HEALTHCARE_detached.ifc"
      : "./HEALTHCARE_detached.ifc";

    console.log("Loading IFC file from:", ifcPath);

    // Load IFC file with a delay to ensure everything is ready
    setTimeout(async () => {
      try {
        await this.ifcLoader!.loadIFCFile(ifcPath);
      } catch (error) {
        console.error("Failed to load IFC file:", error);
      }
    }, 2000);
  }
}

// Initialize the application
const app = new BIMApplication();
app.initialize().catch(console.error);
