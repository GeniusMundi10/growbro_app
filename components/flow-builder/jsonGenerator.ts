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

// Define allowed properties for each component type based on Meta docs
const COMPONENT_ALLOWED_PROPS: Record<string, string[]> = {
    'TextHeading': ['type', 'text', 'visible'],
    'TextSubheading': ['type', 'text', 'visible'],
    'TextBody': ['type', 'text', 'visible'],
    'TextCaption': ['type', 'text', 'visible'],
    'TextInput': ['type', 'label', 'label-variant', 'input-type', 'pattern', 'required', 'min-chars', 'max-chars', 'helper-text', 'name', 'visible', 'init-value', 'error-message', 'enabled'],
    'TextArea': ['type', 'label', 'label-variant', 'required', 'max-length', 'name', 'helper-text', 'enabled', 'visible', 'init-value', 'error-message'],
    'CheckboxGroup': ['type', 'label', 'name', 'data-source', 'required', 'min-selected-items', 'max-selected-items', 'visible', 'enabled', 'init-value', 'error-message'],
    'RadioButtonsGroup': ['type', 'label', 'name', 'data-source', 'required', 'visible', 'enabled', 'init-value', 'error-message', 'on-select-action'],
    'Dropdown': ['type', 'label', 'name', 'data-source', 'required', 'enabled', 'visible', 'init-value', 'error-message'],
    'Footer': ['type', 'label', 'left-caption', 'center-caption', 'right-caption', 'enabled', 'on-click-action'],
    'OptIn': ['type', 'label', 'name', 'required', 'visible', 'enabled', 'init-value', 'error-message'],
    'EmbeddedLink': ['type', 'text', 'on-click-action', 'visible'],
    'NavigationList': ['type', 'label', 'description', 'list-items'],
    'Image': ['type', 'src', 'width', 'height', 'scale-type', 'aspect-ratio', 'alt-text'],
};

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

    // Get allowed properties for this component type
    const allowedProps = COMPONENT_ALLOWED_PROPS[type] || [];

    // Start with just the type
    const metaComp: MetaComponent = {
        type: type
    };

    // Only copy allowed properties
    allowedProps.forEach(propKey => {
        if (propKey === 'type') return; // Already set

        if (props.hasOwnProperty(propKey)) {
            metaComp[propKey] = props[propKey];
        }
    });

    // Special handling for selection components: map options to data-source
    if ((type === 'CheckboxGroup' || type === 'RadioButtonsGroup' || type === 'Dropdown') && props.options) {
        metaComp['data-source'] = props.options;
        delete metaComp.options; // Remove options if it was copied
    }

    // Ensure Footer has on-click-action
    if (type === 'Footer' && !metaComp['on-click-action']) {
        metaComp['on-click-action'] = {
            name: 'complete',
            payload: {}
        };
    }

    return metaComp;
}
