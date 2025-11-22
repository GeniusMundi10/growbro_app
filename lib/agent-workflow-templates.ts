/**
 * Industry-specific templates for Agent Workflows
 * Each template provides pre-configured services, forms, labels, and settings
 * for common business types to accelerate setup.
 */

export interface BookingService {
    key: string;
    name: string;
    booking_type: "appointment" | "on_demand" | "event" | "custom";
    workflow_type: "appointment" | "on_demand" | "event" | "custom";
    description: string;
    active: boolean;
    channels: string[];
    duration_minutes?: number;
    order?: number;
    advanced_params?: {
        max_bookings_per_slot?: number;
        max_bookings_per_day?: number;
        buffer_minutes_before?: number;
        buffer_minutes_after?: number;
        cancellation_window_hours?: number;
        custom_confirmation_message?: string;
        price?: {
            amount: number;
            currency: string;
            display: string;
        };
    };
}

export interface BookingFormField {
    id: string;
    label: string;
    type: "text" | "textarea" | "select" | "number" | "email" | "phone";
    required: boolean;
    placeholder?: string;
    helper_text?: string;
    options?: string[];
    service_keys: string[];
    order?: number;
    validation_rules?: {
        min_length?: number;
        max_length?: number;
        pattern?: string;
        custom_error?: string;
    };
    conditional_logic?: {
        show_if?: {
            field_id: string;
            operator: "equals" | "not_equals" | "contains";
            value: string;
        };
    };
}

export interface WorkflowTemplate {
    id: string;
    name: string;
    description: string;
    icon: string;
    industry_type: string;
    services: BookingService[];
    forms: BookingFormField[];
    labels: {
        dashboard_title: string;
        scheduled_tab: string;
        request_tab: string;
    };
    slot_settings: {
        duration_minutes: number;
        max_bookings_per_day?: number;
        buffer_time?: number;
    };
    confirmation_templates: {
        scheduled: string;
        request: string;
    };
}

// Helper to generate unique keys
const generateKey = (base: string) => `${base}_${Math.random().toString(36).slice(2, 8)}`;

export const WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
    // 1. Healthcare Template
    {
        id: "healthcare",
        name: "Healthcare & Medical",
        description: "Patient consultations, appointments, and medical intake forms",
        icon: "🏥",
        industry_type: "healthcare",
        services: [
            {
                key: generateKey("consultation"),
                name: "Medical Consultation",
                booking_type: "appointment",
                workflow_type: "appointment",
                description: "Schedule a consultation with our medical professionals",
                active: true,
                channels: ["web", "whatsapp", "phone"],
                duration_minutes: 30,
                order: 1,
                advanced_params: {
                    max_bookings_per_slot: 1,
                    max_bookings_per_day: 20,
                    buffer_minutes_before: 10,
                    buffer_minutes_after: 5,
                    cancellation_window_hours: 24,
                },
            },
            {
                key: generateKey("checkup"),
                name: "Health Checkup",
                booking_type: "appointment",
                workflow_type: "appointment",
                description: "Routine health screening and checkup",
                active: true,
                channels: ["web", "whatsapp"],
                duration_minutes: 45,
                order: 2,
            },
            {
                key: generateKey("vaccination"),
                name: "Vaccination",
                booking_type: "on_demand",
                workflow_type: "on_demand",
                description: "Request vaccination schedule",
                active: true,
                channels: ["web", "whatsapp"],
                order: 3,
            },
        ],
        forms: [
            {
                id: generateKey("patient_name"),
                label: "Patient Full Name",
                type: "text",
                required: true,
                placeholder: "As per government ID",
                helper_text: "Enter patient's legal name",
                service_keys: [],
                order: 1,
                validation_rules: {
                    min_length: 2,
                    max_length: 100,
                    pattern: "^[a-zA-Z\\s]+$",
                    custom_error: "Please enter a valid name (letters only)",
                },
            },
            {
                id: generateKey("patient_age"),
                label: "Age",
                type: "number",
                required: true,
                placeholder: "Patient age",
                service_keys: [],
                order: 2,
                validation_rules: {
                    min_length: 0,
                    max_length: 120,
                },
            },
            {
                id: generateKey("patient_email"),
                label: "Email Address",
                type: "email",
                required: false,
                placeholder: "patient@example.com",
                helper_text: "For appointment reminders and reports",
                service_keys: [],
                order: 3,
            },
            {
                id: generateKey("medical_history"),
                label: "Brief Medical History",
                type: "textarea",
                required: false,
                placeholder: "Any existing conditions, allergies, or medications",
                helper_text: "Help us provide better care",
                service_keys: [],
                order: 4,
            },
            {
                id: generateKey("reason_visit"),
                label: "Reason for Visit",
                type: "select",
                required: true,
                options: ["General Consultation", "Follow-up", "Specific Symptoms", "Preventive Checkup"],
                service_keys: [],
                order: 5,
            },
        ],
        labels: {
            dashboard_title: "Patient Appointments",
            scheduled_tab: "Scheduled Appointments",
            request_tab: "Walk-ins & Requests",
        },
        slot_settings: {
            duration_minutes: 30,
            max_bookings_per_day: 30,
            buffer_time: 10,
        },
        confirmation_templates: {
            scheduled: "Your appointment with Dr. {doctor} is confirmed for {date} at {time}. Please arrive 10 minutes early. {meet_link}",
            request: "We've received your request for {service_name}. Our team will contact you within 24 hours to schedule.",
        },
    },

    // 2. Legal Services Template
    {
        id: "legal",
        name: "Legal Services",
        description: "Legal consultations, case intake, and client meetings",
        icon: "⚖️",
        industry_type: "legal",
        services: [
            {
                key: generateKey("legal_consultation"),
                name: "Legal Consultation",
                booking_type: "appointment",
                workflow_type: "appointment",
                description: "Initial consultation with our legal team",
                active: true,
                channels: ["web", "whatsapp", "phone", "email"],
                duration_minutes: 60,
                order: 1,
                advanced_params: {
                    max_bookings_per_slot: 1,
                    buffer_minutes_before: 15,
                    buffer_minutes_after: 15,
                },
            },
            {
                key: generateKey("case_review"),
                name: "Case Review",
                booking_type: "appointment",
                workflow_type: "appointment",
                description: "Detailed review of your legal matter",
                active: true,
                channels: ["web", "phone"],
                duration_minutes: 90,
                order: 2,
            },
        ],
        forms: [
            {
                id: generateKey("client_name"),
                label: "Full Name",
                type: "text",
                required: true,
                placeholder: "Your legal name",
                service_keys: [],
                order: 1,
            },
            {
                id: generateKey("client_email"),
                label: "Email Address",
                type: "email",
                required: true,
                placeholder: "your@email.com",
                service_keys: [],
                order: 2,
            },
            {
                id: generateKey("legal_matter"),
                label: "Type of Legal Matter",
                type: "select",
                required: true,
                options: [
                    "Business/Corporate",
                    "Family Law",
                    "Criminal Defense",
                    "Real Estate",
                    "Intellectual Property",
                    "Other",
                ],
                service_keys: [],
                order: 3,
            },
            {
                id: generateKey("case_details"),
                label: "Brief Description of Your Case",
                type: "textarea",
                required: true,
                placeholder: "Please provide a summary of your legal matter",
                helper_text: "This information is confidential and attorney-client privileged",
                service_keys: [],
                order: 4,
            },
        ],
        labels: {
            dashboard_title: "Client Appointments",
            scheduled_tab: "Scheduled Consultations",
            request_tab: "Inquiry Requests",
        },
        slot_settings: {
            duration_minutes: 60,
            max_bookings_per_day: 10,
            buffer_time: 15,
        },
        confirmation_templates: {
            scheduled: "Your legal consultation is confirmed for {date} at {time}. Please bring any relevant documents. {meet_link}",
            request: "Thank you for contacting us. An attorney will review your case and contact you within 48 hours.",
        },
    },

    // 3. Real Estate Template
    {
        id: "real_estate",
        name: "Real Estate",
        description: "Property viewings, buyer consultations, and inquiries",
        icon: "🏠",
        industry_type: "real_estate",
        services: [
            {
                key: generateKey("property_viewing"),
                name: "Property Viewing",
                booking_type: "appointment",
                workflow_type: "appointment",
                description: "Schedule a property tour",
                active: true,
                channels: ["web", "whatsapp", "phone"],
                duration_minutes: 45,
                order: 1,
            },
            {
                key: generateKey("buyer_consultation"),
                name: "Buyer Consultation",
                booking_type: "appointment",
                workflow_type: "appointment",
                description: "Discuss your property requirements",
                active: true,
                channels: ["web", "whatsapp"],
                duration_minutes: 30,
                order: 2,
            },
            {
                key: generateKey("property_inquiry"),
                name: "Property Inquiry",
                booking_type: "on_demand",
                workflow_type: "on_demand",
                description: "Ask about available properties",
                active: true,
                channels: ["web", "whatsapp", "email"],
                order: 3,
            },
        ],
        forms: [
            {
                id: generateKey("client_name"),
                label: "Full Name",
                type: "text",
                required: true,
                service_keys: [],
                order: 1,
            },
            {
                id: generateKey("contact_number"),
                label: "Contact Number",
                type: "phone",
                required: true,
                service_keys: [],
                order: 2,
            },
            {
                id: generateKey("property_type"),
                label: "Property Type",
                type: "select",
                required: true,
                options: ["Residential", "Commercial", "Land", "Industrial"],
                service_keys: [],
                order: 3,
            },
            {
                id: generateKey("budget_range"),
                label: "Budget Range",
                type: "select",
                required: false,
                options: ["Under 50L", "50L - 1Cr", "1Cr - 2Cr", "2Cr+"],
                service_keys: [],
                order: 4,
            },
            {
                id: generateKey("preferred_location"),
                label: "Preferred Location",
                type: "text",
                required: false,
                placeholder: "Area or neighborhood",
                service_keys: [],
                order: 5,
            },
        ],
        labels: {
            dashboard_title: "Property Bookings",
            scheduled_tab: "Scheduled Viewings",
            request_tab: "Inquiries",
        },
        slot_settings: {
            duration_minutes: 45,
            max_bookings_per_day: 15,
            buffer_time: 15,
        },
        confirmation_templates: {
            scheduled: "Your property viewing is confirmed for {date} at {time}. Address: {property_address}. {meet_link}",
            request: "Thank you for your inquiry. Our real estate agent will contact you within 24 hours.",
        },
    },

    // 4. Fitness & Wellness Template
    {
        id: "fitness",
        name: "Fitness & Wellness",
        description: "Class bookings, personal training, and wellness assessments",
        icon: "💪",
        industry_type: "fitness",
        services: [
            {
                key: generateKey("group_class"),
                name: "Group Fitness Class",
                booking_type: "event",
                workflow_type: "event",
                description: "Join our group fitness sessions",
                active: true,
                channels: ["web", "whatsapp"],
                duration_minutes: 60,
                order: 1,
                advanced_params: {
                    max_bookings_per_slot: 20,
                },
            },
            {
                key: generateKey("personal_training"),
                name: "Personal Training Session",
                booking_type: "appointment",
                workflow_type: "appointment",
                description: "One-on-one training with certified trainer",
                active: true,
                channels: ["web", "whatsapp"],
                duration_minutes: 45,
                order: 2,
            },
            {
                key: generateKey("wellness_assessment"),
                name: "Wellness Assessment",
                booking_type: "appointment",
                workflow_type: "appointment",
                description: "Comprehensive fitness and health evaluation",
                active: true,
                channels: ["web"],
                duration_minutes: 30,
                order: 3,
            },
        ],
        forms: [
            {
                id: generateKey("member_name"),
                label: "Full Name",
                type: "text",
                required: true,
                service_keys: [],
                order: 1,
            },
            {
                id: generateKey("fitness_goal"),
                label: "Fitness Goal",
                type: "select",
                required: true,
                options: ["Weight Loss", "Muscle Gain", "General Fitness", "Athletic Performance", "Rehabilitation"],
                service_keys: [],
                order: 2,
            },
            {
                id: generateKey("experience_level"),
                label: "Experience Level",
                type: "select",
                required: true,
                options: ["Beginner", "Intermediate", "Advanced"],
                service_keys: [],
                order: 3,
            },
            {
                id: generateKey("health_concerns"),
                label: "Any Health Concerns or Injuries?",
                type: "textarea",
                required: false,
                placeholder: "Please mention any medical conditions or injuries",
                service_keys: [],
                order: 4,
            },
        ],
        labels: {
            dashboard_title: "Class & Session Bookings",
            scheduled_tab: "Scheduled Sessions",
            request_tab: "Training Requests",
        },
        slot_settings: {
            duration_minutes: 60,
            max_bookings_per_day: 30,
            buffer_time: 0,
        },
        confirmation_templates: {
            scheduled: "You're booked for {service_name} on {date} at {time}. Bring water and a towel!",
            request: "Thanks for signing up! We'll send you class details and schedule soon.",
        },
    },

    // 5. Professional Services / Consultancy Template
    {
        id: "professional",
        name: "Professional Services",
        description: "Business consultations, meetings, and project intake",
        icon: "💼",
        industry_type: "professional",
        services: [
            {
                key: generateKey("consultation"),
                name: "Business Consultation",
                booking_type: "appointment",
                workflow_type: "appointment",
                description: "Strategic consultation for your business",
                active: true,
                channels: ["web", "whatsapp", "phone"],
                duration_minutes: 60,
                order: 1,
            },
            {
                key: generateKey("discovery_call"),
                name: "Discovery Call",
                booking_type: "appointment",
                workflow_type: "appointment",
                description: "Initial discussion about your project",
                active: true,
                channels: ["web", "whatsapp"],
                duration_minutes: 30,
                order: 2,
            },
            {
                key: generateKey("project_inquiry"),
                name: "Project Inquiry",
                booking_type: "on_demand",
                workflow_type: "on_demand",
                description: "Submit a project request",
                active: true,
                channels: ["web", "email"],
                order: 3,
            },
        ],
        forms: [
            {
                id: generateKey("company_name"),
                label: "Company Name",
                type: "text",
                required: true,
                service_keys: [],
                order: 1,
            },
            {
                id: generateKey("contact_person"),
                label: "Your Name",
                type: "text",
                required: true,
                service_keys: [],
                order: 2,
            },
            {
                id: generateKey("business_email"),
                label: "Business Email",
                type: "email",
                required: true,
                service_keys: [],
                order: 3,
            },
            {
                id: generateKey("industry"),
                label: "Industry",
                type: "text",
                required: false,
                placeholder: "e.g., Technology, Finance, Healthcare",
                service_keys: [],
                order: 4,
            },
            {
                id: generateKey("project_description"),
                label: "Project Description",
                type: "textarea",
                required: true,
                placeholder: "Tell us about your project or requirements",
                service_keys: [],
                order: 5,
            },
            {
                id: generateKey("timeline"),
                label: "Expected Timeline",
                type: "select",
                required: false,
                options: ["ASAP", "1-3 months", "3-6 months", "6+ months", "Flexible"],
                service_keys: [],
                order: 6,
            },
        ],
        labels: {
            dashboard_title: "Client Meetings",
            scheduled_tab: "Scheduled Meetings",
            request_tab: "Project Requests",
        },
        slot_settings: {
            duration_minutes: 60,
            max_bookings_per_day: 8,
            buffer_time: 15,
        },
        confirmation_templates: {
            scheduled: "Your meeting with {consultant_name} is confirmed for {date} at {time}. {meet_link}",
            request: "Thank you for your inquiry. We'll review your project and get back to you within 2 business days.",
        },
    },

    // 6. Custom / Generic Template
    {
        id: "custom",
        name: "Custom / Start from Scratch",
        description: "Blank template to build your own workflow",
        icon: "⚙️",
        industry_type: "custom",
        services: [
            {
                key: generateKey("service"),
                name: "Sample Service",
                booking_type: "appointment",
                workflow_type: "appointment",
                description: "Example service - customize as needed",
                active: true,
                channels: ["web", "whatsapp"],
                duration_minutes: 30,
                order: 1,
            },
        ],
        forms: [
            {
                id: generateKey("name"),
                label: "Name",
                type: "text",
                required: true,
                service_keys: [],
                order: 1,
            },
            {
                id: generateKey("email"),
                label: "Email",
                type: "email",
                required: true,
                service_keys: [],
                order: 2,
            },
        ],
        labels: {
            dashboard_title: "Bookings",
            scheduled_tab: "Scheduled",
            request_tab: "Requests",
        },
        slot_settings: {
            duration_minutes: 30,
        },
        confirmation_templates: {
            scheduled: "Your booking is confirmed for {date} at {time}.",
            request: "We've received your request and will get back to you soon.",
        },
    },
];

/**
 * Get template by ID
 */
export function getTemplateById(id: string): WorkflowTemplate | undefined {
    return WORKFLOW_TEMPLATES.find((t) => t.id === id);
}

/**
 * Apply template to create a booking config
 * Generates fresh keys for all services and forms
 */
export function applyTemplate(template: WorkflowTemplate) {
    // Generate fresh keys for services and forms
    const services = template.services.map((service, index) => ({
        ...service,
        key: generateKey(service.name.toLowerCase().replace(/\s+/g, "_")),
        order: index + 1,
    }));

    const serviceKeys = services.map((s) => s.key);

    const forms = template.forms.map((field, index) => ({
        ...field,
        id: generateKey(field.label.toLowerCase().replace(/\s+/g, "_")),
        service_keys: serviceKeys, // Attach to all services by default
        order: index + 1,
    }));

    return {
        version: 2,
        enabled: false, // User must explicitly enable
        industry_type: template.industry_type,
        services,
        forms,
        labels: template.labels,
        slot_settings: template.slot_settings,
        request_settings: {},
        confirmation_templates: template.confirmation_templates,
        templates: {
            source: template.id,
            customized: false,
            last_modified: new Date().toISOString(),
        },
    };
}
