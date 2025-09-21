import * as THREE from "three";
import * as OBC from "@thatopen/components";
import * as OBF from "@thatopen/components-front";

export interface IFCLoaderProps {
  world: OBC.SimpleWorld<
    OBC.SimpleScene,
    OBC.OrthoPerspectiveCamera,
    OBF.PostproductionRenderer
  >;
  components: OBC.Components;
}

export class IFCLoader {
  private ifcLoader: OBC.IfcLoader;
  private components: OBC.Components;
  private world: OBC.SimpleWorld<
    OBC.SimpleScene,
    OBC.OrthoPerspectiveCamera,
    OBF.PostproductionRenderer
  >;

  constructor(props: IFCLoaderProps) {
    this.components = props.components;
    this.world = props.world;
    this.ifcLoader = this.components.get(OBC.IfcLoader);
  }

  async initialize(): Promise<void> {
    console.log("Initializing IFC Loader...");
    await this.ifcLoader.setup({
      autoSetWasm: false,
      wasm: {
        absolute: true,
        path: "https://unpkg.com/web-ifc@0.0.70/",
      },
    });
    console.log("IFC Loader initialized successfully");
  }

  async loadIFCFile(ifcPath: string): Promise<any | null> {
    try {
      console.log("Loading IFC file:", ifcPath);

      // Show loading indicator
      const loadingElement = this.createLoadingIndicator();
      document.body.appendChild(loadingElement);

      const progressBar = document.getElementById("progress-bar");
      const progressText = document.getElementById("progress-text");

      const updateProgress = (percent: number) => {
        if (progressBar) progressBar.style.width = `${percent}%`;
        if (progressText) progressText.textContent = `${Math.round(percent)}%`;
      };

      updateProgress(10);

      // Fetch the IFC file with progress tracking
      const response = await fetch(ifcPath);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const contentLength = response.headers.get("content-length");
      const total = contentLength ? parseInt(contentLength, 10) : 0;
      let loaded = 0;

      const reader = response.body?.getReader();
      const chunks: Uint8Array[] = [];

      if (reader) {
        // eslint-disable-next-line no-constant-condition
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          chunks.push(value);
          loaded += value.length;

          if (total > 0) {
            updateProgress(10 + (loaded / total) * 40); // 10-50% for download
          }
        }
      }

      updateProgress(50);

      // Combine chunks
      const buffer = new Uint8Array(loaded);
      let position = 0;
      for (const chunk of chunks) {
        buffer.set(chunk, position);
        position += chunk.length;
      }

      updateProgress(60);

      // Load with optimizations and better error handling
      console.log("Starting IFC model loading...");
      console.log("Buffer size:", buffer.length, "bytes");

      let model;
      try {
        model = await this.ifcLoader.load(buffer, true, "HEALTHCARE_detached");
        console.log("IFC model loaded successfully:", model);
        updateProgress(90);
      } catch (loadError) {
        console.error("Error during IFC loading:", loadError);
        const errorMessage =
          loadError instanceof Error ? loadError.message : String(loadError);
        throw new Error(`IFC loading failed: ${errorMessage}`);
      }

      if (model) {
        console.log("IFC file loaded successfully!");

        // Wait for model to be fully processed
        await new Promise((resolve) => {
          setTimeout(resolve, 100);
        });

        updateProgress(100);

        // Focus camera on the loaded model
        const boundingBox = new THREE.Box3();
        model.object.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            boundingBox.expandByObject(child);
          }
        });

        if (!boundingBox.isEmpty()) {
          const sphere = new THREE.Sphere();
          boundingBox.getBoundingSphere(sphere);
          this.world.camera.controls.fitToSphere(sphere, true);
        }

        // Remove loading indicator after a short delay
        setTimeout(() => {
          if (loadingElement.parentNode) {
            loadingElement.parentNode.removeChild(loadingElement);
          }
        }, 1000);

        return model;
      }

      return null;
    } catch (error) {
      console.error("Error loading IFC file:", error);

      // Show error message
      const errorElement = this.createErrorElement(error);
      document.body.appendChild(errorElement);

      setTimeout(() => {
        if (errorElement.parentNode) {
          errorElement.parentNode.removeChild(errorElement);
        }
      }, 5000);

      throw error;
    }
  }

  private createLoadingIndicator(): HTMLElement {
    const loadingElement = document.createElement("div");
    loadingElement.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(0,0,0,0.8);
      color: white;
      padding: 20px;
      border-radius: 8px;
      z-index: 10000;
      font-family: Arial, sans-serif;
    `;
    loadingElement.innerHTML = `
      <div style="text-align: center;">
        <div style="margin-bottom: 10px;">Loading IFC Model...</div>
        <div style="width: 200px; height: 4px; background: #333; border-radius: 2px; overflow: hidden;">
          <div id="progress-bar" style="width: 0%; height: 100%; background: #4CAF50; transition: width 0.3s;"></div>
        </div>
        <div id="progress-text" style="margin-top: 10px; font-size: 12px;">0%</div>
      </div>
    `;
    return loadingElement;
  }

  private createErrorElement(error: unknown): HTMLElement {
    const errorElement = document.createElement("div");
    errorElement.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(220,53,69,0.9);
      color: white;
      padding: 20px;
      border-radius: 8px;
      z-index: 10000;
      font-family: Arial, sans-serif;
    `;
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    errorElement.innerHTML = `
      <div style="text-align: center;">
        <div>Error loading IFC file</div>
        <div style="font-size: 12px; margin-top: 10px;">${errorMessage}</div>
      </div>
    `;
    return errorElement;
  }
}
