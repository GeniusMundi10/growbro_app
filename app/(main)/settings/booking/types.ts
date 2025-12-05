export interface BusinessHoursDay {
    open: string;
    close: string;
    enabled: boolean;
}

export interface BusinessHours {
    [key: string]: BusinessHoursDay;
}

export type WorkflowType = "appointment" | "on_demand" | "event" | "scheduled" | "request" | "custom";

export type FormFieldType = "text" | "textarea" | "select" | "number" | "email" | "phone";

export interface BookingService {
    key: string;
    name: string;
    booking_type?: WorkflowType;
    workflow_type?: WorkflowType; // Legacy
    description?: string;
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
    type: FormFieldType;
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

export interface BookingConfig {
    version: number;
    enabled: boolean;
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
    };
    request_settings: Record<string, any>;
    confirmation_templates: {
        scheduled: string;
        request: string;
    };
}

export const DAYS = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
];

export const WORKFLOW_OPTIONS: { value: WorkflowType; label: string; description: string; examples: string }[] = [
    {
        value: "appointment",
        label: "📅 Scheduled Appointments",
        description: "Customers book a specific date and time slot",
        examples: "Doctor visits, consultations, haircuts, meetings"
    },
    {
        value: "on_demand",
        label: "📦 On-Demand Requests",
        description: "Customers request service, you schedule it later",
        examples: "Delivery orders, repair requests, quote inquiries"
    },
    {
        value: "event",
        label: "🎟️ Group Events",
        description: "Multiple customers book the same time slot",
        examples: "Fitness classes, webinars, workshops, tours"
    },
];

export const SERVICE_CHANNELS = ["web", "whatsapp", "phone", "email"];
export const FORM_FIELD_TYPES: FormFieldType[] = ["text", "textarea", "select", "number", "email", "phone"];

export const LABEL_OPTIONS = [
    { value: "healthcare", label: "Healthcare", dashboard_title: "Patient Bookings", scheduled_tab: "Appointments", request_tab: "Walk-ins & Consultations" },
    { value: "legal", label: "Legal Services", dashboard_title: "Client Bookings", scheduled_tab: "Scheduled Consultations", request_tab: "Inquiry Requests" },
    { value: "real_estate", label: "Real Estate", dashboard_title: "Property Bookings", scheduled_tab: "Scheduled Viewings", request_tab: "Property Inquiries" },
    { value: "fitness", label: "Fitness & Wellness", dashboard_title: "Class & Session Bookings", scheduled_tab: "Scheduled Classes", request_tab: "Personal Training Requests" },
    { value: "education", label: "Education & Training", dashboard_title: "Student Bookings", scheduled_tab: "Scheduled Sessions", request_tab: "Tutoring Requests" },
    { value: "home_services", label: "Home Services", dashboard_title: "Service Bookings", scheduled_tab: "Scheduled Appointments", request_tab: "Service Requests" },
    { value: "beauty_salon", label: "Beauty & Salon", dashboard_title: "Client Appointments", scheduled_tab: "Scheduled Appointments", request_tab: "Walk-in Requests" },
    { value: "restaurant", label: "Restaurant & Dining", dashboard_title: "Reservations", scheduled_tab: "Table Reservations", request_tab: "Waitlist & Inquiries" },
    { value: "automotive", label: "Automotive Services", dashboard_title: "Service Bookings", scheduled_tab: "Scheduled Services", request_tab: "Quote Requests" },
    { value: "professional", label: "Professional Services", dashboard_title: "Client Meetings", scheduled_tab: "Scheduled Meetings", request_tab: "Consultation Requests" },
    { value: "custom", label: "Custom / Other", dashboard_title: "Bookings", scheduled_tab: "Scheduled Bookings", request_tab: "Booking Requests" }
];
