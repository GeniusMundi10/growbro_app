export type ComponentType =
    | 'TextHeading'
    | 'TextBody'
    | 'TextCaption'
    | 'TextInput'
    | 'TextArea'
    | 'CheckboxGroup'
    | 'RadioButtonsGroup'
    | 'Dropdown'
    | 'EmbeddedLink'
    | 'NavigationList'
    | 'Footer'
    | 'OptIn'
    | 'Image';

export interface FlowComponent {
    id: string;
    type: ComponentType;
    props: Record<string, any>;
}

export interface FlowScreen {
    id: string;
    title: string;
    components: FlowComponent[];
    terminal: boolean;
    success: boolean;
    layout: 'SingleColumnLayout'; // Only one supported for now
    x?: number;
    y?: number;
}

export interface FlowState {
    screens: FlowScreen[];
    currentScreenId: string;
    selectedComponentId: string | null;
    flowName: string;
    categories: string[];

    // Actions
    setFlowName: (name: string) => void;
    addScreen: () => void;
    deleteScreen: (id: string) => void;
    selectScreen: (id: string) => void;
    selectComponent: (screenId: string | null, componentId: string | null) => void;
    updateScreen: (id: string, updates: Partial<FlowScreen>) => void;
    updateScreenPosition: (id: string, x: number, y: number) => void;

    addComponent: (screenId: string, type: ComponentType) => void;
    deleteComponent: (screenId: string, componentId: string) => void;
    updateComponent: (screenId: string, componentId: string, props: Record<string, any>) => void;
    moveComponent: (screenId: string, componentId: string, direction: 'up' | 'down') => void;

    loadState: (state: Partial<FlowState>) => void;
    reset: () => void;
}
