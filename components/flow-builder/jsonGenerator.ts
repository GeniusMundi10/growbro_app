import { FlowState, FlowScreen, FlowComponent } from './types';

export interface MetaFlowJSON {
    version: string;
    data_api_version?: string;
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
    'NavigationList': ['type', 'name', 'label', 'description', 'list-items'],
    'Image': ['type', 'src', 'width', 'height', 'scale-type', 'aspect-ratio', 'alt-text'],
};

export function generateFlowJSON(state: FlowState): MetaFlowJSON {
    const screens: MetaScreen[] = state.screens.map(screen => {
        // Map components to Meta format
        let children = screen.components.map(comp => mapComponentToMeta(comp));

        // CRITICAL: Footer MUST be the last component in the children array.
        // We sort the children to ensure Footer is always at the end.
        children.sort((a, b) => {
            if (a.type === 'Footer') return 1; // Footer goes to end
            if (b.type === 'Footer') return -1; // Footer goes to end
            return 0; // Keep original order for others
        });

        // FORCE VALIDITY FOR TERMINAL SCREENS
        // If a screen is terminal, its Footer MUST have action 'complete'.
        // If the user accidentally set it to 'navigate' or 'data_exchange', it causes a crash.
        if (screen.terminal) {
            children.forEach(comp => {
                if (comp.type === 'Footer') {
                    comp['on-click-action'] = {
                        name: 'complete',
                        payload: {}
                    };
                }
            });
        }

        // FORCE VALIDITY FOR TERMINAL SCREENS
        if (screen.terminal) {
            children.forEach(comp => {
                if (comp.type === 'Footer') {
                    // Terminal screens MUST end with 'complete' action.
                    // 'navigate' or 'data_exchange' is invalid on a terminal screen.
                    comp['on-click-action'] = {
                        name: 'complete',
                        payload: {}
                    };
                }
            });
        }

        const screenData: MetaScreen = {
            id: screen.id,
            title: screen.title,
            terminal: screen.terminal,
            data: {},
            layout: {
                type: screen.layout,
                children: children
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

    // GENERALIZED ROUTING ALGORITHM
    // Meta requires a Directed Acyclic Graph (DAG).
    // To generate this dynamically without hardcoding, we calculate the "Logical Depth" of each screen.
    // 1. Identify Start Screen (screens[0]).
    // 2. Perform BFS to assign a depth to each screen based on EXPLICIT navigation.
    // 3. For Data Exchange (dynamic) nodes, only allow routing to screens with Depth > CurrentDepth.
    // This guarantees no backward edges (cycles) while allowing flexible flow structure.

    const screenDepths: Record<string, number> = {};
    const startScreen = state.screens[0];

    if (startScreen) {
        // BFS to calculate depths
        const queue: { id: string, depth: number }[] = [{ id: startScreen.id, depth: 0 }];
        const visited = new Set<string>();

        while (queue.length > 0) {
            const { id, depth } = queue.shift()!;
            if (visited.has(id)) continue;
            visited.add(id);
            screenDepths[id] = depth;

            const screen = state.screens.find(s => s.id === id);
            if (screen) {
                screen.components.forEach(comp => {
                    // Check explicit navigation
                    const action = comp.props['on-click-action'];
                    if (action && action.name === 'navigate' && action.next?.name) {
                        queue.push({ id: action.next.name, depth: depth + 1 });
                    }
                    // Check list items
                    if (comp.type === 'NavigationList' && comp.props['list-items']) {
                        comp.props['list-items'].forEach((item: any) => {
                            const itemAction = item['on-click-action'];
                            if (itemAction && itemAction.name === 'navigate' && itemAction.next?.name) {
                                queue.push({ id: itemAction.next.name, depth: depth + 1 });
                            }
                        });
                    }
                });
            }
        }
    }

    // Assign a default depth (Infinity) to unreachable screens so they can be routed TO, but not FROM (unless they start a new chain)
    // Actually, better to assign them a depth based on their list index as a fallback to ensure they are "after" the start.
    state.screens.forEach((s, index) => {
        if (screenDepths[s.id] === undefined) {
            // If unreachable via explicit links, assume it's a "deep" screen (e.g. only reachable via logic)
            // We add the index to ensure uniqueness and order among disconnected screens
            screenDepths[s.id] = 100 + index;
        }
    });

    if (state.screens.length > 1) {
        state.screens.forEach(screen => {
            const destinations: string[] = [];
            let hasDataExchange = false;

            screen.components.forEach(comp => {
                // Standard component navigation
                const action = comp.props['on-click-action'];
                if (action) {
                    if (action.name === 'navigate' && action.next && action.next.name) {
                        destinations.push(action.next.name);
                    } else if (action.name === 'data_exchange') {
                        hasDataExchange = true;
                    }
                }

                // NavigationList item navigation
                if (comp.type === 'NavigationList' && comp.props['list-items']) {
                    comp.props['list-items'].forEach((item: any) => {
                        const itemAction = item['on-click-action'];
                        if (itemAction) {
                            if (itemAction.name === 'navigate' && itemAction.next && itemAction.next.name) {
                                destinations.push(itemAction.next.name);
                            } else if (itemAction.name === 'data_exchange') {
                                hasDataExchange = true;
                            }
                        }
                    });
                }

                // RadioButtonsGroup selection action
                if (comp.type === 'RadioButtonsGroup' && comp.props['on-select-action']) {
                    if (comp.props['on-select-action'].name === 'data_exchange') {
                        hasDataExchange = true;
                    }
                }
            });

            // Dynamic Routing Logic:
            // If Data Exchange is present, allow routing to any screen that is "Deeper" in the flow.
            // This is the generalized solution for DAG enforcement.
            if (hasDataExchange) {
                const currentDepth = screenDepths[screen.id];
                state.screens.forEach(s => {
                    const targetDepth = screenDepths[s.id];
                    // Only allow routing to deeper screens
                    // Also exclude self
                    if (targetDepth > currentDepth && s.id !== screen.id) {
                        destinations.push(s.id);
                    }
                });
            }

            // Deduplicate destinations
            const uniqueDestinations = Array.from(new Set(destinations));

            if (uniqueDestinations.length > 0) {
                routing_model[screen.id] = uniqueDestinations;
            }
        });
    }

    const json: MetaFlowJSON = {
        version: "6.3", // Stable version supporting RichText and Footers
        data_api_version: "3.0", // Required for Endpoint interaction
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
            const value = props[propKey];

            // Filter out null or undefined values
            if (value === null || value === undefined) return;

            // Special handling for boolean props that might be strings in some states
            if (propKey === 'visible' || propKey === 'required' || propKey === 'enabled') {
                metaComp[propKey] = value === true || value === 'true';
            } else {
                metaComp[propKey] = value;
            }
        }
    });

    // EXPLICIT DEFAULTS: Ensure visible and enabled are set if allowed
    if (allowedProps.includes('visible') && metaComp.visible === undefined) {
        metaComp.visible = true;
    }
    if (allowedProps.includes('enabled') && metaComp.enabled === undefined) {
        metaComp.enabled = true;
    }

    // CRITICAL: Ensure leaf components DO NOT have children.
    // The 'children' property is only for layout components.
    // If it exists on a leaf component, it causes Invariant Violation #73970.
    if (metaComp.children) {
        delete metaComp.children;
    }

    // Special handling for selection components: map options to data-source
    if ((type === 'CheckboxGroup' || type === 'RadioButtonsGroup' || type === 'Dropdown') && props.options) {
        metaComp['data-source'] = props.options;
        delete metaComp.options; // Remove options if it was copied
    }

    // Ensure Footer has on-click-action
    if (type === 'Footer') {
        // Check if this footer belongs to a terminal screen
        // We need to pass the screen context to mapComponentToMeta, or handle it in the main loop.
        // Since we can't easily pass context here without changing signature, 
        // we will handle the "Terminal Force Complete" logic in the main generateFlowJSON loop 
        // AFTER mapping, or we can just ensure it has a default here.

        if (!metaComp['on-click-action']) {
            metaComp['on-click-action'] = {
                name: 'complete',
                payload: {}
            };
        } else {
            // If it exists, ensure payload is present for 'complete' action
            if (metaComp['on-click-action'].name === 'complete' && !metaComp['on-click-action'].payload) {
                metaComp['on-click-action'].payload = {};
            }
        }
    }

    // Ensure Text components have content (empty text can cause crashes)
    if ((type === 'TextHeading' || type === 'TextSubheading' || type === 'TextBody' || type === 'TextCaption') && !metaComp.text) {
        metaComp.text = ' '; // Default to a space if empty to prevent invariant violation
    }

    // Special handling for NavigationList
    if (type === 'NavigationList') {
        // Ensure name exists (required by Meta)
        if (!metaComp.name) {
            metaComp.name = `nav_list_${Math.random().toString(36).substr(2, 9)}`;
        }

        // Clean up list items
        if (metaComp['list-items'] && Array.isArray(metaComp['list-items'])) {
            metaComp['list-items'] = metaComp['list-items'].map((item: any) => {
                const newItem = { ...item };
                // Remove empty description
                if (newItem['main-content'] && (newItem['main-content'].description === '' || newItem['main-content'].description === undefined)) {
                    const { description, ...restMainContent } = newItem['main-content'];
                    newItem['main-content'] = restMainContent;
                }
                return newItem;
            });
        }
    }

    return metaComp;
}
