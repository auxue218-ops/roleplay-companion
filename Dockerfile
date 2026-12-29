FROM node:20-alpine

WORKDIR /app

# 零依赖项目，无需 npm install；只复制运行所需文件
COPY package.json server.js ./
COPY public ./public
COPY characters ./characters

# 运行时数据目录（聊天记录/亲密度/记忆/穿搭图），建议挂卷持久化
RUN mkdir -p /app/data
VOLUME ["/app/data"]

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["npm", "start"]
