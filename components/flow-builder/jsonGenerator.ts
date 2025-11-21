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
    success?: boolean;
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
    const screens: MetaScreen[] = state.screens.map(screen => {
        const screenData: MetaScreen = {
            id: screen.id,
            title: screen.title,
            terminal: screen.terminal,
            data: {},
            layout: {
                type: screen.layout,
                children: screen.components.map(comp => mapComponentToMeta(comp))
            }
        };

        // Only include success property on terminal screens
        if (screen.terminal) {
            screenData.success = screen.success;
        }

        return screenData;
    });

    // Auto-generate routing model if multiple screens exist
    // This is a simplified routing model where each screen leads to the next one sequentially
    // In a real app, we'd let users define this
    const routing_model: Record<string, string[]> = {};

    if (state.screens.length > 1) {
        state.screens.forEach(screen => {
            const destinations: string[] = [];
            screen.components.forEach(comp => {
                const action = comp.props['on-click-action'];
                if (action && action.name === 'navigate' && action.next && action.next.name) {
                    destinations.push(action.next.name);
                }
            });
            if (destinations.length > 0) {
                routing_model[screen.id] = destinations;
            }
        });
    }

    const json: MetaFlowJSON = {
        version: "7.2",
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

    // Map options to data-source for selection components
    if ((type === 'CheckboxGroup' || type === 'RadioButtonsGroup' || type === 'Dropdown') && props.options) {
        metaComp['data-source'] = props.options;
        delete metaComp.options; // Remove options from final JSON as it's not standard
    }

    return metaComp;
}
