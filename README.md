# Permit Package Tracker

A comprehensive React application for tracking and organizing permit packages from start to finish. Built with modern web technologies and optimized for performance, this application provides an intuitive interface for managing permit workflows across Florida counties.

## 🚀 Features

### Core Functionality
- **Package Management**: Create, view, and manage permit packages with comprehensive information
- **Workflow Tracking**: Monitor packages through their lifecycle from Draft to Delivered
- **Checklist System**: Dynamic task management with required/optional item tracking
- **Status Management**: Enforce valid status transitions with business logic validation
- **Customer & Contractor Management**: Store and manage contact information

### Advanced Features
- **County-Specific Templates**: Support for both statewide and county-specific checklist templates
- **Template Cloning**: Easily replicate templates across different counties
- **Progress Tracking**: Visual progress indicators and completion statistics
- **Search & Filtering**: Advanced search capabilities with multiple filter options
- **Export Functionality**: CSV export for reports and billing data
- **Responsive Design**: Mobile-friendly interface with responsive layouts

### Analytics & Reporting
- **Dashboard Overview**: Real-time statistics and key performance indicators
- **Status Distribution**: Visual breakdown of package statuses
- **County Analysis**: County-specific activity and template usage
- **Trend Analysis**: Monthly package creation and completion trends
- **Overdue Tracking**: Identify and manage overdue packages

## 🛠️ Technology Stack

- **Frontend**: React 18 with modern hooks and functional components
- **State Management**: React Query for server state and caching
- **Styling**: Tailwind CSS with custom component system
- **Icons**: Lucide React for consistent iconography
- **Forms**: React Hook Form for efficient form handling
- **Notifications**: React Hot Toast for user feedback
- **Routing**: React Router DOM for navigation
- **HTTP Client**: Axios with interceptors and error handling

## 📋 Prerequisites

- Node.js 16+ and npm/yarn
- Python 3.8+ (for backend API)
- FastAPI backend running on port 8080

## 🚀 Installation & Setup

### 1. Clone the Repository
```bash
git clone <repository-url>
cd permit-tracker-app
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Environment Configuration
Create a `.env` file in the root directory:
```env
REACT_APP_API_URL=http://localhost:8080
REACT_APP_API_KEY=your_api_key_here  # Optional
```

### 4. Start the Development Server
```bash
npm start
```

The application will open at `http://localhost:3000`

### 5. Build for Production
```bash
npm run build
```

## 🏗️ Project Structure

```
src/
├── components/          # Reusable UI components
│   ├── Layout.js       # Main application layout
│   ├── StatusBadge.js  # Status display component
│   └── PackageCard.js  # Package information card
├── pages/              # Application pages
│   ├── Dashboard.js    # Main dashboard
│   ├── Packages.js     # Package listing and management
│   ├── PackageDetail.js # Individual package view
│   ├── CreatePackage.js # Package creation form
│   ├── Templates.js    # Template management
│   ├── Counties.js     # County information
│   └── Reports.js      # Analytics and reporting
├── services/           # API and external services
│   └── api.js         # API client and endpoints
├── utils/              # Utility functions
│   └── cn.js          # CSS class utilities
├── App.js              # Main application component
└── index.js            # Application entry point
```

## 🔌 API Integration

The application integrates with a FastAPI backend that provides:

- **Package Management**: CRUD operations for permit packages
- **Template System**: Checklist template management
- **County Data**: Florida county information
- **Status Workflows**: Business logic for status transitions
- **Task Management**: Checklist item completion tracking

### API Endpoints
- `GET /health` - Health check
- `GET /counties` - List all counties
- `GET /packages` - List packages with filtering
- `POST /packages` - Create new package
- `GET /packages/{id}` - Get package details
- `PATCH /packages/{id}/status` - Update package status
- `POST /packages/{id}/tasks/{task_id}/toggle` - Toggle task completion
- `GET /admin/templates` - List templates
- `POST /admin/templates` - Create template
- `POST /admin/templates/clone` - Clone template
- `GET /ready-for-billing.csv` - Export billing data

## 🎯 Usage Guide

### Creating a New Package
1. Navigate to **Packages** → **New Package**
2. Fill in package information (county, permit type, site details)
3. Enter customer information
4. Enter contractor information
5. Submit to create the package with automatic checklist generation

### Managing Package Workflow
1. View package details to see current status and checklist
2. Complete required checklist items
3. Update package status following the workflow:
   - Draft → In Review → Corrections/Approved → Delivered
4. Monitor progress through visual indicators

### Template Management
1. View existing templates in the **Templates** section
2. Clone statewide templates to county-specific versions
3. Customize checklist items for specific requirements
4. Manage template versions and activation status

### Reporting and Analytics
1. Use the **Dashboard** for overview statistics
2. Generate reports in the **Reports** section
3. Export data to CSV for external analysis
4. Monitor overdue packages and workflow bottlenecks

## 🎨 Design System

### Color Palette
- **Primary**: Blue shades for main actions and branding
- **Success**: Green for completed items and positive actions
- **Warning**: Orange for attention and corrections
- **Danger**: Red for errors and critical issues
- **Neutral**: Gray scales for text and backgrounds

### Component Classes
- **Buttons**: `.btn`, `.btn-primary`, `.btn-secondary`, etc.
- **Cards**: `.card` for content containers
- **Forms**: `.input`, `.select` for form elements
- **Badges**: `.badge` with status-specific variants

### Responsive Breakpoints
- **Mobile**: < 768px
- **Tablet**: 768px - 1024px
- **Desktop**: > 1024px

## 🔧 Configuration

### Tailwind CSS
Custom configuration in `tailwind.config.js` with:
- Extended color palette
- Custom animations and keyframes
- Component-specific utilities

### React Query
Optimized caching configuration:
- 5-minute stale time for most queries
- Automatic background refetching
- Error handling and retry logic

### API Configuration
- Configurable base URL
- Optional API key authentication
- Request/response interceptors
- Error handling and user feedback

## 🧪 Testing

Run the test suite:
```bash
npm test
```

Run tests in watch mode:
```bash
npm test -- --watch
```

## 📱 Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Check the documentation
- Review existing issues
- Create a new issue with detailed information

## 🔮 Future Enhancements

- **Advanced Analytics**: Charts and graphs for better data visualization
- **Workflow Automation**: Automated status transitions and notifications
- **Document Management**: File upload and document tracking
- **User Management**: Role-based access control and permissions
- **Mobile App**: Native mobile application
- **Integration**: Third-party system integrations (Accela, etc.)
- **Real-time Updates**: WebSocket support for live updates
- **Advanced Search**: Full-text search and saved searches

---

Built with ❤️ for efficient permit package management
