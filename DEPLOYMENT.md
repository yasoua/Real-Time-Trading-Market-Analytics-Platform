# PSSL Trading Platform - Deployment Guide

## Prerequisites

1. **Node.js** (version 16 or higher) installed on the server
2. **PM2** process manager (recommended for production)
3. **SSH access** to your shared hosting server

## Local Preparation

### 1. Install Dependencies
\`\`\`bash
# Install all dependencies
npm run install-all
\`\`\`

### 2. Build Frontend
\`\`\`bash
# Build the React frontend for production
npm run build
\`\`\`

### 3. Test Locally
\`\`\`bash
# Test in production mode locally
NODE_ENV=production npm start
\`\`\`

## Server Deployment

### Option 1: Automated Deployment (Recommended)

1. Make the deployment script executable:
\`\`\`bash
chmod +x deploy.sh
\`\`\`

2. Run the deployment script:
\`\`\`bash
./deploy.sh
\`\`\`

### Option 2: Manual Deployment

1. **Upload Backend Files**
   - Upload all files from `backend/` directory to your server's `public_html` folder

2. **Upload Frontend Build**
   - Upload all files from `frontend/build/` directory to your server's `public_html` folder

3. **Upload Configuration**
   - Upload `package.json` to the root of `public_html`
   - Upload `.env.production` as `.env` to the root of `public_html`

4. **Install Dependencies on Server**
\`\`\`bash
ssh yasoua@vgeajlnsex.cfolks.pl
cd /home/vgeajlnsex/domains/vgeajlnsex.cfolks.pl/public_html
npm install --production
\`\`\`

5. **Start the Application**
\`\`\`bash
# Using PM2 (recommended)
pm2 start ecosystem.config.js

# Or using Node directly
npm start
\`\`\`

## File Structure on Server

\`\`\`
public_html/
├── backend/                 # Backend Node.js files
│   ├── index.js            # Main server file
│   ├── config/             # Configuration files
│   ├── services/           # Trading services
│   └── ...
├── build/                  # Frontend build files (from React)
│   ├── index.html
│   ├── static/
│   └── ...
├── package.json            # Dependencies
├── .env                    # Environment variables
└── ecosystem.config.js     # PM2 configuration
\`\`\`

## Environment Variables

The following environment variables are configured for production:

\`\`\`env
NODE_ENV=production
PORT=3000
WS_PORT=8080
DOMAIN=vgeajlnsex.cfolks.pl
FINNHUB_API_KEY=your_api_key_here
WS_URL=wss://vgeajlnsex.cfolks.pl:8080
\`\`\`

## URLs After Deployment

- **Website**: https://vgeajlnsex.cfolks.pl
- **API**: https://vgeajlnsex.cfolks.pl/api
- **WebSocket**: wss://vgeajlnsex.cfolks.pl:8080
- **Health Check**: https://vgeajlnsex.cfolks.pl/api/health

## Troubleshooting

### Check Application Status
\`\`\`bash
ssh yasoua@vgeajlnsex.cfolks.pl
pm2 status
\`\`\`

### View Logs
\`\`\`bash
pm2 logs pssl-trading
\`\`\`

### Restart Application
\`\`\`bash
pm2 restart pssl-trading
\`\`\`

### Check Port Availability
\`\`\`bash
netstat -tulpn | grep :3000
netstat -tulpn | grep :8080
\`\`\`

## Security Considerations

1. **Firewall**: Ensure ports 3000 and 8080 are open
2. **SSL**: The application expects HTTPS/WSS in production
3. **Environment Variables**: Keep sensitive data in `.env` file
4. **CORS**: Configured for your domain only

## Performance Optimization

1. **PM2 Clustering**: Consider using PM2 cluster mode for better performance
2. **Nginx**: Consider using Nginx as a reverse proxy
3. **CDN**: Consider using a CDN for static assets

## Monitoring

- Health check endpoint: `/api/health`
- Connection stats: `/api/connections`
- Debug info: `/api/debug/connections`
