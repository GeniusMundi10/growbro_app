/**
 * Validates WhatsApp Flow JSON against Meta's v5.0 specification
 * Returns validation result with specific error messages
 */

interface ValidationResult {
    valid: boolean;
    errors: string[];
    warnings: string[];
}

const VALID_COMPONENT_TYPES = [
    "TextHeading",
    "TextSubheading",
    "TextBody",
    "TextCaption",
    "TextInput",
    "TextArea",
    "CheckboxGroup",
    "RadioButtonsGroup",
    "Footer",
    "OptIn",
    "Dropdown",
    "DatePicker",
    "Image",
    "EmbeddedLink",
    "NavigationList"
];

const VALID_LAYOUT_TYPES = ["SingleColumnLayout"];

const VALID_ACTION_NAMES = ["navigate", "complete", "data_exchange"];

export function validateFlowJSON(flowJson: any): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check if flowJson exists
    if (!flowJson || typeof flowJson !== "object") {
        return {
            valid: false,
            errors: ["Flow JSON must be a valid object"],
            warnings: []
        };
    }

    // Validate version
    if (!flowJson.version) {
        errors.push("Missing required field: version");
    } else if (flowJson.version !== "5.0" && flowJson.version !== "4.0" && flowJson.version !== "3.0") {
        warnings.push(`Flow version ${flowJson.version} may not be supported. Recommended: 5.0`);
    }

    // Validate screens
    if (!flowJson.screens || !Array.isArray(flowJson.screens)) {
        errors.push("Missing or invalid 'screens' array");
        return { valid: false, errors, warnings };
    }

    if (flowJson.screens.length === 0) {
        errors.push("Flow must have at least one screen");
    }

    // Validate each screen
    flowJson.screens.forEach((screen: any, index: number) => {
        const screenPrefix = `Screen ${index} (${screen.id || "unnamed"})`;

        // Required fields
        if (!screen.id) {
            errors.push(`${screenPrefix}: Missing required field 'id'`);
        } else if (typeof screen.id !== "string") {
            errors.push(`${screenPrefix}: 'id' must be a string`);
        }

        if (!screen.title) {
            warnings.push(`${screenPrefix}: Missing 'title' (recommended)`);
        }

        if (!screen.layout) {
            errors.push(`${screenPrefix}: Missing required field 'layout'`);
        } else {
            validateLayout(screen.layout, screenPrefix, errors, warnings);
        }

        // Validate data object
        if (screen.data !== undefined && typeof screen.data !== "object") {
            errors.push(`${screenPrefix}: 'data' must be an object`);
        }

        // Check for terminal screens
        if (screen.terminal && !screen.success) {
            warnings.push(`${screenPrefix}: Terminal screen should have 'success' field`);
        }
    });

    // Check for duplicate screen IDs
    const screenIds = flowJson.screens.map((s: any) => s.id).filter(Boolean);
    const duplicates = screenIds.filter((id: string, index: number) => screenIds.indexOf(id) !== index);
    if (duplicates.length > 0) {
        errors.push(`Duplicate screen IDs found: ${duplicates.join(", ")}`);
    }

    // Validate routing (if present)
    if (flowJson.routing_model) {
        validateRouting(flowJson.routing_model, screenIds, errors, warnings);
    }

    return {
        valid: errors.length === 0,
        errors,
        warnings
    };
}

function validateLayout(layout: any, screenPrefix: string, errors: string[], warnings: string[]): void {
    if (!layout.type) {
        errors.push(`${screenPrefix}: Layout missing 'type' field`);
        return;
    }

    if (!VALID_LAYOUT_TYPES.includes(layout.type)) {
        errors.push(`${screenPrefix}: Invalid layout type '${layout.type}'. Must be one of: ${VALID_LAYOUT_TYPES.join(", ")}`);
    }

    if (!layout.children || !Array.isArray(layout.children)) {
        errors.push(`${screenPrefix}: Layout missing 'children' array`);
        return;
    }

    if (layout.children.length === 0) {
        warnings.push(`${screenPrefix}: Layout has no children (empty screen)`);
    }

    // Validate each component
    layout.children.forEach((component: any, index: number) => {
        validateComponent(component, `${screenPrefix}, Component ${index}`, errors, warnings);
    });
}

function validateComponent(component: any, componentPrefix: string, errors: string[], warnings: string[]): void {
    if (!component.type) {
        errors.push(`${componentPrefix}: Missing 'type' field`);
        return;
    }

    if (!VALID_COMPONENT_TYPES.includes(component.type)) {
        errors.push(`${componentPrefix}: Invalid component type '${component.type}'`);
        return;
    }

    // Type-specific validation
    switch (component.type) {
        case "TextInput":
        case "TextArea":
            if (!component.name) {
                errors.push(`${componentPrefix}: ${component.type} missing required 'name' field`);
            }
            if (!component.label) {
                warnings.push(`${componentPrefix}: ${component.type} missing 'label' (recommended)`);
            }
            break;

        case "CheckboxGroup":
        case "RadioButtonsGroup":
            if (!component.name) {
                errors.push(`${componentPrefix}: ${component.type} missing required 'name' field`);
            }
            if (!component["data-source"] || !Array.isArray(component["data-source"])) {
                errors.push(`${componentPrefix}: ${component.type} missing required 'data-source' array`);
            }
            break;

        case "Dropdown":
            if (!component.name) {
                errors.push(`${componentPrefix}: Dropdown missing required 'name' field`);
            }
            if (!component["data-source"] || !Array.isArray(component["data-source"])) {
                errors.push(`${componentPrefix}: Dropdown missing required 'data-source' array`);
            }
            break;

        case "DatePicker":
            if (!component.name) {
                errors.push(`${componentPrefix}: DatePicker missing required 'name' field`);
            }
            break;

        case "Footer":
            if (!component.label) {
                errors.push(`${componentPrefix}: Footer missing required 'label' field`);
            }
            if (component["on-click-action"]) {
                validateAction(component["on-click-action"], componentPrefix, errors, warnings);
            } else {
                warnings.push(`${componentPrefix}: Footer missing 'on-click-action' (recommended)`);
            }
            break;

        case "TextHeading":
        case "TextSubheading":
        case "TextBody":
        case "TextCaption":
            if (!component.text) {
                errors.push(`${componentPrefix}: ${component.type} missing required 'text' field`);
            }
            break;

        case "Image":
            if (!component.src) {
                errors.push(`${componentPrefix}: Image missing required 'src' field`);
            }
            break;

        case "EmbeddedLink":
            if (!component.text) {
                errors.push(`${componentPrefix}: EmbeddedLink missing required 'text' field`);
            }
            if (!component["on-click-action"]) {
                errors.push(`${componentPrefix}: EmbeddedLink missing required 'on-click-action' field`);
            }
            break;

        case "NavigationList":
            if (!component["list-items"] || !Array.isArray(component["list-items"])) {
                errors.push(`${componentPrefix}: NavigationList missing required 'list-items' array`);
            } else {
                // Validate list items
                component["list-items"].forEach((item: any, idx: number) => {
                    if (!item["main-content"] || !item["main-content"].title) {
                        errors.push(`${componentPrefix}, Item ${idx}: Missing required 'title'`);
                    }
                    if (item["on-click-action"]) {
                        validateAction(item["on-click-action"], `${componentPrefix}, Item ${idx}`, errors, warnings);
                    }
                });
            }
            break;
    }
}

function validateAction(action: any, componentPrefix: string, errors: string[], warnings: string[]): void {
    if (!action.name) {
        errors.push(`${componentPrefix}: Action missing 'name' field`);
        return;
    }

    if (!VALID_ACTION_NAMES.includes(action.name)) {
        errors.push(`${componentPrefix}: Invalid action name '${action.name}'. Must be one of: ${VALID_ACTION_NAMES.join(", ")}`);
    }

    if (action.name === "navigate") {
        if (!action.next || !action.next.name) {
            errors.push(`${componentPrefix}: Navigate action missing 'next.name' (target screen ID)`);
        }
    }

    if (action.name === "complete") {
        if (!action.payload) {
            warnings.push(`${componentPrefix}: Complete action missing 'payload' (no data will be returned)`);
        }
    }
}

function validateRouting(routing: any, screenIds: string[], errors: string[], warnings: string[]): void {
    if (!routing || typeof routing !== "object") {
        errors.push("Routing model must be an object");
        return;
    }

    Object.keys(routing).forEach((screenId) => {
        if (!screenIds.includes(screenId)) {
            warnings.push(`Routing references unknown screen: ${screenId}`);
        }

        const routes = routing[screenId];
        if (!Array.isArray(routes)) {
            errors.push(`Routing for screen ${screenId} must be an array`);
            return;
        }

        routes.forEach((targetScreen: string) => {
            if (!screenIds.includes(targetScreen)) {
                warnings.push(`Routing from ${screenId} references unknown screen: ${targetScreen}`);
            }
        });
    });
}

/**
 * Quick validation for basic structure
 * Use this for fast checks before full validation
 */
export function isValidFlowJSONStructure(flowJson: any): boolean {
    return (
        flowJson &&
        typeof flowJson === "object" &&
        flowJson.version &&
        Array.isArray(flowJson.screens) &&
        flowJson.screens.length > 0
    );
}
