import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import { FlowState, FlowScreen, FlowComponent, ComponentType, LogicRule } from './types';

const INITIAL_SCREEN: FlowScreen = {
    id: 'WELCOME',
    title: 'Welcome',
    terminal: true,
    success: true,
    layout: 'SingleColumnLayout',
    components: [
        {
            id: uuidv4(),
            type: 'TextHeading',
            props: { text: 'Welcome to our Flow' }
        },
        {
            id: uuidv4(),
            type: 'TextBody',
            props: { text: 'Please complete the form below.' }
        },
        {
            id: uuidv4(),
            type: 'Footer',
            props: { label: 'Start', 'on-click-action': { name: 'data_exchange', payload: {} } }
        }
    ],
    x: 100,
    y: 100
};

export const useFlowStore = create<FlowState>((set) => ({
    screens: [INITIAL_SCREEN],
    currentScreenId: 'WELCOME',
    selectedComponentId: null,
    flowName: 'New Flow',
    categories: ['SIGN_UP'],

    setFlowName: (name) => set({ flowName: name }),

    addScreen: () => set((state) => {
        const screenCount = state.screens.length;
        const screenNames = ['WELCOME', 'SCREEN_ONE', 'SCREEN_TWO', 'SCREEN_THREE', 'SCREEN_FOUR', 'SCREEN_FIVE', 'SCREEN_SIX', 'SCREEN_SEVEN', 'SCREEN_EIGHT', 'SCREEN_NINE', 'SCREEN_TEN'];
        const newId = screenNames[screenCount] || `SCREEN_${screenCount}`;
        const newScreen: FlowScreen = {
            id: newId,
            title: `Screen ${state.screens.length + 1}`,
            terminal: false,
            success: false,
            layout: 'SingleColumnLayout',
            components: [],
            x: 100 + (state.screens.length * 50),
            y: 100 + (state.screens.length * 50)
        };
        return {
            screens: [...state.screens, newScreen],
            currentScreenId: newId,
            selectedComponentId: null
        };
    }),

    deleteScreen: (id) => set((state) => {
        if (state.screens.length <= 1) return state; // Can't delete last screen
        const newScreens = state.screens.filter(s => s.id !== id);
        return {
            screens: newScreens,
            currentScreenId: state.currentScreenId === id ? newScreens[0].id : state.currentScreenId,
            selectedComponentId: null
        };
    }),

    selectScreen: (id) => set({ currentScreenId: id, selectedComponentId: null }),

    selectComponent: (screenId, componentId) => set((state) => ({
        selectedComponentId: componentId,
        currentScreenId: screenId || state.currentScreenId
    })),

    updateScreen: (id, updates) => set((state) => ({
        screens: state.screens.map(s => s.id === id ? { ...s, ...updates } : s)
    })),

    renameScreen: (oldId, newId) => set((state) => {
        if (oldId === newId) return state;

        // 1. Update the screen itself
        const newScreens = state.screens.map(s => {
            if (s.id === oldId) {
                return { ...s, id: newId };
            }

            // 2. Update all components in other screens that point to this screen
            const newComponents = s.components.map(c => {
                const newProps = { ...c.props };
                let changed = false;

                // Check standard on-click-action
                if (newProps['on-click-action']?.next?.name === oldId) {
                    newProps['on-click-action'] = {
                        ...newProps['on-click-action'],
                        next: { ...newProps['on-click-action'].next, name: newId }
                    };
                    changed = true;
                }

                // Check NavigationList items
                if (c.type === 'NavigationList' && newProps['list-items']) {
                    const newItems = newProps['list-items'].map((item: any) => {
                        if (item['on-click-action']?.next?.name === oldId) {
                            changed = true;
                            return {
                                ...item,
                                'on-click-action': {
                                    ...item['on-click-action'],
                                    next: { ...item['on-click-action'].next, name: newId }
                                }
                            };
                        }
                        return item;
                    });
                    if (changed) newProps['list-items'] = newItems;
                }

                return changed ? { ...c, props: newProps } : c;
            });

            return { ...s, components: newComponents };
        });

        // 3. Update Logic Rules
        const newRules = state.logicRules.map(r => {
            let newRule = { ...r };
            if (r.screen === oldId) newRule.screen = newId;
            if (r.next_screen === oldId) newRule.next_screen = newId;
            return newRule;
        });

        return {
            screens: newScreens,
            logicRules: newRules,
            currentScreenId: state.currentScreenId === oldId ? newId : state.currentScreenId
        };
    }),

    updateScreenPosition: (id, x, y) => set((state) => ({
        screens: state.screens.map(s => s.id === id ? { ...s, x, y } : s)
    })),

    addComponent: (screenId, type) => set((state) => {
        const newComponent: FlowComponent = {
            id: uuidv4(),
            type,
            props: getDefaultProps(type)
        };
        return {
            screens: state.screens.map(s => {
                if (s.id === screenId) {
                    return { ...s, components: [...s.components, newComponent] };
                }
                return s;
            })
        };
    }),

    deleteComponent: (screenId, componentId) => set((state) => ({
        screens: state.screens.map(s => {
            if (s.id === screenId) {
                return { ...s, components: s.components.filter(c => c.id !== componentId) };
            }
            return s;
        })
    })),

    updateComponent: (screenId, componentId, props) => set((state) => ({
        screens: state.screens.map(s => {
            if (s.id === screenId) {
                return {
                    ...s,
                    components: s.components.map(c =>
                        c.id === componentId ? { ...c, props: { ...c.props, ...props } } : c
                    )
                };
            }
            return s;
        })
    })),

    moveComponent: (screenId, componentId, direction) => set((state) => ({
        screens: state.screens.map(s => {
            if (s.id === screenId) {
                const index = s.components.findIndex(c => c.id === componentId);
                if (index === -1) return s;
                if (direction === 'up' && index === 0) return s;
                if (direction === 'down' && index === s.components.length - 1) return s;

                const newComponents = [...s.components];
                const swapIndex = direction === 'up' ? index - 1 : index + 1;
                [newComponents[index], newComponents[swapIndex]] = [newComponents[swapIndex], newComponents[index]];

                return { ...s, components: newComponents };
            }
            return s;
        })
    })),

    loadState: (newState) => set((state) => ({ ...state, ...newState })),

    reset: () => set({
        screens: [INITIAL_SCREEN],
        currentScreenId: 'WELCOME',
        selectedComponentId: null,
        flowName: 'New Flow',
        categories: ['SIGN_UP'],
        logicRules: []
    }),

    // Logic Rules Actions
    logicRules: [],
    addRule: (rule) => set((state) => ({
        logicRules: [...state.logicRules, { ...rule, id: uuidv4() }]
    })),
    updateRule: (id, updates) => set((state) => ({
        logicRules: state.logicRules.map(r => r.id === id ? { ...r, ...updates } : r)
    })),
    deleteRule: (id) => set((state) => ({
        logicRules: state.logicRules.filter(r => r.id !== id)
    }))
}));

function getDefaultProps(type: ComponentType): Record<string, any> {
    const uniqueId = Date.now().toString().slice(-6);
    switch (type) {
        case 'TextHeading': return { text: 'Heading' };
        case 'TextBody': return { text: 'Body text' };
        case 'TextCaption': return { text: 'Caption text' };
        case 'TextInput': return { label: 'Label', name: `field_${uniqueId}`, required: true, 'input-type': 'text' };
        case 'TextArea': return { label: 'Label', name: `field_${uniqueId}`, required: true };
        case 'CheckboxGroup': return { label: 'Select options', name: `field_${uniqueId}`, required: true, 'min-selected-items': 1, 'max-selected-items': 2, options: [{ id: 'opt1', title: 'Option 1' }] };
        case 'RadioButtonsGroup': return { label: 'Select one', name: `field_${uniqueId}`, required: true, options: [{ id: 'opt1', title: 'Option 1' }] };
        case 'Dropdown': return { label: 'Select one', name: `field_${uniqueId}`, required: true, options: [{ id: 'opt1', title: 'Option 1' }] };
        case 'EmbeddedLink': return { text: 'Click here', 'on-click-action': { name: 'navigate', next: { type: 'screen', name: 'WELCOME' }, payload: {} } };
        case 'NavigationList': return {
            label: 'Menu',
            'list-items': [
                {
                    id: `item_${uniqueId}_1`,
                    'main-content': { title: 'Item 1', description: 'Description' },
                    'on-click-action': { name: 'navigate', next: { type: 'screen', name: 'WELCOME' }, payload: {} }
                },
                {
                    id: `item_${uniqueId}_2`,
                    'main-content': { title: 'Item 2', description: 'Description' },
                    'on-click-action': { name: 'navigate', next: { type: 'screen', name: 'WELCOME' }, payload: {} }
                }
            ]
        };
        case 'Footer': return { label: 'Continue', 'on-click-action': { name: 'complete', payload: {} } };
        case 'OptIn': return { label: 'I agree to terms', name: `opt_in_${uniqueId}`, required: true };
        case 'Image': return {
            src: 'https://placehold.co/600x400',
            height: 200,
            'scale-type': 'cover'
        };
        default: return {};
    }
}
