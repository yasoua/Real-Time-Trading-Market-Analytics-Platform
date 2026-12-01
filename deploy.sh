#!/bin/bash

echo "🚀 PSSL Trading Platform Deployment Script"
echo "=========================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
SERVER_HOST="vgeajlnsex.cfolks.pl"
SERVER_USER="yasoua"
SERVER_PATH="/home/vgeajlnsex/domains/vgeajlnsex.cfolks.pl/public_html"
LOCAL_BUILD_PATH="./frontend/build"

echo -e "${YELLOW}Step 1: Building frontend...${NC}"
cd frontend
npm run build
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Frontend build successful${NC}"
else
    echo -e "${RED}❌ Frontend build failed${NC}"
    exit 1
fi
cd ..

echo -e "${YELLOW}Step 2: Preparing deployment files...${NC}"
# Create temporary deployment directory
mkdir -p ./deploy-temp

# Copy backend files
cp -r ./backend ./deploy-temp/
echo -e "${GREEN}✅ Backend files copied${NC}"

# Copy frontend build
cp -r ./frontend/build ./deploy-temp/
echo -e "${GREEN}✅ Frontend build copied${NC}"

# Copy configuration files
cp ./package.json ./deploy-temp/
cp ./.env.production ./deploy-temp/.env
echo -e "${GREEN}✅ Configuration files copied${NC}"

echo -e "${YELLOW}Step 3: Uploading to server...${NC}"
# Upload files to server
scp -r ./deploy-temp/* ${SERVER_USER}@${SERVER_HOST}:${SERVER_PATH}/

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Files uploaded successfully${NC}"
else
    echo -e "${RED}❌ Upload failed${NC}"
    exit 1
fi

echo -e "${YELLOW}Step 4: Installing dependencies on server...${NC}"
ssh ${SERVER_USER}@${SERVER_HOST} "cd ${SERVER_PATH} && npm install --production"

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Dependencies installed${NC}"
else
    echo -e "${RED}❌ Dependency installation failed${NC}"
fi

echo -e "${YELLOW}Step 5: Starting application...${NC}"
ssh ${SERVER_USER}@${SERVER_HOST} "cd ${SERVER_PATH} && pm2 stop pssl-trading || true && pm2 start backend/index.js --name pssl-trading"

# Clean up
rm -rf ./deploy-temp
echo -e "${GREEN}✅ Deployment temporary files cleaned up${NC}"

echo ""
echo -e "${GREEN}🎉 Deployment Complete!${NC}"
echo "=========================================="
echo -e "Website: ${GREEN}https://${SERVER_HOST}${NC}"
echo -e "API: ${GREEN}https://${SERVER_HOST}/api${NC}"
echo -e "WebSocket: ${GREEN}wss://${SERVER_HOST}:8080${NC}"
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo "1. Check if the application is running: ssh ${SERVER_USER}@${SERVER_HOST} 'pm2 status'"
echo "2. View logs: ssh ${SERVER_USER}@${SERVER_HOST} 'pm2 logs pssl-trading'"
echo "3. Test the website: https://${SERVER_HOST}"
