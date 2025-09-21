import * as BUI from "@thatopen/ui";
import * as OBC from "@thatopen/components";
import * as OBF from "@thatopen/components-front";

export interface UIComponentsProps {
  components: OBC.Components;
  world: OBC.SimpleWorld<
    OBC.SimpleScene,
    OBC.OrthoPerspectiveCamera,
    OBF.PostproductionRenderer
  >;
}

export class UIComponents {
  private components: OBC.Components;
  private world: OBC.SimpleWorld<
    OBC.SimpleScene,
    OBC.OrthoPerspectiveCamera,
    OBF.PostproductionRenderer
  >;

  constructor(props: UIComponentsProps) {
    this.components = props.components;
    this.world = props.world;
  }

  async createViewportSettings(): Promise<HTMLElement> {
    const { viewportSettingsTemplate } = await import("../ui-templates/buttons/viewport-settings");

    const [viewportSettings] = BUI.Component.create(viewportSettingsTemplate, {
      components: this.components,
      world: this.world,
    });

    return viewportSettings;
  }

  async createViewportGrid(): Promise<HTMLElement> {
    const { viewportGridTemplate } = await import("../ui-templates/grids/viewport");

    const [viewportGrid] = BUI.Component.create(viewportGridTemplate, {
      components: this.components,
      world: this.world,
    });

    return viewportGrid;
  }

  async createContentGrid(): Promise<HTMLElement> {
    const { contentGridTemplate } = await import("../ui-templates/grids/content");
    const { CONTENT_GRID_ID } = await import("../globals");

    const viewportCardTemplate = () => BUI.html`
      <div class="dashboard-card" style="padding: 0px;">
        <bim-viewport></bim-viewport>
      </div>
    `;

    const [contentGrid] = BUI.Component.create(contentGridTemplate, {
      components: this.components,
      id: CONTENT_GRID_ID,
      viewportTemplate: viewportCardTemplate,
    });

    return contentGrid;
  }

  async createGridSidebar(): Promise<any> {
    const { gridSidebarTemplate } = await import("../ui-templates/groups/grid-sidebar");

    return gridSidebarTemplate;
  }
}
