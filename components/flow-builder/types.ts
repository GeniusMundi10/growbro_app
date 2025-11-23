export type ComponentType =
    | 'TextHeading'
    | 'TextSubheading'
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

export interface LogicRule {
    id: string;
    screen: string;
    condition: string;
    action: 'navigate' | 'complete' | 'error';
    next_screen?: string;
    data?: Record<string, any>;
    error_message?: string;
}

export interface FlowState {
    screens: FlowScreen[];
    currentScreenId: string;
    selectedComponentId: string | null;
    flowName: string;
    categories: string[];
    logicRules: LogicRule[];

    // Actions
    setFlowName: (name: string) => void;
    addScreen: () => void;
    deleteScreen: (id: string) => void;
    selectScreen: (id: string) => void;
    selectComponent: (screenId: string | null, componentId: string | null) => void;
    updateScreen: (id: string, updates: Partial<FlowScreen>) => void;
    renameScreen: (oldId: string, newId: string) => void;
    updateScreenPosition: (id: string, x: number, y: number) => void;

    addComponent: (screenId: string, type: ComponentType) => void;
    deleteComponent: (screenId: string, componentId: string) => void;
    updateComponent: (screenId: string, componentId: string, props: Record<string, any>) => void;
    moveComponent: (screenId: string, componentId: string, direction: 'up' | 'down') => void;

    // Logic Actions
    addRule: (rule: Omit<LogicRule, 'id'>) => void;
    updateRule: (id: string, updates: Partial<LogicRule>) => void;
    deleteRule: (id: string) => void;

    loadState: (state: Partial<FlowState>) => void;
    reset: () => void;
}
