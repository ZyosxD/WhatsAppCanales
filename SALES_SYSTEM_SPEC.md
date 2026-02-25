# Technical Specification: Comprehensive Sales System

## 1. Overview
This document outlines the technical specifications for a comprehensive sales system designed to integrate with an existing WhatsApp automation bot. The system features a hybrid interface (Web Dashboard + WhatsApp Chat), robust invoicing and quotation management, client relationship management (CRM), detailed reporting, and AI-powered enhancements via Gemini Flash.

The system aims to streamline sales operations, automate document generation, and provide insightful financial reporting with U.S. tax compliance.

## 2. System Architecture

The solution adopts a **Hybrid Architecture** combining a robust backend with dual frontend interfaces:

*   **Backend:** Node.js server handling business logic, database interactions, and integrations.
*   **Database:** **SQLite** for relational data storage (Clients, Invoices, Services, Taxes).
    *   *Rationale:* Provides structured querying capabilities essential for financial reporting while remaining lightweight and serverless, aligning with the existing bot's deployment model.
*   **Frontend 1 (Web Dashboard):** A React-based Single Page Application (SPA) for complex tasks (creating detailed invoices, viewing graphical reports, managing tax configurations).
*   **Frontend 2 (WhatsApp Interface):** An extension of the existing `whatsapp-web.js` bot for quick actions (checking status, sending documents, simple creation via NLP).
*   **AI Integration:** **Google Gemini Flash** for natural language processing (NLP) of chat commands and content generation for professional documents.

## 3. Core Features

### 3.1. Invoicing
*   **Description:** Generate, manage, and track invoices throughout their lifecycle.
*   **Lifecycle:** `Draft` -> `Sent` -> `Paid` / `Void` / `Overdue`.
*   **Editing & Versioning:**
    *   Users can edit invoices in `Draft` state freely.
    *   Edits to `Sent` invoices require a **mandatory change reason** (e.g., "Correction of service date"), which is logged in the invoice history.
*   **PDF Generation:** Automatic PDF creation with company branding.
*   **Delivery:** Send via Email (Nodemailer) and WhatsApp (Bot).

### 3.2. Quotation Generation
*   **Description:** Create professional service quotes that can be converted to invoices upon acceptance.
*   **Lifecycle:** `Draft` -> `Sent` -> `Accepted` -> `Rejected`.
*   **Conversion:** One-click conversion from `Accepted` Quote to `Draft` Invoice.
*   **AI Enhancement:** Gemini Flash suggests professional descriptions based on brief service notes.

### 3.3. Client Management (CRM)
*   **Description:** Centralized database of client information.
*   **Data Points:** Name, Company, Email, Phone (WhatsApp), Billing Address, Tax ID.
*   **History:** View all past Quotes, Invoices, and Services for a specific client.

### 3.4. Service History Tracking
*   **Description:** A log of all services rendered, linked to specific clients and invoices.
*   **Utility:** Allows for "Repeat Invoice" functionality and analyzing most popular services.

### 3.5. Tax Calculation System
*   **Description:** A configurable tax engine for U.S. States and Cities.
*   **Functionality:**
    *   Define tax rules based on Client Location (Zip Code/State).
    *   Support for combined rates (State + County + City).
    *   *Phase 1:* Manual configuration table (e.g., "CA - Los Angeles: 9.5%").
    *   *Phase 2:* Integration with external Tax APIs (e.g., TaxJar/Avalara).

### 3.6. Detailed Reporting
*   **Sales Reports:** Monthly/Quarterly revenue, outstanding payments, top clients.
*   **Tax Reports:** Tax collected per jurisdiction (essential for U.S. compliance).
*   **AI Summaries:** Gemini Flash generates executive summaries of monthly performance.

## 4. Integration with Gemini Flash

### 4.1. Natural Language Processing (NLP) for Chat
*   **Objective:** Allow users to perform complex actions via simple natural language messages on WhatsApp.
*   **Example User Input:** "Create a quote for John Doe for 5 hours of consulting at $150/hr."
*   **Gemini Process:**
    1.  Parse Intent: `Create Quote`.
    2.  Extract Entities: `Client: John Doe`, `Service: Consulting`, `Qty: 5`, `Rate: 150`.
    3.  Action: Draft quote and return a summary for confirmation.

### 4.2. Professional Documentation
*   **Objective:** Enhance the quality of invoice/quote line items.
*   **Input:** "Fixing server bug."
*   **Gemini Output:** "Diagnostic and resolution of backend server latency issue, ensuring system stability and performance optimization."

## 5. Database Schema (SQLite)

### Clients
| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | INTEGER PK | Unique Client ID |
| `name` | TEXT | Full Name or Company Name |
| `email` | TEXT | Billing Email |
| `phone` | TEXT | WhatsApp Number |
| `address_state` | TEXT | U.S. State (for Tax) |
| `address_zip` | TEXT | Zip Code (for Tax) |
| `created_at` | DATETIME | Record creation date |

### Invoices
| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | INTEGER PK | Unique Invoice ID |
| `client_id` | INTEGER FK | Link to Clients table |
| `status` | TEXT | Draft, Sent, Paid, Void |
| `issue_date` | DATE | Date of issue |
| `due_date` | DATE | Payment due date |
| `subtotal` | DECIMAL | Amount before tax |
| `tax_total` | DECIMAL | Calculated tax amount |
| `total` | DECIMAL | Final amount |
| `notes` | TEXT | Public notes for the client |
| `change_log` | JSON | History of edits with reasons |

### InvoiceItems
| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | INTEGER PK | Unique Item ID |
| `invoice_id` | INTEGER FK | Link to Invoices |
| `description` | TEXT | Service description |
| `quantity` | DECIMAL | Hours/Units |
| `unit_price` | DECIMAL | Price per unit |
| `amount` | DECIMAL | quantity * unit_price |

### Quotations
*(Similar structure to Invoices, but with `expiry_date` instead of `due_date`)*

### TaxRates
| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | INTEGER PK | Unique ID |
| `state_code` | TEXT | e.g., "CA", "NY" |
| `zip_code` | TEXT | Specific Zip (optional) |
| `rate` | DECIMAL | Percentage (e.g., 0.0825) |
| `description` | TEXT | e.g., "Texas State Sales Tax" |

## 6. User Interface Mockups

### 6.1. Web Dashboard
*   **Dashboard Home:**
    *   **KPI Cards:** Total Revenue (This Month), Outstanding Invoices, Active Quotes.
    *   **Chart:** Monthly Sales Trend (Bar Chart).
    *   **Recent Activity:** List of recently created/modified documents.
*   **Invoice Editor:**
    *   **Header:** Client Selector (Searchable), Date Pickers.
    *   **Line Items:** Dynamic table to add/remove services. Auto-calculates totals.
    *   **Sidebar:** Tax settings, Currency toggle.
    *   **Footer:** "Save Draft", "Generate PDF", "Send via WhatsApp".
*   **Edit Reason Modal:**
    *   *Trigger:* Clicking "Save" on an Invoice that was already `Sent`.
    *   *Content:* Text area "Reason for changes" (Mandatory).

### 6.2. WhatsApp Chat Interface
*   **Commands:**
    *   `!invoice create <ClientName>` - Starts a guided flow or uses NLP.
    *   `!invoice status <ID>` - Returns current status (e.g., "Paid").
    *   `!client add <Name> <Phone>` - Quick add.
    *   `!report monthly` - Generates a text summary + PDF report.
*   **Interactive Messages:**
    *   Use **List Messages** for selecting Clients or Services.
    *   Use **Button Messages** for actions like "Confirm Send" or "Mark as Paid".

## 7. Implementation Plan (Phased)

### Phase 1: Core Foundation
1.  Setup SQLite Database and migrations.
2.  Implement `Clients` and `Invoices` CRUD API.
3.  Develop basic Web Dashboard for Invoice creation.
4.  Implement PDF Generation (Puppeteer).

### Phase 2: Integrations
1.  Connect WhatsApp Bot to Backend API.
2.  Implement `!invoice` commands.
3.  Integrate Nodemailer for email delivery.
4.  Implement Tax Calculation logic.

### Phase 3: AI & Refinement
1.  Integrate Gemini Flash API.
2.  Implement NLP command parsing.
3.  Add "Professional Description" magic button in Web UI.
4.  Finalize Reporting and Analytics.
