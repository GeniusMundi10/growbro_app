# 🚀 Bulk WhatsApp Messaging with Templates - Implementation Flow

## 📋 Executive Summary

We're implementing a bulk WhatsApp messaging system where:
1. **First message** → Sent via approved WhatsApp template (required by Meta)
2. **Follow-up messages** → Handled by existing AI bot (already working)
3. **Lead management** → Select leads and send campaigns to multiple users

---

## 🎯 Current State Analysis

### ✅ What Already Works
1. **WhatsApp Integration**
   - Connected via WhatsApp Business API
   - `whatsapp_integrations` table stores credentials
   - Can send/receive messages
   - Profile management working

2. **AI Bot Responses**
   - Responds to customer-initiated chats
   - Works for both website and WhatsApp
   - Conversation tracking in `conversations` and `messages` tables
   - Intervention mode for human takeover

3. **Lead Management**
   - Sales leads page (`app/(main)/sales-leads/page.tsx`)
   - Leads from chat history and manual uploads
   - HubSpot sync capability
   - Stored in `end_users` table

### ❌ What's Missing
1. **WhatsApp Template Management** (needs to be built)
2. **Template approval workflow**
3. **Bulk messaging UI**
4. **Campaign tracking**
5. **Template-based conversation initiation**

---

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    GrowBro CRM (Frontend)                   │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  1. Templates Page                2. Bulk Campaign Page    │
│     - Create template                - Select leads         │
│     - Submit for approval            - Choose template      │
│     - View status                    - Send bulk messages   │
│                                                             │
└────────────────┬──────────────────────────┬─────────────────┘
                 │                          │
                 ↓                          ↓
┌─────────────────────────────────────────────────────────────┐
│              Backend API Routes (Next.js)                   │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  /api/whatsapp/templates/                                   │
│    - create  → Create & submit template to Meta            │
│    - list    → Get all templates                            │
│    - status  → Check approval status                        │
│    - delete  → Delete template                              │
│                                                             │
│  /api/whatsapp/campaigns/                                   │
│    - create  → Create campaign                              │
│    - send    → Send bulk messages                           │
│    - status  → Track campaign status                        │
│                                                             │
└────────────────┬──────────────────────────┬─────────────────┘
                 │                          │
                 ↓                          ↓
┌─────────────────────────────────────────────────────────────┐
│           WhatsApp Business API (Meta)                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  1. Template Management API                                 │
│     POST /v18.0/{waba_id}/message_templates                │
│     GET  /v18.0/{waba_id}/message_templates                │
│                                                             │
│  2. Messages API                                            │
│     POST /v18.0/{phone_number_id}/messages                 │
│                                                             │
└────────────────┬──────────────────────────┬─────────────────┘
                 │                          │
                 ↓                          ↓
┌─────────────────────────────────────────────────────────────┐
│                 Supabase Database                           │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  whatsapp_templates                                         │
│  whatsapp_campaigns                                         │
│  campaign_messages                                          │
│  end_users (existing - leads data)                          │
│  conversations (existing - chat tracking)                   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 📊 Database Schema Design

### **1. whatsapp_templates** (NEW)
```sql
CREATE TABLE whatsapp_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ai_id TEXT NOT NULL,
  
  -- Template identification
  template_name TEXT NOT NULL, -- e.g., "welcome_message"
  template_id TEXT, -- Meta's template ID (after creation)
  
  -- Template content
  category TEXT NOT NULL, -- 'UTILITY', 'MARKETING', 'AUTHENTICATION'
  language TEXT NOT NULL DEFAULT 'en',
  header_type TEXT, -- 'TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT'
  header_text TEXT,
  header_media_url TEXT,
  body_text TEXT NOT NULL, -- Template message body
  footer_text TEXT,
  button_type TEXT, -- 'QUICK_REPLY', 'URL', 'PHONE_NUMBER'
  buttons JSONB, -- Array of button objects
  
  -- Status tracking
  status TEXT DEFAULT 'DRAFT', -- 'DRAFT', 'PENDING', 'APPROVED', 'REJECTED'
  rejection_reason TEXT,
  meta_status TEXT, -- Status from Meta API
  
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  
  UNIQUE(user_id, ai_id, template_name)
);
```

### **2. whatsapp_campaigns** (NEW)
```sql
CREATE TABLE whatsapp_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ai_id TEXT NOT NULL,
  
  -- Campaign details
  campaign_name TEXT NOT NULL,
  template_id UUID NOT NULL REFERENCES whatsapp_templates(id),
  
  -- Target audience
  target_leads JSONB, -- Array of end_user IDs or filters
  total_recipients INTEGER DEFAULT 0,
  
  -- Status tracking
  status TEXT DEFAULT 'DRAFT', -- 'DRAFT', 'SCHEDULED', 'SENDING', 'COMPLETED', 'FAILED'
  scheduled_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  
  -- Statistics
  sent_count INTEGER DEFAULT 0,
  delivered_count INTEGER DEFAULT 0,
  read_count INTEGER DEFAULT 0,
  replied_count INTEGER DEFAULT 0,
  failed_count INTEGER DEFAULT 0,
  
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### **3. campaign_messages** (NEW)
```sql
CREATE TABLE campaign_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES whatsapp_campaigns(id) ON DELETE CASCADE,
  end_user_id UUID NOT NULL REFERENCES end_users(id),
  conversation_id UUID REFERENCES conversations(id),
  
  -- Message details
  phone_number TEXT NOT NULL,
  template_name TEXT NOT NULL,
  message_id TEXT, -- WhatsApp message ID
  
  -- Status tracking
  status TEXT DEFAULT 'PENDING', -- 'PENDING', 'SENT', 'DELIVERED', 'READ', 'REPLIED', 'FAILED'
  error_message TEXT,
  
  -- Timestamps
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  replied_at TIMESTAMPTZ,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(campaign_id, end_user_id)
);
```

---

## 🎨 UI Components to Build

### **1. WhatsApp Templates Page** (`app/(main)/whatsapp-templates/page.tsx`)

**Location in Sidebar:** Under "Integrations" or new "WhatsApp" section

**Features:**
- List all templates with status badges
- Create new template button
- Filter by status (Draft, Pending, Approved, Rejected)
- Filter by category (Utility, Marketing, Authentication)
- Search templates by name

**Table Columns:**
- Template Name
- Category
- Status (with color badges)
- Language
- Created Date
- Actions (Edit, Delete, View)

### **2. Template Create/Edit Dialog**

**Fields:**
1. **Basic Info**
   - Template Name (unique, lowercase, underscores only)
   - Category (dropdown: Utility, Marketing, Authentication)
   - Language (default: English)

2. **Header (Optional)**
   - Type (None, Text, Image, Video, Document)
   - Content (text or media upload)

3. **Body** (Required)
   - Message text (supports variables like {{1}}, {{2}})
   - Character counter
   - Preview pane

4. **Footer** (Optional)
   - Text (max 60 chars)

5. **Buttons** (Optional)
   - Quick Reply (up to 3)
   - Call to Action (URL or Phone)

6. **Preview**
   - Live preview of how template looks in WhatsApp

**Actions:**
- Save as Draft
- Submit for Approval

### **3. Bulk Campaign Page** (`app/(main)/whatsapp-campaigns/page.tsx`)

**Location:** New menu item "Campaigns" or under "WhatsApp"

**Layout:**

```
┌─────────────────────────────────────────────────────────────┐
│  📋 Create Campaign                                         │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Campaign Name: [_________________________]                │
│                                                             │
│  Select AI:     [Dropdown v]                                │
│                                                             │
│  Select Template: [Dropdown with approved templates v]     │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐ │
│  │ Select Recipients                                     │ │
│  │                                                       │ │
│  │ ○ All Leads (125)                                     │ │
│  │ ○ Upload CSV                                          │ │
│  │ ○ Select from existing leads:                         │ │
│  │                                                       │ │
│  │   [Search leads...            ]  [☑ Select All]      │ │
│  │                                                       │ │
│  │   ☑ John Doe - john@example.com - +1234567890        │ │
│  │   ☑ Jane Smith - jane@example.com - +0987654321      │ │
│  │   ☐ Bob Wilson - bob@example.com - +1122334455       │ │
│  │                                                       │ │
│  │   Selected: 2 recipients                              │ │
│  └───────────────────────────────────────────────────────┘ │
│                                                             │
│  [Cancel]                    [Save Draft]  [Send Now →]    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

**Campaign List View:**
- Campaign Name
- Template Used
- Recipients Count
- Sent/Delivered/Read/Replied stats
- Status (Draft, Sending, Completed)
- Created Date
- Actions (View Details, Duplicate, Delete)

### **4. Campaign Details Page**

**Stats Cards:**
- Total Sent
- Delivered Rate
- Read Rate
- Reply Rate

**Recipients Table:**
- Name
- Phone
- Status (Sent, Delivered, Read, Replied, Failed)
- Timestamp
- Action (View Conversation)

---

## 🔄 User Flow

### **Flow 1: Create Template**

1. User clicks "WhatsApp Templates" in sidebar
2. Clicks "Create New Template"
3. Fills template form:
   - Name: `welcome_offer`
   - Category: `MARKETING`
   - Body: "Hi {{1}}! Welcome to our store. Get 20% off your first order!"
4. Previews template
5. Clicks "Submit for Approval"
6. Backend calls Meta API to create template
7. Template status = "PENDING"
8. User sees "Template submitted for Meta approval" toast
9. Meta reviews (1-24 hours typically)
10. Webhook or polling updates status to "APPROVED"

### **Flow 2: Send Bulk Campaign**

1. User clicks "Campaigns" → "Create Campaign"
2. Selects AI instance
3. Selects approved template from dropdown
4. Chooses recipients:
   - Option A: Select "All Leads"
   - Option B: Upload CSV with phone numbers
   - Option C: Check individual leads from list
5. Reviews summary: "Send to 45 recipients"
6. Clicks "Send Now"
7. Backend process:
   ```
   For each recipient:
     a. Create conversation record
     b. Send template message via WhatsApp API
     c. Create campaign_message record
     d. Track status
   ```
8. User sees progress: "Sending 12/45..."
9. When complete: "Campaign sent! 43 delivered, 2 failed"
10. Can view detailed stats in campaign details page

### **Flow 3: Customer Receives & Responds**

1. Customer receives template message on WhatsApp
2. Customer replies: "Yes, I'm interested!"
3. Webhook receives incoming message
4. System creates/updates conversation
5. **AI Bot takes over** (existing functionality):
   - Generates AI response based on context
   - Sends response via WhatsApp API
   - Continues conversation naturally
6. All messages tracked in `messages` table
7. Admin can intervene anytime (existing feature)

---

## 🔌 API Endpoints to Build

### **Template Management**

#### **POST /api/whatsapp/templates/create**
```typescript
Request Body:
{
  ai_id: string,
  template_name: string,
  category: 'UTILITY' | 'MARKETING' | 'AUTHENTICATION',
  language: string,
  body_text: string,
  header_type?: 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT',
  header_content?: string,
  footer_text?: string,
  buttons?: Array<{
    type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER',
    text: string,
    url?: string,
    phone_number?: string
  }>
}

Response:
{
  success: boolean,
  template_id: string,
  status: 'PENDING',
  message: 'Template submitted for approval'
}
```

#### **GET /api/whatsapp/templates/list**
```typescript
Query: ?ai_id=xxx&status=APPROVED

Response:
{
  templates: Array<{
    id: string,
    template_name: string,
    category: string,
    status: string,
    body_text: string,
    created_at: string,
    approved_at: string
  }>
}
```

#### **GET /api/whatsapp/templates/status**
```typescript
Query: ?template_id=xxx

Response:
{
  status: 'APPROVED' | 'PENDING' | 'REJECTED',
  meta_status: string,
  rejection_reason?: string
}
```

### **Campaign Management**

#### **POST /api/whatsapp/campaigns/create**
```typescript
Request Body:
{
  ai_id: string,
  campaign_name: string,
  template_id: string,
  recipients: Array<{
    end_user_id: string,
    phone_number: string,
    name?: string
  }>
}

Response:
{
  success: boolean,
  campaign_id: string,
  total_recipients: number
}
```

#### **POST /api/whatsapp/campaigns/send**
```typescript
Request Body:
{
  campaign_id: string
}

Response:
{
  success: boolean,
  sent_count: number,
  failed_count: number,
  failed_numbers: Array<{
    phone: string,
    error: string
  }>
}
```

#### **GET /api/whatsapp/campaigns/stats**
```typescript
Query: ?campaign_id=xxx

Response:
{
  campaign: {
    name: string,
    status: string,
    total_recipients: number,
    sent_count: number,
    delivered_count: number,
    read_count: number,
    replied_count: number
  },
  messages: Array<{
    phone_number: string,
    status: string,
    sent_at: string,
    error_message?: string
  }>
}
```

---

## 🔧 Backend Logic

### **Template Creation Flow**

```typescript
// pseudocode: app/api/whatsapp/templates/create/route.ts

async function createTemplate(data) {
  // 1. Validate input
  validateTemplateName(data.template_name);
  
  // 2. Get WhatsApp credentials
  const integration = await getWhatsAppIntegration(data.ai_id);
  
  // 3. Format template for Meta API
  const metaTemplate = {
    name: data.template_name,
    category: data.category,
    language: data.language,
    components: [
      {
        type: 'HEADER',
        format: data.header_type,
        text: data.header_content
      },
      {
        type: 'BODY',
        text: data.body_text
      },
      {
        type: 'FOOTER',
        text: data.footer_text
      },
      {
        type: 'BUTTONS',
        buttons: data.buttons
      }
    ]
  };
  
  // 4. Submit to Meta
  const metaResponse = await fetch(
    `https://graph.facebook.com/v18.0/${integration.waba_id}/message_templates`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${integration.business_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(metaTemplate)
    }
  );
  
  // 5. Save to database
  const template = await supabase
    .from('whatsapp_templates')
    .insert({
      user_id: user.id,
      ai_id: data.ai_id,
      template_name: data.template_name,
      template_id: metaResponse.id,
      category: data.category,
      body_text: data.body_text,
      status: 'PENDING',
      meta_status: metaResponse.status,
      submitted_at: new Date()
    });
    
  return { success: true, template_id: template.id };
}
```

### **Campaign Send Flow**

```typescript
// pseudocode: app/api/whatsapp/campaigns/send/route.ts

async function sendCampaign(campaignId) {
  // 1. Get campaign and template
  const campaign = await getCampaign(campaignId);
  const template = await getTemplate(campaign.template_id);
  const integration = await getWhatsAppIntegration(campaign.ai_id);
  
  // 2. Validate template is approved
  if (template.status !== 'APPROVED') {
    throw new Error('Template not approved');
  }
  
  // 3. Get recipients
  const recipients = await getRecipients(campaign.target_leads);
  
  // 4. Send to each recipient
  let sent = 0;
  let failed = 0;
  
  for (const recipient of recipients) {
    try {
      // Create or get conversation
      const conversation = await createConversation({
        client_id: campaign.user_id,
        ai_id: campaign.ai_id,
        end_user_id: recipient.id,
        platform: 'whatsapp',
        initiated_by: 'business'
      });
      
      // Send template message
      const messageResponse = await fetch(
        `https://graph.facebook.com/v18.0/${integration.phone_number_id}/messages`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${integration.business_token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: recipient.phone_number,
            type: 'template',
            template: {
              name: template.template_name,
              language: {
                code: template.language
              },
              components: [] // Variables if any
            }
          })
        }
      );
      
      // Track message
      await supabase.from('campaign_messages').insert({
        campaign_id: campaignId,
        end_user_id: recipient.id,
        conversation_id: conversation.id,
        phone_number: recipient.phone_number,
        template_name: template.template_name,
        message_id: messageResponse.messages[0].id,
        status: 'SENT',
        sent_at: new Date()
      });
      
      sent++;
    } catch (error) {
      // Track failure
      await supabase.from('campaign_messages').insert({
        campaign_id: campaignId,
        end_user_id: recipient.id,
        phone_number: recipient.phone_number,
        status: 'FAILED',
        error_message: error.message
      });
      
      failed++;
    }
  }
  
  // 5. Update campaign stats
  await supabase
    .from('whatsapp_campaigns')
    .update({
      status: 'COMPLETED',
      sent_count: sent,
      failed_count: failed,
      completed_at: new Date()
    })
    .eq('id', campaignId);
    
  return { sent, failed };
}
```

---

## 📝 Implementation Checklist

### **Phase 1: Database Setup**
- [ ] Create `whatsapp_templates` table
- [ ] Create `whatsapp_campaigns` table
- [ ] Create `campaign_messages` table
- [ ] Add RLS policies
- [ ] Create indexes for performance

### **Phase 2: Backend APIs**
- [ ] POST /api/whatsapp/templates/create
- [ ] GET /api/whatsapp/templates/list
- [ ] GET /api/whatsapp/templates/status
- [ ] DELETE /api/whatsapp/templates/delete
- [ ] POST /api/whatsapp/campaigns/create
- [ ] POST /api/whatsapp/campaigns/send
- [ ] GET /api/whatsapp/campaigns/list
- [ ] GET /api/whatsapp/campaigns/stats

### **Phase 3: Frontend UI**
- [ ] WhatsApp Templates page
- [ ] Template create/edit dialog
- [ ] Template list with filters
- [ ] Bulk Campaigns page
- [ ] Campaign creation flow
- [ ] Campaign stats dashboard
- [ ] Add to sidebar navigation

### **Phase 4: Integration**
- [ ] Connect incoming message webhook to start AI conversation
- [ ] Track message delivery status via webhooks
- [ ] Update campaign stats in real-time
- [ ] Link campaigns to existing conversation system

### **Phase 5: Testing**
- [ ] Test template creation and approval
- [ ] Test bulk sending with various recipient counts
- [ ] Test AI bot responses after template message
- [ ] Test error handling (invalid numbers, blocked users, etc.)
- [ ] Test campaign analytics tracking

---

## 🎯 Success Metrics

1. **Template Approval Rate**: % of templates approved by Meta
2. **Campaign Delivery Rate**: % of messages successfully delivered
3. **Response Rate**: % of recipients who reply
4. **AI Handoff Success**: % of conversations smoothly continued by AI after template
5. **Time to First Response**: Average time for customer to reply after template

---

## 🚨 Important Notes

### **WhatsApp Business API Requirements**
1. Templates MUST be approved by Meta before use
2. Can only initiate conversations with approved templates
3. After customer replies, 24-hour window opens for free-form messages
4. Different rules for Utility vs Marketing templates
5. Rate limits apply (check Meta docs for your tier)

### **Best Practices**
1. Always use variables ({{1}}, {{2}}) for personalization
2. Keep templates short and clear
3. Utility templates get approved faster than Marketing
4. Test templates with small groups first
5. Monitor rejection reasons and iterate

### **Data Privacy**
1. Get opt-in before sending marketing messages
2. Provide opt-out mechanism
3. Comply with local regulations (GDPR, etc.)
4. Store consent records

---

## 📚 Resources

- **Meta WhatsApp Business API Docs**: https://developers.facebook.com/docs/whatsapp/business-management-api
- **Message Templates Guide**: https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates
- **Webhook Setup**: https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks

---

**Ready to start implementation? Let's begin with Phase 1: Database Setup!** 🚀
