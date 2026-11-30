FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci || npm install

# Copy frontend source code
COPY . .

# Build production bundle
RUN npm run build

EXPOSE 5173

ENV PORT=5173
ENV HOST=0.0.0.0

# Serve built production bundle on 0.0.0.0:5173 using existing package.json scripts
CMD ["npm", "run", "preview", "--", "--host", "0.0.0.0", "--port", "5173"]
