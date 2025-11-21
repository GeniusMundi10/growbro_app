import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    Type,
    AlignLeft,
    CheckSquare,
    Circle,
    ChevronDown,
    MousePointerClick,
    FileText,
    Heading,
    Text,
    Image as ImageIcon
} from 'lucide-react';
import { ComponentType } from './types';
import { useFlowStore } from './useFlowStore';

interface ToolboxItemProps {
    type: ComponentType;
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
}

const ToolboxItem: React.FC<ToolboxItemProps> = ({ type, label, icon, onClick }) => (
    <Button
        variant="outline"
        className="w-full justify-start gap-2 h-auto py-3"
        onClick={onClick}
    >
        {icon}
        <span className="text-sm">{label}</span>
    </Button>
);

export const ComponentToolbox: React.FC = () => {
    const { currentScreenId, addComponent } = useFlowStore();

    const handleAdd = (type: ComponentType) => {
        if (!currentScreenId) return;
        addComponent(currentScreenId, type);
    };

    return (
        <div className="w-64 border-r bg-muted/10 h-full overflow-y-auto p-4">
            <h3 className="font-semibold mb-4 text-sm uppercase tracking-wider text-muted-foreground">Components</h3>

            <div className="space-y-6">
                <div>
                    <h4 className="text-xs font-medium mb-2 text-muted-foreground">Text & Layout</h4>
                    <div className="space-y-2">
                        <ToolboxItem
                            type="TextHeading"
                            label="Heading"
                            icon={<Heading className="h-4 w-4" />}
                            onClick={() => handleAdd('TextHeading')}
                        />
                        <ToolboxItem
                            type="TextBody"
                            label="Body Text"
                            icon={<AlignLeft className="h-4 w-4" />}
                            onClick={() => handleAdd('TextBody')}
                        />
                        <ToolboxItem
                            type="TextCaption"
                            label="Caption"
                            icon={<Type className="h-4 w-4" />}
                            onClick={() => handleAdd('TextCaption')}
                        />
                    </div>
                </div>

                <div>
                    <h4 className="text-xs font-medium mb-2 text-muted-foreground">Input Fields</h4>
                    <div className="space-y-2">
                        <ToolboxItem
                            type="TextInput"
                            label="Text Input"
                            icon={<FileText className="h-4 w-4" />}
                            onClick={() => handleAdd('TextInput')}
                        />
                        <ToolboxItem
                            type="TextArea"
                            label="Text Area"
                            icon={<AlignLeft className="h-4 w-4" />}
                            onClick={() => handleAdd('TextArea')}
                        />
                        <ToolboxItem
                            type="CheckboxGroup"
                            label="Checkboxes"
                            icon={<CheckSquare className="h-4 w-4" />}
                            onClick={() => handleAdd('CheckboxGroup')}
                        />
                        <ToolboxItem
                            type="RadioButtonsGroup"
                            label="Radio Buttons"
                            icon={<Circle className="h-4 w-4" />}
                            onClick={() => handleAdd('RadioButtonsGroup')}
                        />
                        <ToolboxItem
                            type="Dropdown"
                            label="Dropdown"
                            icon={<ChevronDown className="h-4 w-4" />}
                            onClick={() => handleAdd('Dropdown')}
                        />
                    </div>
                </div>

                <div>
                    <h4 className="text-xs font-medium mb-2 text-muted-foreground">Media</h4>
                    <div className="space-y-2">
                        <ToolboxItem
                            type="Image"
                            label="Image"
                            icon={<ImageIcon className="h-4 w-4" />}
                            onClick={() => handleAdd('Image')}
                        />
                    </div>
                </div>

                <div>
                    <h4 className="text-xs font-medium mb-2 text-muted-foreground">Actions</h4>
                    <div className="space-y-2">
                        <ToolboxItem
                            type="EmbeddedLink"
                            label="Clickable Link"
                            icon={<MousePointerClick className="h-4 w-4" />}
                            onClick={() => handleAdd('EmbeddedLink')}
                        />
                        <ToolboxItem
                            type="NavigationList"
                            label="Navigation List"
                            icon={<AlignLeft className="h-4 w-4" />}
                            onClick={() => handleAdd('NavigationList')}
                        />
                        <ToolboxItem
                            type="Footer"
                            label="Footer / Button"
                            icon={<MousePointerClick className="h-4 w-4" />}
                            onClick={() => handleAdd('Footer')}
                        />
                        <ToolboxItem
                            type="OptIn"
                            label="Opt-In"
                            icon={<CheckSquare className="h-4 w-4" />}
                            onClick={() => handleAdd('OptIn')}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};
