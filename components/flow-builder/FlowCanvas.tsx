import React, { useCallback, useEffect, useMemo } from 'react';
import ReactFlow, {
    Background,
    Controls,
    MiniMap,
    useNodesState,
    useEdgesState,
    addEdge,
    Connection,
    Edge,
    Node,
    NodeChange,
    applyNodeChanges
} from 'reactflow';
import 'reactflow/dist/style.css';
import { useFlowStore } from './useFlowStore';
import ScreenNode from './ScreenNode';

const nodeTypes = {
    screen: ScreenNode,
};

export const FlowCanvas: React.FC = () => {
    const { screens, updateScreenPosition, selectScreen, selectComponent } = useFlowStore();

    // Transform store screens to React Flow nodes
    const initialNodes = useMemo(() => screens.map(screen => ({
        id: screen.id,
        type: 'screen',
        position: { x: screen.x || 0, y: screen.y || 0 },
        data: screen,
    })), []); // Only initial, we sync manually

    const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
    const [edges, setEdges, onEdgesChange] = useEdgesState([]);

    // Sync nodes when screens change in store
    useEffect(() => {
        setNodes(prevNodes => {
            const newNodes = screens.map(screen => {
                const existingNode = prevNodes.find(n => n.id === screen.id);
                return {
                    id: screen.id,
                    type: 'screen',
                    // Keep current position if dragging, otherwise use store position
                    position: existingNode ? existingNode.position : { x: screen.x || 0, y: screen.y || 0 },
                    data: screen,
                };
            });
            return newNodes;
        });
    }, [screens, setNodes]);

    // Generate edges from component actions
    useEffect(() => {
        const newEdges: Edge[] = [];
        screens.forEach(screen => {
            screen.components.forEach(comp => {
                // Check if component has navigation action (Standard components)
                const action = comp.props['on-click-action'];
                if (action && action.name === 'navigate' && action.next && action.next.name) {
                    newEdges.push({
                        id: `e-${screen.id}-${comp.id}-${action.next.name}`,
                        source: screen.id,
                        sourceHandle: comp.id,
                        target: action.next.name,
                        animated: true,
                        style: { stroke: '#22c55e' }
                    });
                }

                // Check for NavigationList items
                if (comp.type === 'NavigationList' && comp.props['list-items']) {
                    comp.props['list-items'].forEach((item: any, idx: number) => {
                        const itemAction = item['on-click-action'];
                        if (itemAction && itemAction.name === 'navigate' && itemAction.next && itemAction.next.name) {
                            newEdges.push({
                                id: `e-${screen.id}-${comp.id}-item-${idx}-${itemAction.next.name}`,
                                source: screen.id,
                                sourceHandle: `${comp.id}-item-${idx}`,
                                target: itemAction.next.name,
                                animated: true,
                                style: { stroke: '#3b82f6' } // Different color for list items
                            });
                        }
                    });
                }
            });
        });
        setEdges(newEdges);
    }, [screens, setEdges]);

    const onConnect = useCallback((params: Connection) => {
        // When connecting, we should update the component's action to navigate to the target screen
        // params.source = screenId
        // params.sourceHandle = componentId
        // params.target = targetScreenId

        if (!params.source || !params.sourceHandle || !params.target) return;

        const { updateComponent } = useFlowStore.getState();

        updateComponent(params.source, params.sourceHandle, {
            'on-click-action': {
                name: 'navigate',
                next: {
                    type: 'screen',
                    name: params.target
                },
                payload: {}
            }
        });

    }, []);

    const handleNodesChange = useCallback(
        (changes: NodeChange[]) => {
            onNodesChange(changes);

            // Update store on drag end
            changes.forEach(change => {
                if (change.type === 'position' && change.position && !change.dragging) {
                    // Drag ended (roughly) - strictly we should check event but this is a simple sync
                    // Actually, 'dragging' is true while dragging. When it's undefined or false, it might be done.
                    // Better approach: React Flow updates internal state. We should sync back to store occasionally or on specific events.
                    // But for now, let's just update store if we have a position.
                    updateScreenPosition(change.id, change.position.x, change.position.y);
                }
            });
        },
        [onNodesChange, updateScreenPosition]
    );

    // We need a better way to sync position back to store only when drag ends to avoid too many updates
    const onNodeDragStop = useCallback((event: React.MouseEvent, node: Node) => {
        updateScreenPosition(node.id, node.position.x, node.position.y);
    }, [updateScreenPosition]);

    const onPaneClick = useCallback(() => {
        selectScreen(''); // Deselect
        selectComponent(null, null);
    }, [selectScreen, selectComponent]);

    return (
        <div className="flex-1 h-full bg-slate-50">
            <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={handleNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeDragStop={onNodeDragStop}
                onPaneClick={onPaneClick}
                nodeTypes={nodeTypes}
                fitView
                attributionPosition="bottom-right"
            >
                <Background color="#e2e8f0" gap={16} />
                <Controls />
                <MiniMap />
            </ReactFlow>
        </div>
    );
};
