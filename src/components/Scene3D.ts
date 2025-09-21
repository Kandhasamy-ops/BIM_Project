import * as THREE from "three";
import * as OBC from "@thatopen/components";
import * as OBF from "@thatopen/components-front";
import * as BUI from "@thatopen/ui";

export interface Scene3DProps {
  components: OBC.Components;
}

export class Scene3D {
  private components: OBC.Components;
  private worlds: OBC.Worlds;
  private world!: OBC.SimpleWorld<
    OBC.SimpleScene,
    OBC.OrthoPerspectiveCamera,
    OBF.PostproductionRenderer
  >;

  constructor(props: Scene3DProps) {
    this.components = props.components;
    this.worlds = this.components.get(OBC.Worlds);
  }

  async createWorld(): Promise<OBC.SimpleWorld<
    OBC.SimpleScene,
    OBC.OrthoPerspectiveCamera,
    OBF.PostproductionRenderer
  >> {
    console.log("Creating 3D world...");

    this.world = this.worlds.create<
      OBC.SimpleScene,
      OBC.OrthoPerspectiveCamera,
      OBF.PostproductionRenderer
    >();

    this.world.name = "Main";
    this.world.scene = new OBC.SimpleScene(this.components);
    this.world.scene.setup();

    // Create blue gradient background
    this.world.scene.three.background = this.createGradientBackground();

    // Create viewport
    const viewport = BUI.Component.create<BUI.Viewport>(() => {
      return BUI.html`<bim-viewport></bim-viewport>`;
    });

    this.world.renderer = new OBF.PostproductionRenderer(this.components, viewport);
    this.world.camera = new OBC.OrthoPerspectiveCamera(this.components);
    this.world.camera.threePersp.near = 0.01;
    this.world.camera.threePersp.updateProjectionMatrix();
    this.world.camera.controls.restThreshold = 0.05;

    // Setup grid
    this.setupGrid();

    // Setup resize handling
    this.setupResizeHandling(viewport);

    this.world.dynamicAnchor = false;
    this.components.init();

    // Setup raycasters
    this.components.get(OBC.Raycasters).get(this.world);

    // Setup postprocessing
    this.setupPostprocessing();

    // Setup fragments
    await this.setupFragments();

    // Setup tools
    this.setupTools(viewport);

    console.log("3D world created successfully");
    return this.world;
  }

  private createGradientBackground(): THREE.Texture {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext("2d");

    if (context) {
      // Create vertical gradient from light blue to dark blue
      const gradient = context.createLinearGradient(0, 0, 0, 256);
      gradient.addColorStop(0, "#87CEEB"); // Sky blue at top
      gradient.addColorStop(0.5, "#4682B4"); // Steel blue in middle
      gradient.addColorStop(1, "#191970"); // Midnight blue at bottom

      context.fillStyle = gradient;
      context.fillRect(0, 0, 256, 256);
    }

    return new THREE.CanvasTexture(canvas);
  }

  private setupGrid(): void {
    const worldGrid = this.components.get(OBC.Grids).create(this.world);
    worldGrid.material.uniforms.uColor.value = new THREE.Color(0x494b50);
    worldGrid.material.uniforms.uSize1.value = 2;
    worldGrid.material.uniforms.uSize2.value = 8;
  }

  private setupResizeHandling(viewport: BUI.Viewport): void {
    const resizeWorld = () => {
      // Ensure viewport has valid dimensions before resizing
      if (viewport.offsetWidth > 0 && viewport.offsetHeight > 0) {
        this.world.renderer?.resize();
        this.world.camera.updateAspect();
      }
    };

    viewport.addEventListener("resize", resizeWorld);

    // Initial resize after a short delay to ensure viewport is properly sized
    setTimeout(() => {
      resizeWorld();
    }, 100);
  }

  private setupPostprocessing(): void {
    const { postproduction } = this.world.renderer!;
    postproduction.enabled = true;
    postproduction.style = OBF.PostproductionAspect.COLOR_SHADOWS;

    const { aoPass, edgesPass } = this.world.renderer!.postproduction;

    edgesPass.color = new THREE.Color(0x494b50);

    const aoParameters = {
      radius: 0.25,
      distanceExponent: 1,
      thickness: 1,
      scale: 1,
      samples: 16,
      distanceFallOff: 1,
      screenSpaceRadius: true,
    };

    const pdParameters = {
      lumaPhi: 10,
      depthPhi: 2,
      normalPhi: 3,
      radius: 4,
      radiusExponent: 1,
      rings: 2,
      samples: 16,
    };

    aoPass.updateGtaoMaterial(aoParameters);
    aoPass.updatePdMaterial(pdParameters);
  }

  private async setupFragments(): Promise<void> {
    const fragments = this.components.get(OBC.FragmentsManager);
    fragments.init("/node_modules/@thatopen/fragments/dist/Worker/worker.mjs");

    fragments.core.models.materials.list.onItemSet.add(({ value: material }) => {
      const isLod = "isLodMaterial" in material && material.isLodMaterial;
      if (isLod) {
        this.world.renderer!.postproduction.basePass.isolatedMaterials.push(material);
      }
    });

    this.world.camera.projection.onChanged.add(() => {
      for (const [_, model] of fragments.list) {
        model.useCamera(this.world.camera.three);
      }
    });

    this.world.camera.controls.addEventListener("rest", () => {
      fragments.core.update(true);
    });

    // Define what happens when a fragments model has been loaded
    fragments.list.onItemSet.add(async ({ value: model }) => {
      model.useCamera(this.world.camera.three);
      model.getClippingPlanesEvent = () => {
        return Array.from(this.world.renderer!.three.clippingPlanes) || [];
      };
      this.world.scene.three.add(model.object);
      await fragments.core.update(true);
    });
  }

  private setupTools(viewport: BUI.Viewport): void {
    // Setup highlighter
    const highlighter = this.components.get(OBF.Highlighter);
    highlighter.setup({
      world: this.world,
      selectMaterialDefinition: {
        color: new THREE.Color("#bcf124"),
        renderedFaces: 1,
        opacity: 1,
        transparent: false,
      },
    });

    // Setup clipper
    const clipper = this.components.get(OBC.Clipper);
    viewport.ondblclick = () => {
      if (clipper.enabled) clipper.create(this.world);
    };

    window.addEventListener("keydown", (event) => {
      if (event.code === "Delete" || event.code === "Backspace") {
        clipper.delete(this.world);
      }
    });

    // Setup length measurement
    const lengthMeasurer = this.components.get(OBF.LengthMeasurement);
    lengthMeasurer.world = this.world;
    lengthMeasurer.color = new THREE.Color("#6528d7");

    lengthMeasurer.list.onItemAdded.add((line) => {
      const center = new THREE.Vector3();
      line.getCenter(center);
      const radius = line.distance() / 3;
      const sphere = new THREE.Sphere(center, radius);
      this.world.camera.controls.fitToSphere(sphere, true);
    });

    viewport.addEventListener("dblclick", () => lengthMeasurer.create());

    window.addEventListener("keydown", (event) => {
      if (event.code === "Delete" || event.code === "Backspace") {
        lengthMeasurer.delete();
      }
    });

    // Setup area measurement
    const areaMeasurer = this.components.get(OBF.AreaMeasurement);
    areaMeasurer.world = this.world;
    areaMeasurer.color = new THREE.Color("#6528d7");

    areaMeasurer.list.onItemAdded.add((area) => {
      if (!area.boundingBox) return;
      const sphere = new THREE.Sphere();
      area.boundingBox.getBoundingSphere(sphere);
      this.world.camera.controls.fitToSphere(sphere, true);
    });

    viewport.addEventListener("dblclick", () => {
      areaMeasurer.create();
    });

    window.addEventListener("keydown", (event) => {
      if (event.code === "Enter" || event.code === "NumpadEnter") {
        areaMeasurer.endCreation();
      }
    });
  }
}
