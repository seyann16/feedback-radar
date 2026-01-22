# Feedback Radar

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Laravel](https://img.shields.io/badge/Laravel-12-red.svg)](https://laravel.com)
[![React](https://img.shields.io/badge/React-19-blue.svg)](https://reactjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org)
[![PHP](https://img.shields.io/badge/PHP-8.2+-purple.svg)](https://php.net)

> AI-powered customer feedback analysis platform with multi-tenant architecture

Feedback Radar is a comprehensive SaaS solution that transforms customer feedback analysis through AI-powered sentiment analysis and theme extraction. Upload CSV files containing customer reviews, support tickets, or survey responses, and get instant insights with automated categorization and trend analysis.

## ✨ Features

- **🚀 AI-Powered Analysis**: Sentiment classification and theme extraction using Hugging Face and OpenRouter APIs
- **📊 Analytics Dashboard**: Visual charts and insights with sentiment trends and theme distributions
- **🏢 Multi-Tenant Architecture**: Workspace-based isolation for team collaboration
- **🔍 Advanced Search**: Full-text search through processed feedback with filtering capabilities
- **📁 CSV Upload & Processing**: Drag-and-drop interface with real-time processing status
- **💰 Subscription Management**: Paddle-powered billing with quota management
- **📤 Export Capabilities**: Export processed data as CSV or complete workspace archives
- **🎨 Modern UI**: Responsive design with dark/light theme support
- **♿ Accessibility**: WCAG-compliant interface with screen reader support

## 🏗️ Architecture

```mermaid
graph TB
    A[React SPA<br/>Vercel] --> B[Laravel API<br/>Render]
    B --> C[(PostgreSQL<br/>Database)]
    B --> D[Hugging Face API]
    B --> E[OpenRouter API]
    B --> F[Paddle<br/>Payments]

    A --> G[User Interface]
    B --> H[Background Jobs]
    C --> I[Workspace Isolation]
```

### Tech Stack

| Component | Technology | Version |
|-----------|------------|---------|
| **Frontend** | React, TypeScript | 19.2.0 |
| **Backend** | Laravel, PHP | 12.0, 8.2+ |
| **Database** | PostgreSQL/MySQL | Latest |
| **AI Services** | Hugging Face, OpenRouter | - |
| **Payments** | Paddle | - |
| **Deployment** | Vercel, Render | - |
| **Monitoring** | Sentry | - |

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PHP 8.2+
- Composer
- PostgreSQL or MySQL

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/feedback-radar.git
   cd feedback-radar
   ```

2. **Backend Setup**
   ```bash
   cd backend
   composer install
   cp .env.example .env
   php artisan key:generate
   # Configure database settings in .env
   php artisan migrate
   ```

3. **Frontend Setup**
   ```bash
   cd ../frontend
   npm install
   cp env.vercel.template .env.local
   # Configure VITE_API_URL in .env.local
   npm run dev
   ```

4. **Start Development Servers**
   ```bash
   # Backend (Terminal 1)
   cd backend && php artisan serve

   # Queue Worker (Terminal 2)
   cd backend && php artisan queue:listen

   # Frontend (Terminal 3)
   cd frontend && npm run dev
   ```

## 📋 API Reference

### Authentication
```http
POST /api/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

### File Upload
```http
POST /api/workspaces/{id}/upload-csv
Content-Type: multipart/form-data

file: feedback.csv
```

### Response Format
```json
{
  "message": "Upload queued successfully",
  "job_id": "job_123",
  "workspace_id": 1
}
```

## 🔧 Configuration

### Environment Variables

#### Backend (.env)
```env
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:...
APP_URL=https://your-backend.onrender.com
DB_CONNECTION=pgsql
DB_HOST=your-postgres-host
DB_DATABASE=your_database
DB_USERNAME=your_username
DB_PASSWORD=your_password
HUGGINGFACE_TOKEN=your_token
OPENROUTER_TOKEN=your_token
PADDLE_VENDOR_ID=your_id
PADDLE_API_KEY=your_key
SENTRY_LARAVEL_DSN=your_dsn
```

#### Frontend (.env.local)
```env
VITE_API_URL=https://your-backend.onrender.com/api
VITE_SENTRY_DSN=your_dsn
```

## 🗄️ Database Schema

### Core Tables
- `users` - User accounts and authentication
- `workspaces` - Multi-tenant workspace containers
- `feedback_items` - Processed feedback with sentiment analysis
- `csv_uploads` - File upload tracking and status
- `themes` - Extracted themes with frequency counts

### Key Relationships
- Workspace-scoped data isolation (multi-tenancy)
- Users belong to multiple workspaces with roles
- Feedback items linked to themes and uploads

## 🧪 Testing

### Backend Tests
```bash
cd backend
composer test
```

### Frontend Tests
```bash
cd frontend
npm test
npm run test:e2e  # Cypress E2E tests
```

### Test Coverage
- Unit tests for core services
- API endpoint testing
- E2E upload and processing flows
- Component testing

## 🚀 Deployment

### Frontend (Vercel)
1. Connect repository to Vercel
2. Set environment variables in Vercel dashboard
3. Deploy automatically on push

### Backend (Render)
1. Use `render.yaml` for service configuration
2. Set environment variables in Render dashboard
3. Deploy with PostgreSQL database

## 🔒 Security

- **Authentication**: Laravel Sanctum token-based auth
- **Authorization**: Role-based access control with Spatie Permission
- **Data Isolation**: Workspace-scoped queries prevent data leakage
- **Rate Limiting**: 60 requests/minute on API endpoints
- **Input Validation**: Server-side validation with client-side feedback
- **GDPR Compliance**: Soft deletes and data portability

## 📊 Performance

### Optimizations
- Full-text search indexes on feedback content
- Database query optimization for analytics
- React Query caching for API responses
- Virtual scrolling for large feedback lists
- Background job processing for uploads

### Monitoring
- Sentry error tracking and performance monitoring
- Database query performance monitoring
- AI service health checks and circuit breakers
- User quota and usage tracking

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines
- Follow PSR-12 for PHP code
- Use TypeScript strict mode
- Write tests for new features
- Update documentation as needed
- Ensure accessibility compliance

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Laravel](https://laravel.com) - The PHP framework
- [React](https://reactjs.org) - The JavaScript library
- [Hugging Face](https://huggingface.co) - AI model hosting
- [OpenRouter](https://openrouter.ai) - AI API aggregation
- [Paddle](https://paddle.com) - Payment processing
- [Vercel](https://vercel.com) - Frontend deployment
- [Render](https://render.com) - Backend deployment

## 📞 Support

- **Documentation**: [docs/](docs/)
- **Issues**: [GitHub Issues](https://github.com/your-username/feedback-radar/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-username/feedback-radar/discussions)

---

<p align="center">Built with ❤️ for better customer feedback analysis</p>