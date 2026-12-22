FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY node_modules ./node_modules
COPY . .
RUN npm run build
EXPOSE 3001
CMD ["npm", "run", "start"]
