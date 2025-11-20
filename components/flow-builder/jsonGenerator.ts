import { FlowState, FlowScreen, FlowComponent } from './types';

export interface MetaFlowJSON {
    version: string;
    screens: MetaScreen[];
    routing_model?: Record<string, string[]>;
}

interface MetaScreen {
    id: string;
    title: string;
    terminal: boolean;
    success: boolean;
    data: Record<string, any>;
    layout: {
        type: string;
        children: MetaComponent[];
    };
}

interface MetaComponent {
    type: string;
    name?: string;
    label?: string;
    required?: boolean;
    text?: string;
    'input-type'?: string;
    options?: any[];
    'on-click-action'?: any;
    children?: MetaComponent[];
    [key: string]: any;
}

export function generateFlowJSON(state: FlowState): MetaFlowJSON {
    const screens: MetaScreen[] = state.screens.map(screen => ({
        id: screen.id,
        title: screen.title,
        terminal: screen.terminal,
        success: screen.success,
        data: {},
        layout: {
            type: screen.layout,
            children: screen.components.map(comp => mapComponentToMeta(comp))
        }
    }));

    // Auto-generate routing model if multiple screens exist
    // This is a simplified routing model where each screen leads to the next one sequentially
    // In a real app, we'd let users define this
    const routing_model: Record<string, string[]> = {};

    if (screens.length > 1) {
        for (let i = 0; i < screens.length - 1; i++) {
            routing_model[screens[i].id] = [screens[i + 1].id];
        }
    }

    const json: MetaFlowJSON = {
        version: "5.0",
        screens: screens
    };

    if (Object.keys(routing_model).length > 0) {
        json.routing_model = routing_model;
    }

    return json;
}

function mapComponentToMeta(component: FlowComponent): MetaComponent {
    const { type, props } = component;

    // Base component structure
    const metaComp: MetaComponent = {
        type: type,
        ...props
    };

    // Specific adjustments for certain types
    if (type === 'Footer') {
        // Ensure on-click-action is present
        if (!metaComp['on-click-action']) {
            metaComp['on-click-action'] = {
                name: 'data_exchange',
                payload: {}
            };
        }
    }

    return metaComp;
}
